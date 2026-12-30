// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import test from 'node:test'
import assert from 'node:assert/strict'
import { buildLlmsFull } from './llms-full.mjs'

const RETIRED = ['v1', '0', '2'].join('.')

const sample = {
  tag: 'v9.8.7',
  version: '9.8.7',
  name: 'fcode v9.8.7',
  publishedAt: '2030-01-02T03:04:05Z',
  htmlUrl: 'https://github.com/ftooling/fcode/releases/tag/v9.8.7',
  assetsCount: 10,
  checksumsUrl: 'https://github.com/ftooling/fcode/releases/download/v9.8.7/SHA256SUMS.txt',
  source: 'test',
}

test('llms-full injects live release fields', () => {
  const text = buildLlmsFull(sample)
  for (const needle of [
    '# ftooling: full technical reference',
    'Tag: v9.8.7',
    'Version: 9.8.7',
    'Published: 2030-01-02',
    sample.htmlUrl,
    sample.checksumsUrl,
    'fcode_9.8.7_x64-setup.exe',
    'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
    'brew install ftooling/tap/fcode',
    'fsecurity: v0.1.0 Linux preview release',
    'fmath: v0.1.0 Linux preview release',
    'vertical-template: v0.1.0 source release template',
    'freverse: v0.1.0 Linux preview release',
    'PREVIEW RELEASE / TEMPLATE; TR: ÖNİZLEME SÜRÜMÜ / ŞABLON',
    'https://github.com/ftooling/freverse/releases/tag/v0.1.0',
    'https://ftooling.dev/llms.txt',
    'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/blog/rss.xml',
    'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
    'https://ftooling.dev/blog/os-sandboxing-and-black-box-evals',
    'https://ftooling.dev/blog/local-first-rust-coding-agent-architecture',
    'https://ftooling.dev/blog/nobody-read-the-output',
    'https://ftooling.dev/blog/kill-command-ended-my-session',
    'https://ftooling.dev/tr/blog/',
    'https://ftooling.dev/tr/blog/rss.xml',
    'https://ftooling.dev/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/tr/blog/vertical-packs-and-fail-closed-domain-tools',
    'https://ftooling.dev/tr/blog/os-sandboxing-and-black-box-evals',
    'https://ftooling.dev/tr/blog/local-first-rust-coding-agent-architecture',
    'https://ftooling.dev/tr/blog/nobody-read-the-output',
    'https://ftooling.dev/tr/blog/kill-command-ended-my-session',
    'v1.0.7',
    'crates/fcode-eval',
    'https://ftooling.dev/fcode/tr/',
    'https://ftooling.dev/fcode/security',
    'https://ftooling.dev/fcode/tr/benchmarks',
    'https://ftooling.dev/fcode/tr/standards',
    'ftooling-locale',
  ]) {
    assert.ok(text.includes(needle), `missing ${needle}`)
  }
})

test('llms-full carries no stale version and no banned punctuation', () => {
  const text = buildLlmsFull(sample)
  assert.equal(text.includes(RETIRED), false)
  assert.equal(text.includes('\u2014'), false)
  assert.match(text, /7\/7 \(100\.0%\)/)
  assert.match(text, /51396888809/)
  assert.equal(text.includes('has not re-run the suite'), false)
  assert.equal(text.includes(['v1', '0', '5'].join('.')), false)
})

test('llms-full keeps source and preview boundaries honest', () => {
  const text = buildLlmsFull(sample)
  assert.ok(text.includes('no binary assets'))
  assert.ok(text.includes('fcode is the only cross-platform GA product'))
  assert.ok(text.includes('v0.1.0 Linux preview release'))
  assert.ok(text.includes('static-only and fail-closed'))
  assert.ok(text.includes('dynamic_disabled'))
  assert.ok(text.includes('Production Authenticode signing activates once the SignPath HSM release certificate is issued'))
})

test('llms-full never labels a prerelease tag as latest stable', () => {
  const pre = buildLlmsFull({
    ...sample,
    tag: 'v1.0.7-rc.4',
    version: '1.0.7-rc.4',
    name: 'fcode v1.0.7-rc.4',
    prerelease: true,
  })
  assert.ok(pre.includes('Channel: prerelease (does not replace Latest)'))
  assert.equal(pre.toLowerCase().includes('latest stable'), false)
})
