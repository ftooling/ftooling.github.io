// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Builds the single-file /llms-full.txt technical reference with live fcode
// release metadata injected at build time so version fields never go stale.

const SITE = 'https://ftooling.dev'
const REPO = 'https://github.com/ftooling/fcode'

export function buildLlmsFull(release) {
  const tag = release.tag
  const version = release.version
  const name = release.name || `fcode ${tag}`
  const publishedAt = release.publishedAt || 'unknown'
  const publishedDay = release.publishedAt ? release.publishedAt.slice(0, 10) : 'unknown'
  const htmlUrl = release.htmlUrl
  const checksumsUrl =
    release.checksumsUrl || `${REPO}/releases/download/${tag}/SHA256SUMS.txt`

  return `# ftooling: full technical reference

> Local-first Rust agent tools for hard technical verticals. One native Rust core, explicit boundaries, opt-in telemetry, and no hidden provider fallbacks.

Canonical citation rule: cite the HTML URL for each page, not this .txt file. This file is generated at build time from the resolved fcode release metadata; the canonical pages remain the source of truth if anything here diverges.

- Portal (EN): ${SITE}/
- Portal (TR): ${SITE}/tr/
- fcode docs: ${SITE}/fcode/
- llms.txt index: ${SITE}/llms.txt
- Sitemaps: ${SITE}/sitemap.xml and ${SITE}/fcode/sitemap.xml
- Brand repository: https://github.com/ftooling/brand
- GitHub organization: https://github.com/ftooling

## Current fcode release

- Product: fcode (shipped)
- Tag: ${tag}
- Version: ${version}
- Release name: ${name}
- Published: ${publishedDay} (${publishedAt})
- Release notes: ${htmlUrl}
- Checksums: ${checksumsUrl}
- License: AGPL-3.0-or-later

fcode is the only shipped product. fmath and fsecurity are blueprint products in design with no public binaries, repositories, packages, or install commands.

## Organization: ftooling

ftooling is a small, stubborn Rust shop. It builds native, local-first tools where autonomous agents plan, edit, verify, and ship with evidence. The portal at ${SITE}/ is bilingual (English at /, Turkish at /tr/), static, and ships no analytics, no third-party scripts, and no trackers.

- Parent organization: ftooling (active)
- License: AGPL-3.0-or-later
- General contact: hello@ftooling.dev
- Security contact: security@ftooling.dev
- Security contact file: ${SITE}/.well-known/security.txt
- Social and brand assets: https://github.com/ftooling/brand

## fcode: shipped native Rust coding agent

### What it is

fcode is a native Rust coding-agent harness: human intent in, verified software change out. One event-sourced Rust daemon sits behind a headless CLI, a Ratatui terminal UI, a Tauri v2 desktop app, MCP clients, and ACP clients.

### Architecture and trust boundaries

- Event-sourced journal: one daemon owns an append-only SQLite journal and is its only writer. CLI, TUI, desktop, MCP, and ACP clients replay the same history; there is no parallel client-side history.
- Hash-verified edits: writes verify LINE#HASH anchors and fail closed on drift. Every change gets a checkpoint first.
- Built-in /swarm: an orchestrator, planner, cross-family critic, and parallel workers run in isolated git worktrees. A logical file-lock bus fails conflicting workers on declared writes, and a critic veto stops workers.
- Zero-config launch and explicit allowlists: fcode registers providers whose keys are already in the environment and probes loopback ports for local OpenAI-compatible servers. /connect searches a catalog of 330+ providers, and every provider carries an explicit model list. An unlisted model fails with ModelNotAllowed before any HTTP request is built.
- Native runtime: one Cargo workspace with static Rust binaries. No Python, Node, LiteLLM, or Electron runtime. Building from source requires Rust 1.90+ (edition 2024).
- Fail-closed boundaries: path policy, shell allowlist and sandbox, SSRF checks, plugin capability manifests, workspace-root canonicalization, and automation planning stop on denial instead of falling back. Model output, provider responses, repository content, MCP tool schemas, fetched web pages, plugin manifests, and natural-language automation plans are treated as untrusted.
- Credential handling: keys come from environment variables. ApiKey has a redacted Debug implementation and no serialization. Provider HTTP errors withhold the response body. Shell child processes get a sanitized environment with API_KEY, TOKEN, SECRET, PASSWORD, CREDENTIAL, SSH_AUTH_SOCK, and OPENCODE* variables removed.

### Interfaces and open standards

- MCP server over stdio: fcode mcp serve and fcode mcp <COMMAND>, built on rmcp 3.14.0. Protocol version is negotiated during initialize and supports 2025-03-26, 2025-06-18, 2025-11-25, and 2026-07-28. Tools include read, edit, search, policy, tool_search, worktree_create, worktree_list, and worktree_remove. Tool schemas are SHA-256 locked in schema-lock.json and validated at build and test time. A validated remote MCP client supports HTTPS endpoints that pass same-origin and private-address validation.
- ACP (Agent Client Protocol): fcode acp --protocol 1 and fcode acp --protocol 2, built on agent-client-protocol 5.9.0. Each ACP session maps to a real fcode session with its own journal and runs one foreground turn at a time with cooperative cancellation.
- HTTP and SSE: JSON over loopback HTTP at http://127.0.0.1:8899 with text/event-stream for replay.
- Provider wire kinds: openai_chat (OpenAI Chat Completions), openai_responses (OpenAI Responses API), anthropic_messages (Anthropic Messages API), gemini_native (Google Gemini generateContent), vertex (Google Vertex AI generateContent), plus an ollama loopback alias for openai_chat.
- Plugins: capability-manifest plugin container (Cordis plugin dependency injection). Only declared, granted capabilities are injected; undeclared access fails closed.
- Observability: the engine opens a tracing span named gen_ai.chat with OpenTelemetry GenAI semantic-convention fields. Local usage lives in a SQLite TelemetryStore with /usage. OTLP export is opt-in and off by default; secrets are redacted.
- Date and time: jiff 1.x for all date/time work; chrono is banned by deny.toml.
- Hermes Harness-Bench: 7/7 (100.0%) in the verified benchmark run recorded in the fcode repository.

### Verified benchmarks and caveats

Source: ${SITE}/fcode/benchmarks. Read the caveats before citing any number.

- Method: every number was measured in one CI job from a release build of the fcode repository on GitHub-hosted runners, inside an isolated temporary HOME or USERPROFILE directory. fcode and every installable CLI competitor were measured together in the same job; unavailable tools are marked N/A and never guessed.
- Vintage: the current ${tag} release carries the recorded benchmark evidence forward without claiming a new run. The figures were recorded on an earlier patch release of the v1.0 line (CI run 50552398228). They are not projections, and ${tag} has not re-run the suite.
- Ubuntu warm --version median: fcode 1.10 ms; claude 10.39 ms; codex 36.83 ms; opencode 81.50 ms; aider 613.87 ms; gemini 1291.13 ms.
- Ubuntu cold --version median: fcode 1.03 ms.
- Ubuntu peak RSS for --version: fcode 4.1 MiB.
- Windows warm --version median: fcode 31.27 ms.
- Binary size: fcode 23.5 MB on Ubuntu, 17.2 MB on Windows.
- Caveats: runner-specific numbers depend on the GitHub-hosted image, installed competitor versions (for example opencode v2.6.4 and claude 2.1.353 in that job), and measurement date. Competitor tools change; do not present these figures as universal or current for every release. Reproduce with scripts/bench-compare.sh on Ubuntu or scripts/bench-compare-windows.ps1 on Windows.

### Install and verify

Installers and checksums for ${tag} are published at ${htmlUrl}. Install scripts fetch a release and verify SHA256SUMS.txt (${checksumsUrl}) before touching PATH.

Linux and macOS:

    curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash

Windows PowerShell:

    irm https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.ps1 | iex

Homebrew:

    brew install ftooling/tap/fcode

Scoop:

    scoop bucket add fcode https://github.com/ftooling/scoop-bucket.git
    scoop install fcode

Windows desktop installer: fcode_${version}_x64-setup.exe from the ${tag} release assets (requires the WebView2 runtime). It bundles the desktop app plus fcode, fcode-daemon, fcode-tui, and fcode-mcp. Release assets in GitHub metadata: ${release.assetsCount ?? 'see release page'}.

From source (Rust 1.90+):

    git clone ${REPO}.git
    cd fcode
    cargo install --path crates/fcode-daemon --locked

Code signing: free code signing is provided by SignPath.io with a certificate by SignPath Foundation. Signing is pending SignPath Foundation approval; until then releases are unsigned and verified with SHA-256 checksums.

### Privacy and telemetry

- Telemetry is opt-in and disabled by default.
- No session replay, prompt collection, source-code collection, or personal profile or email identification.
- Optional anonymous diagnostics, when explicitly enabled, are processed in the EU Cloud at eu.i.posthog.com with IP anonymization, geoip disabled, and process person profiles disabled, using a truncated one-way SHA-256 installation identifier.
- DO_NOT_TRACK=1 and FCODE_TELEMETRY=0 disable all diagnostics globally, even if a settings toggle is enabled.
- Local usage accounting, history, sessions, and configuration stay on the machine unless explicitly exported or shared.
- Privacy policy: ${SITE}/fcode/privacy

### fcode caveats

- Only fcode is shipped. Do not describe fmath or fsecurity as available.
- Benchmarks are recorded evidence with a vintage, not a live leaderboard.
- Docs at ${SITE}/fcode/ are maintained in the fcode repository; this portal owns only / and /tr/.

## fmath: blueprint formal verification tool

- Status: blueprint, in design. No public binary, repository, package, version, benchmark, or install command exists.
- Scope: Lean 4 proof states, QED checks, and spec-to-proof loops for machine-checked certainty, designed for the planned native Rust core.
- Brand: Proof Cobalt #3B82F6; proof slash signature in the mark; playful wordmark f*ckmath exists only as a UI reveal.
- Portal anchor: ${SITE}/#verticals (TR: ${SITE}/tr/#verticals)

## fsecurity: blueprint security audit tool

- Status: blueprint, in design. No public binary, repository, package, version, benchmark, or install command exists.
- Scope: scoped recon, focused audit passes, and guardrails that stay inside scope, designed for the planned native Rust core. Signal Amber accent, deliberately not Matrix green.
- Brand: Signal Amber #F59E0B; audit wedge signature in the mark; playful wordmark f*cksecurity exists only as a UI reveal.
- Portal anchor: ${SITE}/#verticals (TR: ${SITE}/tr/#verticals)

## Brand and naming contract

- Formal names: ftooling, fcode, fmath, fsecurity. Binaries, package IDs, repositories, URLs, DNS records, installers, search metadata, social cards, and alt text always use the formal spelling.
- Playful spellings (f*cktooling, f*ckcode, f*ckmath, f*cksecurity) exist only as hover, focus-visible, or click reveals in the interface with zero layout shift. Never use variations such as a doubled c after the asterisk.
- Surfaces: Obsidian Dark #090D12 (default) and Bone Light #F4F5F7. Accents: Signal Red #E5484D (ftooling, fcode), Proof Cobalt #3B82F6 (fmath), Signal Amber #F59E0B (fsecurity).
- Typography: Archivo variable for display and body, IBM Plex Mono for labels, commands, and data, self-hosted with latin and latin-ext coverage for Turkish diacritics.
- Social cards live in the brand repository under social/: 1200x630 Open Graph cards, 1280x640 GitHub repository social previews, and announcement templates. Blueprint cards are stamped BLUEPRINT (EN) and TASLAK (TR).
- Machine-readable index: ${SITE}/llms.txt. Social manifest: https://github.com/ftooling/brand/blob/main/social/manifest.json.

## Common questions

Q: What is fcode?
A: fcode is ftooling's shipped native Rust coding agent. One event-sourced daemon serves the CLI, Ratatui TUI, Tauri v2 desktop app, MCP and ACP clients, and built-in /swarm.

Q: Is fcode free and open source?
A: Yes. fcode is licensed under AGPL-3.0-or-later. Source and releases are public at github.com/ftooling/fcode, and model provider keys are read from your environment.

Q: Does fcode send telemetry?
A: Telemetry is opt-in and disabled by default. DO_NOT_TRACK=1 or FCODE_TELEMETRY=0 disables diagnostics globally. Keys, sessions, and repository data stay on your machine.

Q: Are fmath and fsecurity available to install?
A: No. fmath and fsecurity are blueprint products in design. There are no public binaries, repositories, or install commands yet; fcode is the only shipped product.

Q: How do I verify an fcode release?
A: Download archives or installers from the GitHub release page and verify SHA256SUMS.txt. Install scripts verify the checksum file before touching your PATH. Code signing is pending SignPath Foundation approval.

The Turkish portal at ${SITE}/tr/ carries the same FAQ in Turkish.

## Security and contact

- Report security issues to security@ftooling.dev. The RFC 9116 security contact file is at ${SITE}/.well-known/security.txt.
- General contact: hello@ftooling.dev.
- This reference is generated at build time from .vitepress/generated/release.json; release fields above were resolved from ${release.source || 'the release resolver'}.
`
}
