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
    'fsecurity: public source security audit vertical (v0.1.0)',
    'fmath: public source formal verification vertical (v0.1.0)',
    'vertical-template: public source Vertical Pack v2 template (v0.1.0)',
    'freverse: M0 blueprint reverse engineering vertical',
    'BLUEPRINT; TR: KAYNAK ÖNİZLEME',
    'https://ftooling.dev/llms.txt',
    'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
  ]) {
    assert.ok(text.includes(needle), `missing ${needle}`)
  }
})

test('llms-full carries no stale version and no banned punctuation', () => {
  const text = buildLlmsFull(sample)
  assert.equal(text.includes(RETIRED), false)
  assert.equal(text.includes('\u2014'), false)
  assert.match(text, /7\/7 \(100\.0%\)/)
  assert.match(text, /51123349979/)
})

test('llms-full keeps source and blueprint boundaries honest', () => {
  const text = buildLlmsFull(sample)
  assert.ok(text.includes('No GitHub release binaries, packages, or installers yet'))
  assert.ok(text.includes('fcode is the only ftooling product with GitHub release binaries'))
  assert.ok(text.includes('Production Authenticode signing activates once the SignPath HSM release certificate is issued'))
})
