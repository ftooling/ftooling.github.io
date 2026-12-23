// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildBlogRss, escapeXml, rfc822 } from './blog-rss.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const posts = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'data', 'blog-posts.json'), 'utf8'),
)

test('escapeXml escapes XML metacharacters', () => {
  assert.equal(escapeXml(`a & b < c > d "e" 'f'`), 'a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;')
})

test('rfc822 formats UTC dates and rejects invalid input', () => {
  assert.equal(rfc822('2026-12-23'), 'Wed, 23 Dec 2026 00:00:00 GMT')
  assert.throws(() => rfc822('not-a-date'), /invalid post date/)
})

test('buildBlogRss renders channel metadata and every post', () => {
  const xml = buildBlogRss(posts)
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<rss version="2\.0"/)
  assert.ok(xml.includes('<link>https://ftooling.dev/blog/</link>'))
  assert.ok(xml.includes('href="https://ftooling.dev/blog/rss.xml"'))
  assert.ok(xml.includes('Wed, 23 Dec 2026 00:00:00 GMT'))
  for (const post of posts) {
    const url = `https://ftooling.dev${post.path}`
    assert.ok(xml.includes(`<link>${url}</link>`))
    assert.ok(xml.includes(`<guid isPermaLink="true">${url}</guid>`))
    assert.ok(xml.includes(`<title>${escapeXml(post.title)}</title>`))
    for (const tag of post.tags) assert.ok(xml.includes(`<category>${tag}</category>`))
  }
  assert.equal(xml.includes('\u2014'), false)
})
