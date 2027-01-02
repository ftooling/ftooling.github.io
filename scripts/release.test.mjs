// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Unit tests for the client-side release freshness policy that the VitePress
// theme ships. Live `github-api` builds must never become stale in the
// browser, otherwise the portal calls api.github.com and live QA fails on the
// approved third-party allowlist (issue #31).

import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { isReleaseStale } from '../.vitepress/theme/release-policy.mjs'

function githubApiRelease(fetchedAt) {
  return {
    tag: 'v1.1.0',
    version: '1.1.0',
    name: 'fcode v1.1.0',
    publishedAt: '2026-12-01T00:00:00Z',
    htmlUrl: 'https://github.com/ftooling/fcode/releases/tag/v1.1.0',
    assetsCount: 3,
    checksumsUrl: 'https://github.com/ftooling/fcode/releases/download/v1.1.0/SHA256SUMS.txt',
    source: 'github-api',
    fetchedAt,
  }
}

test('github-api metadata never goes stale, however old the fetchedAt is', () => {
  assert.equal(isReleaseStale(githubApiRelease(new Date().toISOString())), false)
  // Regression for issue #31: a skipped hourly cron used to age this past the
  // old six-hour window and flip the portal onto api.github.com polling.
  assert.equal(isReleaseStale(githubApiRelease('2020-01-01T00:00:00Z')), false)
  assert.equal(isReleaseStale(githubApiRelease('2026-01-01T00:00:00Z')), false)
})

test('github-api metadata with an unreadable fetchedAt self-heals once', () => {
  assert.equal(isReleaseStale(githubApiRelease('')), true)
  assert.equal(isReleaseStale(githubApiRelease('not-a-date')), true)
  assert.equal(isReleaseStale(githubApiRelease(undefined)), true)
})

test('env and fallback-cache builds always retry the live API once on mount', () => {
  const fetchedAt = new Date().toISOString()
  assert.equal(isReleaseStale({ ...githubApiRelease(fetchedAt), source: 'env' }), true)
  assert.equal(isReleaseStale({ ...githubApiRelease(fetchedAt), source: 'fallback-cache' }), true)
})

test('missing or unknown release sources are treated as stale', () => {
  assert.equal(isReleaseStale(null), true)
  assert.equal(isReleaseStale(undefined), true)
  assert.equal(isReleaseStale({}), true)
  assert.equal(isReleaseStale({ source: 'github-cache', fetchedAt: new Date().toISOString() }), true)
})

test('release.ts delegates staleness to release-policy.mjs with no age window', () => {
  const source = fs.readFileSync(new URL('../.vitepress/theme/release.ts', import.meta.url), 'utf8')
  assert.match(source, /from '\.\/release-policy\.mjs'/)
  assert.ok(
    !source.includes('RELEASE_MAX_AGE_MS'),
    'release.ts must not reintroduce a client-side freshness window for github-api builds',
  )
})
