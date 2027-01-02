// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Client-side release freshness policy shared by .vitepress/theme/release.ts
// and scripts/release.test.mjs, so the exact shipped logic is unit tested.
// Keep this module free of imports: plain Node loads it for the tests and the
// browser bundle must stay dependency free.
//
// Contract: build-time `github-api` metadata never expires in the browser.
// The hourly pages.yml deploy cron is the only refresher, because the portal
// must never call api.github.com itself. That host is outside the approved
// third-party allowlist (scripts/approved-third-party.mjs), e2e/site.spec.mjs
// asserts zero third-party requests on `github-api` builds, and unauthenticated
// CI runners receive HTTP 403 from it (issue #31).
//
// Only `env` and `fallback-cache` builds, plus `github-api` metadata whose
// `fetchedAt` cannot be parsed, are stale and retry the live API once on mount.

/**
 * @param {{ source?: string, fetchedAt?: string } | null | undefined} release
 * @returns {boolean}
 */
export function isReleaseStale(release) {
  if (!release || release.source !== 'github-api') return true
  return !Number.isFinite(Date.parse(release.fetchedAt))
}
