---
layout: post
title: The kill command ended my session
description: "fcode 1.0.5 to 1.0.9 on Linux could signal your other processes when an MCP server closed or a plugin timed out. Version 1.0.10 stops only the child's group."
date: 2026-12-31
updated: 2026-12-31
readingMinutes: 3
tags: [Rust, Linux, Reliability]
---

A teardown bug in fcode 1.0.5 to 1.0.9 on Linux could end other programs you had open. I wrote that teardown, and on Ubuntu 24.04 a closed MCP server or a plugin timeout was enough to set it off.

## Two normal actions went wrong

Close a stdio MCP server, or let a plugin command reach its timeout. On Unix, both paths asked the system to stop the child and its helpers.

A child can start helpers of its own, and those helpers belong to the same group. A process group kill takes the child's process id with a minus sign in front. The code ran the external `kill` program from procps with `-KILL` and `-<pid>` instead.

On Ubuntu 24.04, procps is version 4.0.4. That `kill` misreads the negative form. It could signal other processes running as your user, or leave children running.

<figure class="post-diagram">
<svg viewBox="0 0 340 226" role="img" aria-label="fcode sends SIGKILL only to the child's process group. Processes of the same user in other groups are not touched. Pid 0 and pid 1 are refused, and the child is reaped last." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-kill" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="110" y="8" width="120" height="40" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="33" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">fcode</text>
  <path d="M 118 48 V 82" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill)"></path>
  <text x="126" y="70" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11">SIGKILL</text>
  <path d="M 222 48 V 82" fill="none" stroke="var(--ft-text-2)" stroke-width="1.5" stroke-dasharray="4 4"></path>
  <text x="230" y="70" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11">not touched</text>
  <rect x="8" y="86" width="156" height="74" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="86" y="107" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">child group</text>
  <text x="86" y="126" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">MCP server / plugin</text>
  <text x="86" y="143" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">and its children</text>
  <rect x="176" y="86" width="156" height="74" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="254" y="107" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">other processes</text>
  <text x="254" y="126" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">same user</text>
  <text x="254" y="143" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">spared</text>
  <text x="170" y="190" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">pid 0 and pid 1 refused</text>
  <text x="170" y="212" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">child reaped last</text>
</svg>
</figure>

## What the old path ran

This is the shape of the command, with a placeholder. Do not run it.

```bash
# Illustration only. Do not paste or run this line.
kill -KILL -<child-pid>
```

The minus sign is the part that asks for a whole process group. On the affected procps version, that request reached processes outside the group.

## The fix stays inside one group

Version 1.0.10, released on 2026-12-28, stops using the external program. fcode now calls the kernel `kill` system call directly through one shared helper, `fcode-winjob::kill_process_group`.

The helper refuses pid 0 and pid 1. It also refuses numbers that do not fit a positive process id. A group that is already gone counts as success.

MCP client close and teardown both use the helper. Plugin commands do too. Plugin teardown now stops the group, starts the kill if needed, and reaps the child last. A background helper in the same group is stopped with it. Timeout teardown no longer signals a group after the child was reaped.

Windows code paths did not change.

## Tests cover the group boundary

The new tests start a child that owns a grandchild. After the group is killed, the test checks that the grandchild is gone and its output pipe closes. Another test checks that a process in a different group stays alive. A third passes pid 0, pid 1 and out-of-range values and expects a refusal. The plugin test also runs a background helper that keeps stdout open, then checks that it stops writing after the timeout.

## One case stayed open

The fix notes one case it did not change. A declared command can still wait without a limit when a background child keeps its output open.

## Check your version

If you use Linux with procps 4.0.4, check the fcode version on the affected machines. The release notes list 1.0.5 to 1.0.9 as the affected range. Update to 1.0.10 or newer.

The full change is in [PR #103](https://github.com/ftooling/fcode/pull/103). The <a href="https://ftooling.dev/fcode/" target="_self">fcode docs</a> cover installation, and [all engineering posts](/blog/) live on the blog.
