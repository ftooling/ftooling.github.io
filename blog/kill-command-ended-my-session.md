---
layout: post
title: The kill command ended my session on Ubuntu
description: "On Ubuntu 24.04, fcode 1.0.5 to 1.0.9 could end other processes of the same user when a helper closed. 1.0.10 keeps the stop inside the child group."
date: 2026-12-31
updated: 2026-12-31
readingMinutes: 3
tags: [Rust, Linux, Reliability]
---

I closed a small helper server inside fcode and my whole session ended with it. fcode is the coding agent I build, and in versions 1.0.5 to 1.0.9 the old teardown asked the external kill program to stop a child group on Ubuntu 24.04, where that version read the request wrong.

## The minus sign asks for the whole group

A child process can start helpers of its own, and they share its process group. To stop the whole group, you put a minus sign in front of the child's process number. The minus sign turns the number into a request for a whole group. The old teardown ran the external `kill` program with that negative number. An MCP server is a small helper program that fcode talks to. A plugin command is another helper it starts for a task.

<div class="language-bash" role="img" aria-label="Illustration only. Do not paste or run this line: kill minus KILL with a negative child process id."><span class="lang">bash</span><pre><code># Illustration only. Do not paste or run this line.
kill -KILL -&lt;child-pid&gt;</code></pre></div>

## Ubuntu 24.04 reads the minus sign wrong

Ubuntu 24.04 ships with procps 4.0.4, and that version of kill reads the negative form wrong. The request could reach processes outside the child's group or leave the child's helpers alive. So closing one MCP helper could signal other processes of the same user. Those processes had nothing to do with fcode or the closed server. Closing one program could end another unrelated program. A browser or editor running as the same user could get the signal too.

<figure class="post-diagram">
<svg viewBox="0 0 640 260" role="img" aria-label="Before the fix, fcode calls the external kill program with a negative process id, the misread sign reaches other programs of the same user, and the session can end. After the fix, fcode calls the kernel kill system call, stops only the child group, and spares other programs." style="max-width:640px;margin:0 auto">
  <defs>
    <marker id="arrow-kill-before-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
    <marker id="arrow-kill-after-en" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <line x1="320" y1="14" x2="320" y2="246" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.5"></line>
  <text x="160" y="26" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="600" text-anchor="middle">Before</text>
  <rect x="74" y="38" width="172" height="32" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="160" y="59" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">fcode</text>
  <path d="M 160 70 V 94" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-before-en)"></path>
  <rect x="74" y="98" width="172" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="160" y="120" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">external kill</text>
  <path d="M 160 132 V 146 H 78 V 164" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-before-en)"></path>
  <path d="M 160 132 V 146 H 252 V 164" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-before-en)"></path>
  <rect x="22" y="168" width="112" height="42" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="78" y="193" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">child group</text>
  <rect x="186" y="168" width="132" height="42" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="252" y="186" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">other programs</text>
  <text x="252" y="200" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10" text-anchor="middle">same user</text>
  <text x="160" y="238" fill="var(--ft-accent)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">my session can end</text>
  <text x="480" y="26" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="600" text-anchor="middle">After</text>
  <rect x="394" y="38" width="172" height="32" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="480" y="59" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">fcode</text>
  <path d="M 480 70 V 94" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-after-en)"></path>
  <rect x="394" y="98" width="172" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="480" y="120" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">kernel kill</text>
  <path d="M 480 132 V 146 H 402 V 164" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-after-en)"></path>
  <path d="M 480 132 V 146 H 570 V 164" fill="none" stroke="var(--ft-text-2)" stroke-width="1.5" stroke-dasharray="4 4"></path>
  <rect x="346" y="168" width="112" height="42" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="402" y="186" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">child group</text>
  <text x="402" y="200" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10" text-anchor="middle">stops</text>
  <rect x="514" y="168" width="112" height="42" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="570" y="186" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">other programs</text>
  <text x="570" y="200" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10" text-anchor="middle">not touched</text>
  <text x="480" y="238" fill="var(--ft-accent)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">only the group stops</text>
</svg>
</figure>

## The fix stops only the child group

Version 1.0.10, released on 2026-12-28, stops calling the external program. MCP close and plugin teardown now use one shared helper that asks the kernel directly, stops the child's group, and refuses process 0, process 1 and numbers too large to be a process id. Callers wait for the child to exit after that group kill. A group that is already gone counts as success, and Windows paths did not change. So no process outside the closed helper's group is touched.

The new tests start a child with a grandchild, keep a process in another group alive, pass zero, one and out-of-range numbers, and check that a background helper stops writing after a timeout. One test also checks that the grandchild's output pipe closes when the group stops. One case stays open: a declared command can still wait without a limit when a background child keeps its output open.

## Check your version on Linux

If you run Linux with procps 4.0.4, check the fcode version on that machine. The affected range is 1.0.5 to 1.0.9; update to 1.0.10 or newer. The release notes keep that range to Linux with procps 4.0.4. After the update, the stop stays inside its own group.

The <a href="https://ftooling.dev/fcode/" target="_self">fcode docs</a> cover installation, and [all engineering posts](/blog/) live on the blog. The full change is in [PR #103](https://github.com/ftooling/fcode/pull/103).
