---
layout: product
slug: fsecurity
locale: en
---

<p class="product-lead">fsecurity is a scoped security audit add-on for fcode. It refuses targets that are not listed in your scope file.</p>

## What it checks

The white-box audit is read-only and scans secrets, dangerous sinks, Dockerfile, GitHub Actions, Compose and Terraform files. Dependency adapters cover `osv-scanner`, `cargo-audit` and `npm audit`, offline unless you opt in. Scope-gated HTTP probes check headers, cookies, CORS, redirects and TLS. External adapters include `nuclei`, `nmap`, `ffuf`, `subfinder`, `httpx` and `semgrep` with typed arguments and scope checks.

## Scope and evidence

`scope.toml` lists allowed domains, CIDRs, URL prefixes, methods and paths. Out-of-scope targets, metadata addresses and link-local addresses are blocked. Loopback and private ranges need explicit flags and CIDRs. Findings go to a local SQLite ledger and an append-only `evidence.jsonl` with redacted proof hashes. Exports are deterministic Markdown, SARIF 2.1.0 and HackerOne-style drafts for human review. Nothing is submitted automatically.

## MCP server and fcode pack

The pack adds `/sec-audit`, `/hack` and `/bounty` modes plus four panels: `scope_guard_status`, `findings_table`, `attack_surface` and `report_actions`. The stdio MCP server exposes 10 schema-locked tools, including `scope_validate`, `audit_workspace`, `probe_http_surface`, `export_report` and `panel_snapshot`. It is listed on <a href="https://trackmcp.com/tool/ftooling--fsecurity" target="_blank" rel="noopener noreferrer">TrackMCP</a>.

## Install

The v0.1.0 release ships a Linux x86_64 tarball and `SHA256SUMS.txt`. Other platforms build from source with Rust 1.90+ (edition 2024). Read the <a href="https://ftooling.dev/fcode/extensions" target="_self">fcode extensions guide</a> before loading the plugin. Source and checksums live on <a href="https://github.com/ftooling/fsecurity" target="_blank" rel="noopener noreferrer">GitHub</a> and in the <a href="https://github.com/ftooling/fsecurity/releases/download/v0.1.0/SHA256SUMS.txt" target="_blank" rel="noopener noreferrer">release assets</a>.
