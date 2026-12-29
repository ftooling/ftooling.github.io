---
layout: post
title: You changed line 12 before your agent did
description: "fcode, a coding agent written in Rust, tags each line it reads. A line edit based on an old tag is rejected. Whole-file writes are not checked yet."
date: 2026-12-23
updated: 2026-12-30
readingMinutes: 3
tags: [Rust, Editing, Coding agent]
---

fcode is a coding agent written in Rust that rejects stale line edits: if you changed line 12 after the agent read it, that edit cannot land. It ties every edit to the text the agent saw, not just the line number.

## How does fcode fingerprint every line?

When the agent reads a file, fcode puts a number and a short code on each line. The code is made from the text of that line.

```text
   1#72879bbc|fn main() {
   2#07babcbd|    run();
```

Change one character and the code changes. The technical name is a hash, here the first eight characters of SHA-256.

## Why is a line number alone not enough?

Numbers move. Add one line at the top of a file and everything below slides down.

An agent that only says "change line 12" would now hit the wrong line. The code catches that, because line 12 holds different text.

## How does the agent prove it read the line?

To edit a line, the agent sends back its number and code. fcode reads the file again and compares them before writing.

<figure class="post-diagram">
<svg viewBox="0 0 340 280" role="img" aria-label="The agent reads a line, you change it, the agent tries to edit it, and fcode rejects the edit without writing." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-daemon" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="30" y="8" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="35" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Agent reads line 12</text>
  <path d="M 170 52 V 72" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <rect x="30" y="76" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="103" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">You change line 12</text>
  <path d="M 170 120 V 140" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <rect x="30" y="144" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="171" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Agent tries to edit it</text>
  <path d="M 170 188 V 208" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <rect x="30" y="212" width="280" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="237" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Rejected</text>
  <text x="170" y="257" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">nothing is written</text>
</svg>
</figure>

You are not the only one who touches files. A formatter, a `git checkout` or a second session can change them too.

The check does not care who did it. It only asks whether the line still reads the same.

## Here is what a clash looks like

Say the agent read `retries = 3`. Before it wrote, you changed the line to 5.

```diff
- agent saw:      12#173e4451|    let retries = 3;
+ file has:   12#a81c1972|    let retries = 5;
```

The agent gets this back instead of overwriting you:

```text
stale anchor 12#173e4451: current line hashes to a81c1972
```

It now knows its picture is old and can read the file again.

## One bad line cancels the whole batch

An agent often changes several lines at once. fcode checks all of them first.

If one code is wrong, none of the changes land. You never get a file that is half edited.

## Changed your mind? Type /undo

A passing edit can still be a bad idea. fcode saves a copy of the file before it changes it.

```text
/undo
```

That puts the saved copy back, without needing a git commit.

## You don't have to set anything up

This is how line edits in fcode work. There is no switch to remember and no plugin to install.

The terminal app, the desktop app and editors share this tool. So the same rule covers line edits in all of them.

## What it does not catch

The agent can also write a whole file at once, and that has no such check yet. `/undo` brings your version back there too.

The check only covers the lines being edited. If you changed something the edit depends on, elsewhere, it will not notice.

It is also not a lock. That is why agents working on the same repository through fcode have to take turns.

I still think it is the cheapest guard you can give an agent. The <a href="https://ftooling.dev/fcode/memory" target="_self">session and memory docs</a> show what else fcode keeps. For the rest of the local design, read [where fcode keeps your sessions](/blog/local-first-rust-coding-agent-architecture), and for the command side read [how the fcode sandbox protects your SSH keys](/blog/os-sandboxing-and-black-box-evals).
