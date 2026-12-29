---
layout: post
title: The security add-on that says no
description: "fsecurity is a local add-on for fcode, a coding agent written in Rust. It refuses to test any address you did not write into its scope file."
date: 2026-12-23
updated: 2026-12-30
readingMinutes: 3
tags: [Security, Rust, Vertical packs]
---

fcode is a coding agent written in Rust, and fsecurity is its local security add-on that keeps every scan in scope. It refuses to test any address you did not write into the scope file.

## Why does a security scan need a scope file?

Ask an agent to look for security holes and it will happily follow links. Testing a system without permission can get you into real trouble.

So fsecurity starts from a file that lists what you may touch. Everything else is off limits.

<figure class="post-diagram">
<svg viewBox="0 0 340 228" role="img" aria-label="fsecurity checks each address against scope.toml. Listed addresses are allowed and everything else is denied." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-vertical" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="70" y="8" width="200" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="35" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">address</text>
  <path d="M 170 52 V 72" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical)"></path>
  <rect x="70" y="76" width="200" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="103" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">scope.toml</text>
  <path d="M 120 120 V 156" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical)"></path>
  <path d="M 220 120 V 156" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical)"></path>
  <rect x="8" y="160" width="156" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="86" y="185" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">on the list</text>
  <text x="86" y="205" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">allowed</text>
  <rect x="176" y="160" width="156" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="254" y="185" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">not on it</text>
  <text x="254" y="205" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">denied</text>
</svg>
</figure>

## How do you create the scope file?

This creates the file, here with your own machine allowed. Then you edit it to match what you have permission to test.

```text
$ fsecurity scope init --path scope.toml --mode active --loopback
wrote scope.toml
```

## A listed address passes

Your own local lab is fine (output shortened):

```text
$ fsecurity scope check --scope scope.toml http://127.0.0.1:8080/ --probe active --json
{
  "allowed": true,
  "decision": { "target": "local-lab", "resolved": ["127.0.0.1"], "probe": "active" }
}
```

## What happens to an address outside the scope?

Here is a website nobody added to the list:

```text
$ fsecurity scope check --scope scope.toml https://example.com/ --probe active --json
{
  "allowed": false,
  "error": { "code": "prefix_not_allowed", "message": "URL `https://example.com/` is outside the allowlisted URL prefixes" }
}
```

## Some addresses are never allowed

Cloud servers have an internal address that can hand out credentials. fsecurity blocks it, whatever your list says.

```text
$ fsecurity scope check --scope scope.toml http://169.254.169.254/latest/meta-data/ --probe passive --json
{
  "allowed": false,
  "error": { "code": "metadata_endpoint", "message": "metadata endpoint `169.254.169.254` is always blocked" }
}
```

## The model can't talk its way past

The check is ordinary code, not an instruction in a prompt. A persuasive answer from the model changes nothing.

You can run the same commands yourself, with no model at all. That is how you test your list before you trust it.

## The risky modes ask first

`/sec-audit` starts in plan mode. `/hack` and `/bounty` start in ask mode, where fcode asks you before acting.

## It drafts reports and never sends them

Findings go into a local record, with secrets blanked before saving. fsecurity can turn them into a report draft.

You read it and you decide what to send. Nothing is submitted automatically.

## It plugs into fcode as a pack

A vertical pack is an add-on with tools and panels for one job. This one adds commands such as `/sec-audit`, `/hack` and `/bounty`.

A pack sends plain data and fcode draws the panel itself. It can't slip its own web page into your window.

## Still early

fsecurity is a v0.1.0 preview. Ready downloads exist only for Linux x86_64, and elsewhere you build it from source.

It does not replace permission. A wrong line in your list is still your responsibility.

The code is on [GitHub](https://github.com/ftooling/fsecurity), and the <a href="https://ftooling.dev/fcode/extensions" target="_self">extensions guide</a> explains how add-ons plug in. For the boundary around the commands themselves, read [how the fcode sandbox protects your SSH keys](/blog/os-sandboxing-and-black-box-evals); for edits that can go stale while a scan runs, read [how fcode rejects stale line edits](/blog/one-sqlite-wal-daemon-and-anchored-edits).
