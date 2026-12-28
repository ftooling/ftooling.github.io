# ftooling.dev

Portal and engineering blog for `ftooling` at <https://ftooling.dev>. Built with VitePress and a custom Vue theme that consumes the `ftooling/brand` tokens, marks, and web system contract.

The `fcode` docs live in a separate repository (`ftooling/fcode`) and deploy to the `/fcode/` and `/fcode/tr/` subpaths on the same domain. This repository owns the root site (`/`), Turkish (`/tr/`), the English engineering blog (`/blog/`), and the Turkish engineering blog (`/tr/blog/`). Cross-site locale carryover uses the shared `localStorage` key `ftooling-locale` and locale-correct `target="_self"` links to `/fcode/` (EN) or `/fcode/tr/` (TR).

## Stack

- VitePress 2 alpha as static site generator with a fully custom Vue theme (no default theme CSS or runtime).
- Archivo variable and IBM Plex Mono self-hosted from `/fonts` (SIL OFL, licenses included). No third-party font CDNs. Microsoft Clarity (`zyxkvr3xge`) is the only third-party script; it loads on the production host (`ftooling.dev`) only and only when Do Not Track and Global Privacy Control are not enabled. `scripts/live-qa.mjs` allows only that narrow host/path set and still fails on any other third-party request.
- Shared tokens synced from `ftooling/brand`: `.vitepress/theme/tokens.css`, `.vitepress/theme/web-system.css`, and `public/marks/*.svg` for the six-slug brand family (`ftooling`, `fcode`, `fsecurity`, `fmath`, `vertical-template`, `freverse`). Layout, 1px grid, radii, and showcase DOM rules follow `ftooling/brand/docs/WEB_SYSTEM.md`.
- Per-locale Open Graph cards synced from `ftooling/brand/social`: `public/og-image.png` (EN alias), `public/og-image-en.png`, and `public/og-image-tr.png` (all `1200x630` PNG). Do not regenerate cards in this repo; change copy or layout in `ftooling/brand` and copy the two `ftooling-og-*` files here.
- Real v1.0.6 fcode product screenshots under `public/demo/` (desktop dark/light/swarm/verticals/notes/mcp/automations/settings, tui-welcome PNG and GIF) copied from `ftooling/fcode/website/public/demo/` for the interactive showcase. Hover surface card media under `public/demo/card/*.webp` (720x450 frames and 540x338 real close-up crops) plus `public/demo/tui-welcome.webm` and `public/demo/tui-welcome.mp4` are transcoded from the same real captures.
- Playwright E2E across 1280x720, 1440x900, 1920x1080, and 390x844, dark and light themes, EN and TR, plus bilingual blog routes, RSS, hover surface cards, ecosystem strip, and fact sheet.
- Lighthouse CI budgets (`lighthouserc.json`): Performance >= 90, Accessibility >= 95, Best Practices >= 95, SEO >= 95 on `/`, `/tr/`, `/blog/`, and `/tr/blog/` using desktop preset, 3 runs, and Playwright's Chromium.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm dev               # fetch release metadata, then VitePress dev
pnpm build             # fetch release, build, publish release.json, llms-full.txt, sitemap.xml, bilingual RSS
pnpm verify            # source and dist checks (metadata, JSON-LD, FAQ parity, links, sitemap, bilingual blog/RSS, public files, guards)
pnpm test:release      # node:test unit tests for the release resolver
pnpm test:llms         # node:test unit tests for the llms-full generator
pnpm test:blog         # node:test unit tests for both RSS feeds
pnpm test:e2e          # Playwright E2E against the built preview
pnpm release:refresh   # refresh the cached fallback from the live GitHub release
pnpm screenshots -- --out screenshots   # capture viewport/theme/locale matrix
CHROME_PATH="$(node -e "import('playwright').then((m) => console.log(m.chromium.executablePath()))")" pnpm dlx @lhci/cli@0.18.0 autorun --config=./lighthouserc.json
node scripts/lighthouse-summary.mjs     # print median Lighthouse scores from test-results/lighthouse
```

## Real product showcase

The hero renders `ProductShowcase.vue` instead of a static terminal. Four tabs (`fcode`, `fsecurity`, `fmath`, `freverse`) each render a replayable command/output step sequence with copy controls, links, and real product captures for fcode. Tabs follow `role="tablist"`/`tab`/`tabpanel`, roving tabindex, ArrowLeft/Right/Home/End, and `data-product` accent scoping. Replay runs only on user activation and reveals all steps immediately under `prefers-reduced-motion: reduce`. Copy lives in `.vitepress/theme/copy.ts`; step outputs for fsecurity, fmath, and freverse were extracted from real v0.1.0 local runs, and fcode step output derives from the live release version and documented engine lifecycle. Hero and fcode docs links carry an explicit `target` attribute so VitePress's SPA router never intercepts same-origin `/fcode/` navigation.

## Hover surface cards, ecosystem strip, and fact sheet

- `SurfaceCards.vue` and `SurfaceCard.vue` render four real surfaces (`Desktop`, `Terminal`, `Swarm`, `Verticals`) as a 4-up strip (2-up at <= 1040px, 1-up at <= 640px). At rest each card shows the first real snapshot. On hover or keyboard focus (`@mouseenter` / `@focusin`) it sets `data-surface-active="true"` and cycles real capture frames every 1700ms (Desktop: Sessions, Notes, MCP, Automations; Swarm and Verticals: full capture plus real close-up crop) or plays the self-hosted TUI capture video (`preload="none"`, WebM then MP4, `muted loop playsinline`, still hidden only after `requestVideoFrameCallback`). Leaving pauses, resets frame and video, and restores the still. `prefers-reduced-motion: reduce` and Save-Data keep stills and never load or play video. See `brand/docs/WEB_SYSTEM.md` section 11.
- `EcosystemStrip.vue` and `LogoMark.vue` render the honest "Built on & works with" strip with 15 inline monochrome SVG marks (Core & standards, Infrastructure & code signing, Supported providers) in `currentColor`, muted at rest and ink/accent on fine-pointer hover. The micro-label is "Built on open standards and native Rust. Connects to 330+ model providers." (TR: "Açık standartlar ve yerel Rust üzerine kurulu. 330+ model sağlayıcısına bağlanır."). It never claims "Trusted by" or "Sponsored by", and SignPath Foundation's approved OSS signing status is stated with the HSM certificate caveat. See `brand/docs/WEB_SYSTEM.md` section 12.
- The `#facts` section renders the concise AIO/GEO definition and a five-row product comparison table with the live `fcode` version and locale-correct links to fcode docs, benchmarks, security, and `llms-full.txt`.

## Live fcode release sync

The portal must never display a hardcoded version. `scripts/fetch-release.mjs` resolves the latest release for `ftooling/fcode` during each build:

1. GitHub Releases API (`releases/latest`, non-draft, non-prerelease). Uses `GITHUB_TOKEN` when present.
2. `FCODE_RELEASE_TAG` environment override for controlled builds.
3. `.vitepress/data/release-fallback.json` cached fallback.

The resolved metadata is written to `.vitepress/generated/release.json` (gitignored), imported by the SSR build, copied to `dist/release.json`, and injected into `dist/llms-full.txt` at build time. Fresh `github-api` builds make no request to the GitHub API. Builds using the `env` or `fallback-cache` source, and builds whose embedded `fetchedAt` is older than the 6-hour freshness window (`RELEASE_MAX_AGE_MS` in `.vitepress/theme/release.ts`), retry the live API once on mount and self-heal silently. Refresh the cached fallback after a release with `pnpm release:refresh`. In CI (`CI=true`), `pnpm verify` refuses to pass unless the build resolved live `github-api` metadata (override only with `ALLOW_RELEASE_FALLBACK=1` for intentional offline builds), so a cached fallback can never deploy stale data.

`.github/workflows/pages.yml` rebuilds the site on push, hourly schedule (`23 * * * *`), `workflow_dispatch`, and `repository_dispatch` with `event_type: fcode-release`. GitHub schedules are best-effort and can be delayed or dropped, so releases should also dispatch the `fcode-release` explicitly. After a deploy from a push to `main`, the workflow runs an `indexnow` job (no permissions, best effort) that posts `/`, `/tr/`, both blog indexes, all eight engineering posts (four EN and four TR), `/fcode/`, and `/fcode/tr/` to `https://api.indexnow.org/indexnow` using the checked-in 32-hex key file in `public/`.

`.github/workflows/link-check.yml` runs on pull requests, weekly schedule, and `workflow_dispatch`: it builds the site and runs pinned `lycheeverse/lychee-action` twice, offline for internal built-site and markdown links and online for external destinations (same-origin URLs are verified locally so PRs never depend on a fresh deploy). `.github/workflows/lighthouse.yml` runs on pull requests, pushes to `main`, weekly schedule, and `workflow_dispatch`, enforcing `lighthouserc.json` thresholds with `@lhci/cli@0.18.0` and Playwright Chromium, then summarizes median scores and uploads reports.

## Ecosystem catalog

- `fcode` is featured with the live release tag/date and five v1.0.7 highlights: OS shell sandboxing (Linux Landlock, macOS Seatbelt SBPL, Windows AppContainer), multi-repo diagnostics and active-turn queueing, native black-box `crates/fcode-eval` CTRF harness, hardened `install.sh`/`install.ps1` checksum parsing, and SignPath Foundation test-signing verified (production Authenticode pending the HSM release certificate; SHA256SUMS.txt until then).
- `fsecurity` (v0.1.0), `fmath` (v0.1.0), and `freverse` (v0.1.0) render as preview release cards: the GitHub releases ship Linux artifacts with SHA256SUMS.txt, and other platforms build from source with Rust 1.90+. `vertical-template` (v0.1.0) is a source release with no binary assets. Every card links its repository, release tag, and real capabilities with an explicit boundary.
- `freverse` renders as a preview release card with Acid Lime `#84CC16`, pure-Rust goblin 0.10.7 ELF/PE/Mach-O inspection, a SQLite evidence ledger, 10 schema-locked MCP tools, 4 declarative panels, `/reverse` plus `/decompile` modes, and the static-only fail-closed M0 boundary.
- The brand family section renders all six marks and links to `ftooling/brand`, the tokens, and `docs/WEB_SYSTEM.md`.

## Engineering blog

- `/blog/` (EN) and `/tr/blog/` (TR) are full VitePress markdown sections with locale-aware `BlogLayout.vue`, `BlogIndex.vue`, and a custom `BlogIndex` component sharing the portal header/footer geometry and theme toggle.
- Post pages get a 2px Signal Red reading progress bar, an editorial header (tag pills, Archivo H1, standfirst, linked author byline, publish and updated dates, reading time, RSS pill), a two-column desktop reading grid with a `68ch` prose column and sticky H2/H3 scroll-spy table of contents, a `<details>` drawer at `<= 1080px`, prev/next post navigation, and a builder sign-off CTA card with a copyable install command, GitHub, docs, and issue links. Editorial markdown components are `.post-tldr`, `.post-warstory`, `.post-diagram` (theme-aware inline SVG), `.post-compare` (horizontal-scroll tables), and `.post-answer`.
- `BlogIndex.vue` renders a full-width featured lead post card (tags, TL;DR preview, date, reading time, RSS button) followed by a two-column grid of the remaining post cards.
- Post metadata lives in `.vitepress/data/blog-posts.json` keyed by `en` and `tr` (slug, path, title, description, tldr, date, optional updated, readingMinutes, tags). The same metadata drives `sitemap.xml`, bidirectional `hreflang` alternates, localized `Blog`/`BlogPosting`/`BreadcrumbList` JSON-LD, Open Graph article tags (including `article:modified_time` when updated), and both RSS feeds. Inline head tags are generated in `.vitepress/config.mts` (`buildBlogHead`), including `og:locale`, `og:locale:alternate`, and `inLanguage` (`en-US` / `tr-TR`).
- The EN/TR switcher maps `/blog/` <-> `/tr/blog/` and `/blog/<slug>` <-> `/tr/blog/<slug>`, writes `localStorage["ftooling-locale"]`, and never redirects explicit URLs.
- `scripts/postbuild.mjs` writes `dist/sitemap.xml` via `scripts/sitemap.mjs` (12 URLs, each with `xhtml:link` `hreflang` en/tr/x-default) and both `dist/blog/rss.xml` and `dist/tr/blog/rss.xml` via `scripts/blog-rss.mjs`. Tests live in `scripts/blog-rss.test.mjs`.
- Published posts in both locales: `one-sqlite-wal-daemon-and-anchored-edits`, `vertical-packs-and-fail-closed-domain-tools`, `os-sandboxing-and-black-box-evals`, and `local-first-rust-coding-agent-architecture`, with grounded code, benchmark figures, audit notes, file paths, and boundaries. TR posts link to `/fcode/tr/` with `target="_self"`; EN posts link to `/fcode/` with `target="_self"`. Turkish pages never apply CSS `text-transform: uppercase` to English brand, product, OS, or technical terms.

## Bilingual and theme behavior

- English at `/`, Turkish at `/tr/`; the bilingual blog mirrors `/blog/` at `/tr/blog/`. Each page carries its own `html lang`, title, description, canonical, bidirectional hreflang alternates (`en`, `tr`, `x-default`), Open Graph and Twitter tags (including locale-specific `og:image` and alt text), and JSON-LD.
- The shared locale key is `localStorage["ftooling-locale"]` (`en` or `tr`), synced on load from the URL and on every EN/TR toggle. Explicit URLs (bookmarks, crawlers, `/blog/`, `/tr/blog/`, posts) are never redirected; only the bare root `/` honors a stored Turkish preference and replaces to `/tr/`.
- Every link from the portal or blog to fcode docs is locale-correct and uses `target="_self"`: EN pages link to `https://ftooling.dev/fcode/...`, TR pages link to `https://ftooling.dev/fcode/tr/...` (including `/benchmarks`, `/standards`, `/security`). Off-site links keep `target="_blank"` with `rel="noopener noreferrer"`.
- Dark is the default theme. The toggle stores `ft-theme` (`dark` or `light`) and swaps marks between the on-dark and on-light SVG variants before paint. The blog layout uses the same storage key and initial script.

## Social previews, structured data, and AI surfaces

- Open Graph and Twitter/X on root and `/tr/`: `og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:locale`, `og:locale:alternate`, `og:image`, `og:image:secure_url`, `og:image:type` (`image/png`), `og:image:width` (`1200`), `og:image:height` (`630`), `og:image:alt`, and matching `summary_large_image` Twitter tags. EN uses `/og-image-en.png`, TR uses `/og-image-tr.png`; `/og-image.png` stays as the EN alias. EN blog pages use `/og-image-en.png` and TR blog pages use `/og-image-tr.png`, with `og:type=article` on posts, localized `og:locale` / `og:locale:alternate`, `article:published_time`/`article:author`/`article:tag`, and a locale RSS alternate link.
- JSON-LD `@graph` on root/TR: `Organization` (logo, contacts, `sameAs`), `WebSite` (localized `inLanguage`), `SoftwareApplication` for `fcode` (live `softwareVersion`, `DeveloperApplication`, OS list, AGPL-3.0-or-later, free offer, `codeRepository`, `downloadUrl`, `softwareHelp`), and `FAQPage`. FAQ rich results are retired in Google Search, so the `FAQPage` node exists for entity clarity and other engines, and every question and answer must match the visible `#faq` ledger exactly. Copy for the FAQ lives in `.vitepress/theme/copy.ts` (`faq` block) and feeds both the page and JSON-LD.
- Blog JSON-LD: `Organization`, localized `WebSite`, localized `Blog` (`@id` `/blog/#blog` or `/tr/blog/#blog`, `inLanguage` `en-US` or `tr-TR`, `blogPost` references), `BreadcrumbList` on both index and post pages, and localized `BlogPosting` on each post (`headline`, `description`, `author` Person, `publisher` Organization ftooling, `datePublished`, `dateModified`, `inLanguage`, `mainEntityOfPage`, `image` matching the locale OG card, `isPartOf` matching the locale Blog).
- `public/llms.txt`: concise llmstxt.org index that never pins the live fcode release version, listing all four EN and four TR blog posts with one-line descriptions, both RSS feeds, the v1.0.7-rc.3 prerelease note (without replacing Latest), `/fcode/tr/`, benchmarks, security, and standards links. `dist/llms-full.txt`: generated in `scripts/postbuild.mjs` by `scripts/llms-full.mjs` from live release metadata, covering the live stable release, the v1.0.7-rc.3 prerelease highlights, v1.0.6 architecture and benchmarks (CI run 51396888809) with vintage and caveats, standards, install commands, code signing status, product boundaries, bilingual blog links, brand contract, and FAQ. Pages link to it via `link rel="describedby"`.
- `public/robots.txt`: wildcard allow plus explicit allow groups for Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-SearchBot, Claude-User, GPTBot, ClaudeBot, Google-Extended, Applebot, and Yandex, referencing `llms.txt`, `llms-full.txt`, and both sitemaps.
- `public/site.webmanifest`: canonical `192x192` and `512x512` PNG icons, Obsidian `#090d12` theme and background colors.
- `public/.well-known/security.txt`: RFC 9116 contact file for `security@ftooling.dev` with a future expiry; renew the `Expires` field before it lapses.
- `public/<32-hex>.txt`: IndexNow key file. Keep it identical to the `INDEXNOW_KEY` value in `.github/workflows/pages.yml`.

## Guards

`pnpm verify` fails on stale version strings, em-dashes (U+2014), hype phrases, banned Turkish terminology, wordmark typos, non-hairline or non-mask gradients (only `--ft-grid-line` grid hairlines and radial-gradient masks are allowed), retired cyan and purple hexes, broken internal links, missing per-locale or blog metadata, canonical or bidirectional hreflang drift, OG/Twitter image drift, invalid JSON-LD graphs, FAQ schema without visible parity, missing blog pages, editorial components, inline SVG diagrams, or bilingual RSS entries, stale or missing `llms-full.txt`, missing `robots.txt` allow groups, private infrastructure names, banned Turkish phrases, and missing `site.webmanifest` or `security.txt`, IndexNow key or workflow drift, sitemap `lastmod`, page-set, or alternate regressions, legacy `ft-locale` usage, missing or mislocalized fcode links, missing surface cards or ecosystem strip, fact-sheet drift, and missing public files. `pnpm test:e2e` checks the same contracts in a real browser across viewports, themes, and locales, including showcase tabs/copy/replay/reduced motion, hover surface cards (hover, focus, reduced motion, Save-Data), ecosystem strip, fact sheet, bilingual blog routes and switcher, locale memory, RSS, PNG dimensions, and zero third-party requests. Only `scripts/live-qa.mjs` uses the approved Clarity allowlist when auditing the live site. `zizmor` and `actionlint` run clean on all workflows, and Lighthouse CI enforces the budgets in `lighthouserc.json`.
