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
    'fmath: blueprint formal verification tool',
    'fsecurity: blueprint security audit tool',
    'BLUEPRINT (EN) and TASLAK (TR)',
    'https://ftooling.dev/llms.txt',
  ]) {
    assert.ok(text.includes(needle), `missing ${needle}`)
  }
})

test('llms-full carries no stale version and no banned punctuation', () => {
  const text = buildLlmsFull(sample)
  assert.equal(text.includes(RETIRED), false)
  assert.equal(text.includes('\u2014'), false)
  assert.match(text, /7\/7 \(100\.0%\)/)
  assert.match(text, /50552398228/)
})

test('llms-full never marks blueprint products as installable', () => {
  const text = buildLlmsFull(sample)
  assert.ok(text.includes('No public binary, repository, package, version, benchmark, or install command exists.'))
  assert.ok(text.includes('fcode is the only shipped product.'))
})
