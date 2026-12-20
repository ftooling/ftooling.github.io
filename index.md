---
layout: home
title: ftooling
titleTemplate: native developer tooling
hero:
  name: ftooling
  text: Native developer tooling
  tagline: Fast, local-first software built in Rust with explicit boundaries, single-binary distribution, and reproducible benchmarks.
  image:
    src: /f-mark-on-dark.svg
    alt: ftooling mark
  actions:
    - theme: brand
      text: Explore fcode
      link: https://ftooling.dev/fcode/
    - theme: alt
      text: fcode v1.0.2 on GitHub
      link: https://github.com/ftooling/fcode
    - theme: alt
      text: Brand & Design System
      link: https://github.com/ftooling/brand
features:
  - title: fcode · coding-agent harness
    details: "One event-sourced Rust daemon behind a Ratatui terminal UI, Tauri v2 Desktop app, headless CLI, MCP (2026-07-28), ACP v1/v2, 330+ provider catalog, and built-in /swarm."
    link: https://ftooling.dev/fcode/
    linkText: Read fcode docs
  - title: Shared brand & tokens
    details: "A unified geometric mark family, 32-bit RGBA icons with transparent outer corners, and shared Obsidian Dark / Paper Light palette tokens."
    link: https://github.com/ftooling/brand
    linkText: View ftooling/brand
  - title: Auditable engineering
    details: "Every file mutation uses LINE#HASH anchors and checkpoints, telemetry is opt-in and scrubbed locally, and published metrics tie back to versioned JSON runs."
    link: https://ftooling.dev/fcode/standards
    linkText: Read Open Standards
  - title: Zero heavyweight runtimes
    details: "Static Rust binaries without Python, LiteLLM, or Electron dependencies. Built for Windows, Linux, and macOS."
    link: https://ftooling.dev/fcode/benchmarks
    linkText: View Benchmarks
---

## Flagship: `fcode` v1.0.2

[`fcode`](https://github.com/ftooling/fcode) installs across Linux, macOS, and Windows with verifiable `SHA256SUMS.txt` checksums:

```bash
curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash
```

```powershell
irm https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.ps1 | iex
```

## About the name

`ftooling` is the formal name that shows up in package IDs, DNS records, and enterprise allowlists. Around the office it also answers to `f*cktooling`, which is the natural reaction when a release build breaks at 2 AM. The flagship harness `fcode` carries the same split personality: crisp `fcode` on the surface, a quiet `f*ckcode` reveal when you hover the wordmark and want the tool to match your mood.

The playful spelling is optional. The binaries, repositories, installers, and docs stay plain `ftooling` and `fcode` so downloads, proxies, and search results never get in the way.

Security vulnerabilities can be reported privately to `security@ftooling.dev`. General inquiries: `hello@ftooling.dev`.
