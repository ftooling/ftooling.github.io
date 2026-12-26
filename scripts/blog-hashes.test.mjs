// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const POSTS = [
  'blog/one-sqlite-wal-daemon-and-anchored-edits.md',
  'tr/blog/one-sqlite-wal-daemon-and-anchored-edits.md',
]

const ANCHOR_RE = /\b\d+#([0-9a-f]{8})\|(.*)$/gm

test('LINE#HASH blog examples match SHA-256 prefixes of shown line content', () => {
  let verified = 0
  for (const rel of POSTS) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    for (const match of content.matchAll(ANCHOR_RE)) {
      const [, expected, line] = match
      const actual = crypto.createHash('sha256').update(line, 'utf8').digest('hex').slice(0, 8)
      assert.equal(actual, expected, `${rel}: hash mismatch for ${JSON.stringify(line)}`)
      verified += 1
    }
  }
  assert.ok(verified >= 8, `expected at least 8 verified LINE#HASH lines across EN/TR, got ${verified}`)
})
