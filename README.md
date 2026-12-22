# ftooling.dev

Portal site for `ftooling` at <https://ftooling.dev>. Built with VitePress and a custom theme that consumes the `ftooling/brand` tokens and product marks.

The `fcode` docs live in a separate repository (`ftooling/fcode`) and deploy to the `/fcode/` subpath on the same domain. This repository owns only the root site (`/` and `/tr/`).

## Stack

- VitePress 2 alpha as static site generator with a fully custom Vue theme (no default theme CSS or runtime).
- Archivo variable and IBM Plex Mono self-hosted from `/fonts` (SIL OFL, licenses included). No third-party font CDNs, analytics, or scripts.
- Shared tokens synced from `ftooling/brand`: `.vitepress/theme/tokens.css` and `public/marks/*.svg`.
- Per-locale Open Graph cards synced from `ftooling/brand/social`: `public/og-image.png` (EN alias), `public/og-image-en.png`, and `public/og-image-tr.png` (all `1200x630` PNG). Do not regenerate cards in this repo; change copy or layout in `ftooling/brand` and copy the two `ftooling-og-*` files here.
- Playwright E2E across 1280x720, 1440x900, 1920x1080, and 390x844, dark and light themes, EN and TR.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm dev               # fetch release metadata, then VitePress dev
pnpm build             # fetch release, build, publish dist/release.json and dist/llms-full.txt
pnpm verify            # source and dist checks (metadata, JSON-LD, FAQ parity, links, sitemap, public files, guards)
pnpm test:release      # node:test unit tests for the release resolver
pnpm test:llms         # node:test unit tests for the llms-full generator
pnpm test:e2e          # Playwright E2E against the built preview
pnpm release:refresh   # refresh the cached fallback from the live GitHub release
pnpm screenshots -- --out /tmp/ftooling-shots   # capture viewport/theme/locale matrix
```

## Live fcode release sync

The portal must never display a hardcoded version. `scripts/fetch-release.mjs` resolves the latest release for `ftooling/fcode` during each build:

1. GitHub Releases API (`releases/latest`, non-draft, non-prerelease). Uses `GITHUB_TOKEN` when present.
2. `FCODE_RELEASE_TAG` environment override for controlled builds.
3. `.vitepress/data/release-fallback.json` cached fallback.

The resolved metadata is written to `.vitepress/generated/release.json` (gitignored), imported by the SSR build, copied to `dist/release.json`, and injected into `dist/llms-full.txt` at build time. Fresh `github-api` builds make zero third-party requests. Builds using the `env` or `fallback-cache` source, and builds whose embedded `fetchedAt` is older than the 6-hour freshness window (`RELEASE_MAX_AGE_MS` in `.vitepress/theme/release.ts`), retry the live API once on mount and self-heal silently. Refresh the cached fallback after a release with `pnpm release:refresh`. In CI (`CI=true`), `pnpm verify` refuses to pass unless the build resolved live `github-api` metadata (override only with `ALLOW_RELEASE_FALLBACK=1` for intentional offline builds), so a cached fallback can never deploy stale data.

`.github/workflows/pages.yml` rebuilds the site on push, hourly schedule (`23 * * * *`), `workflow_dispatch`, and `repository_dispatch` with `event_type: fcode-release`. GitHub schedules are best-effort and can be delayed or dropped, so releases should also dispatch the `fcode-release` explicitly. An fcode release workflow can notify the portal with:

```bash
gh api repos/ftooling/ftooling.github.io/dispatches -f event_type=fcode-release
```

After a deploy from a push to `main`, the workflow runs an `indexnow` job (no permissions, best effort) that posts `/`, `/tr/`, and `/fcode/` to `https://api.indexnow.org/indexnow` using the checked-in 32-hex key file in `public/`.

## Bilingual and theme behavior

- English at `/`, Turkish at `/tr/`. Each page carries its own `html lang`, title, description, canonical, hreflang alternates, Open Graph and Twitter tags (including locale-specific `og:image` and alt text), and JSON-LD.
- The language switcher stores the choice in `localStorage` (`ft-locale`). Returning Turkish readers on `/` are sent to `/tr/`; choosing EN on `/tr/` clears that redirect.
- Dark is the default theme. The toggle stores `ft-theme` (`dark` or `light`) and swaps marks between the on-dark and on-light SVG variants before paint.

## Social previews, structured data, and AI surfaces

- Open Graph and Twitter/X: `og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:locale`, `og:locale:alternate`, `og:image`, `og:image:secure_url`, `og:image:type` (`image/png`), `og:image:width` (`1200`), `og:image:height` (`630`), `og:image:alt`, and the matching `summary_large_image` Twitter tags. EN uses `/og-image-en.png`, TR uses `/og-image-tr.png`; `/og-image.png` stays as the EN alias.
- JSON-LD `@graph` on both pages: `Organization` (logo, contacts, `sameAs`), `WebSite` (localized `inLanguage`), `SoftwareApplication` for `fcode` (live `softwareVersion`, `DeveloperApplication`, OS list, AGPL-3.0-or-later, free offer, `codeRepository`, `downloadUrl`, `softwareHelp`), and `FAQPage`. FAQ rich results are retired in Google Search, so the `FAQPage` node exists for entity clarity and other engines, and every question and answer must match the visible `#faq` ledger exactly. Copy for the FAQ lives in `.vitepress/theme/copy.ts` (`faq` block) and feeds both the page and JSON-LD.
- `public/llms.txt`: concise llmstxt.org v2.1 index that never pins a version. `dist/llms-full.txt`: generated in `scripts/postbuild.mjs` by `scripts/llms-full.mjs` from live release metadata, covering architecture, standards, verified benchmarks with caveats, install commands, blueprint scope, brand contract, and FAQ. Pages link to it via `link rel="describedby"`.
- `public/robots.txt`: wildcard allow plus explicit allow groups for Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot, Applebot, and Yandex, with both sitemaps.
- `public/site.webmanifest`: canonical `192x192` and `512x512` PNG icons, Obsidian `#090d12` theme and background colors.
- `public/.well-known/security.txt`: RFC 9116 contact file for `security@ftooling.dev` with a future expiry; renew the `Expires` field before it lapses.
- `public/<32-hex>.txt`: IndexNow key file. Keep it identical to the `INDEXNOW_KEY` value in `.github/workflows/pages.yml`.

## Guards

`pnpm verify` fails on stale version strings, em-dashes (U+2014), hype phrases, banned Turkish terminology, wordmark typos, non-hairline gradients, retired cyan or purple hexes, broken internal links, missing per-locale metadata, OG/Twitter image drift, invalid JSON-LD graphs, FAQ schema without visible parity, stale or missing `llms-full.txt`, missing `robots.txt` allow groups, missing `site.webmanifest` or `security.txt`, IndexNow key or workflow drift, sitemap `lastmod` or alternate regressions, and missing public files. `pnpm test:e2e` checks the same contracts in a real browser across viewports, themes, and locales, including PNG dimensions and zero third-party requests.
