---
layout: product
slug: vertical-template
locale: en
---

<p class="product-lead">vertical-template is a reusable Rust starter for new fcode vertical packs. It publishes source only and has no binary release.</p>

## What it includes

The Cargo workspace pairs `vertical-core`, which validates identity and defines the panel wire contract, with a working stdio MCP server built on `rmcp` 3.14.0. A SHA-256 `schema-lock.json` locks the tool schemas, and the server refuses to start when a schema drifts. The repository also carries an `fcode-plugin.toml` v2 Vertical Pack manifest, declarative panel payloads, CI workflows, a hygiene check and a hydration script.

## Hydrate a new pack

`scripts/init-vertical.py` copies the tree, renames `vertical-core`, `vertical-mcp` and the `vertical_*` identifiers, rewrites the plugin manifest, derives accessible ink colours and removes the hydrator from the generated repository. The template ships Steel Slate defaults: `#64748B` accent, `#94A3B8` ink on dark and `#475569` ink on light, with WCAG AA contrast checks. Run `python3 scripts/test_init_vertical.py` and `cargo test -p vertical-mcp --test hydrate_template` to verify the scaffold.

## MCP server and fcode pack

The template exposes two schema-locked MCP tools. `panel_snapshot` returns one of five bounded panel snapshots (`status`, `details`, `items`, `activity`, `actions`) selected by the `panel` argument, and `vertical_info` returns identity metadata. The plugin manifest defines the `/default` mode with a `plan` permission profile and uses declared commands for each panel so the host can fetch bounded JSON from a bare executable without a shell.

## Install

The v0.1.0 release is a source tag with no binary assets. Build and run the workspace with Rust 1.90+ (edition 2024); the checked-in Python script handles hydration. Read the <a href="https://ftooling.dev/fcode/extensions" target="_self">fcode extensions guide</a> before loading a generated pack. Source and release notes live on <a href="https://github.com/ftooling/vertical-template" target="_blank" rel="noopener noreferrer">GitHub</a> and in the <a href="https://github.com/ftooling/vertical-template/releases/tag/v0.1.0" target="_blank" rel="noopener noreferrer">v0.1.0 release</a>.
