// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { FEEDS, buildBlogRss, escapeXml, rfc822 } from './blog-rss.mjs'
import { blogPreviewPath } from './blog-assets.mjs'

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

test('EN and TR post sets keep the same slugs and order', () => {
  assert.deepEqual(
    posts.en.map((post) => post.slug),
    posts.tr.map((post) => post.slug),
  )
  assert.equal(posts.en.length, 5)
  assert.equal(posts.tr.length, 5)
})

for (const [locale, feed] of Object.entries(FEEDS)) {
  test(`buildBlogRss renders the ${locale} channel metadata and every post`, () => {
    const localePosts = posts[locale]
    const xml = buildBlogRss(localePosts, locale)
    assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<rss version="2\.0"/)
    assert.ok(xml.includes(`<title>${escapeXml(feed.title)}</title>`))
    assert.ok(xml.includes(`<link>https://ftooling.dev${feed.homePath}</link>`))
    assert.ok(xml.includes(`href="https://ftooling.dev${feed.feedPath}"`))
    assert.ok(xml.includes(`<language>${feed.language}</language>`))
    assert.ok(xml.includes('Wed, 23 Dec 2026 00:00:00 GMT'))
    assert.ok(xml.includes('<lastBuildDate>Thu, 31 Dec 2026 00:00:00 GMT</lastBuildDate>'))
    for (const post of localePosts) {
      assert.ok(post.path.startsWith(`${feed.homePath}`))
      const url = `https://ftooling.dev${post.path}`
      assert.ok(xml.includes(`<link>${url}</link>`))
      assert.ok(xml.includes(`<guid isPermaLink="true">${url}</guid>`))
      assert.ok(xml.includes(`<title>${escapeXml(post.title)}</title>`))
      assert.ok(xml.includes(`url="https://ftooling.dev${blogPreviewPath(locale, post.slug)}"`))
      for (const tag of post.tags) assert.ok(xml.includes(`<category>${escapeXml(tag)}</category>`))
    }
    assert.equal(xml.includes('\u2014'), false)
    assert.equal(xml.includes(['kapalı', 'kalan'].join(' ')), false)
  })
}

test('buildBlogRss rejects unknown locales and cross-locale paths', () => {
  assert.throws(() => buildBlogRss(posts.en, 'de'), /unknown feed locale/)
  assert.throws(() => buildBlogRss(posts.tr, 'en'), /invalid post path/)
  assert.throws(() => buildBlogRss([], 'tr'), /blog posts are required/)
})
