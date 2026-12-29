---
layout: post
title: Nobody read the output
description: "On Windows, fcode doctor in PowerShell could hang for 120 seconds. The daemon child held the pipe open. The fix is on main, not in a release yet."
date: 2027-01-02
updated: 2027-01-02
readingMinutes: 3
tags: [Windows, Rust, Reliability]
---

On Windows, `fcode doctor | Out-Null` did not return after 120 seconds. The person who ran it stopped the command by hand. Issue #112 describes the hang on fcode 1.0.10 (`a0f4aed`), the official `x86_64-pc-windows-msvc` archive, Windows 11 Pro and PowerShell 7. The daemon was not running before the command.

## The pipe waits for every writer

`fcode doctor` starts the daemon when none is running. In PowerShell, `Out-Null` reads the command's output through a pipe and discards it. The command does not finish until every writer has closed its end of that pipe.

Windows child processes inherit inheritable handles by default. A child that starts with the write end of the PowerShell pipe still open keeps the pipe open for as long as it lives, even when nobody reads its output.

The report points to that as the likely cause. The daemon inherited the write end of the PowerShell pipe, so `fcode doctor` waited for a daemon that was still running.

<figure class="post-diagram">
<svg viewBox="0 0 340 232" role="img" aria-label="PowerShell runs fcode doctor through Out-Null. The daemon starts with null stdin, writes stdout and stderr to daemon.log and inherits no pipe handle, so the pipe closes and the prompt returns. The daemon writes daemon.pid after it binds the HTTP port and the IPC listener." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-pipe" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="44" y="8" width="252" height="40" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="33" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">PowerShell | Out-Null</text>
  <path d="M 170 48 V 86" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe)"></path>
  <text x="178" y="70" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11">no inherited pipe</text>
  <rect x="60" y="90" width="220" height="82" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="112" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">daemon</text>
  <text x="170" y="132" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">stdin null</text>
  <text x="170" y="150" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">stdout and stderr to daemon.log</text>
  <text x="170" y="200" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">pipe closes, prompt returns</text>
  <text x="170" y="222" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">daemon.pid written after port and IPC bind</text>
</svg>
</figure>

## The daemon starts without the pipe

The fix is in `ensure_daemon`. It builds `std::process::Command` with `OsStr` paths. The child gets a null stdin, and its stdout and stderr go to `daemon.log`. On Unix it starts in its own process group. On Windows it starts with `CREATE_NO_WINDOW (0x0800_0000)` and `CREATE_NEW_PROCESS_GROUP (0x0000_0200)`.

Right before the Windows spawn, `fcode_winjob::clear_standard_handle_inheritance()` clears `HANDLE_FLAG_INHERIT` on the current process's stdin, stdout and stderr. It skips invalid or null handles and treats a stale `ERROR_INVALID_HANDLE` as already clear. Then `drop(child)` hands the daemon to the operating system.

## The pid file moves to the daemon

The same change decides who writes `daemon.pid`. The daemon writes `<folder of --db>/daemon.pid` only after it binds the HTTP port and the IPC listener. The CLI and the desktop app no longer write that file, so when two daemons start together, the one that loses the port cannot replace the running daemon's pid.

Desktop update shutdown also checks more before it stops a process. It verifies that the pid belongs to `fcode-daemon.exe` and that the normalized `--db` path matches. The database path is passed through the environment.

## A 120-second regression test

`crates/fcode-daemon/tests/cli_daemon_pipes.rs` adds a regression test with a 120-second `START_DEADLINE`. It covers pid cleanup, a second daemon on the same port exiting without replacing the pid, non-null stdin checked against `/dev/null` on Linux, and the `FCODE_IPC_SOCKET` override.

## What ships and when

```powershell
# Reported command in Windows PowerShell 7.
fcode doctor | Out-Null
```

[PR #134](https://github.com/ftooling/fcode/pull/134) merged on 2026-12-29 as commit `b96ca8bc49746c7f181002cb270fc36df10d9e5f`. The changelog lists it under Unreleased, so it ships with the next version and is not in a release yet. Until then, if `fcode doctor` hangs on Windows, the report explains what is holding the pipe.

The report is [issue #112](https://github.com/ftooling/fcode/issues/112). The <a href="https://ftooling.dev/fcode/" target="_self">fcode docs</a> cover installation, and the [engineering blog](/blog/) has the other posts.
