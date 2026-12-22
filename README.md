# ftooling.dev

Portal site for `ftooling` at <https://ftooling.dev>. Built with VitePress and a custom theme that consumes the `ftooling/brand` tokens and product marks.

The `fcode` docs live in a separate repository (`ftooling/fcode`) and deploy to the `/fcode/` subpath on the same domain. This repository owns only the root site (`/` and `/tr/`).

## Stack

- VitePress 2 alpha as static site generator with a fully custom Vue theme (no default theme CSS or runtime).
- Archivo variable and IBM Plex Mono self-hosted from `/fonts` (SIL OFL, licenses included). No third-party font CDNs, analytics, or scripts.
- Shared tokens synced from `ftooling/brand`: `.vitepress/theme/tokens.css` and `public/marks/*.svg`.
- Playwright E2E across 1280x720, 1440x900, 1920x1080, and 390x844, dark and light themes, EN and TR.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm dev               # fetch release metadata, then VitePress dev
pnpm build             # fetch release, build, publish dist/release.json
pnpm verify            # source and dist checks (metadata, links, sitemap, guards)
pnpm test:release      # node:test unit tests for the release resolver
pnpm test:e2e          # Playwright E2E against the built preview
pnpm release:refresh   # refresh the cached fallback from the live GitHub release
pnpm og:generate       # re-render public/og-image.png
pnpm screenshots -- --out /tmp/ftooling-shots   # capture viewport/theme/locale matrix
```

## Live fcode release sync

The portal must never display a hardcoded version. `scripts/fetch-release.mjs` resolves the latest release for `ftooling/fcode` during each build:

1. GitHub Releases API (`releases/latest`, non-draft, non-prerelease). Uses `GITHUB_TOKEN` when present.
2. `FCODE_RELEASE_TAG` environment override for controlled builds.
3. `.vitepress/data/release-fallback.json` cached fallback.

The resolved metadata is written to `.vitepress/generated/release.json` (gitignored), imported by the SSR build, and copied to `dist/release.json`. Fresh `github-api` builds make zero third-party requests. Builds using the `env` or `fallback-cache` source, and builds whose embedded `fetchedAt` is older than the 6 hour freshness window (`RELEASE_MAX_AGE_MS` in `.vitepress/theme/release.ts`), retry the live API once on mount and self-heal silently. Refresh the cached fallback after a release with `pnpm release:refresh`. In CI (`CI=true`), `pnpm verify` refuses to pass unless the build resolved live `github-api` metadata (override only with `ALLOW_RELEASE_FALLBACK=1` for intentional offline builds), so a cached fallback can never deploy stale data.

`.github/workflows/pages.yml` rebuilds the site on push, hourly schedule (`23 * * * *`), `workflow_dispatch`, and `repository_dispatch` with `event_type: fcode-release`. GitHub schedules are best-effort and can be delayed or dropped, so releases should also dispatch `fcode-release` explicitly. An fcode release workflow can notify the portal with:

```bash
gh api repos/ftooling/ftooling.github.io/dispatches -f event_type=fcode-release
```

## Bilingual and theme behavior

- English at `/`, Turkish at `/tr/`. Each page carries its own `html lang`, title, description, canonical, hreflang alternates, Open Graph locale, and JSON-LD.
- The language switcher stores the choice in `localStorage` (`ft-locale`). Returning Turkish readers on `/` are sent to `/tr/`; choosing EN on `/tr/` clears that redirect.
- Dark is the default theme. The toggle stores `ft-theme` (`dark` or `light`) and swaps marks between the on-dark and on-light SVG variants before paint.

## Guards

`pnpm verify` fails on stale version strings, em-dashes (U+2014), hype phrases, banned Turkish terminology, wordmark typos, non-hairline gradients, retired cyan or purple hexes, broken internal links, missing per-locale metadata, sitemap `lastmod` or alternate regressions, and missing public files.
