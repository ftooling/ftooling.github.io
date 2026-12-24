# ftooling.dev

Portal and engineering blog for `ftooling` at <https://ftooling.dev>. Built with VitePress and a custom Vue theme that consumes the `ftooling/brand` tokens, marks, and web system contract.

The `fcode` docs live in a separate repository (`ftooling/fcode`) and deploy to the `/fcode/` subpath on the same domain. This repository owns the root site (`/`), Turkish (`/tr/`), and the English engineering blog (`/blog/`).

## Stack

- VitePress 2 alpha as static site generator with a fully custom Vue theme (no default theme CSS or runtime).
- Archivo variable and IBM Plex Mono self-hosted from `/fonts` (SIL OFL, licenses included). No third-party font CDNs, analytics, or scripts.
- Shared tokens synced from `ftooling/brand`: `.vitepress/theme/tokens.css`, `.vitepress/theme/web-system.css`, and `public/marks/*.svg` for the six-slug brand family (`ftooling`, `fcode`, `fsecurity`, `fmath`, `vertical-template`, `freverse`). Layout, 1px grid, radii, and showcase DOM rules follow `ftooling/brand/docs/WEB_SYSTEM.md`.
- Per-locale Open Graph cards synced from `ftooling/brand/social`: `public/og-image.png` (EN alias), `public/og-image-en.png`, and `public/og-image-tr.png` (all `1200x630` PNG). Do not regenerate cards in this repo; change copy or layout in `ftooling/brand` and copy the two `ftooling-og-*` files here.
- Real v1.0.6 fcode product screenshots under `public/demo/` (desktop dark/light/swarm/verticals/notes/mcp/automations/settings, tui-welcome PNG and GIF) copied from `ftooling/fcode/website/public/demo/` for the interactive showcase.
- Playwright E2E across 1280x720, 1440x900, 1920x1080, and 390x844, dark and light themes, EN and TR, plus blog routes and RSS.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm dev               # fetch release metadata, then VitePress dev
pnpm build             # fetch release, build, publish dist/release.json, llms-full.txt, blog/rss.xml
pnpm verify            # source and dist checks (metadata, JSON-LD, FAQ parity, links, sitemap, blog/RSS, public files, guards)
pnpm test:release      # node:test unit tests for the release resolver
pnpm test:llms         # node:test unit tests for the llms-full generator
pnpm test:blog         # node:test unit tests for the RSS generator
pnpm test:e2e          # Playwright E2E against the built preview
pnpm release:refresh   # refresh the cached fallback from the live GitHub release
pnpm screenshots -- --out screenshots   # capture viewport/theme/locale matrix
```

## Real product showcase

The hero renders `ProductShowcase.vue` instead of a static terminal. Four tabs (`fcode`, `fsecurity`, `fmath`, `freverse`) each render a replayable command/output step sequence with copy controls, links, and real product captures for fcode. Tabs follow `role="tablist"`/`tab`/`tabpanel`, roving tabindex, ArrowLeft/Right/Home/End, and `data-product` accent scoping. Replay runs only on user activation and reveals all steps immediately under `prefers-reduced-motion: reduce`. Copy lives in `.vitepress/theme/copy.ts`; step outputs for fsecurity, fmath, and freverse were extracted from real v0.1.0 local runs, and fcode step output derives from the live release version and documented engine lifecycle. Hero and fcode docs links carry an explicit `target` attribute so VitePress's SPA router never intercepts same-origin `/fcode/` navigation.

## Live fcode release sync

The portal must never display a hardcoded version. `scripts/fetch-release.mjs` resolves the latest release for `ftooling/fcode` during each build:

1. GitHub Releases API (`releases/latest`, non-draft, non-prerelease). Uses `GITHUB_TOKEN` when present.
2. `FCODE_RELEASE_TAG` environment override for controlled builds.
3. `.vitepress/data/release-fallback.json` cached fallback.

The resolved metadata is written to `.vitepress/generated/release.json` (gitignored), imported by the SSR build, copied to `dist/release.json`, and injected into `dist/llms-full.txt` at build time. Fresh `github-api` builds make zero third-party requests. Builds using the `env` or `fallback-cache` source, and builds whose embedded `fetchedAt` is older than the 6-hour freshness window (`RELEASE_MAX_AGE_MS` in `.vitepress/theme/release.ts`), retry the live API once on mount and self-heal silently. Refresh the cached fallback after a release with `pnpm release:refresh`. In CI (`CI=true`), `pnpm verify` refuses to pass unless the build resolved live `github-api` metadata (override only with `ALLOW_RELEASE_FALLBACK=1` for intentional offline builds), so a cached fallback can never deploy stale data.

`.github/workflows/pages.yml` rebuilds the site on push, hourly schedule (`23 * * * *`), `workflow_dispatch`, and `repository_dispatch` with `event_type: fcode-release`. GitHub schedules are best-effort and can be delayed or dropped, so releases should also dispatch the `fcode-release` explicitly. After a deploy from a push to `main`, the workflow runs an `indexnow` job (no permissions, best effort) that posts `/`, `/tr/`, `/blog/`, both engineering posts, and `/fcode/` to `https://api.indexnow.org/indexnow` using the checked-in 32-hex key file in `public/`.

## Ecosystem catalog

- `fcode` is featured with the live release tag/date and five v1.0.6 highlights: Vertical Pack v2 and declarative UI panels, detached background turns, per-session notes, MCP bridge session cwd, and SignPath Foundation test-signing verified (production Authenticode pending the HSM release certificate; SHA256SUMS.txt until then).
- `fsecurity` (v0.1.0), `fmath` (v0.1.0), and `freverse` (v0.1.0) render as preview release cards: the GitHub releases ship Linux artifacts with SHA256SUMS.txt, and other platforms build from source with Rust 1.90+. `vertical-template` (v0.1.0) is a source release with no binary assets. Every card links its repository, release tag, and real capabilities with an explicit boundary.
- `freverse` renders as a preview release card with Acid Lime `#84CC16`, pure-Rust goblin 0.10.7 ELF/PE/Mach-O inspection, a SQLite evidence ledger, 10 schema-locked MCP tools, 4 declarative panels, `/reverse` plus `/decompile` modes, and the static-only fail-closed M0 boundary.
- The brand family section renders all six marks and links to `ftooling/brand`, the tokens, and `docs/WEB_SYSTEM.md`.

## Engineering blog

- `/blog/` is an English-only VitePress markdown section with a custom `BlogLayout.vue` sharing the portal header/footer geometry and theme toggle.
- Post metadata lives in `.vitepress/data/blog-posts.json` (slug, path, title, description, date, readingMinutes, tags). `BlogIndex.vue` renders the chronological index; the same metadata drives `sitemap.xml`, `Blog`/`BlogPosting` JSON-LD, Open Graph article tags, and `/blog/rss.xml`.
- `scripts/postbuild.mjs` writes `dist/blog/rss.xml` via `scripts/blog-rss.mjs` and requires the blog pages and feed to exist. Tests live in `scripts/blog-rss.test.mjs`.
- Published posts: `/blog/one-sqlite-wal-daemon-and-anchored-edits` and `/blog/vertical-packs-and-fail-closed-domain-tools`.

## Bilingual and theme behavior

- English at `/`, Turkish at `/tr/`. Each page carries its own `html lang`, title, description, canonical, hreflang alternates, Open Graph and Twitter tags (including locale-specific `og:image` and alt text), and JSON-LD.
- The language switcher stores the choice in `localStorage` (`ft-locale`). Returning Turkish readers on `/` are sent to `/tr/`; choosing EN on `/tr/` clears that redirect.
- Dark is the default theme. The toggle stores `ft-theme` (`dark` or `light`) and swaps marks between the on-dark and on-light SVG variants before paint. The blog layout uses the same storage key and initial script.

## Social previews, structured data, and AI surfaces

- Open Graph and Twitter/X on root and `/tr/`: `og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:locale`, `og:locale:alternate`, `og:image`, `og:image:secure_url`, `og:image:type` (`image/png`), `og:image:width` (`1200`), `og:image:height` (`630`), `og:image:alt`, and matching `summary_large_image` Twitter tags. EN uses `/og-image-en.png`, TR uses `/og-image-tr.png`; `/og-image.png` stays as the EN alias. Blog pages use `/og-image-en.png`, `og:type=article` on posts, `article:published_time`/`article:author`/`article:tag`, and an RSS alternate link.
- JSON-LD `@graph` on root/TR: `Organization` (logo, contacts, `sameAs`), `WebSite` (localized `inLanguage`), `SoftwareApplication` for `fcode` (live `softwareVersion`, `DeveloperApplication`, OS list, AGPL-3.0-or-later, free offer, `codeRepository`, `downloadUrl`, `softwareHelp`), and `FAQPage`. FAQ rich results are retired in Google Search, so the `FAQPage` node exists for entity clarity and other engines, and every question and answer must match the visible `#faq` ledger exactly. Copy for the FAQ lives in `.vitepress/theme/copy.ts` (`faq` block) and feeds both the page and JSON-LD.
- Blog JSON-LD: `Organization`, `WebSite`, `Blog` with `blogPost` references, and `BlogPosting` on each post.
- `public/llms.txt`: concise llmstxt.org v2.1 index that never pins the live fcode release version. `dist/llms-full.txt`: generated in `scripts/postbuild.mjs` by `scripts/llms-full.mjs` from live release metadata, covering v1.0.6 architecture and highlights, standards, the verified v1.0.6 benchmarks (CI run 51396888809) with vintage and caveats, install commands, code signing status, product boundaries, blog links, brand contract, and FAQ. Pages link to it via `link rel="describedby"`.
- `public/robots.txt`: wildcard allow plus explicit allow groups for Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot, Applebot, and Yandex, with both sitemaps.
- `public/site.webmanifest`: canonical `192x192` and `512x512` PNG icons, Obsidian `#090d12` theme and background colors.
- `public/.well-known/security.txt`: RFC 9116 contact file for `security@ftooling.dev` with a future expiry; renew the `Expires` field before it lapses.
- `public/<32-hex>.txt`: IndexNow key file. Keep it identical to the `INDEXNOW_KEY` value in `.github/workflows/pages.yml`.

## Guards

`pnpm verify` fails on stale version strings, em-dashes (U+2014), hype phrases, banned Turkish terminology, wordmark typos, non-hairline or non-mask gradients (only `--ft-grid-line` grid hairlines and radial-gradient masks are allowed), retired cyan and purple hexes, broken internal links, missing per-locale or blog metadata, OG/Twitter image drift, invalid JSON-LD graphs, FAQ schema without visible parity, missing blog pages or RSS entries, stale or missing `llms-full.txt`, missing `robots.txt` allow groups, missing `site.webmanifest` or `security.txt`, IndexNow key or workflow drift, sitemap `lastmod` or page-set regressions, and missing public files. `pnpm test:e2e` checks the same contracts in a real browser across viewports, themes, and locales, including showcase tabs/copy/replay/reduced motion, live vertical cards, blog routes, RSS, PNG dimensions, and zero third-party requests.
