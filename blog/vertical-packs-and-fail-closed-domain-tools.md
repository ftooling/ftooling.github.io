---
layout: post
title: Vertical packs and fail-closed domain tools
description: "How fcode Vertical Pack v2 keeps domain UI host-rendered and bounded, enforces capability subsets, and ships fsecurity, fmath, and freverse at v0.1.0 limits."
date: 2026-12-23
updated: 2026-12-25
readingMinutes: 10
tags: [Vertical Packs, Security, Formal Methods]
cover: /blog/covers/vertical-packs-and-fail-closed-domain-tools.png
---

fcode is an open source coding agent, and its local first Rust runtime also hosts domain-specific tools. A coding agent that can edit files and run shell commands is a general-purpose host. Domain tools need more than a prompt: a security auditor needs a scope guard and a findings ledger, a proof tool needs exact arithmetic and a QED gate that rejects `sorry`, and a reverse engineering tool needs bounded parsing and an evidence ledger. The tempting shortcut is an embedded webview per extension. That buys arbitrary UI at the cost of a browser sandbox, a second styling system, and panels that can draw anything next to trusted controls.

<figure class="post-screenshot">
  <img src="/demo/card/verticals-pack.webp" alt="fcode desktop showing a Vertical Pack v2 workbench with declarative release status, details, and checks panels." width="720" height="450" loading="lazy" decoding="async">
  <figcaption>Vertical Pack v2 renders bounded JSON into host-owned slots. This real capture shows the declarative workbench panels in the fcode desktop app.</figcaption>
</figure>

fcode v1.0.6 takes the stricter route in `docs/adr/0017-vertical-packs-and-declarative-ui-panels.md`. Plugins declare intent and return bounded JSON. The host draws every pixel and owns every control. Desktop and the Ratatui TUI render the same panel data through different templates. No plugin supplies HTML, script, style, or raw CSS to the desktop webview or the terminal.

<div class="post-tldr">

<p class="post-box-title">Key takeaways</p>

- **The manifest is executable policy.** Capabilities come from a closed set, mode requirements must be subsets of top-level capabilities, and permission profiles cannot exceed the session ceiling.
- **Panels are bounded data.** Every panel returns `schema_version: 1` JSON under a 256 KiB cap with a 15 second timeout; the host escapes values and validates `#RRGGBB` accent tokens.
- **MCP bridges inherit the session workspace.** `McpServerConfig.cwd` sets the stdio child directory to the canonical session workspace, never the daemon launch directory or fcode config/data directories.
- **Three v0.1.0 verticals ship the same grammar.** `fsecurity`, `fmath`, and `freverse` publish Linux preview artifacts with checksums and state their real limits in the manifest and docs.

</div>

<figure class="post-diagram">
<svg viewBox="0 0 860 310" role="img" aria-label="Embedded webview plugins compared with fcode Vertical Pack v2, where a plugin manifest and bounded JSON panels are rendered by host-owned Desktop and TUI templates.">
  <defs>
    <marker id="arrow-vertical" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>

  <rect x="8" y="12" width="396" height="286" rx="8" fill="var(--ft-bg-soft)" stroke="var(--ft-amber)" stroke-width="1.5"></rect>
  <text x="206" y="42" text-anchor="middle" fill="var(--ft-amber-ink)" font-family="IBM Plex Mono, monospace" font-size="12">Embedded webview per plugin</text>
  <rect x="34" y="62" width="344" height="52" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="206" y="84" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">plugin HTML / JS / CSS</text>
  <text x="206" y="102" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">unbounded markup next to trusted controls</text>
  <rect x="34" y="130" width="344" height="52" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="206" y="152" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">browser sandbox + second design system</text>
  <text x="206" y="170" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">desktop-only UI and new attack surface</text>
  <rect x="34" y="198" width="344" height="72" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="206" y="222" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">rejected trade</text>
  <text x="206" y="242" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">arbitrary visuals, no shared TUI contract</text>

  <rect x="456" y="12" width="396" height="286" rx="8" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="654" y="42" text-anchor="middle" fill="var(--ft-accent-ink)" font-family="IBM Plex Mono, monospace" font-size="12">Vertical Pack v2 host-rendered</text>
  <rect x="482" y="62" width="344" height="44" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="654" y="89" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">fcode-plugin.toml + MCP command</text>
  <path d="M 654 106 V 126" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical)"></path>
  <rect x="482" y="130" width="344" height="52" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="654" y="152" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">allowlists + bounded JSON validation</text>
  <text x="654" y="170" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">256 KiB cap / 15 s timeout / escaped values</text>
  <path d="M 654 182 V 202" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical)"></path>
  <rect x="482" y="206" width="166" height="64" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="565" y="232" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Tauri v2 Desktop</text>
  <text x="565" y="250" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">host slots</text>
  <rect x="660" y="206" width="166" height="64" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="743" y="232" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Ratatui TUI</text>
  <text x="743" y="250" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">/panels overlay</text>
</svg>
<figcaption>Declarative panels keep one data contract across desktop and terminal: plugins return bounded JSON, while the host owns slots, escaping, controls, and styling.</figcaption>
</figure>

## The manifest is a contract, not a suggestion

A vertical pack is one `plugin/fcode-plugin.toml` file. The v2 tables extend the v1 plugin schema additively:

```toml
[vertical]
id = "fsecurity"
display_name = "fsecurity"
playful_name = "f*cksecurity"
accent_hex = "#F59E0B"
accent_ink_dark = "#FBB43B"
accent_ink_light = "#B45309"
default_mode = "sec-audit"

[[modes]]
id = "hack"
slash_command = "/hack"
permission_profile = "ask"
required_capabilities = ["mcp.bridge", "network", "process"]

[[ui_panels]]
id = "scope_guard_status"
title = "Scope Guard"
slot = "topbar_badge"
kind = "status_ledger"
source_command = "panel-scope-guard"
refresh_on = "session_start"
```

The host validator in `crates/fcode-plugin/src/manifest.rs` and runtime in `crates/fcode-daemon/src/verticals.rs` enforce allowlists before anything runs:

- Top-level capabilities come from a closed set: `process`, `files`, `network`, `tools.register`, `commands.register`, `middleware.tool`, `ui.settings`, `ui.panels`, `vertical.mode`, `automation.trigger`, `mcp.bridge`.
- A `[vertical]` block requires `ui.panels`; non-empty `[[modes]]` requires `vertical.mode`; `[[mcp_bridges]]` requires `mcp.bridge`.
- Every mode's `required_capabilities` must be a subset of the top-level `capabilities` list. Activating a mode with a missing requirement fails with `mode_capability_missing`.
- `permission_profile` is one of `ask`, `plan`, `auto-edit`, or `swarm-auto`, and cannot exceed the session's explicit `runtime_mode` ceiling.
- Panel `slot` is one of `sidebar`, `inspector`, `topbar_badge`, `workbench_tab`; `kind` is one of `status_ledger`, `key_value`, `table`, `log_stream`, `action_bar`; `refresh_on` is one of `session_start`, `turn_end`, `manual`.
- A panel has exactly one source: `source_command` or `source_mcp_tool`, not both. An `action_bar` with declarative `actions` may have neither because the host builds the payload.

Command panel sources run the declared command with declared `args` and an empty extra argument vector. MCP panel sources are called with `{}` and require a session. That matters because `panel_snapshot` needs a panel id and cannot be a generic MCP source; each panel declares its own command entry with the panel id baked into `args`.

## Panel data is bounded JSON

Every panel returns one shared wire shape: `schema_version: 1` plus a `kind`. The host validates the payload before any renderer sees it: 256 KiB maximum, at most 500 entries per list, table rows matching the column count, string cells capped at 8192 characters, and only known tones and levels. Fetches have a 15 second timeout.

The host escapes every value it renders. A plugin cannot inject markup. The accent is validated as `#RRGGBB` and applied only through a host CSS custom property (`--vertical-accent`). Desktop renders panels in host-owned slots; the TUI renders the active vertical badge in its header and shows panel data in a `/panels` overlay. Panel actions and mode slash commands call the same daemon APIs from both surfaces.

One more trust rule matters: MCP-sourced panels require trust in approval-required sessions. A panel that can pull data from an untrusted MCP tool is blocked until the session permits it. Panel command and plugin workspace validators also reject paths inside fcode's own config or data directories.

## Forwarding the session workspace to stdio MCP bridges

A vertical like `fmath` ships a stdio MCP server (`fmath-mcp --ledger .fmath/ledger.sqlite`). A relative ledger path or scope file should resolve against the session's workspace, not wherever the daemon happened to start. Before v1.0.6, an activated vertical bridge inherited the daemon process cwd.

v1.0.6 adds `McpServerConfig.cwd`. The config rejects NUL and control characters, requires an existing directory, canonicalizes it, and the stdio transport spawns the child with `current_dir` set to that canonical path. Vertical MCP bridge activation writes the session's canonical workspace cwd into the bridge config and rejects fcode config and data directories. `mcp.json` raw validation and parsing accept the same field.

That fixes a subtle bug class: two fcode sessions in different repositories can run the same vertical pack without sharing `.fsecurity/ledger.sqlite` or `.fmath/ledger.sqlite` by accident, and the daemon's own launch directory never leaks into a tool's filesystem view.

## Three verticals, one grammar

<div class="post-compare" tabindex="0" role="region" aria-label="fsecurity, fmath, and freverse v0.1.0 comparison">

| Vertical | Real capabilities | Transport and interfaces | v0.1.0 release status | Known v0.1.0 limits |
| :--- | :--- | :--- | :--- | :--- |
| `fsecurity` | Fail-closed Scope Guard with `scope.toml` allow and deny lists, DNS-pinned SSRF checks, always-blocked metadata and link-local addresses, explicit loopback/private flags, redacted evidence ledger, deterministic Markdown/SARIF 2.1.0/HackerOne drafts, `/sec-audit`, `/hack`, `/bounty` | CLI, stdio MCP server with 10 schema-locked tools, four declarative panels (`scope_guard_status`, `findings_table`, `attack_surface`, `report_actions`), Vertical Pack v2 | Linux x86_64 preview tarball `fsecurity-v0.1.0-x86_64-unknown-linux-gnu.tar.gz` plus `SHA256SUMS.txt`; build from source with Rust 1.90+ elsewhere | Linux x86_64 artifacts only; reports are drafts for human review and never auto-submit; missing external tools are reported as coverage gaps; network dependency adapters require opt-in environment flags |
| `fmath` | Exact integers, rationals, expressions, rational-function equivalence with deterministic counterexamples, optional Lean 4 sorry-rejecting QED gate, bounded Z3 SMT runner, optional whitelisted SymPy AST bridge, SQLite proof ledger with five statuses, `/math`, `/prove` | CLI, `fmath-mcp` stdio server with 11 schema-locked tools, four panels (`proof_status_badge`, `proof_goals`, `claim_ledger`, `qed_actions`), Vertical Pack v2 | Linux `fmath` and `fmath-mcp` binaries, `fmath-plugin` bundle, and `SHA256SUMS.txt`; build from source elsewhere | Linux binaries only; Lean 4, Z3, and SymPy are optional and detected honestly when missing; `sin`/`sqrt` stay `unknown` without SymPy; custom axioms and `native_decide` are rejected by default |
| `freverse` | Pure-Rust `goblin` 0.10.7 parsing for ELF32/64, PE32/PE32+, and Mach-O 32/64, section Shannon entropy and packing suspicion, bounded imports/exports/symbols and ASCII/UTF-16LE strings, NX/PIE/RELRO/stack-canary evidence, SQLite evidence ledger, `/reverse`, `/decompile` | CLI, `freverse-mcp` stdio server with 10 schema-locked tools, four panels (`binary_status`, `sections_entropy`, `findings_notes`, `reverse_actions`), Vertical Pack v2 | Linux x86_64 preview tarball `freverse-v0.1.0-x86_64-unknown-linux-gnu.tar.gz` with `freverse`, `freverse-mcp`, plugin pack, and `SHA256SUMS.txt`; build from source elsewhere | Linux x86_64 artifacts only; M0 is static-only and fail-closed; artifacts are never executed, debugged, or emulated; dynamic requests fail with `dynamic_disabled` |

</div>

### fsecurity: deny before the socket opens

`fsecurity` is a scope-bound security audit, authorized pentest, and disclosure vertical at v0.1.0. Its promise is mostly negative: everything outside an explicit `scope.toml` allowlist is denied, and cloud metadata plus link-local addresses are always blocked. Outputs from a local v0.1.0 run against a freshly initialized scope, whitespace trimmed:

```text
$ fsecurity scope init --path scope.toml --mode active --loopback
wrote scope.toml
next: edit url_prefixes/cidrs for your authorized targets, then run `fsecurity scope check <url> --scope scope.toml`

$ fsecurity scope check --scope scope.toml http://127.0.0.1:8080/ --probe active --json
{
  "allowed": true,
  "decision": { "target": "local-lab", "resolved": ["127.0.0.1"], "probe": "active" }
}

$ fsecurity scope check --scope scope.toml https://example.com/ --probe active --json
{
  "allowed": false,
  "error": { "code": "prefix_not_allowed", "message": "URL `https://example.com/` is outside the allowlisted URL prefixes" }
}

$ fsecurity scope check --scope scope.toml http://169.254.169.254/latest/meta-data/ --probe passive --json
{
  "allowed": false,
  "error": { "code": "metadata_endpoint", "message": "metadata endpoint `169.254.169.254` is always blocked" }
}
```

A finding entering the ledger gets a deterministic dedup key (`sha256(module|asset|location|title)`), a proof hash, redaction before storage, severity, CWE, OWASP, and CVSS metadata. Storage is SQLite plus an append-only `evidence.jsonl` file. Reports export to deterministic Markdown, SARIF 2.1.0, or HackerOne-style drafts; nothing submits itself. `/sec-audit` uses `plan`, while `/hack` and `/bounty` use `ask`. The 10 schema-locked MCP tools refuse to start if tool schemas drift from `schema-lock.json`.

### fmath: exact statuses instead of confident guessing

`fmath` is a proof-carrying exact math and formal verification vertical at v0.1.0. Its core rule is that exact computation, numerical evidence, and formal proof are different statuses and never collapse into one. The SQLite proof ledger stores claims with five statuses: `unverified`, `checked_numeric`, `smt_unsat`, `qed_formal`, and `refuted`. `ledger update` refuses `qed_formal` without a stored Lean attempt that passed the gate, refuses `smt_unsat` without a stored Z3 `unsat`, and refuses `refuted` without a non-null counterexample.

```text
$ fmath eval "(x + 1/6) / 2" --var x=1/3 --json
{ "expression": "(x + 1/6) / 2", "canonical": "1/4", "numerator": "1", "denominator": "4" }

$ fmath check-equiv "(x + 1)^2" "x^2 + 2*x + 1" --json
{ "equivalent": true, "status": "equivalent", "method": "rational_function_normalization" }

$ fmath check-equiv "(x + 1)^2" "x^2 + 2*x + 2" --json
{
  "equivalent": false,
  "status": "not_equivalent",
  "counterexample": { "assignment": { "x": "-3" }, "lhs": "4", "rhs": "5", "difference": "-1" }
}
```

The Lean 4 gate is where fail-closed rules are strictest. `fmath verify-lean` writes an isolated temporary `.lean` file, enforces timeout and output caps, and appends `#print axioms` for every named theorem or lemma. A result is `qed_formal` only when Lean exits cleanly, no `sorry` or `admit` identifier appears outside comments or strings, at least one named theorem or lemma exists, every named declaration has an axioms report, every reported axiom is in the approved whitelist (`propext`, `Classical.choice`, `Quot.sound` by default), and neither `sorryAx`, `admit`, nor any unapproved axiom appears anywhere. `native_decide` trust axioms and custom axioms are rejected by default; MCP tool arguments cannot widen the whitelist. Compile-time execution constructs (`#eval`, `#exit`, `#run`, `run_cmd`, `run_elab`, `run_meta`, `run_tac`, `unsafe`, `implemented_by`, `extern`, `initialize`, `builtin_initialize`, `macro`, `macro_rules`, `syntax`, `elab`, `elab_rules`, `declare_syntax_cat`, `add_decl`) are rejected before Lean is spawned.

Z3 checks follow the same discipline: scripts that override `:timeout`, `:memory_max_size`, or `:memory_high_watermark` are rejected; the number of parsed status atoms must equal the number of `(check-sat)` commands so `(echo "unsat")` cannot spoof a result; only one clean `unsat` counts as `smt_unsat`. A `sat` model is a counterexample or witness, not a proof. Backends are detected honestly: on a host without Lean, Z3, or SymPy, `fmath doctor` and the `status_ledger` panel say so instead of pretending.

### freverse: static-only in M0

`freverse` (`f*ckreverse`) is the static-first reverse engineering vertical at v0.1.0, published at [github.com/ftooling/freverse](https://github.com/ftooling/freverse). It parses ELF32/64, PE32/PE32+, and Mach-O 32/64 with pure-Rust `goblin` 0.10.7, reports sections with Shannon entropy and packing suspicion, bounded imports/exports/symbols and ASCII/UTF-16LE strings, honest NX/PIE/RELRO/stack-canary evidence, and keeps targets, notes, and hypotheses in `.freverse/ledger.sqlite`. Its M0 boundary is strict: artifacts are parsed as bytes and never executed, debugged, or emulated; dynamic requests fail closed with `dynamic_disabled`.

## Template and what failed before it worked

`vertical-template` is the reusable starting point at `github.com/ftooling/vertical-template`. Its v0.1.0 release is a source release with no binary assets; hydrate a new vertical with Rust 1.90+ and the checked-in Python script. It ships a `vertical-core` identity and panel contract, an `rmcp` 3.14 stdio server with `panel_snapshot` and `vertical_info`, SHA-256 schema-lock tests, a validated `fcode-plugin.toml` with five panels covering every allowed kind, and Steel Slate defaults (`#64748B`, dark ink `#94A3B8`, light ink `#475569`) with contrast tests instead of the purple defaults rejected during review.

<div class="post-warstory">

<p class="post-box-title">War story: local QA findings that changed the contract</p>

- **Capability subsets caught a real manifest bug.** `fsecurity`'s `/hack` and `/bounty` modes require `["mcp.bridge", "network", "process"]`, but the first manifest omitted `network` from top-level `capabilities`. The contract test and host validator reject that with `mode_capability_missing`. The fix declared `network` and added an explicit subset test in `plugin_contract.rs`.
- **Panel command arguments belong in the manifest.** The host runs a panel command with declared args and an empty extra argument vector, and calls MCP panel sources with `{}`. A generic `panel_snapshot` MCP tool cannot receive a panel id from that path, so each panel declares its own command entry such as `args = ["panel", "--panel", "findings_table"]`. The `action_bar` panel has no source because the host builds its payload from declared actions.
- **`cwd` forwarding stopped cross-repo ledger leaks.** Before `McpServerConfig.cwd`, an activated stdio bridge started in the daemon's launch directory, so two sessions in different repositories could resolve relative `.fsecurity/ledger.sqlite` or `.fmath/ledger.sqlite` paths into the same place. v1.0.6 makes the child inherit the canonical session workspace and rejects NUL, control characters, missing directories, and fcode config or data directories.
- **`freverse` exposed filesystem assumptions in local QA.** A non-WAL ledger path timed out at 14.48 s on ext4 during local QA, versus 20 ms on tmpfs. The lesson was not "ext4 is slow"; it was that WAL mode and a local filesystem are part of the deployment boundary. Network shares stay unsupported, and the vertical does not claim to make a non-WAL path fast.
- **`fmath` exposed an even-power interval bound.** Local QA found that repeated interval multiplication in `Interval::pow_u32` can keep a negative lower bound for an even power of an interval that straddles zero. v0.1.0 keeps interval arithmetic as a bounded helper, not a proof: formal statuses still require a Lean 4 `qed_formal` gate or a Z3 `smt_unsat` result, and `fmath` documents the limit instead of hiding it behind sampling.

</div>

## Boundaries we keep

The host-owned model gives up bespoke visual effects and custom widget toolkits. In exchange, desktop and TUI render the same data, plugins cannot inject markup, payloads stay bounded, every capability is visible in one manifest diff, and each vertical states its platform and static-analysis limits in public.

Source and contracts: [fsecurity](https://github.com/ftooling/fsecurity), [fmath](https://github.com/ftooling/fmath), [freverse](https://github.com/ftooling/freverse), [vertical-template](https://github.com/ftooling/vertical-template), and the fcode host at <a href="https://ftooling.dev/fcode/" target="_self">ftooling.dev/fcode/</a>. `fsecurity`, `fmath`, and `freverse` publish Linux v0.1.0 preview artifacts with `SHA256SUMS.txt`; `vertical-template` publishes a v0.1.0 source release with no binary assets.
