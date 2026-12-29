---
layout: post
title: Your coding agent lives on your computer
description: "fcode is a local coding agent written in Rust. Your sessions and history stay on your disk, and prompts go only to the model provider you pick."
date: 2026-12-25
updated: 2026-12-30
readingMinutes: 3
tags: [Local-first, Rust, Architecture]
---

fcode is a local-first, open source coding agent written in Rust that runs on your own computer. Your history, settings and tools stay on your disk, and I built it that way on purpose.

<figure class="post-screenshot">
  <img src="/demo/card/desktop-sessions.webp" alt="fcode desktop app showing a session workspace and a checks matrix in the dark theme." width="720" height="450" loading="lazy" decoding="async">
  <figcaption>The desktop app. The terminal app shows the same sessions.</figcaption>
</figure>

## How does one local program run the agent?

The terminal app, the desktop app and your editor all talk to one background program. It runs the agent, edits the files and writes the history.

That history is a SQLite database on your disk. SQLite is a database that lives in a single file, with no server to set up.

<figure class="post-diagram">
<svg viewBox="0 0 340 240" role="img" aria-label="Your terminal, desktop app and editor talk to fcode on your machine. fcode sends your model requests to the provider you pick." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-arch" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="30" y="8" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="35" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Terminal, desktop, editor</text>
  <path d="M 170 52 V 80" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <rect x="30" y="84" width="280" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="109" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">fcode</text>
  <text x="170" y="129" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">history, files, tools</text>
  <path d="M 170 142 V 182" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 8 169 H 332" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4"></path>
  <text x="70" y="163" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">your machine</text>
  <rect x="30" y="186" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="213" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">The model provider you pick</text>
</svg>
</figure>

## What happens when you close the window?

The background program owns the task, not the window you typed it in. Close the desktop app and the agent can keep working.

Open it again and you find the same session. You can also pick it up in the terminal.

## Local does not mean offline

The model still has to run somewhere. If you pick a cloud provider, your prompts and the code in them go there.

You can also point fcode at a model server running on your own machine. Then the model is local too.

## You choose who gets your code

fcode reads API keys from your environment. It only sets up providers whose keys it finds there, plus local model servers.

Type `/connect` to search the provider list. If a model is not on that list, fcode stops before sending anything.

```text
/connect
```

Usage reporting is off until you turn it on. The <a href="https://ftooling.dev/fcode/providers" target="_self">provider guide</a> and the <a href="https://ftooling.dev/fcode/privacy" target="_self">privacy page</a> have the details.

## Do you need Python or Node to run fcode?

You download ready programs for Linux, macOS or Windows. You don't need Python, Node or Electron to run them.

```bash
curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash
```

On Windows, the <a href="https://ftooling.dev/fcode/getting-started" target="_self">getting started page</a> has the PowerShell command.

## Commands run behind a wall

The agent can run tools on your machine, so fcode limits what those commands can touch. Linux, macOS and Windows each use their own security features for it.

The wall is mostly about files. It is not a promise that nothing bad can happen.

## You can read all of it

fcode is free software under the AGPL licence. Every line that handles your keys and files is public.

Don't take my word for any of this. Open [the code on GitHub](https://github.com/ftooling/fcode) and check.

## What still hurts

Building fcode from source is slow, because Rust compiles everything ahead of time. You only pay that if you want to change the code.

Releases are not signed yet, so your system may warn you. The install script checks each download against a published checksum, a fingerprint of the file.

I also haven't built any cloud side. If you want your sessions on a server with teammates, fcode is the wrong tool.

If you want the file guard behind these commands, read [how fcode rejects stale line edits](/blog/one-sqlite-wal-daemon-and-anchored-edits) and [how fsecurity keeps a security scan in scope](/blog/vertical-packs-and-fail-closed-domain-tools).
