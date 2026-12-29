---
layout: post
title: Local-first Rust coding agent architecture
description: "What makes fcode a local-first coding agent: one native Rust daemon behind CLI, TUI, desktop, MCP, and ACP, with a SQLite WAL journal and LINE#HASH edits."
date: 2026-12-25
readingMinutes: 11
tags: [Architecture, Rust, Local-first]
cover: /blog/covers/local-first-rust-coding-agent-architecture.png
---

<div class="post-answer">
<p><strong>Definition:</strong> fcode is a local-first coding agent because one native Rust daemon owns session state, the SQLite WAL journal, workspace locks, edit checkpoints, and tool execution on your machine. Model keys are read from your environment and requests go only to the provider you configure, with no Python, Node, or Electron runtime in the dependency tree.</p>
</div>

fcode is an open source coding agent built in Rust. It is local first: one native daemon on your machine owns sessions, tools, and edits, while the CLI, Ratatui TUI, Tauri v2 desktop app, MCP clients, and ACP clients stay thin surfaces over that same daemon. A coding agent sits close to your credentials, repositories, and shell, so this runtime boundary is a product decision, not an implementation detail.

<figure class="post-screenshot">
  <img src="/demo/card/desktop-sessions.webp" alt="fcode Tauri v2 desktop app showing a session workspace and checks matrix in dark theme." width="720" height="450" loading="lazy" decoding="async">
  <figcaption>The Tauri v2 desktop app is one thin client over the same local daemon. This real capture shows a session workspace and checks matrix.</figcaption>
</figure>

<div class="post-tldr">

<p class="post-box-title">Key takeaways</p>

- **Local-first means local control plane.** Sessions, events, checkpoints, notes, workspace locks, and provider keys stay on the machine; telemetry is opt-in and off by default.
- **One daemon, many protocols.** CLI, Ratatui TUI, Tauri v2 desktop, stdio MCP server (`rmcp 3.14.0`), ACP (`agent-client-protocol 5.9.0`), and loopback HTTP/SSE all replay the same event-sourced journal.
- **Safety checks sit on real write and execution edges.** `LINE#HASH` validates entire edit batches before writing, and shell tools run through Linux Landlock, macOS Seatbelt, or Windows AppContainer via one fail-closed helper.
- **Native Rust has real costs.** Longer compile times, cross-platform signing work, Windows ACL edge cases, and SHA-256 schema locks for MCP tools are part of the deal.

</div>

<figure class="post-diagram">
<svg viewBox="0 0 860 330" role="img" aria-label="fcode stack topology: CLI, Ratatui TUI, Tauri v2 Desktop, MCP, and ACP connect to one local daemon, which owns SQLite WAL, OS shell sandbox, LINE#HASH checkpoints, and Vertical Pack v2.">
  <defs>
    <marker id="arrow-arch" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="8" y="8" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="34" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">fcode CLI</text>
  <rect x="8" y="66" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="92" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Ratatui TUI</text>
  <rect x="8" y="124" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="150" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Tauri v2 Desktop</text>
  <rect x="8" y="182" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="208" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">MCP clients</text>
  <rect x="8" y="240" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="266" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">ACP clients</text>

  <path d="M 160 29 H 192 V 144 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 160 87 H 192 V 153 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 160 145 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 160 203 H 192 V 163 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 160 261 H 192 V 172 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>

  <rect x="222" y="58" width="212" height="214" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="328" y="92" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13">single daemon</text>
  <text x="328" y="116" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">agent loop + turn ownership</text>
  <text x="328" y="138" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">journal owner / sole writer</text>
  <text x="328" y="160" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">HTTP / SSE loopback + IPC</text>
  <text x="328" y="182" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">workspace lock registry</text>
  <text x="328" y="204" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">detached turns + replay</text>
  <text x="328" y="232" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">local by default</text>
  <text x="328" y="250" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">explicit provider allowlist</text>

  <path d="M 434 95 H 508" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 434 239 H 508" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 434 156 H 770 V 142" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 434 178 H 770 V 192" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>

  <rect x="512" y="52" width="164" height="86" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="594" y="82" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">SQLite WAL</text>
  <text x="594" y="102" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">events + sessions</text>
  <text x="594" y="120" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">UNIQUE(session_id, seq)</text>

  <rect x="688" y="52" width="164" height="86" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="770" y="82" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">OS shell sandbox</text>
  <text x="770" y="102" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">Landlock / Seatbelt</text>
  <text x="770" y="120" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">AppContainer</text>

  <rect x="512" y="196" width="164" height="86" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="594" y="226" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">LINE#HASH</text>
  <text x="594" y="246" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">anchor validation</text>
  <text x="594" y="264" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">pre-write checkpoints</text>

  <rect x="688" y="196" width="164" height="86" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="770" y="226" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Vertical Pack v2</text>
  <text x="770" y="246" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">declarative panels</text>
  <text x="770" y="264" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">capability subsets + MCP</text>
</svg>
<figcaption>One local daemon sits between every client surface and the four substrates it owns: the SQLite WAL journal, OS shell sandbox, LINE#HASH checkpointed edits, and Vertical Pack v2 panels.</figcaption>
</figure>

## What makes a coding agent local-first?

<div class="post-answer">
<p><strong>Answer:</strong> a coding agent is local-first when its control plane, persistent state, credentials, and tool execution live on the user's machine, and remote model calls happen only to providers the user explicitly configures. Local-first is not the same claim as offline-only.</p>
</div>

fcode keeps the control plane in a local daemon and a local SQLite database. Sessions, append-only events, per-session notes, pre-write checkpoints, workspace lock sidecars, and configuration live under the local data and config directories. Provider API keys come from environment variables. `ApiKey` has a redacted `Debug` implementation and does not serialize. Provider HTTP errors withhold the response body.

Tool execution is local too. File tools resolve paths through a canonical workspace policy. `LINE#HASH` edits fail closed on drift before touching a byte. Shell commands run through one helper that applies Linux Landlock, macOS Seatbelt, or Windows AppContainer, sanitizes the environment, and exits 126 if sandbox setup fails. Workspace mutation locks are advisory OS file locks tied to open descriptors, so a killed daemon does not leave permanent lock debris.

Model calls are explicit. fcode registers providers whose keys already exist in the environment and probes loopback ports for local OpenAI-compatible servers. `/connect` searches a catalog of 330+ providers, and every provider carries an explicit model list. An unlisted model fails with `ModelNotAllowed` before any HTTP request is built. Inference can be a remote provider you configure or a local server on loopback; local-first means the daemon, state, credentials, and execution boundary stay under your control.

Telemetry follows the same rule. It is opt-in and disabled by default. `DO_NOT_TRACK=1` or `FCODE_TELEMETRY=0` disables diagnostics globally. Local usage accounting lives in a local SQLite `TelemetryStore`; OTLP export is opt-in and off by default. The portal and blog are static and self-hosted, and they load one third-party script: Microsoft Clarity on `ftooling.dev`, skipped when the browser sends Do Not Track or Global Privacy Control.

## How does `fcode` compare to runtime-based coding agents?

<div class="post-answer">
<p><strong>Answer:</strong> fcode is a native Rust single-daemon architecture with static binaries and a shared event-sourced journal. Typical runtime-based coding agents ship a Node, Bun, or Python application or bundled runtime and keep state in the process or per-client transcripts. Individual projects vary, so verify each tool's current behavior instead of treating this table as a universal ranking.</p>
</div>

<div class="post-compare" tabindex="0" role="region" aria-label="Architectural comparison of native Rust single-daemon and typical runtime-based coding agents">

| Dimension | Native Rust single-daemon (`fcode`) | Typical Node, Bun, or Python runtime coding agents |
| :--- | :--- | :--- |
| Runtime dependency | Static Rust binaries; no Python, Node, LiteLLM, or Electron runtime in the dependency tree; Rust 1.90+ (edition 2024) to build from source | Requires the host runtime or a bundled runtime; package manager and native module availability vary by project |
| State and journal model | One daemon is the sole writer of an append-only SQLite WAL journal with `UNIQUE(session_id, seq)`; CLI, TUI, desktop, MCP, and ACP replay the same history | Often per-process or per-client transcript state; some projects use a local daemon or database, others keep separate histories per surface |
| OS shell sandbox | Daemon-managed shell commands run through one fail-closed `sandbox-exec` helper: Linux Landlock, macOS Seatbelt, Windows AppContainer | Varies widely: allowlists, optional process isolation, container wrappers, or delegated sandboxing; not guaranteed across hosts |
| Edit verification | `LINE#HASH` anchors the first 8 lowercase hex chars of SHA-256 per line; validates the whole batch before writing and stores pre-write checkpoints per tool call | Often string replacement or line patches; validation, atomic replace behavior, and undo scope vary by implementation |
| Protocol support | Stdio MCP server on `rmcp 3.14.0` with SHA-256 locked tool schemas, ACP on `agent-client-protocol 5.9.0`, loopback HTTP/SSE, built-in `/swarm` | MCP is common; ACP support is less common; transport and schema behavior vary by project |
| Domain packs | Vertical Pack v2 manifest with capability subsets, `256 KiB` bounded declarative panels, host-owned rendering, and workspace-forwarded stdio MCP bridges | Plugin or extension APIs, MCP servers, or custom tool registries; UI sandboxing and capability enforcement vary |
| Release boundary | Cross-platform stable installers for Linux, macOS, and Windows verified with SHA-256 checksums (`v1.0.7` stable Latest) | Distribution model varies: npm/pip install, standalone runtime, or vendor-managed service |
| License | AGPL-3.0-or-later | Varies: MIT, Apache-2.0, source-available, or proprietary depending on the project |

</div>

The comparison describes a common shape, not a verdict. Some runtime-based agents wrap a local service, some ship strong sandboxes, and many support MCP well. The architectural difference to inspect is where the journal lives, which process owns it, what enforces the filesystem boundary, and whether the edit tool validates content before writing.

## What are the real trade-offs of native Rust?

<div class="post-answer">
<p><strong>Answer:</strong> native Rust buys static binaries, a single writer, predictable memory behavior, and explicit failure modes. The price is slower builds, more platform-specific signing and sandbox testing work, and stricter dependency and schema control.</p>
</div>

### Compile times

A Rust workspace is slower to compile than a scripting runtime. `fcode` requires Rust 1.90+ and edition 2024, and a release build of the daemon, CLI, TUI, desktop app, MCP, and ACP surfaces is heavier than `npm install` or `pip install -e .`. That cost lands on contributors and CI. The upside is that users download static binaries and do not need a language runtime on the machine. The committed v1.0.6 benchmark snapshot recorded `fcode --version` at 1.27 ms warm median on the Ubuntu runner and idle daemon RSS at 15.1 MiB, but those are same-runner measurements with caveats, not a universal leaderboard.

### Cross-platform signing

Native desktop distribution has a signing tail. SignPath Foundation approved fcode for free open source code signing, and GitHub Actions test-signing is verified. Production Authenticode signing activates only once the SignPath HSM release certificate is issued. Until then release artifacts are unsigned and verified with `SHA256SUMS.txt`; install scripts verify the checksum file before touching `PATH`. That is honest, but it is more operational work than a web-only tool.

### Windows ACL edge cases

Windows AppContainer is not one API call. The per-workspace profile grants write ACLs for the workspace and scoped temp directory, read/execute for toolchain roots, non-inheriting traverse metadata on ancestors, minimal mount-manager query access, and best-effort read/write access to `\\.\NUL` without the `0x20` execute bit. The ACL merge must preserve `SE_DACL_PROTECTED` and NULL DACLs. Each of those details needs a real Windows CI test and a fail-closed path when `WRITE_DAC` is unavailable.

### `rmcp` schema locking

The MCP server is built on `rmcp 3.14.0`. Tool schemas are SHA-256 locked in `schema-lock.json` and validated at build and test time. A dependency or tool-schema change requires updating the lock and reviewing protocol compatibility. The negotiated MCP protocol supports `2025-03-26`, `2025-06-18`, `2025-11-25`, and `2026-07-28`. ACP is built on `agent-client-protocol 5.9.0`. Locking schemas prevents accidental tool drift; it also means upgrades are deliberate work.

### When a cloud IDE might still fit better

fcode is a local tool. A cloud IDE can be the better fit when the team wants managed remote compute, browser or thin-client access, centralized admin and billing, hosted search and indexing, zero local installation, vendor-managed model quotas, or real-time multi-user collaboration in one workspace. fcode fits engineers who want local binaries, local keys, local sessions, replayable journals, OS-level shell confinement, inspectable AGPL source, and a tool that works against local loopback providers as well as remote models.

<div class="post-warstory">

<p class="post-box-title">Trade-off war story: what the local-first promise costs in maintenance</p>

The v1.0.7 release candidate audits (rc.2 through rc.4) are the clearest example of why a local-first boundary is a maintenance commitment, not a slogan. The Windows AppContainer helper had to preserve `SE_DACL_PROTECTED` and NULL DACLs when merging one workspace ACE, and its `\\.\NUL` grant had to omit the `0x20` execute bit so Git for Windows could open `NUL` without loosening device access. The `ask`-mode Python approval path needed a second mode check so a session approval could not survive a switch to `swarm-auto` (CWE-863), and SSH/WSL sessions had to deny that exception outright because remote execution did not share the local sandbox (CWE-693). Active-repository selection needed canonical revalidation before every policy build so a symlink swap could not escape the workspace (CWE-61). On the desktop side, the native Tauri bridge turned an HTTP 409 `SessionBusy` into `status: 0`, which broke queue recovery until the structured error code was recognized independently of the status. None of those bugs show up in a happy-path demo. All of them sit on the exact boundary the architecture claims to own.

</div>

## What ships today

fcode is the cross-platform GA product with Linux, macOS, and Windows installers and checksums. The current stable release is tracked live at `/release.json` (`v1.0.7` is Latest). `fsecurity`, `fmath`, and `freverse` publish v0.1.0 Linux preview artifacts with `SHA256SUMS.txt`; `vertical-template` publishes a v0.1.0 source release with no binary assets.

The journal schema is small enough to inspect in one sitting: `sessions` plus an append-only `events` table, migrated forward through `PRAGMA user_version`. The daemon opens SQLite in WAL mode with `synchronous=NORMAL`, `foreign_keys=ON`, `wal_autocheckpoint=1000`, and a 5 second `busy_timeout`:

```rust
self.conn.busy_timeout(Duration::from_secs(5))?;
self.conn
    .query_row("PRAGMA journal_mode=WAL", [], |row| row.get(0))?;
self.conn.pragma_update(None, "synchronous", "NORMAL")?;
self.conn.pragma_update(None, "foreign_keys", "ON")?;
self.conn.pragma_update(None, "wal_autocheckpoint", 1000)?;
```

Source, installers, and checksums live at [github.com/ftooling/fcode](https://github.com/ftooling/fcode). Product boundaries, security model, benchmarks, and protocol details are in the <a href="https://ftooling.dev/fcode/" target="_self">fcode docs</a>.
