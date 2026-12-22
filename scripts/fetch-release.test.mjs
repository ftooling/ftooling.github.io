// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import {
  API_URL,
  TAG_PATTERN,
  fetchLiveRelease,
  fromApi,
  normalizeRelease,
  normalizeTag,
  readFallback,
  resolveRelease,
} from './fetch-release.mjs'

const quietLog = { warn() {} }

function apiPayload(overrides = {}) {
  return {
    tag_name: 'v9.8.7',
    name: 'fcode v9.8.7',
    published_at: '2026-12-21T18:02:24Z',
    html_url: 'https://github.com/ftooling/fcode/releases/tag/v9.8.7',
    draft: false,
    prerelease: false,
    assets: [{ name: 'a' }, { name: 'b' }],
    ...overrides,
  }
}

function writeFallback(overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ftooling-release-'))
  const file = path.join(dir, 'release-fallback.json')
  fs.writeFileSync(
    file,
    JSON.stringify({
      tag: 'v1.2.3',
      name: 'fcode v1.2.3',
      publishedAt: '2026-12-01T00:00:00Z',
      htmlUrl: 'https://github.com/ftooling/fcode/releases/tag/v1.2.3',
      assetsCount: 4,
      checksumsUrl: 'https://github.com/ftooling/fcode/releases/download/v1.2.3/SHA256SUMS.txt',
      savedAt: '2026-12-01T00:05:00Z',
      ...overrides,
    }),
  )
  return file
}

test('tag normalization accepts v-prefixed and bare semver, rejects garbage', () => {
  assert.equal(normalizeTag('v1.0.4'), 'v1.0.4')
  assert.equal(normalizeTag('1.0.5'), 'v1.0.5')
  assert.equal(normalizeTag('v2.0.0-rc.1'), 'v2.0.0-rc.1')
  assert.equal(normalizeTag('latest'), null)
  assert.equal(normalizeTag('v1.0'), null)
  assert.equal(normalizeTag(''), null)
  assert.match('v1.0.4', TAG_PATTERN)
})

test('normalizeRelease derives version, links, and checksums', () => {
  const release = normalizeRelease(
    { tag: '1.4.0', name: 'fcode v1.4.0', publishedAt: '2026-01-02T03:04:05Z', assetsCount: 9 },
    'env',
    '2026-01-02T00:00:00Z',
  )
  assert.equal(release.tag, 'v1.4.0')
  assert.equal(release.version, '1.4.0')
  assert.equal(release.htmlUrl, 'https://github.com/ftooling/fcode/releases/tag/v1.4.0')
  assert.equal(
    release.checksumsUrl,
    'https://github.com/ftooling/fcode/releases/download/v1.4.0/SHA256SUMS.txt',
  )
  assert.equal(release.source, 'env')
  assert.equal(release.assetsCount, 9)
})

test('fromApi rejects drafts, prereleases, and malformed tags', () => {
  assert.throws(() => fromApi(apiPayload({ draft: true })), /draft or prerelease/)
  assert.throws(() => fromApi(apiPayload({ prerelease: true })), /draft or prerelease/)
  assert.throws(() => fromApi(apiPayload({ tag_name: 'nightly' })), /invalid tag_name/)
  const release = fromApi(apiPayload())
  assert.equal(release.tag, 'v9.8.7')
  assert.equal(release.version, '9.8.7')
  assert.equal(release.assetsCount, 2)
})

test('fetchLiveRelease sends GitHub headers and token when provided', async () => {
  let seen = null
  const fetchImpl = async (url, options) => {
    seen = { url, options }
    return { ok: true, status: 200, json: async () => apiPayload() }
  }
  const release = await fetchLiveRelease({ fetchImpl, token: 'test-token' })
  assert.equal(seen.url, API_URL)
  assert.equal(seen.options.headers.Authorization, 'Bearer test-token')
  assert.equal(seen.options.headers.Accept, 'application/vnd.github+json')
  assert.ok(seen.options.headers['User-Agent'])
  assert.ok(seen.options.signal)
  assert.equal(release.source, 'github-api')
  assert.equal(release.tag, 'v9.8.7')
})

test('resolveRelease falls back to env when live API fails', async () => {
  const fallbackFile = writeFallback()
  const fetchImpl = async () => ({ ok: false, status: 503, json: async () => ({}) })
  const release = await resolveRelease({
    fetchImpl,
    env: { FCODE_RELEASE_TAG: '2.5.0', FCODE_RELEASE_PUBLISHED_AT: '2026-12-22T00:00:00Z' },
    fallbackFile,
    log: quietLog,
  })
  assert.equal(release.tag, 'v2.5.0')
  assert.equal(release.version, '2.5.0')
  assert.equal(release.source, 'env')
  assert.equal(release.publishedAt, '2026-12-22T00:00:00Z')
})

test('resolveRelease falls back to cached file when live API fails and env is unset', async () => {
  const fallbackFile = writeFallback()
  const fetchImpl = async () => {
    throw new Error('network down')
  }
  const release = await resolveRelease({ fetchImpl, env: {}, fallbackFile, log: quietLog })
  assert.equal(release.tag, 'v1.2.3')
  assert.equal(release.source, 'fallback-cache')
  assert.equal(release.assetsCount, 4)
})

test('resolveRelease throws when every source is unavailable', async () => {
  const fetchImpl = async () => ({ ok: false, status: 500, json: async () => ({}) })
  await assert.rejects(
    resolveRelease({
      fetchImpl,
      env: {},
      fallbackFile: '/nonexistent/release-fallback.json',
      log: quietLog,
    }),
    /no release metadata/,
  )
})

test('readFallback returns validated cached metadata', () => {
  const fallbackFile = writeFallback()
  const release = readFallback(fallbackFile)
  assert.equal(release.tag, 'v1.2.3')
  assert.equal(release.version, '1.2.3')
  assert.equal(release.source, 'fallback-cache')
})
