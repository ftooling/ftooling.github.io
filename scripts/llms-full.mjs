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
  const isPrerelease = Boolean(release.prerelease) || /-/.test(tag)
  const channelLine = isPrerelease
    ? 'prerelease (does not replace Latest)'
    : 'latest stable (non-prerelease)'
  const htmlUrl = release.htmlUrl
  const checksumsUrl =
    release.checksumsUrl || `${REPO}/releases/download/${tag}/SHA256SUMS.txt`

  return `# ftooling: full technical reference

> Local-first Rust agent tools for hard technical verticals. One native Rust core, explicit boundaries, opt-in telemetry, and no hidden provider fallbacks.

Canonical citation rule: cite the HTML URL for each page, not this .txt file. This file is generated at build time from the resolved fcode release metadata; the canonical pages remain the source of truth if anything here diverges.

- Portal (EN): ${SITE}/
- Portal (TR): ${SITE}/tr/
- Engineering blog (EN): ${SITE}/blog/
- Engineering blog (TR): ${SITE}/tr/blog/
- Blog RSS (EN): ${SITE}/blog/rss.xml
- Blog RSS (TR): ${SITE}/tr/blog/rss.xml
- fcode docs (EN): ${SITE}/fcode/
- fcode docs (TR): ${SITE}/fcode/tr/
- fcode benchmarks: ${SITE}/fcode/benchmarks (TR: ${SITE}/fcode/tr/benchmarks)
- fcode security: ${SITE}/fcode/security
- fcode standards: ${SITE}/fcode/standards (TR: ${SITE}/fcode/tr/standards)
- fsecurity product page: ${SITE}/fsecurity/ (TR: ${SITE}/tr/fsecurity/)
- fmath product page: ${SITE}/fmath/ (TR: ${SITE}/tr/fmath/)
- freverse product page: ${SITE}/freverse/ (TR: ${SITE}/tr/freverse/)
- vertical-template product page: ${SITE}/vertical-template/ (TR: ${SITE}/tr/vertical-template/)
- llms.txt index: ${SITE}/llms.txt
- Sitemaps: ${SITE}/sitemap.xml and ${SITE}/fcode/sitemap.xml
- Brand repository: https://github.com/ftooling/brand
- Web system contract: https://github.com/ftooling/brand/blob/main/docs/WEB_SYSTEM.md
- GitHub organization: https://github.com/ftooling

## Current fcode release

- Product: fcode (shipped)
- Tag: ${tag}
- Version: ${version}
- Release name: ${name}
- Published: ${publishedDay} (${publishedAt})
- Channel: ${channelLine}
- Release notes: ${htmlUrl}
- Checksums: ${checksumsUrl}
- License: AGPL-3.0-or-later

fcode is the only cross-platform GA product, with Linux, macOS, and Windows installers and checksums. fsecurity, fmath, and freverse publish Linux v0.1.0 preview release artifacts with SHA256SUMS.txt; other platforms build from source with Rust 1.90+. vertical-template publishes a v0.1.0 source release with no binary assets. freverse v0.1.0 is static-only and fail-closed: artifacts are parsed as bytes and never executed, debugged, or emulated.

## Organization: ftooling

ftooling is a small, stubborn Rust shop. It builds native, local-first tools where autonomous agents plan, edit, verify, and ship with evidence. The portal at ${SITE}/ is bilingual (English at /, Turkish at /tr/) and static. It loads the approved Microsoft Clarity project (zyxkvr3xge) on the production host (ftooling.dev) only and only when Do Not Track and Global Privacy Control are not enabled; it loads no other third-party scripts. The engineering blog is bilingual too: English at ${SITE}/blog/ and Turkish at ${SITE}/tr/blog/, with a bidirectional EN/TR switcher and a shared locale preference key (ftooling-locale). Product links from Turkish pages point at ${SITE}/fcode/tr/ and English pages point at ${SITE}/fcode/.

- Parent organization: ftooling (active)
- License: AGPL-3.0-or-later
- General contact: hello@ftooling.dev
- Security contact: security@ftooling.dev
- Security contact file: ${SITE}/.well-known/security.txt
- Social and brand assets: https://github.com/ftooling/brand

## fcode: shipped native Rust coding agent

### What it is

fcode is a native Rust coding-agent harness: human intent in, verified software change out. One event-sourced Rust daemon sits behind a headless CLI, a Ratatui terminal UI, a Tauri v2 desktop app, MCP clients, and ACP clients.

### v1.0.6 highlights

- Vertical Pack manifest v2: [vertical], [[modes]], and [[ui_panels]] with strict allowlists, bounded declarative panels (256 KiB cap, 15 second timeout), host-escaped rendering in Desktop and TUI, validated #RRGGBB accent tokens, and GET /api/v1/verticals plus panel endpoints.
- Per-session vertical and mode activation with validated system prompt injection, declared MCP bridge attachment, permission profiles capped by the session runtime_mode, and vertical slash commands in Desktop, TUI, and the API.
- Native per-session notes in SQLite migration v5 (session_notes), CLI fcode notes list|add|delete|export, TUI /note and /notes, Desktop inspector Notes pane, and transcript export.
- Detached daemon turns: prompts run in daemon-owned background tasks with optional async acknowledgement, turn status endpoint, and journal/SSE replay after client disconnect.
- Workspace-wide canonical repository mutation locks keyed by git worktree root with bounded queued wait, structured workspace_lock_busy errors, cross-process advisory file locks, and crash-safe cleanup after SIGKILL.
- MCP bridge session cwd: McpServerConfig.cwd validates an existing canonical directory, rejects NUL/control characters, rejects fcode config and data directories, and StdioTransport spawns children with current_dir set to the canonical session workspace.
- Windows Job Object (KILL_ON_JOB_CLOSE) assignment for external MCP and plugin child process trees.

### v1.0.7 highlights

- OS shell sandboxing: daemon-managed shell tools route through fcode-daemon sandbox-exec. Linux applies Landlock HardRequirement, macOS builds a Seatbelt SBPL profile through /usr/bin/sandbox-exec, and Windows launches a per-workspace AppContainer profile inside a kill-on-close Job Object. Helper or setup failure exits 126 and never runs unsandboxed.
- Native black-box evals: crates/fcode-eval is a zero-Python Rust harness that drives real daemon and CLI binaries against temporary git fixtures and a loopback OpenAI-compatible stub. It runs multi_repo, policy_denied, active_turn_queue, edit_verify_undo, and swarm_dedup, supports --mode stub|live, --filter, and --json, and writes a CTRF-compatible schema_version 1 report.
- Policy and queue classification: structured ToolPolicyDenied and SessionBusy error codes; HTTP 409 SessionBusy supports opt-in FIFO enqueueing; approved python/python3 runs through the OS sandbox only in local ask mode; SSH/WSL Python approval is denied; canonical active-repo selection is revalidated against the session workspace before policy construction.

### Architecture and trust boundaries

- Event-sourced journal: one daemon owns an append-only SQLite journal and is its only writer. CLI, TUI, desktop, MCP, and ACP clients replay the same history; there is no parallel client-side history. SQLite runs in WAL mode with synchronous=NORMAL, foreign_keys=ON, wal_autocheckpoint=1000, busy_timeout=5s, and mutable user_version migrations.
- Hash-verified edits: writes verify LINE#HASH anchors (first 8 lowercase hex chars of SHA-256 over the line content) and fail closed on drift. Every change gets a pre-write checkpoint first.
- Built-in /swarm: an orchestrator, planner, cross-family critic, and parallel workers run as real engine sessions. A logical file-lock bus fails conflicting workers on declared writes, and a critic veto stops workers before spawn.
- Zero-config launch and explicit allowlists: fcode registers providers whose keys are already in the environment and probes loopback ports for local OpenAI-compatible servers. /connect searches a catalog of 330+ providers, and every provider carries an explicit model list. An unlisted model fails with ModelNotAllowed before any HTTP request is built.
- Native runtime: one Cargo workspace with static Rust binaries. No Python, Node, LiteLLM, or Electron runtime. Building from source requires Rust 1.90+ (edition 2024).
- OS shell sandbox: Linux Landlock HardRequirement, macOS Seatbelt SBPL, and Windows per-workspace AppContainer with ACL grants and a kill-on-close Job Object. Workspace writes are confined, system toolchains are read-only, sensitive credential paths are denied on macOS, and missing sandbox setup fails closed on all platforms.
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

- Method: every number was measured in one CI job from a release build of the fcode repository on GitHub-hosted Ubuntu and Windows runners, inside an isolated temporary HOME or USERPROFILE directory. fcode and every installable CLI competitor were measured together in the same job; unavailable tools are marked N/A and never guessed.
- Vintage: the figures were recorded for v1.0.6 (commit e1b15f2, CI run 51396888809, 2026-12-23T17:46:35Z, schema 1) in https://github.com/ftooling/fcode/actions/runs/51396888809. They are paired same-runner measurements, not projections or a universal leaderboard.
- Ubuntu warm --version median: fcode 1.27 ms; claude 11.66 ms; codex 42.10 ms; opencode 105.09 ms; aider 823.50 ms; gemini 1665.54 ms.
- Ubuntu cold --version median: fcode 1.33 ms.
- Ubuntu peak RSS for --version: fcode 4.1 MiB.
- Windows warm --version median: fcode 30.92 ms.
- Binary size: fcode 26.6 MB on Ubuntu, 19.8 MB on Windows.
- Internal Ubuntu metrics: daemon idle RSS 15.1 MiB, 10 sessions 16.1 MiB; hash read 20k lines 2.00 ms; 200 atomic LINE#HASH edits 4.32 ms (46,269 edits/s); repo search median 38.90 ms; in-process MCP dispatch median 0.42 ms; SQLite WAL + sqlite-vec + FTS5 RRF (k=60) median 2.72 ms.
- Internal Windows metrics: hash read 2.05 ms; 200 atomic LINE#HASH edits 6.61 ms (30,276 edits/s); repo search median 1.75 ms.
- Caveats: runner-specific numbers depend on the GitHub-hosted image, installed competitor versions (for example opencode v2.6.4, claude 2.1.357, codex-cli 0.180.0, gemini 0.74.1, aider 0.86.2 in this run), and measurement date. Competitor tools change; do not present these figures as universal or current for every release. Reproduce with scripts/bench-compare.sh benchmarks/results.json on Ubuntu or scripts/bench-compare-windows.ps1 on Windows.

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

Code signing: SignPath Foundation has approved fcode for free code signing through SignPath.io. Test-signing CI (.github/workflows/signpath-test.yml, workflow_dispatch only) is verified with a self-signed test certificate. Production Authenticode signing activates once the SignPath HSM release certificate is issued and SIGNPATH_RELEASE_ENABLED is enabled. Until then ${tag} release artifacts are unsigned and verified with SHA-256 checksums (SHA256SUMS.txt).

### Privacy and telemetry

- Telemetry is opt-in and disabled by default.
- No session replay, prompt collection, source-code collection, or personal profile or email identification.
- Optional anonymous diagnostics, when explicitly enabled, are processed in the EU Cloud at eu.i.posthog.com with IP anonymization, geoip disabled, and process person profiles disabled, using a truncated one-way SHA-256 installation identifier.
- DO_NOT_TRACK=1 and FCODE_TELEMETRY=0 disable all diagnostics globally, even if a settings toggle is enabled.
- Local usage accounting, history, sessions, and configuration stay on the machine unless explicitly exported or shared.
- Privacy policy: ${SITE}/fcode/privacy

### fcode caveats

- Only fcode has cross-platform GA installers. fsecurity, fmath, and freverse publish Linux v0.1.0 preview release artifacts with SHA256SUMS.txt; vertical-template publishes a v0.1.0 source release with no binary assets.
- Benchmarks are recorded evidence with a vintage, not a live leaderboard.
- Docs at ${SITE}/fcode/ (TR: ${SITE}/fcode/tr/) are maintained in the fcode repository; this portal owns /, /tr/, /blog/, and /tr/blog/.

## fsecurity: v0.1.0 Linux preview release

- Status: public repository at https://github.com/ftooling/fsecurity, AGPL-3.0-or-later. The v0.1.0 GitHub release at https://github.com/ftooling/fsecurity/releases/tag/v0.1.0 ships fsecurity-v0.1.0-x86_64-unknown-linux-gnu.tar.gz and SHA256SUMS.txt (Linux x86_64 preview binaries and plugin pack). Other platforms build from source with Rust 1.90+; no macOS or Windows artifacts are published.
- Scope: fail-closed Scope Guard with strict scope.toml allow/deny lists, DNS-pinned SSRF checks, always-blocked metadata and link-local addresses, explicit loopback/private flags plus CIDRs, per-target RPS limit, request budget, and time windows.
- Evidence ledger: deterministic dedup key sha256(module|asset|location|title), proof hashes, redaction before storage, SQLite plus append-only evidence.jsonl, deterministic Markdown, SARIF 2.1.0, and HackerOne-style draft exports. Reports are drafts for human review and are never submitted automatically.
- Interfaces: fsecurity CLI, 10 schema-locked MCP tools, four declarative panels (scope_guard_status, findings_table, attack_surface, report_actions), and an fcode Vertical Pack v2 manifest with /sec-audit (plan), /hack (ask), and /bounty (ask) modes.
- Brand: Signal Amber #F59E0B (dark ink #FBB43B, light ink #B45309); audit wedge signature in the mark; playful wordmark f*cksecurity exists only as a UI reveal.
- Product page: ${SITE}/fsecurity/ (TR: ${SITE}/tr/fsecurity/)
- Add-on overview: ${SITE}/#addons (TR: ${SITE}/tr/#addons)

## fmath: v0.1.0 Linux preview release

- Status: public repository at https://github.com/ftooling/fmath, AGPL-3.0-or-later. The v0.1.0 GitHub release at https://github.com/ftooling/fmath/releases/tag/v0.1.0 ships Linux binaries fmath and fmath-mcp, the fmath-plugin bundle, and SHA256SUMS.txt. Other platforms build from source with Rust 1.90+; no macOS or Windows artifacts are published.
- Scope: exact arbitrary-precision integers, rationals, and expressions, rational-function equivalence proofs with deterministic counterexamples, matrix and statistics helpers, rigorous rational interval bounds, optional Lean 4 and Z3 adapters, optional safe SymPy AST bridge, and a SQLite proof ledger.
- Verification statuses: unverified, checked_numeric, smt_unsat, qed_formal, and refuted are stored as distinct states. qed_formal requires a stored Lean 4 attempt that passed the fail-closed gate (no sorry or admit, named theorem or lemma, #print axioms whitelist only, no compile-time execution constructs). A Z3 sat model is a counterexample or witness, not a proof.
- Known v0.1.0 limit: Interval::pow_u32 repeats interval multiplication and can leave a negative lower bound for an even power of an interval that straddles zero; interval bounds are a bounded helper, not a formal proof.
- Interfaces: fmath CLI, 11 schema-locked MCP tools, four declarative panels (proof_status_badge, proof_goals, claim_ledger, qed_actions), and an fcode Vertical Pack v2 manifest with /math and /prove modes.
- Brand: Proof Cobalt #3B82F6 (dark ink #6BA3FF, light ink #1D5FD0); proof slash signature in the mark; playful wordmark f*ckmath exists only as a UI reveal.
- Product page: ${SITE}/fmath/ (TR: ${SITE}/tr/fmath/)
- Add-on overview: ${SITE}/#addons (TR: ${SITE}/tr/#addons)

## vertical-template: v0.1.0 source release template

- Status: public repository at https://github.com/ftooling/vertical-template, AGPL-3.0-or-later. The v0.1.0 source release at https://github.com/ftooling/vertical-template/releases/tag/v0.1.0 has no binary assets; hydrate a new vertical with Rust 1.90+ and the checked-in Python script.
- Scope: reusable starter for new fcode verticals with vertical-core identity and panel wire contract, rmcp 3.14 stdio server, SHA-256 schema-lock tests, validated fcode-plugin.toml v2 manifest, hydration script, and Steel Slate defaults (#64748B, dark ink #94A3B8, light ink #475569) with WCAG AA contrast checks.
- Brand: Steel Slate #64748B; stacked template bars signature in the mark.
- Product page: ${SITE}/vertical-template/ (TR: ${SITE}/tr/vertical-template/)

## freverse: v0.1.0 Linux preview release

- Status: public repository at https://github.com/ftooling/freverse, AGPL-3.0-or-later. The v0.1.0 GitHub release at https://github.com/ftooling/freverse/releases/tag/v0.1.0 ships freverse-v0.1.0-x86_64-unknown-linux-gnu.tar.gz (freverse, freverse-mcp, plugin pack, README, LICENSE, CHANGELOG) and SHA256SUMS.txt. Other platforms build from source with Rust 1.90+; no macOS or Windows artifacts are published.
- Scope: static-first binary analysis for ELF32/64, PE32/PE32+, and Mach-O 32/64 plus the first slice of universal binaries using pure-Rust goblin 0.10.7, with section entropy and packing suspicion, bounded imports/exports/symbols, honest NX/PIE/RELRO/stack-canary evidence, bounded ASCII/UTF-16LE strings, and a SQLite evidence ledger (.freverse/ledger.sqlite) for targets, notes, and hypotheses.
- Boundary: M0 is static-only and fail-closed. Analyzed artifacts are parsed as bytes and never executed, debugged, or emulated; dynamic execution is disabled and any dynamic request fails closed with dynamic_disabled. External tools (objdump, readelf, nm, strings, radare2/rizin, Ghidra probe) are reported honestly when absent.
- Known v0.1.0 limit: use a local filesystem with SQLite WAL; a non-WAL ledger path hit a 14.48 s timeout on ext4 in local QA versus 20 ms on tmpfs, and network shares are unsupported.
- Interfaces: freverse CLI, 10 schema-locked MCP tools, four declarative panels (binary_status, sections_entropy, findings_notes, reverse_actions), and an fcode Vertical Pack v2 manifest with /reverse (plan) and /decompile (ask) modes.
- Brand: Acid Lime #84CC16 (dark ink #A3E635, light ink #4D7C0F); reverse chevron signature in the mark; playful wordmark f*ckreverse exists only as a UI reveal.
- Product page: ${SITE}/freverse/ (TR: ${SITE}/tr/freverse/)
- Add-on overview: ${SITE}/#addons (TR: ${SITE}/tr/#addons)

## Engineering blog (EN and TR)

- Index (EN): ${SITE}/blog/
- Index (TR): ${SITE}/tr/blog/
- RSS (EN): ${SITE}/blog/rss.xml
- RSS (TR): ${SITE}/tr/blog/rss.xml
- You changed line 12 before your agent did (EN): ${SITE}/blog/one-sqlite-wal-daemon-and-anchored-edits. fcode tags every line it reads and rejects a line edit if that line changed in the meantime.
- Ajandan önce 12. satırı sen değiştirdin (TR): ${SITE}/tr/blog/one-sqlite-wal-daemon-and-anchored-edits. fcode okuduğu her satırı işaretler ve o satır arada değiştiyse satır düzenlemesini reddeder.
- The security add-on that says no (EN): ${SITE}/blog/vertical-packs-and-fail-closed-domain-tools. fsecurity, an add-on for fcode, refuses to test any address missing from its scope file.
- Güvenlik eklentisi hayır demeyi biliyor (TR): ${SITE}/tr/blog/vertical-packs-and-fail-closed-domain-tools. fcode eklentisi fsecurity, kapsam dosyasında olmayan hiçbir adresi test etmez.
- Your coding agent can't read your SSH keys (EN): ${SITE}/blog/os-sandboxing-and-black-box-evals. What the Linux, macOS and Windows sandbox keeps away from agent commands, and what it does not.
- Kodlama ajanın SSH anahtarını okuyamaz (TR): ${SITE}/tr/blog/os-sandboxing-and-black-box-evals. Linux, macOS ve Windows sandbox'ı ajan komutlarını neyden uzak tutuyor, neyi tutmuyor.
- Your coding agent lives on your computer (EN): ${SITE}/blog/local-first-rust-coding-agent-architecture. Where your sessions live, what leaves your machine, and what still hurts in a local Rust coding agent.
- Kodlama ajanın kendi bilgisayarında yaşar (TR): ${SITE}/tr/blog/local-first-rust-coding-agent-architecture. Oturumların nerede durduğu, makinenden neyin çıktığı ve yerel bir Rust ajanında hâlâ can sıkan yanlar.
- The kill command ended my session on Ubuntu (EN): ${SITE}/blog/kill-command-ended-my-session. On Ubuntu 24.04, fcode 1.0.5 to 1.0.9 could end other processes of the same user when a helper closed. 1.0.10 keeps the stop inside the child group.
- kill komutu Ubuntu'da oturumumu bitirdi (TR): ${SITE}/tr/blog/kill-command-ended-my-session. Ubuntu 24.04'te fcode 1.0.5-1.0.9, kapanan yardımcı yüzünden aynı kullanıcının başka süreçlerini bitirebiliyordu. 1.0.10 durdurmayı çocuk grubunda tutuyor.
- Why your PowerShell command never returns (EN): ${SITE}/blog/nobody-read-the-output. A PowerShell command can hang when a child process keeps its output pipe open. fcode is a coding agent, and the fix ships with the next version.
- PowerShell komutu neden hiç dönmüyor? (TR): ${SITE}/tr/blog/nobody-read-the-output. PowerShell'de bir komut, alt süreç çıktı borusunu açık tutunca takılabilir. fcode bir kodlama ajanı ve düzeltme bir sonraki sürümle geliyor.

## Brand and naming contract

- Formal names: ftooling, fcode, fsecurity, fmath, vertical-template, freverse. Binaries, package IDs, repositories, URLs, DNS records, installers, search metadata, social cards, and alt text always use the formal spelling.
- Playful spellings (f*cktooling, f*ckcode, f*cksecurity, f*ckmath, f*ckreverse) exist only as hover, focus-visible, or click reveals in the interface with zero layout shift. vertical-template has no playful variant. Never use variations such as a doubled c after the asterisk.
- Surfaces: Obsidian Dark #090D12 (default) and Bone Light #F4F5F7. Accents: Signal Red #E5484D (ftooling, fcode), Signal Amber #F59E0B (fsecurity), Proof Cobalt #3B82F6 (fmath), Steel Slate #64748B (vertical-template), Acid Lime #84CC16 (freverse).
- Typography: Archivo variable for display and body, IBM Plex Mono for labels, commands, and data, self-hosted with latin and latin-ext coverage for Turkish diacritics.
- Web system contract: https://github.com/ftooling/brand/blob/main/docs/WEB_SYSTEM.md defines the 1200px container, 64px header, 72px 1px grid with radial mask, 2/4/6/8px radii, navbar/footer alignment, and shared interaction and typography tokens with /fcode/.
- Social cards live in the brand repository under social/: 1200x630 Open Graph cards, 1280x640 GitHub repository social previews, and announcement templates for all six slugs. Preview release and template cards carry their status stamp (PREVIEW RELEASE / TEMPLATE; TR: ÖNİZLEME SÜRÜMÜ / ŞABLON); blueprint labels remain defined in the brand contract for future pre-release blueprints.
- Machine-readable index: ${SITE}/llms.txt. Social manifest: https://github.com/ftooling/brand/blob/main/social/manifest.json.

## Common questions

Q: What is fcode?
A: fcode is ftooling's shipped native Rust coding agent. One event-sourced daemon serves the CLI, Ratatui TUI, Tauri v2 desktop app, MCP and ACP clients, and built-in /swarm.

Q: Is fcode free and open source?
A: Yes. fcode is licensed under AGPL-3.0-or-later. Source and releases are public at github.com/ftooling/fcode, and model provider keys are read from your environment.

Q: Does fcode send telemetry?
A: Telemetry is opt-in and disabled by default. DO_NOT_TRACK=1 or FCODE_TELEMETRY=0 disables diagnostics globally. Keys, sessions, and repository data stay on your machine.

Q: Are fsecurity, fmath, freverse, and vertical-template available to install?
A: They publish v0.1.0 GitHub releases. fsecurity ships a Linux x86_64 tarball; fmath ships Linux fmath and fmath-mcp binaries plus the plugin bundle; freverse ships a Linux x86_64 tarball with freverse, freverse-mcp, and the plugin pack, static-only and fail-closed. All three include SHA256SUMS.txt and build from source with Rust 1.90+ on other platforms. vertical-template is a v0.1.0 source release with no binary assets.

Q: How do I verify an fcode release?
A: Download archives or installers from the GitHub release page and verify SHA256SUMS.txt. Install scripts verify the checksum file before touching your PATH. SignPath Foundation approved fcode and GitHub Actions test-signing is verified; production Authenticode signing activates once the HSM release certificate is issued, so v1.0.7 artifacts are verified with SHA-256 checksums.

The Turkish engineering blog at ${SITE}/tr/blog/ carries every post of the English edition.

## Security and contact

- Report security issues to security@ftooling.dev. The RFC 9116 security contact file is at ${SITE}/.well-known/security.txt.
- General contact: hello@ftooling.dev.
- This reference is generated at build time from .vitepress/generated/release.json; release fields above were resolved from ${release.source || 'the release resolver'}.
`
}
