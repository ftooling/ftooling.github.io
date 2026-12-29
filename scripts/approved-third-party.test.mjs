// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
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

const TAG_URL = 'https://www.clarity.ms/tag/zyxkvr3xge'

// Runs the inline loader from .vitepress/config.mts in a sandbox with stub
// browser globals and returns the src of every script it injected.
function injectedSources(hostname, signals = {}) {
  const config = fs.readFileSync(new URL('../.vitepress/config.mts', import.meta.url), 'utf8')
  const match = config.match(/const clarityAnalytics = `([\s\S]*?)`\n/)
  assert.ok(match, 'inline clarityAnalytics loader not found in .vitepress/config.mts')
  const injected = []
  const sandbox = {
    location: { hostname },
    document: {
      createElement: () => ({}),
      getElementsByTagName: () => [{ parentNode: { insertBefore: (node) => injected.push(node.src) } }],
    },
  }
  sandbox.window = {
    navigator: {
      doNotTrack: signals.doNotTrack ?? null,
      globalPrivacyControl: signals.globalPrivacyControl ?? false,
    },
    doNotTrack: signals.windowDoNotTrack ?? null,
    addEventListener: (event, fn) => { if (event === 'load') fn() },
    setTimeout: (fn) => fn(),
    requestIdleCallback: (fn) => fn({ didTimeout: false, timeRemaining: () => 50 }),
    __ftClarityLoaded: false,
  }
  vm.runInNewContext(match[1], sandbox)
  return injected
}

test('inline Clarity loader injects on the production host only', () => {
  assert.deepEqual(injectedSources('ftooling.dev'), [TAG_URL])
  for (const hostname of [
    'localhost',
    '127.0.0.1',
    '[::1]',
    'ftooling.local',
    '192.168.1.5',
    'preview.example.com',
    'ftooling.dev.evil.example',
  ]) {
    assert.deepEqual(injectedSources(hostname), [], hostname)
  }
})

test('inline Clarity loader stays out when Do Not Track or Global Privacy Control is set', () => {
  for (const signals of [
    { doNotTrack: '1' },
    { windowDoNotTrack: '1' },
    { globalPrivacyControl: true },
  ]) {
    assert.deepEqual(injectedSources('ftooling.dev', signals), [], JSON.stringify(signals))
  }
})
