---
layout: post
title: Vertical packs and fail-closed domain tools
description: "The fcode Vertical Pack v2 contract: host-rendered declarative panels, capability subset enforcement, and session cwd forwarding to stdio MCP bridges, shown through fsecurity Scope Guard and fmath proof gates."
date: 2026-12-23
readingMinutes: 9
tags: [Vertical Packs, Security, Formal Methods]
---

A coding agent that can edit files and run shell commands is a general-purpose host. Domain tools want more than a prompt: a security auditor wants a scope guard and a findings ledger, and a proof assistant wants exact arithmetic and a QED gate that rejects `sorry`. The tempting way to add those is an embedded webview per extension. That buys arbitrary UI at the cost of a browser sandbox, a second styling system, and panels that can render whatever they want next to trusted controls.

fcode v1.0.6 takes the stricter route in `docs/adr/0017-vertical-packs-and-declarative-ui-panels.md`: plugins declare intent and return bounded JSON, and the host draws every pixel and owns every control. Desktop and the Ratatui TUI render the same panel data through different templates. There is no plugin-supplied HTML, script, style, or raw CSS in the desktop webview or the terminal.

This post walks through the v2 manifest contract, three real verticals built on it (`fsecurity`, `fmath`, and `freverse`), the `cwd` forwarding fix for stdio MCP bridges, and the places where the design is deliberately narrow.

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

The host validator in `crates/fcode-plugin/src/manifest.rs` and the runtime in `crates/fcode-daemon/src/verticals.rs` enforce allowlists before anything runs:

- Top-level capabilities must come from a closed set: `process`, `files`, `network`, `tools.register`, `commands.register`, `middleware.tool`, `ui.settings`, `ui.panels`, `vertical.mode`, `automation.trigger`, `mcp.bridge`.
- A `[vertical]` block requires `ui.panels`; non-empty `[[modes]]` requires `vertical.mode`; `[[mcp_bridges]]` requires `mcp.bridge`.
- Every mode's `required_capabilities` must be a subset of the top-level `capabilities` list. Activating a mode whose requirement is missing fails with `mode_capability_missing`.
- `permission_profile` is one of `ask`, `plan`, `auto-edit`, or `swarm-auto`. A vertical mode cannot exceed the session's explicit `runtime_mode` ceiling.
- Panel `slot` is one of `sidebar`, `inspector`, `topbar_badge`, `workbench_tab`. Panel `kind` is one of `status_ledger`, `key_value`, `table`, `log_stream`, `action_bar`. `refresh_on` is one of `session_start`, `turn_end`, `manual`.
- A panel has exactly one source: `source_command` or `source_mcp_tool`, not both. An `action_bar` with declarative `actions` may have neither because the host builds the payload itself.
- Command panel sources run the declared command with its declared `args` and an empty extra argument vector. MCP panel sources are called with `{}` and require a session. This matters because a tool like `panel_snapshot` that needs a panel id cannot be used as a generic MCP source; each panel needs its own command entry with the panel id baked into `args`.

## Panel data is bounded JSON

Every panel returns one shared wire shape: `schema_version: 1` plus a `kind`. The host validates the payload before any renderer sees it: 256 KiB maximum, at most 500 entries per list, table rows matching the column count, string cells capped at 8192 characters, and only known tones and levels. Fetches have a 15 second timeout.

The host escapes every value it renders. A plugin cannot inject markup. The accent is validated as `#RRGGBB` and applied only through a host CSS custom property (`--vertical-accent`). The desktop renders panels in host-owned slots; the TUI renders the active vertical badge in its header and shows panel data in a `/panels` overlay. Panel actions and mode slash commands call the same daemon APIs from both surfaces.

There is one more trust rule worth calling out: MCP-sourced panels require trust in approval-required sessions. A panel that can pull data from an untrusted MCP tool is blocked until the session permits it. The panel command and plugin workspace validators also reject paths inside fcode's own config or data directories.

## Forwarding the session workspace to stdio MCP bridges

A vertical like `fmath` ships a stdio MCP server (`fmath-mcp --ledger .fmath/ledger.sqlite`). A relative ledger path or scope file should resolve against the session's workspace, not wherever the daemon happened to be started. Before v1.0.6, an activated vertical bridge inherited the daemon process cwd.

v1.0.6 adds `McpServerConfig.cwd`. The config rejects NUL and control characters, requires the directory to exist, canonicalizes it, and the stdio transport spawns the child with `current_dir` set to that canonical path. Vertical MCP bridge activation writes the session's canonical workspace cwd into the bridge config and rejects fcode config and data directories. `mcp.json` raw validation and parsing accept the same field.

That fixes a class of subtle bugs: two fcode sessions in different repositories can now run the same vertical pack without sharing `.fsecurity/ledger.sqlite` or `.fmath/ledger.sqlite` by accident, and the daemon's own launch directory never leaks into a tool's filesystem view.

## fsecurity: deny before the socket opens

`fsecurity` is a scope-bound security audit, authorized pentest, and disclosure vertical at v0.1.0. The v0.1.0 GitHub release ships a Linux x86_64 tarball (`fsecurity-v0.1.0-x86_64-unknown-linux-gnu.tar.gz`) and `SHA256SUMS.txt`; build from source with Rust 1.90+ on other platforms. AGPL-3.0-or-later.

Its promise is mostly negative. Everything outside an explicit `scope.toml` allowlist is denied. The Scope Guard in `fsecurity-core::scope` supports exact and wildcard domains, CIDRs, URL prefixes, methods, paths, excluded paths, a passive/active mode toggle, deep and external-tool opt-in gates, a per-target RPS limiter, a request budget, and time windows. DNS answers are pinned for SSRF validation. Cloud metadata and link-local addresses are always blocked. Loopback and private ranges require both an explicit flag and a matching CIDR or prefix.

Outputs from a local v0.1.0 run against a freshly initialized scope (whitespace trimmed):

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

A finding entering the ledger gets a deterministic dedup key (`sha256(module|asset|location|title)`), a proof hash, redaction before storage, severity, CWE, OWASP, and CVSS metadata. Storage is SQLite plus an append-only `evidence.jsonl` file. Reports export to deterministic Markdown, SARIF 2.1.0, or HackerOne-style drafts. Exports are drafts for human review; nothing submits itself.

The `fcode-plugin.toml` pack declares three modes:

- `/sec-audit` with `permission_profile = "plan"`: read-only white-box audit of a workspace, including secrets, dangerous sinks for Rust, TypeScript/JavaScript, Python and Go, Dockerfile, GitHub Actions, Compose, and Terraform checks, plus offline-by-default dependency adapters.
- `/hack` with `permission_profile = "ask"`: the Scope Guard flow above. Passive by default; active and deep probes require matching scope flags.
- `/bounty` with `permission_profile = "ask"`: policy-first triage and disclosure drafting, with duplicate avoidance through the same ledger keys.

It declares 10 schema-locked MCP tools (the server refuses to start if tool schemas drift from `schema-lock.json`) and four panels: `scope_guard_status` (topbar status ledger), `findings_table` (inspector table), `attack_surface` (workbench table), and `report_actions` (host-built action bar). The `plugin_contract.rs` test checks slot and kind allowlists, one source per panel, declared command references, capability subsets, and docs lockstep.

The honest coverage boundary is in the CLI too. `fsecurity doctor` lists external tools such as `nuclei`, `nmap`, `ffuf`, `semgrep`, `cargo-audit`, and `osv-scanner`, and reports missing binaries as coverage gaps. Adapters never invent tool output. External adapters take typed argv (never a shell), validate scope before spawn, and require `FSECURITY_ENABLE_DEPENDENCY_AUDIT=1` or `FSECURITY_ENABLE_NPM_AUDIT=1` to reach the network.

## fmath: exact statuses instead of confident guessing

`fmath` is a proof-carrying exact math and formal verification vertical at v0.1.0. The v0.1.0 GitHub release ships Linux `fmath` and `fmath-mcp` binaries, the `fmath-plugin` bundle, and `SHA256SUMS.txt`; build from source on other platforms. AGPL-3.0-or-later. Its core rule is that exact computation, numerical evidence, and formal proof are different statuses. They are never collapsed into one.

The SQLite proof ledger stores claims with exactly five statuses:

| Status | Meaning |
| :--- | :--- |
| `unverified` | Recorded, no check attached |
| `checked_numeric` | Exact native evaluation or deterministic sampling only |
| `smt_unsat` | A stored Z3 attempt with a clean single `unsat` decision |
| `qed_formal` | A stored Lean 4 attempt that passed the fail-closed gate |
| `refuted` | A concrete counterexample is attached |

`ledger update` refuses to set `qed_formal` without a stored Lean attempt that passed the gate, refuses `smt_unsat` without a stored Z3 `unsat`, and refuses `refuted` without a non-null counterexample.

Outputs from a local v0.1.0 run (whitespace trimmed):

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

`sin` and `sqrt` are sampled and stay `unknown` unless the optional SymPy adapter is installed and requested. Sampling never becomes a proof. The SymPy bridge sends a whitelisted JSON AST built by the Rust parser to a fixed script run with `python3 -I -B -c`; it never calls `sympify`, `eval`, or `exec` on input.

The Lean 4 gate is where the fail-closed rules are strictest. `fmath verify-lean` accepts a source string or workspace-contained file, writes an isolated temporary `.lean` file, enforces timeout and output caps, and appends `#print axioms name` for every named theorem or lemma. A result is `qed_formal` only when all of these hold:

1. Lean exits successfully with no error diagnostics.
2. No `sorry` or `admit` identifier appears outside comments or strings.
3. At least one named `theorem` or `lemma` exists. Anonymous `example`-only files fail closed.
4. Every named declaration has a `#print axioms` report.
5. Every reported axiom is in the approved whitelist (`propext`, `Classical.choice`, `Quot.sound` by default).
6. Neither `sorryAx`, `admit`, nor any unapproved axiom appears anywhere.

`native_decide` trust axioms and custom axioms are rejected by default. MCP tool arguments cannot widen the whitelist; only the operator can set `FMATH_LEAN_APPROVED_AXIOMS` at server startup, or pass `--approve-axiom MyAxiom` locally. `sorryAx` and `admit` can never be approved. Compile-time execution constructs (`#eval`, `#exit`, `#run`, `run_cmd`, `run_elab`, `run_meta`, `run_tac`, `unsafe`, `implemented_by`, `extern`, `initialize`, `builtin_initialize`, `macro`, `macro_rules`, `syntax`, `elab`, `elab_rules`, `declare_syntax_cat`, `add_decl`) are rejected before Lean is spawned. Child processes run without a shell and with a scrubbed environment inside fcode.

Z3 checks have the same honesty discipline: scripts that override `:timeout`, `:memory_max_size`, or `:memory_high_watermark` are rejected; the number of parsed status atoms must equal the number of `(check-sat)` commands so `(echo "unsat")` cannot spoof a result; only one clean `unsat` counts as `smt_unsat`. A `sat` model is a counterexample or witness, not a proof.

Backends are detected honestly. On a host without Lean, Z3, or SymPy, `fmath doctor` says so and the panel reflects it:

```text
$ fmath panel status_ledger
{
  "badge": { "label": "NO CLAIMS", "tone": "neutral" },
  "items": [
    { "label": "QED formal", "value": "0" },
    { "label": "Lean backend", "tone": "warn", "value": "unavailable" },
    { "label": "Z3 backend", "tone": "warn", "value": "unavailable" }
  ],
  "kind": "status_ledger",
  "schema_version": 1
}
```

The pack declares `/math` and `/prove` modes, 11 schema-locked MCP tools, and four panels (`proof_status_badge`, `proof_goals`, `claim_ledger`, `qed_actions`). `plugin_contract.rs` verifies mode `required_capabilities` are subsets of the top-level capability list.

## Template and next vertical

`vertical-template` is the reusable starting point at `github.com/ftooling/vertical-template`. Its v0.1.0 release is a source release with no binary assets; hydrate a new vertical with Rust 1.90+ and the checked-in Python script. It ships a `vertical-core` identity and panel contract, an `rmcp` 3.14 stdio server with `panel_snapshot` and `vertical_info`, SHA-256 schema-lock tests, a validated `fcode-plugin.toml` with five panels covering every allowed kind, and a Python hydration script with Python and Rust scaffold tests. Its defaults are Steel Slate (`#64748B`, dark ink `#94A3B8`, light ink `#475569`) with contrast tests instead of the purple defaults that were rejected during review.

`freverse` (`f*ckreverse`) is the static-first reverse engineering vertical at v0.1.0, published at [github.com/ftooling/freverse](https://github.com/ftooling/freverse). The v0.1.0 GitHub release ships `freverse-v0.1.0-x86_64-unknown-linux-gnu.tar.gz` with `freverse`, `freverse-mcp`, the plugin pack, and `SHA256SUMS.txt`; build from source with Rust 1.90+ on other platforms. It parses ELF32/64, PE32/PE32+, and Mach-O 32/64 with pure-Rust `goblin` 0.10.7, reports sections with Shannon entropy and packing suspicion, bounded imports/exports/symbols and ASCII/UTF-16LE strings, honest NX/PIE/RELRO/stack-canary evidence, and keeps targets, notes, and hypotheses in `.freverse/ledger.sqlite`. It ships 10 schema-locked MCP tools, four declarative panels (`binary_status`, `sections_entropy`, `findings_notes`, `reverse_actions`), and `/reverse` plus `/decompile` modes. Acid Lime `#84CC16` is the accent, and the M0 boundary is strict: artifacts are parsed as bytes and never executed, debugged, or emulated, and dynamic requests fail closed with `dynamic_disabled`.

## What failed before it worked

Two implementation details are worth keeping in the open:

- **Capability subsets caught a real bug.** `fsecurity`'s `/hack` and `/bounty` modes require `["mcp.bridge", "network", "process"]`, but the first manifest omitted `network` from the top-level `capabilities` list. The contract test and host validator reject that mismatch with `mode_capability_missing`. The fix was to declare `network` and add an explicit subset test in `plugin_contract.rs`.
- **Panel command arguments belong in the manifest.** The host runs a panel command with its declared args and an empty extra argument vector, and calls MCP panel sources with `{}`. A generic `panel_snapshot` MCP tool cannot receive a panel id from the host's MCP source path, so each panel declares its own command entry such as `args = ["panel", "--panel", "findings_table"]`. The `action_bar` panel has no source at all; the host builds its payload from declared actions.

The trade-off of the host-owned model is that a vertical cannot ship bespoke visual effects or a custom widget toolkit. In exchange, the desktop and TUI render the same data, plugins cannot inject markup, payloads stay bounded, and every capability is visible in one manifest diff.

Source and contracts: [fsecurity](https://github.com/ftooling/fsecurity), [fmath](https://github.com/ftooling/fmath), [freverse](https://github.com/ftooling/freverse), [vertical-template](https://github.com/ftooling/vertical-template), and the fcode host at <a href="https://ftooling.dev/fcode/" target="_self">ftooling.dev/fcode/</a>. `fsecurity`, `fmath`, and `freverse` publish Linux v0.1.0 preview artifacts with `SHA256SUMS.txt`; `vertical-template` publishes a v0.1.0 source release with no binary assets.
