---
layout: post
title: OS sandboxing and black-box evals
description: "How fcode confines shell tools with Linux Landlock, macOS Seatbelt, and Windows AppContainer, and how crates/fcode-eval runs five black-box scenarios."
date: 2026-12-25
readingMinutes: 12
tags: [Security, Sandboxing, Testing, Rust]
cover: /blog/covers/os-sandboxing-and-black-box-evals.png
---

<div class="post-answer">
<p><strong>In short:</strong> fcode confines shell tools with OS primitives, Linux Landlock, macOS Seatbelt, and Windows AppContainer, all behind one fail-closed sandbox-exec helper. Its native crates/fcode-eval harness runs five black-box scenarios against real daemon and CLI binaries with CTRF JSON output, without any Python runtime.</p>
</div>

fcode is an open source coding agent with a local first Rust daemon that runs shell tools on your machine. A shell tool that can run `cargo` or `git` needs to read toolchain files and write build output. It should not be able to rewrite your SSH keys, read cloud credentials, or reach the network when the policy says offline. An allowlist of program names is not enough for that boundary. The operating system has to enforce it.

v1.0.6 confined Linux shell commands with Landlock and failed closed on macOS and Windows. v1.0.7 closes the platform gap: daemon-managed shell execution now runs through one `fcode-daemon sandbox-exec` helper that applies Linux Landlock, wraps macOS Seatbelt through `/usr/bin/sandbox-exec`, and launches Windows children in a per-workspace AppContainer. If the helper or sandbox setup fails, the command exits 126 and never runs unsandboxed.

The other half of the release is how we prove the daemon still behaves under denial and concurrency. `crates/fcode-eval` is a zero-Python native Rust black-box harness. It spawns the real daemon and CLI binaries against temporary git fixtures and a loopback OpenAI-compatible stub, then emits a CTRF-compatible JSON scorecard. Nothing imports internal `fcode-core` APIs; every assertion crosses HTTP, CLI, or disk boundaries.

<div class="post-tldr">

<p class="post-box-title">Key takeaways</p>

- **One helper, three OS mechanisms.** Linux uses Landlock `HardRequirement`, macOS uses a Seatbelt SBPL profile, and Windows uses a per-workspace AppContainer profile plus a kill-on-close Job Object.
- **Failure is never unsandboxed execution.** Missing helpers and setup errors exit 126; allowlisted tools still run project-defined build scripts inside the boundary, so adversarial code belongs in a VM or container.
- **Native evals replace script glue.** `fcode-eval` is Rust only, runs in `stub` or `live` mode, supports `--filter` and `--json`, and emits a CTRF-compatible `schema_version: 1` report.
- **Five scenarios cover the hard paths.** `multi_repo`, `policy_denied`, `active_turn_queue`, `edit_verify_undo`, and `swarm_dedup` run against real daemon and CLI processes.

</div>

<figure class="post-diagram">
<svg viewBox="0 0 860 340" role="img" aria-label="fcode daemon shell dispatcher calls sandbox-exec, which selects Linux Landlock, macOS Seatbelt, or Windows AppContainer and runs the child with workspace confinement.">
  <defs>
    <marker id="arrow-sandbox" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="10" y="118" width="190" height="104" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="105" y="148" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">fcode daemon</text>
  <text x="105" y="168" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">run_command + policy</text>
  <text x="105" y="188" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">allowlist / env scrub</text>
  <text x="105" y="206" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">fail closed on exit 126</text>

  <path d="M 200 170 H 248" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox)"></path>

  <rect x="252" y="118" width="196" height="104" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="350" y="148" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">sandbox-exec helper</text>
  <text x="350" y="170" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">selects native mechanism</text>
  <text x="350" y="190" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">canonical workspace</text>
  <text x="350" y="208" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">never falls back unsandboxed</text>

  <path d="M 448 144 H 486 V 74 H 520" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox)"></path>
  <path d="M 448 170 H 520" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox)"></path>
  <path d="M 448 196 H 486 V 266 H 520" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox)"></path>

  <rect x="524" y="40" width="326" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="687" y="68" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Linux: Landlock HardRequirement</text>
  <text x="687" y="88" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">workspace write, system roots read-only</text>

  <rect x="524" y="136" width="326" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="687" y="164" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">macOS: Seatbelt SBPL</text>
  <text x="687" y="184" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">/usr/bin/sandbox-exec -p + credential denies</text>

  <rect x="524" y="232" width="326" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="687" y="260" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Windows: per-workspace AppContainer</text>
  <text x="687" y="280" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">ACLs + capability SIDs + kill-on-close Job Object</text>
</svg>
<figcaption>The daemon never asks a tool to confine itself. It routes local shell commands through one helper whose only success path is a child running inside a native OS sandbox.</figcaption>
</figure>

## One helper, three operating system sandboxes

`crates/fcode-tools/src/sandbox.rs` defines the policy and mechanism selection. The policy is small and explicit:

```rust
pub struct SandboxPolicy {
    /// Writable workspace root.
    pub workspace: PathBuf,
    /// Read-only roots (typically language toolchains and system paths).
    pub read_only: Vec<PathBuf>,
    /// Allow outbound/inbound sockets.
    pub allow_network: bool,
}
```

`WorkspaceDispatcher::run_command` routes local shell commands through `fcode-daemon sandbox-exec <workspace> -- <program> <args>`. The helper applies Landlock on Linux, wraps Seatbelt on macOS, and launches AppContainer on Windows. Shell wrappers, absolute paths, workspace binaries, and direct interpreters stay denied by the default raw allowlist. The child environment is sanitized before the sandbox boundary is applied, removing `API_KEY`, `TOKEN`, `SECRET`, `PASSWORD`, `CREDENTIAL`, `SSH_AUTH_SOCK`, and `OPENCODE*` variables.

<div class="post-compare" tabindex="0" role="region" aria-label="Linux, macOS, and Windows sandbox matrix">

| OS | Mechanism | Filesystem isolation | Network | Helper and path | Tested caveats |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Linux | Landlock ABI V5 with `CompatLevel::HardRequirement` | Full access under the canonical workspace; read-only system roots (`/bin`, `/usr`, `/lib`, `/lib64`, `/etc`, `/sys`, `/run`, `/opt`); explicit `/dev/null`; `/proc` is not exposed; cargo and git config roots are not exposed wholesale | This Landlock ruleset does not restrict sockets; shell allowlist and environment sanitization still apply | `fcode-daemon sandbox-exec` applies Landlock to the child, never to the daemon | Landlock is irreversible for the calling process; unsupported kernels or setup failures fail closed; CI probe verifies inside-workspace writes succeed and outside writes fail |
| macOS | Seatbelt SBPL through `/usr/bin/sandbox-exec -p` | Global `file-write*` deny, then allow only the canonical workspace, `workspace/.fcode-tmp`, `/dev/null`, `/dev/zero`, `/dev/tty`, `/dev/urandom`, `/dev/random`; reads denied last for `~/.ssh`, `~/.aws`, `~/.gnupg`, fcode config stores, `.git-credentials`, `.npmrc`, `.netrc`, `.pypirc`, `.kube`, `.config/gh`, `.docker` | `(deny network*)` is emitted when `allow_network` is false | `/usr/bin/sandbox-exec` wraps the child through `fcode-daemon sandbox-exec`; profile generation stays pure Rust and rejects unsafe path quotes | Last-match-wins ordering keeps credential denies after allow rules; real escape probe runs on macOS CI; desktop PTY keeps its fixed shell command surface |
| Windows | Per-workspace AppContainer profile `fcode-ws-<workspace hash>` | Grants the AppContainer SID write ACLs for the workspace and scoped `.fcode-tmp`, read/execute for program and toolchain roots, non-inheriting traverse and read-attributes on ancestors, minimal mount-manager query access, best-effort read/write on data-less `\\.\NUL` | `internetClient` capability SID is granted only when `allow_network` is true | `fcode-winjob::appcontainer::run` behind `fcode-daemon sandbox-exec`; child launched with `PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES` inside a kill-on-close Job Object | Child keeps standard AppContainer access to its own profile storage and locations granting `ALL APPLICATION PACKAGES`; host DACL is left untouched without `WRITE_DAC`; escape test checks ordinary user temp paths outside the granted workspace |

</div>

Two boundaries belong in the same paragraph as the table. First, the desktop PTY keeps the existing Linux Landlock helper path; Windows and macOS PTY sessions still use the fixed shell command surface documented in the Security Model, while daemon-managed shell tool execution is sandboxed on all three targets. Second, the sandbox limits what the OS mechanisms actually enforce (filesystem access on Linux Landlock without socket filtering; filesystem and network reach on macOS Seatbelt and Windows AppContainer), not code intent. An allowlisted `cargo`, `pnpm`, or `git` command can still execute project-defined build scripts inside the workspace. Treat untrusted repositories as untrusted input and use a VM or container for adversarial code.

## What failed during the v1.0.7 audits

The v1.0.7 release candidate cycle (rc.2 through rc.4) had multiple adversarial audit passes plus CodeRabbit Advanced Tier review. Most of the findings were not feature gaps. They were places where a security boundary looked correct in the happy path and failed under a mode change, a symlink swap, an unusual DACL, or a transport detail.

<div class="post-warstory">

<p class="post-box-title">War story: bugs caught during v1.0.7 audits</p>

- **Preserve `SE_DACL_PROTECTED` and NULL DACLs.** The Windows confinement helper merges one ACE for the workspace AppContainer SID into existing DACLs. An early version could drop the protected-DACL control bit or pass a NULL DACL as `OldAcl` to `SetEntriesInAclW`, replacing a present NULL DACL (which grants everyone access) with an ACL containing only the AppContainer traverse grant. Host applications could lose access to parent directories. The fix reads the descriptor control bits, reapplies `SE_DACL_PROTECTED` and `SE_DACL_AUTO_INHERITED` when observed, and treats a present NULL DACL as already allowing the requested access in both the handle and ancestor grant paths.
- **No execute bit on `\\.\NUL`.** Some Windows builds omit AppContainer package SIDs from the `\Device\Null` DACL, so Git for Windows and compiler subprocesses fail with `Permission denied` when they open `NUL` or `/dev/null`. The best-effort grant adds read/write access for this workspace's SID, not `FILE_ALL_ACCESS`, and explicitly omits the `0x20` `FILE_EXECUTE`/`FILE_TRAVERSE` bit. Existing matching ACEs are reused instead of appended, and without `WRITE_DAC` the host DACL stays untouched.
- **CWE-863: gate the `ask`-mode Python approval to `ask` mode.** Interactive approval in `ask` mode allows an explicitly approved `python` or `python3` call to run inside the OS sandbox without widening the default raw shell allowlist. The bug: a session-wide `ApproveForSession` flag survived a switch to `swarm-auto`, so the engine still passed the approval flag to the dispatcher and the policy admitted unallowlisted Python in an autonomous mode. The fix exports broker approval only while the current permission mode is `ask` and enforces the current mode again at the Python exception boundary, so a mode switch during an approval wait cannot preserve the exception.
- **CWE-693: deny the remote SSH and WSL Python exception.** An approved Python call passed the local authorization check, but in SSH and WSL sessions `remote_command` executed it directly instead of routing through `sandboxed_command`, letting Python write outside the remote workspace. The fix denies the approval exception for remote sessions unless an equivalent remote sandbox exists, and stops recommending "approve Python" in errors where approval cannot authorize remote execution.
- **CWE-61: revalidate the canonical active repository.** Desktop multi-repo selection stores a canonical child repository path. Dispatch later reused that stored path without rechecking it against the session workspace. If the selected child was replaced with a symlink to a directory outside the workspace, `Policy::new` canonicalized the path to the outside directory and a later relative `read_file` could read outside the workspace. The fix canonicalizes both the selected path and the session workspace before building the policy and fails closed unless the selected path equals or is contained within the workspace, including on remote hosts.
- **Native Tauri `status: 0` `SessionBusy`.** The daemon returns a structured HTTP 409 `SessionBusy` with opt-in FIFO `enqueue: true` queueing. In the native Tauri bridge, `apiPost` unwraps the error into `DaemonApiError` without preserving the HTTP status, leaving `status: 0` even when the bridge text contains `daemon HTTP 409` and the parsed code is `SessionBusy`. The new Desktop queue recovery checked `status === 409` and therefore never fired in the installed app. The fix recognizes the structured `SessionBusy` code independently of HTTP status, preserves stop-request and queue-order invariants while retrying, and removes the crash card on rapid submits.

</div>

## Native black-box evaluation without Python

`crates/fcode-eval` is a small Rust binary that drives the real `fcode-daemon` and `fcode` CLI binaries. It creates a temporary root with separate config and data directories, starts a loopback OpenAI-compatible stub on an ephemeral port, launches the daemon against a temporary SQLite database and socket, and cleans credentials out of the stub-mode daemon environment. Each scenario gets a real git fixture repository. The harness never imports internal `fcode-core` APIs; every assertion crosses HTTP, CLI, or disk.

The command line is deliberately plain:

```text
$ cargo run -p fcode-eval -- --mode stub --json /tmp/fcode-eval-stub.json
PASS multi_repo (... ms): selected repo-04 git status/diagnostics passed; parent summary 9 repos; CLI smoke passed
PASS policy_denied (... ms): 3 policy denials classified without backend prefix; canary untouched; follow-up healthy
PASS active_turn_queue (... ms): delayed turn + queued follow-ups drained FIFO; 409 structured retryable; locks clear
PASS edit_verify_undo (... ms): read_file/edit_file/verify diff matched; /undo restored exact SHA-256 and clean git
PASS swarm_dedup (... ms): swarm reached terminal state; one healthy + one failing worker; prefixes deduplicated; locks clear
fcode-eval summary: 5 passed, 0 failed
```

`--mode stub` is deterministic and runs in CI. `--mode live` also supports an optional `live_provider` scenario when `FCODE_EVAL_LIVE_API_KEY`, `FCODE_EVAL_LIVE_BASE_URL`, and `FCODE_EVAL_LIVE_MODEL` are configured; it connects a provider, creates an `auto-edit` session, and sends one prompt bounded by `max_steps: 4` and `max_tokens: 512`. `--filter <name>` runs one scenario. `--json <path>` writes a CTRF-compatible report with `schema_version: 1`, tool name `fcode-eval`, the selected mode, a `report` object, and a `results` object containing the same summary and test rows. Each row records `name`, `status` (`passed` or `failed`), `duration`, `message`, and `trace`.

The five scenarios target the failure modes that unit tests miss:

- **`multi_repo`.** Creates nine fixture repositories, selects `repo-04` through `POST /api/v1/sessions/{id}/cwd`, and checks that git status/rev-parse and `project_diagnostics` run in that canonical child repo. A parent session must see `kind: multi-repo` and `repos: 9`; a real `fcode run --cwd ...` CLI smoke turn runs against the same daemon.
- **`policy_denied`.** Drives three denied tool calls in `swarm-auto`, asserts each completion says `tool policy denied:` and never `model backend failed:`, checks a canary file is untouched, then sends a healthy follow-up to prove the session did not wedge.
- **`active_turn_queue`.** Starts one delayed async turn, queues two `enqueue: true, async: true` follow-ups, and verifies they drain in FIFO order. A concurrent non-enqueue probe must receive HTTP 409 with `code: "SessionBusy"` and `retryable: true`; after drain, workspace locks are clear and session deletion succeeds.
- **`edit_verify_undo`.** Runs an `auto-edit` prompt that reads and edits `target.txt`, compares the edit output and git diff against the pre-image, calls `/api/v1/sessions/{id}/undo`, and verifies the restored file matches the baseline SHA-256 with a clean `git status --porcelain`.
- **`swarm_dedup`.** Starts `/api/v1/swarms` with planner, critic, and worker stub models, checks two workers spawn with distinct identities, one healthy and one failing, verifies the failing worker's backend error prefix appears exactly once across swarm events, requires a terminal `run_completed` or `run_failed` event, and checks locks clear and sessions list cleanly.

`fcode-eval --mode stub` is wired into `.github/workflows/ci.yml`, and `.github/workflows/eval-nightly.yml` runs the nightly path. That is the useful split: deterministic process-level checks gate every change; live provider checks stay opt-in and bounded so a model outage does not masquerade as a daemon regression.

## Trade-offs and residual risk

- **OS sandboxing is a boundary, not a code reviewer.** Allowlisted build tools can run project-defined build scripts inside the workspace. Seatbelt and AppContainer restrict filesystem and network reach, while the current Linux Landlock ruleset restricts filesystem access without filtering network sockets; none of them inspect intent.
- **Platform behavior differs.** Linux Landlock needs a supported ABI and is irreversible for the calling process. macOS Seatbelt reads a profile passed through `sandbox-exec`. Windows AppContainer depends on ACLs, capability SIDs, a kill-on-close Job Object, and best-effort host grants when `WRITE_DAC` is available.
- **The helper fails closed.** A missing helper or any sandbox setup failure exits 126. That is the right failure mode for a security boundary, and it also means platform bugs show up as refused commands rather than quiet unsandboxed runs.
- **Black-box evals are slower than unit tests.** Starting a real daemon, a loopback stub, and git fixtures costs seconds, not milliseconds. The payoff is that queue ordering, policy denial classification, undo bytes, and swarm error prefixes are verified across the same edges users cross.

The implementation lives in `crates/fcode-tools/src/sandbox.rs`, `crates/fcode-winjob/src/appcontainer.rs`, `crates/fcode-eval/src/main.rs`, and `docs/adr/0019-v107-os-sandbox-boundaries.md` in [github.com/ftooling/fcode](https://github.com/ftooling/fcode). The security model and reporting path are documented at <a href="https://ftooling.dev/fcode/" target="_self">ftooling.dev/fcode/</a>.
