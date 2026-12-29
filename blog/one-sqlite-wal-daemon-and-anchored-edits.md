---
layout: post
title: One SQLite WAL daemon and anchored edits
description: "Why fcode routes the CLI, TUI, desktop, MCP, and ACP through one single-writer SQLite WAL daemon, and how LINE#HASH edits fail closed on stale anchors."
date: 2026-12-23
updated: 2026-12-25
readingMinutes: 11
tags: [Rust, SQLite, Architecture]
cover: /blog/covers/one-sqlite-wal-daemon-and-anchored-edits.png
---

fcode is an open source coding agent with a local first runtime written in Rust. In fcode, the CLI, Ratatui TUI, Tauri v2 desktop app, MCP clients, and ACP clients all talk to one local daemon. Most coding agents start as one chat loop and later grow a second client, leaving the terminal and editor with separate transcripts. A crash can then leave two session histories that disagree about which file edit actually happened.

<figure class="post-screenshot">
  <img src="/demo/card/tui-welcome.webp" alt="fcode Ratatui terminal welcome screen showing a local session prompt." width="900" height="540" loading="lazy" decoding="async">
  <figcaption>The Ratatui TUI is another thin client. This real capture shows the terminal surface connected to the same local fcode daemon model.</figcaption>
</figure>

fcode pays for the stricter design up front. One local daemon owns the session journal and the agent loop. The CLI, Ratatui TUI, Tauri v2 desktop app, MCP clients, and ACP clients are all clients of that daemon. They read the same append-only SQLite journal over loopback HTTP, Unix IPC, or stdio. There is no second history in the TUI process and no client-side state machine that can observe half a tool call.

<div class="post-tldr">

<p class="post-box-title">Key takeaways</p>

- **One writer, one history.** The daemon is the only process that opens `fcode.sqlite3`; every surface replays the journal through daemon APIs.
- **Edits validate before they write.** `LINE#HASH` anchors are checked against current file bytes for the whole batch, so a stale line number returns `StaleAnchor` and writes nothing.
- **Checkpoints are per tool call.** `/undo` restores the pre-image for a specific session, turn, and call instead of reaching into unrelated files.
- **Locks survive `SIGKILL`.** Workspace mutation locks combine an in-process FIFO mutex with an OS advisory file lock tied to a file descriptor, so a killed daemon does not leave permanent lock debris.

</div>

<figure class="post-diagram">
<svg viewBox="0 0 860 260" role="img" aria-label="Five fcode surfaces connect to one SQLite WAL daemon, which writes through LINE#HASH validation and pre-write checkpoints.">
  <defs>
    <marker id="arrow-daemon" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="8" y="8" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="33" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">CLI</text>
  <rect x="8" y="58" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="83" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Ratatui TUI</text>
  <rect x="8" y="108" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="133" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Tauri v2 Desktop</text>
  <rect x="8" y="158" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="183" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">MCP clients</text>
  <rect x="8" y="208" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="233" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">ACP clients</text>

  <path d="M 152 28 H 190 V 118 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <path d="M 152 78 H 190 V 122 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <path d="M 152 128 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <path d="M 152 178 H 190 V 134 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <path d="M 152 228 H 190 V 138 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>

  <rect x="232" y="58" width="220" height="150" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="342" y="92" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13">SQLite WAL daemon</text>
  <text x="342" y="114" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">single writer</text>
  <text x="342" y="134" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">events + sessions projection</text>
  <text x="342" y="152" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">UNIQUE(session_id, seq)</text>
  <text x="342" y="176" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">loopback HTTP / IPC / stdio</text>

  <path d="M 452 108 H 516" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <path d="M 452 162 H 516" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>

  <rect x="520" y="74" width="328" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="684" y="102" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">LINE#HASH batch validation</text>
  <text x="684" y="122" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">line#first8 / validate all anchors first</text>

  <rect x="520" y="156" width="328" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="684" y="184" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Pre-write checkpoints + lock</text>
  <text x="684" y="204" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">old.bin / meta.json / workspace guard</text>
</svg>
<figcaption>Five surfaces, one journal, and two write-time gates: anchor validation before mutation, then checkpoints and canonical workspace locking around it.</figcaption>
</figure>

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

The core schema stays small on purpose. Migration 1 creates a `sessions` projection table and an append-only `events` table with a hard uniqueness constraint:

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

Each session has a strictly increasing `seq` starting at 1. Every transition appends events and updates the `sessions` projection in one SQLite transaction (`append_events_and_summary` and `append_event_and_summary`). A constraint violation returns `EventConflict` and nothing commits. A crash cannot leave a committed turn event beside an idle projection. Schemas march forward through `PRAGMA user_version`; v1.0.6 ships migration 5 for per-session notes, cascade-deleted with the session.

Clients never open the database. They call the daemon. The TUI is a Ratatui client that speaks HTTP and SSE to the daemon. The desktop app goes through a narrow Tauri command allowlist that only forwards loopback `/api/v1` paths. Replay looks the same on every surface because replay is the journal.

The trade-off is explicit: one daemon is one coordination point. The project accepts that because the alternative is distributed state between a terminal, a webview, and an editor plugin, which is harder to reason about than one writer. The daemon binds loopback by default. Non-loopback binds require both `FCODE_ALLOW_REMOTE_API=1` and a bearer token, and the API is not token-authenticated on loopback. The model is one trusted user on one machine.

## Turns survive the caller, not the other way around

Up to v1.0.5, a prompt submitted over HTTP was tied to the request future in practice. Closing the desktop window could drop the caller while the host daemon kept running. v1.0.6 changed turn ownership (`docs/adr/0018-detached-turns-and-workspace-mutation-locks.md`):

- `POST /api/v1/sessions/{id}/prompt` reserves the foreground turn slot synchronously, then spawns a daemon-owned Tokio task.
- HTTP callers wait on a watch channel. Dropping the HTTP future drops only the waiter.
- Callers can pass `async: true`, receive a `turnId`, poll `GET /api/v1/sessions/{id}/turn`, and replay events through the subscribe-first SSE stream.
- Terminal transitions are claimed under the same lock as `end_session`, so `SessionEnded` is always the last event.

Every tool call gets a write-ahead journal claim before dispatch. After a crash, startup recovery closes unmatched claims with `ToolCallCompleted { ok: false }` or marks the outcome `indeterminate`. It never re-executes an orphaned side effect. A filesystem write may or may not have completed before the process died; the journal says so instead of pretending a rollback happened.

## LINE#HASH edits fail closed on stale anchors

Text edits are where agents corrupt work most often. A model reads lines 10 through 20, something else changes line 12, and a later write applies old line numbers to a file that moved.

`fcode-tools/src/hash_edit.rs` addresses every line as `line#hash`, where the hash is the first eight lowercase hex characters of SHA-256 over that line's content without the line ending. The read view renders:

```text
   1#72879bbc|fn main() {
   2#07babcbd|    run();
```

An edit batch is a list of `Replace`, `Delete`, or `InsertAfter` operations tied to those anchors. `apply_edits` reads the file once, rejects empty lists and duplicate anchors, then validates every anchor against the current line content before touching any byte. A mismatch returns `StaleAnchor { expected, actual }` and writes nothing. Line numbers out of range return `LineOutOfRange`.

Here is the failure path a model sees when another writer moved the line between read and edit:

```diff
- read view:      12#173e4451|    let retries = 3;
+ current file:   12#a81c1972|    let retries = 5;

  edit request:   Replace { anchor: 12#173e4451, text: "    let retries = 8;" }
  result:         StaleAnchor { expected: "173e4451", actual: "a81c1972" }
  write status:   0 bytes changed
```

Only after the whole batch validates does it clone the line vector, apply operations in reverse line order so earlier splices do not shift later indices, restore CRLF or trailing-newline style, preserve the original file permissions, and write through a temporary file named with a UUIDv7 before renaming it over the target:

```rust
let temp = parent.join(format!(".fcode-edit-{}.tmp", Uuid::now_v7()));
fs::write(&temp, bytes)?;
fs::set_permissions(&temp, permissions)?;
fs::rename(&temp, path)?;
```

On Windows, `std::fs::rename` does not provide an atomic replace primitive. When the rename fails, the code removes only the temporary file and propagates the error. The original file stays untouched. Failing closed is better than risking the original on a platform whose replace semantics are weaker.

Before the dispatcher mutates a file, `CheckpointStore` writes the pre-image under `<data-dir>/checkpoints/<session>/<turn>/<call>/` with a `meta.json` and, when the file existed, `old.bin`. The path must be inside the workspace with no parent, root, or prefix components; the file cap is 16 MiB; directories get mode `0700` and checkpoint bytes `0600` on Unix. A revert restores calls in reverse write order, so `/undo` and the desktop diff review are scoped to the exact tool call that made the change and cannot touch unrelated files.

<div class="post-warstory">

<p class="post-box-title">War story: SIGKILL mid-write and the rejected dual-history designs</p>

Multiple sessions on one daemon can target the same repository. Git's `.git/index.lock` is advisory and fails rather than queues, and two file tools can interleave writes if nothing serializes them. `WorkspaceLockRegistry` in `crates/fcode-daemon/src/workspace_lock.rs` keys locks by the canonical repository root discovered with `gix`, falling back to the canonical cwd for non-git workspaces. Each root combines an in-process FIFO async mutex with an OS advisory file lock (`fs2`) on a `.guard` sidecar under the daemon data directory. Mutation tools hold the guard for the entire tool call, queue with a bounded 30 second wait, and then return a structured `workspace_lock_busy` error.

The file lock is tied to an open file descriptor. On `SIGKILL`, the kernel closes the descriptor and releases the advisory lock, so a restarted daemon can acquire the root immediately instead of requiring manual lock deletion. During registry startup, `.guard` sidecars with no held advisory lock are cleaned up. The v1.0.6 integration test `sigkill_mid_mutation_recovers_journal_and_leaves_no_stale_locks` exercises the whole chain with real processes: it starts a daemon against a temporary repository with a slow failing `pre-commit` hook, queues a second session on the same canonical lock, kills the daemon process, waits for the detached git hook, then restarts on the same data directory and asserts `.git/index.lock` is gone, `workspace-locks` is empty, the orphan write never replayed, and both sessions recover through the journal.

The rejected alternatives are part of the design too. We did not keep a second transcript in the TUI or desktop process, because two histories disagree after a crash and there is no neutral tie-breaker. We did not build a multi-writer CRDT or cross-machine sync layer, because the product boundary is one trusted user on one local filesystem. We also did not treat an interrupted side effect as rolled back. Startup recovery records `indeterminate` and refuses to re-execute the orphaned call. That answer is less comforting than a fake rollback, and it is true.

</div>

## What the CI measurements say

The committed `benchmarks/results.json` records the v1.0.6 run (schema 1, generated `2026-12-23T17:46:35Z`, commit `e1b15f2`, workflow run [51396888809](https://github.com/ftooling/fcode/actions/runs/51396888809)) on GitHub-hosted Ubuntu and Windows runners. Treat the numbers as a paired same-runner snapshot, not a universal leaderboard.

<div class="post-compare" tabindex="0" role="region" aria-label="Measured fcode v1.0.6 benchmark results">

| Measurement | Value | Context |
| :--- | ---: | :--- |
| `fcode --version` warm median | 1.27 ms | Ubuntu runner, hyperfine 2.0.0, rustc 1.100.1 |
| `fcode --version` cold median | 1.33 ms | 5 runs, no warmup |
| `fcode --version` peak RSS | 4.1 MiB | Ubuntu runner |
| `fcode --version` warm median | 30.92 ms | Windows runner |
| Daemon idle RSS | 15,496 KiB (15.1 MiB) | Internal micro-benchmark |
| Daemon RSS with 10 sessions | 16,456 KiB (16.1 MiB) | Internal micro-benchmark |
| Hash read, 20k lines | 2.00 ms | Ubuntu internal micro-benchmark |
| 200 atomic LINE#HASH edits | 4.32 ms (46,269 edits/s) | Ubuntu internal micro-benchmark |
| Windows hash read / edit throughput | 2.05 ms / 30,276 edits/s | Windows internal micro-benchmark |
| Repo search median | 38.90 ms | Ubuntu internal micro-benchmark |
| In-process MCP dispatch median | 0.42 ms | Ubuntu internal micro-benchmark |
| SQLite WAL + sqlite-vec + FTS5 RRF (`k=60`) | 2.72 ms | Ubuntu internal micro-benchmark |
| CLI peers, warm `--version` median | opencode 105.09 ms; claude 11.66 ms; codex 42.10 ms; aider 823.50 ms; gemini 1665.54 ms | Same CI job, Ubuntu |

</div>

Caveats that belong with those numbers: runners are shared GitHub-hosted VMs, competitor versions change (`opencode v2.6.4`, `claude 2.1.357`, `codex-cli 0.180.0`, `gemini 0.74.1`, `aider 0.86.2` in this run), and the micro-benchmarks measure the named code paths without model inference. A cold start on a developer laptop with a cold page cache will not match a warm CI median. Reproduce the CLI comparison with `scripts/bench-compare.sh benchmarks/results.json` on Ubuntu or `scripts/bench-compare-windows.ps1` on Windows.

## Boundaries we keep

- One daemon is one writer. There is no multi-writer CRDT, no cross-machine sync, and no client-side offline journal.
- SQLite WAL assumes a local filesystem. A network share is not a supported journal location.
- The journal guarantees durable intent and reconciliation. It does not claim an interrupted side effect was rolled back. `indeterminate` is a real answer.
- Checkpoints are file pre-images, not git commits. They are scoped by session, turn, and tool call, and they expire with the data directory, not with your repository history.
- `LINE#HASH` is a content check at write time. It is not a lock: two sessions can still race between read and write unless the workspace mutation lock serializes them.

All of this is in the public source at [github.com/ftooling/fcode](https://github.com/ftooling/fcode). The relevant files are `crates/fcode-memory/src/store.rs`, `crates/fcode-tools/src/hash_edit.rs`, `crates/fcode-daemon/src/checkpoints.rs`, `crates/fcode-daemon/src/workspace_lock.rs`, and `crates/fcode-daemon/tests/v106.rs`. For the full command surface, product boundaries, and install steps, read the <a href="https://ftooling.dev/fcode/" target="_self">fcode docs</a>.
