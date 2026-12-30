---
layout: post
title: Why your PowerShell command never returns
description: "A PowerShell command can hang when a child process keeps its output pipe open. fcode is a coding agent, and the fix ships with the next version."
date: 2027-01-02
updated: 2027-01-02
readingMinutes: 3
tags: [Windows, Rust, Reliability]
---

The prompt did not come back after I ran `fcode doctor | Out-Null` in PowerShell; 120 seconds later it was still waiting. fcode is the coding agent I build, and its background helper kept the output pipe open after the command had done its work.

## A tap left open keeps the pipe waiting

A pipe is a tap that somebody left open. The reader on one end waits for the last drop. It only sees the end when every writer closes its end. `Out-Null` reads the output and throws it away, but it still waits for that end, and the command waits with it. In the report, the doctor command started a daemon, a background helper, as a new child process on Windows 11 Pro with PowerShell 7. The child inherited the write end of the pipe. It kept that end open for as long as it ran. The output was thrown away, yet the pipe stayed open.

## Windows hands the child the pipe

On Windows a child process inherits every inheritable handle its parent holds. That includes the write end of the pipe PowerShell gave to the command. The daemon was not using that pipe, but the operating system still passed it on. Before the fix, the daemon was not detached from the console or the process group either. That inherited handle was enough to keep the pipe alive for the daemon's whole life.

<figure class="post-diagram">
<svg viewBox="0 0 560 250" role="img" aria-label="Before the fix, PowerShell runs fcode doctor and the daemon inherits the write end of the pipe, so the prompt waits. After the fix, the daemon writes to a log file without inheriting the pipe, so the pipe closes and the prompt returns." style="max-width:560px;margin:0 auto">
  <defs>
    <marker id="arrow-pipe-before-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
    <marker id="arrow-pipe-after-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <line x1="280" y1="16" x2="280" y2="234" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.5"></line>
  <text x="140" y="24" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="600" text-anchor="middle">Before</text>
  <rect x="64" y="40" width="152" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="140" y="63" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">PowerShell</text>
  <path d="M 140 74 V 100" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-before-en)"></path>
  <text x="126" y="93" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="end">pipe</text>
  <rect x="52" y="104" width="176" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="140" y="127" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">fcode doctor</text>
  <path d="M 140 138 V 158" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-before-en)"></path>
  <rect x="76" y="162" width="128" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="140" y="185" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">daemon</text>
  <path d="M 204 179 H 250 V 86 H 148" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" stroke-dasharray="5 4" marker-end="url(#arrow-pipe-before-en)"></path>
  <text x="176" y="152" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">keeps pipe open</text>
  <text x="140" y="228" fill="var(--ft-accent)" font-family="IBM Plex Mono, monospace" font-size="15" text-anchor="middle">prompt waits</text>
  <text x="420" y="24" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="600" text-anchor="middle">After</text>
  <rect x="344" y="40" width="152" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="420" y="63" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">PowerShell</text>
  <path d="M 420 74 V 100" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-after-en)"></path>
  <text x="434" y="93" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="13">pipe closes</text>
  <rect x="332" y="104" width="176" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="420" y="127" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">fcode doctor</text>
  <path d="M 420 138 V 158" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-after-en)"></path>
  <rect x="336" y="162" width="128" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="400" y="185" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">daemon</text>
  <path d="M 464 179 H 492" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-after-en)"></path>
  <text x="497" y="183" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="12">log file</text>
  <text x="420" y="228" fill="var(--ft-accent)" font-family="IBM Plex Mono, monospace" font-size="15" text-anchor="middle">prompt returns</text>
</svg>
</figure>

## The daemon no longer holds the pipe

The fix gives the daemon a null input and sends its output to a log file. It starts the daemon in its own process group on Linux and detached on Windows. Right before the Windows spawn, the parent clears the inheritance flag on its own three standard handles. Then the daemon cannot hold the caller's pipe, and the pipe closes when the command is done. The daemon writes its pid file only after its port and listener are bound, and a 120-second regression test checks that the prompt returns. The fix is merged and ships with the next version.

```powershell
# The command from Windows PowerShell 7 that stopped the prompt.
fcode doctor | Out-Null
```

## Check two things in your own program

- Give a background child a null input and send its output to a log file when nobody reads it.
- On Windows, clear the inheritance bit on your standard handles before you spawn, or the child can keep your pipe open.

The <a href="https://ftooling.dev/fcode/" target="_self">fcode docs</a> cover installation, and the [engineering blog](/blog/) has the other posts. The code is in [PR #134](https://github.com/ftooling/fcode/pull/134).
