---
layout: product
slug: freverse
locale: en
---

<p class="product-lead">freverse is a static binary analysis add-on for fcode. It parses files as bytes and never runs the target.</p>

## What it inspects

The pure-Rust engine uses `goblin` 0.10.7 to parse ELF32/64, PE32/PE32+ and Mach-O 32/64, including the first slice of universal binaries. Reports include SHA-256, format, architecture, endianness, entry point, image base, interpreter and needed libraries. Every section gets address, offset, size, flags and Shannon entropy. Sections at or above 7.2 bits per byte or with packer-style names get flagged as packing or encryption suspicion. Imports, exports, symbols and function candidates are bounded with explicit truncation flags. NX, PIE, RELRO and stack canary evidence comes from parsed headers and tables; missing evidence is reported as `unknown`. ASCII and UTF-16LE strings keep byte offsets and stay inert evidence.

## Safety and ledger

M0 is static-only and fail-closed. Any dynamic request fails with `dynamic_disabled`, and no dynamic tool is exposed over MCP or the plugin pack. The SQLite ledger at `.freverse/ledger.sqlite` stores targets deduplicated by SHA-256, notes and hypotheses. Use a local filesystem with SQLite WAL; network shares are unsupported. `reverse_doctor` probes `objdump`, `readelf`, `nm`, `strings`, `radare2`/`r2`, `rizin` and Ghidra, and reports missing tools honestly. `disasm_adapter` uses typed arguments, no shell, a 10 second timeout and bounded output.

## MCP server and fcode pack

The pack adds `/reverse` and `/decompile` modes plus four panels: `binary_status`, `sections_entropy`, `findings_notes` and `reverse_actions`. The stdio MCP server exposes 10 schema-locked tools, including `inspect_binary`, `list_sections`, `extract_strings`, `disasm_adapter`, `export_report` and `panel_snapshot`. It is listed on <a href="https://trackmcp.com/tool/ftooling--freverse" target="_blank" rel="noopener noreferrer">TrackMCP</a>.

## Install

The v0.1.0 release ships a Linux x86_64 tarball with `freverse`, `freverse-mcp`, the plugin pack and `SHA256SUMS.txt`. Other platforms build from source with Rust 1.90+ (edition 2024). Read the <a href="https://ftooling.dev/fcode/extensions" target="_self">fcode extensions guide</a> before loading the plugin. Source is on <a href="https://github.com/ftooling/freverse" target="_blank" rel="noopener noreferrer">GitHub</a> with <a href="https://github.com/ftooling/freverse/releases/download/v0.1.0/SHA256SUMS.txt" target="_blank" rel="noopener noreferrer">checksums</a>.
