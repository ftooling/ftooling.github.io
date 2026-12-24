---
layout: post
title: One SQLite WAL daemon and anchored edits
description: "Why fcode puts the CLI, Ratatui TUI, Tauri v2 desktop, MCP, and ACP behind one single-writer daemon, how LINE#HASH edits fail closed, and how checkpoints and SIGKILL lock recovery hold the line."
date: 2026-12-23
readingMinutes: 10
tags: [Rust, SQLite, Architecture]
---

Most coding agents start as a single chat loop and grow a second client when someone asks for a desktop app. Then the terminal keeps its own transcript, the editor bridge keeps another, and a crash leaves two versions of the session history that disagree about which file edit actually happened.

fcode takes the more expensive design up front: one local daemon owns the session journal and the agent loop, and every surface is a client of that daemon. The CLI, the Ratatui TUI, the Tauri v2 desktop app, MCP clients, and ACP clients all read the same append-only SQLite journal over loopback HTTP, Unix IPC, or stdio. There is no second history in the TUI process. There is no client-side state machine that can observe half a tool call.

This post covers how that daemon writes, how hash-anchored edits fail closed when a file drifts, how pre-write checkpoints make `/undo` exact, and what happens when the process receives `SIGKILL` in the middle of a mutating tool call. It closes with the measured numbers in `benchmarks/results.json`, including their vintage and caveats.

## The journal is the only source of truth

`fcode-memory::MemoryStore` opens one SQLite database per daemon (`fcode.sqlite3` by default) and configures it with explicit pragmas:

```rust
self.conn.busy_timeout(Duration::from_secs(5))?;
self.conn
    .query_row("PRAGMA journal_mode=WAL", [], |row| row.get(0))?;
self.conn.pragma_update(None, "synchronous", "NORMAL")?;
self.conn.pragma_update(None, "foreign_keys", "ON")?;
self.conn.pragma_update(None, "wal_autocheckpoint", 1000)?;
```

The schema is deliberately small at the core. Migration 1 creates a `sessions` projection table and an append-only `events` table with a hard uniqueness constraint:

```sql
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    at TEXT NOT NULL,
    schema_version INTEGER NOT NULL,
    kind_json TEXT NOT NULL,
    UNIQUE(session_id, seq)
);
```

Each session has a strictly increasing `seq` starting at 1. Every transition appends events and updates the `sessions` projection in one SQLite transaction (`append_events_and_summary` and `append_event_and_summary`). A constraint violation returns `EventConflict` and nothing commits. A crash cannot leave a committed turn event next to an idle projection. Schemas migrate forward through `PRAGMA user_version`; v1.0.6 ships migration 5 for per-session notes, cascade-deleted with the session.

Clients never open the database. They call the daemon. The TUI is a Ratatui client that speaks HTTP and SSE to the daemon; the desktop app goes through a narrow Tauri command allowlist that only forwards loopback `/api/v1` paths. Replay is the same on every surface because replay is the journal.

The trade-off is honest: one daemon is a single point of coordination. The project accepts that because the alternative is distributed state between a terminal, a webview, and an editor plugin that is harder to reason about than one writer. The daemon binds loopback by default. Non-loopback binds require both `FCODE_ALLOW_REMOTE_API=1` and a bearer token, and the API is not token-authenticated on loopback, so the model is one trusted user on one machine.

## Turns survive the caller, not the other way around

Up to v1.0.5, a prompt submitted over HTTP was tied to the request future in practice. Closing the desktop window could drop the caller while the host daemon kept running. v1.0.6 changed turn ownership (`docs/adr/0018-detached-turns-and-workspace-mutation-locks.md`):

- `POST /api/v1/sessions/{id}/prompt` reserves the foreground turn slot synchronously, then spawns a daemon-owned Tokio task.
- HTTP callers wait on a watch channel. Dropping the HTTP future drops only the waiter.
- Callers can pass `async: true`, receive a `turnId`, poll `GET /api/v1/sessions/{id}/turn`, and replay events through the subscribe-first SSE stream.
- Terminal transitions are claimed under the same lock as `end_session`, so `SessionEnded` is always the last event.

Every tool call gets a write-ahead journal claim before dispatch. After a crash, startup recovery closes unmatched claims with `ToolCallCompleted { ok: false }` or marks the outcome `indeterminate`. It never re-executes an orphaned side effect. A filesystem write may or may not have completed before the process died; the journal says so instead of pretending a rollback happened.

## LINE#HASH edits fail closed

Text edits are the place where agents most often corrupt work: a model reads lines 10 through 20, something else changes line 12, and a later write applies the old line numbers to a file that moved.

`fcode-tools/src/hash_edit.rs` addresses every line as `line#hash`, where the hash is the first eight lowercase hex characters of SHA-256 over that line's content without the line ending. The read view renders:

```text
   1#2b1c9f04|fn main() {
   2#8a30d7e1|    run();
```

An edit batch is a list of `Replace`, `Delete`, or `InsertAfter` operations tied to those anchors. `apply_edits` reads the file once, rejects empty lists and duplicate anchors, then validates every anchor against the current line content before touching any byte. A mismatch returns `StaleAnchor { expected, actual }` and writes nothing. Line numbers out of range return `LineOutOfRange`.

Only after the whole batch validates does it clone the line vector, apply operations in reverse line order so earlier splices do not shift later indices, restore CRLF or trailing-newline style, preserve the original file permissions, and write through a temporary file named with a UUIDv7 before renaming it over the target:

```rust
let temp = parent.join(format!(".fcode-edit-{}.tmp", Uuid::now_v7()));
fs::write(&temp, bytes)?;
fs::set_permissions(&temp, permissions)?;
fs::rename(&temp, path)?;
```

On Windows, `std::fs::rename` does not provide an atomic replace primitive. When the rename fails, the code removes only the temporary file and propagates the error. The original file stays untouched. Failing closed is better than risking the original on a platform whose replace semantics are weaker.

Before the dispatcher mutates a file, `CheckpointStore` writes the pre-image under `<data-dir>/checkpoints/<session>/<turn>/<call>/` with a `meta.json` and, when the file existed, `old.bin`. The path must be inside the workspace with no parent, root, or prefix components; the file cap is 16 MiB; directories get mode `0700` and checkpoint bytes `0600` on Unix. A revert restores calls in reverse write order, so `/undo` and the desktop diff review are scoped to the exact tool call that made the change and cannot touch unrelated files.

## SIGKILL in the middle of a write

Multiple sessions on one daemon can target the same repository. Git's `.git/index.lock` is advisory and fails rather than queues, and two file tools can interleave writes if nothing serializes them.

`WorkspaceLockRegistry` in `crates/fcode-daemon/src/workspace_lock.rs` keys locks by the canonical repository root discovered with `gix`, falling back to the canonical cwd for non-git workspaces. Each root combines an in-process FIFO async mutex with an OS advisory file lock (`fs2`) on a `.guard` sidecar under the daemon data directory. Mutation tools (`write_file`, `edit_file`, `delete_file`, and mutating `git` subcommands in `run_command`) hold the guard for the entire tool call.

Contention queues with a bounded 30 second wait and then returns a structured error:

```text
workspace_lock_busy: repository `<root>` is locked by another session; retry after the current mutation completes
```

The file lock is tied to an open file descriptor. On `SIGKILL`, the kernel closes the descriptor and releases the advisory lock, so a restarted daemon can acquire the root immediately instead of requiring manual lock deletion. During registry startup, `.guard` sidecars with no held advisory lock are cleaned up. The `.guard` file is never treated as held while the advisory lock is not held.

The v1.0.6 integration test `sigkill_mid_mutation_recovers_journal_and_leaves_no_stale_locks` exercises the whole chain with real processes:

1. It starts a real daemon against a temporary repository with a slow failing `pre-commit` hook and a fake model that issues a mutating git command asynchronously.
2. A second session queues on the same canonical repository lock and its write does not execute while the first holds the lock.
3. The test calls `kill()` on the daemon process, waits for the detached git hook to finish, and asserts `.git/index.lock` is gone.
4. It restarts the daemon on the same data directory, asserts `workspace-locks` is empty, asserts the queued orphan write was never replayed, and verifies both sessions recover through the journal.

That test is the part of the design I trust most. Lock recovery claims are cheap to write and easy to get wrong; killing the process in CI is the only convincing check.

## What the CI measurements say

The committed `benchmarks/results.json` records the v1.0.6 run (schema 1, generated `2026-12-23T17:46:35Z`, commit `e1b15f2`, workflow run [51396888809](https://github.com/ftooling/fcode/actions/runs/51396888809)) on GitHub-hosted Ubuntu and Windows runners. Treat the numbers as a paired same-runner snapshot, not a universal leaderboard.

Selected medians from the Ubuntu runner (`hyperfine 2.0.0`, `rustc 1.100.1`):

| Measurement | Value |
| :--- | ---: |
| `fcode --version` warm median | 1.27 ms |
| `fcode --version` cold median (5 runs, no warmup) | 1.33 ms |
| `fcode --version` peak RSS | 4.1 MiB |
| `opencode --version` warm median | 105.09 ms |
| `claude --version` warm median | 11.66 ms |
| `codex --version` warm median | 42.10 ms |
| `aider --version` warm median | 823.50 ms |
| `gemini --version` warm median | 1665.54 ms |

Internal micro-benchmarks from the same job:

| Metric | Value |
| :--- | ---: |
| Daemon idle RSS | 15,496 KiB (15.1 MiB) |
| Daemon RSS with 10 sessions | 16,456 KiB (16.1 MiB) |
| Hash read, 20k lines | 2.00 ms |
| 200 atomic LINE#HASH edits | 4.32 ms |
| Hash edit throughput | 46,269 edits/s |
| Repo search median | 38.90 ms |
| In-process MCP dispatch median | 0.42 ms |
| SQLite WAL + sqlite-vec + FTS5 RRF (`k=60`) median | 2.72 ms |

Caveats that belong with those numbers: runners are shared GitHub-hosted VMs, competitor versions change (`opencode v2.6.4`, `claude 2.1.357`, `codex-cli 0.180.0`, `gemini 0.74.1`, `aider 0.86.2` in this run), and the micro-benchmarks measure the named code paths without model inference. A cold start on a developer laptop with a cold page cache will not match a warm CI median. The Windows runner measured `fcode --version` at 30.92 ms warm; internal Windows micro-benchmarks measured 2.05 ms hash read and 30,276 edits/s. Reproduce the CLI comparison with `scripts/bench-compare.sh benchmarks/results.json` on Ubuntu or `scripts/bench-compare-windows.ps1` on Windows.

## Boundaries we keep

- One daemon is one writer. There is no multi-writer CRDT, no cross-machine sync, and no client-side offline journal.
- SQLite WAL assumes a local filesystem. A network share is not a supported journal location.
- The journal guarantees durable intent and reconciliation; it does not claim an interrupted side effect was rolled back. `indeterminate` is a real answer.
- Checkpoints are file pre-images, not git commits. They are scoped by session, turn, and tool call, and they expire with the data directory, not with your repository history.
- `LINE#HASH` is a content check at write time. It is not a lock: two sessions can still race between read and write unless the workspace mutation lock serializes them.

All of these are in the public source at [github.com/ftooling/fcode](https://github.com/ftooling/fcode). The relevant files are `crates/fcode-memory/src/store.rs`, `crates/fcode-tools/src/hash_edit.rs`, `crates/fcode-daemon/src/checkpoints.rs`, `crates/fcode-daemon/src/workspace_lock.rs`, and `crates/fcode-daemon/tests/v106.rs`.
