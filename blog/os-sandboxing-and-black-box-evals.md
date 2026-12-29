---
layout: post
title: Your coding agent can't read your SSH keys
description: "fcode runs your coding agent commands in a sandbox on Linux, macOS and Windows. It keeps them away from your SSH keys. Here is what it misses."
date: 2026-12-25
updated: 2026-12-30
readingMinutes: 3
tags: [Security, Sandbox, Rust]
---

fcode is a coding agent written in Rust that runs its commands in an operating system sandbox, so they cannot read your SSH keys. The same fence applies on Linux, macOS and Windows.

## What can an fcode command read?

A coding agent has to run things like `cargo` or `git`. Those need your project and the system's tools.

They don't need the key that logs you into your servers. So fcode doesn't hand it over.

<figure class="post-diagram">
<svg viewBox="0 0 340 204" role="img" aria-label="An agent command can read and write your project. It is blocked from the SSH folder. The network stays open." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-sandbox" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="70" y="8" width="200" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="35" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">agent command</text>
  <path d="M 120 52 V 92" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox)"></path>
  <path d="M 220 52 V 92" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox)"></path>
  <rect x="8" y="96" width="156" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="86" y="121" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">your project</text>
  <text x="86" y="141" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">read and write</text>
  <rect x="176" y="96" width="156" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="254" y="121" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">~/.ssh</text>
  <text x="254" y="141" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">blocked</text>
  <text x="170" y="190" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">The network stays open.</text>
</svg>
</figure>

## How does the operating system enforce the sandbox?

Asking a model nicely to stay away from a folder is not a lock. fcode starts each command through a small helper that sets the limits first.

```text
fcode-daemon sandbox-exec <workspace> -- <program> <args>
```

Linux uses Landlock, macOS uses Seatbelt, and Windows uses AppContainer. These are security features built into each system.

## A list of allowed programs is not enough

fcode also keeps a list of programs the agent may run. Shells and `python` are not on it by default.

But an allowed build tool can run scripts from your project. That is why the limit has to sit below the program, in the system.

## What happens if the sandbox fails?

Maybe your kernel is too old, or the helper is missing. The command then exits with code 126.

It never falls back to running unprotected. You see an error instead of a quiet risk.

## Your secrets are scrubbed from the environment

Commands usually inherit your environment variables, including tokens. fcode removes names containing things like `API_KEY`, `TOKEN`, `SECRET` or `PASSWORD` first.

## The file tools refuse too

The agent can also open files without running any command. Those tools only open files inside your project, and `~/.ssh` is outside it.

So the keys are guarded on both roads: the command road and the file road.

Guarding only one of them would be pointless. An agent would simply take the other.

## Something that was broken

In the desktop app you can pick one repository inside a bigger folder. Someone could later swap that repository for a link pointing outside.

The file reading tool would follow it out. I fixed this in v1.0.7 by checking the real path every time.

## What the sandbox does not do

It does not cut the network for the commands your agent runs. It also does not cover SSH or WSL sessions.

On a Mac, other files in your home folder can still be read. Credential folders like `~/.ssh` and `~/.aws` are blocked by name.

On Linux, don't open your whole home folder as the project. The keys would be inside the allowed area.

A build script in your project still runs inside the fence. For code you don't trust, use a virtual machine or container.

The <a href="https://ftooling.dev/fcode/security" target="_self">security model</a> lists every rule for all three systems. To see how those rules fit the rest of fcode, read [where fcode keeps your sessions](/blog/local-first-rust-coding-agent-architecture) and [how fsecurity keeps a security scan in scope](/blog/vertical-packs-and-fail-closed-domain-tools).
