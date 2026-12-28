// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  isApprovedThirdPartyRequest,
  partitionThirdPartyRequests,
} from './approved-third-party.mjs'

test('approves the real Clarity URLs for the configured project', () => {
  const approved = [
    'https://www.clarity.ms/tag/zyxkvr3xge',
    'https://scripts.clarity.ms/0.8.59/clarity.js',
    'https://a.clarity.ms/collect',
    'https://z.clarity.ms/c.gif?foo=1',
    'https://c.bing.com/c.gif?ct=img',
  ]
  for (const url of approved) {
    assert.equal(isApprovedThirdPartyRequest(url), true, url)
  }
  const { approved: kept, unexpected } = partitionThirdPartyRequests(approved, 'https://ftooling.dev')
  assert.deepEqual(unexpected, [])
  assert.deepEqual(kept, approved)
})

test('refuses lookalikes, wrong projects, and non-Clarity endpoints', () => {
  const refused = [
    'https://www.clarity.ms/tag/otherproject',
    'http://www.clarity.ms/tag/zyxkvr3xge',
    'https://www.clarity.ms.evil.example/tag/zyxkvr3xge',
    'https://evilclarity.ms/tag/zyxkvr3xge',
    'https://ab.clarity.ms/collect',
    'https://c.bing.com/other',
    'https://example.com/?next=https://www.clarity.ms/tag/zyxkvr3xge',
    'not a url',
  ]
  for (const url of refused) {
    assert.equal(isApprovedThirdPartyRequest(url), false, url)
  }
  const { approved, unexpected } = partitionThirdPartyRequests(
    ['https://ftooling.dev/blog/', ...refused],
    'https://ftooling.dev',
  )
  assert.deepEqual(approved, [])
  assert.deepEqual(unexpected, refused)
})

test('inline Clarity loader checks Do Not Track and Global Privacy Control', () => {
  const config = fs.readFileSync(new URL('../.vitepress/config.mts', import.meta.url), 'utf8')
  assert.match(config, /const clarityAnalytics = `.*zyxkvr3xge.*`/s)
  assert.match(config, /window\.navigator\.doNotTrack!=='1'/)
  assert.match(config, /window\.doNotTrack!=='1'/)
  assert.match(config, /window\.navigator\.globalPrivacyControl!==true/)
  // Restricted to production hosts, not localhost.
  assert.match(config, /location\.hostname!=='localhost'/)
  assert.match(config, /location\.hostname!=='127\.0\.0\.1'/)
})
