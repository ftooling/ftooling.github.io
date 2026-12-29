// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  COVER_MAX_BYTES,
  PREVIEW_MAX_BYTES,
  blogCoverAlt,
  blogCoverPath,
  blogDrawingSourcePath,
  blogPreviewAlt,
  blogPreviewPath,
} from './blog-assets.mjs'
import { fallbackDrawingSvg, loadDrawingSvg } from './generate-blog-covers.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const posts = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'data', 'blog-posts.json'), 'utf8'),
)

test('cover and preview paths come only from locale and slug', () => {
  assert.equal(blogCoverPath('en', 'sample-post'), '/blog/covers/sample-post.webp')
  assert.equal(blogCoverPath('tr', 'sample-post'), '/tr/blog/covers/sample-post.webp')
  assert.equal(blogPreviewPath('en', 'sample-post'), '/blog/covers/sample-post-preview.png')
  assert.equal(blogPreviewPath('tr', 'sample-post'), '/tr/blog/covers/sample-post-preview.png')
  assert.equal(COVER_MAX_BYTES, 120 * 1024)
  assert.equal(PREVIEW_MAX_BYTES, 200 * 1024)
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      assert.equal('cover' in post, false)
      assert.equal('preview' in post, false)
    }
  }
})

test('alt text describes each drawing instead of calling it a cover', () => {
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      const coverAlt = blogCoverAlt(locale, post.slug)
      const previewAlt = blogPreviewAlt(locale, post.slug, post.title)
      assert.match(coverAlt, /çizgi çizimi|Line drawing/)
      assert.equal(/cover for|kapak görseli|önizleme görseli/i.test(coverAlt), false)
      assert.ok(previewAlt.startsWith(post.title))
      assert.ok(previewAlt.includes(coverAlt))
    }
  }
  assert.doesNotMatch(blogCoverAlt('tr', 'new-post'), /kapak görseli/i)
})

test('every post has one simple SVG line drawing source with readable labels', () => {
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      const rel = blogDrawingSourcePath(locale, post.slug)
      const file = path.join(ROOT, rel)
      assert.ok(fs.existsSync(file), `missing drawing source ${rel}`)
      const svg = fs.readFileSync(file, 'utf8')
      assert.match(svg, /viewBox="0 0 900 560"/)
      assert.match(svg, /width="900" height="560"/)
      assert.match(svg, /font-family="IBM Plex Mono"/)
      for (const match of svg.matchAll(/font-size="(\d+)"/g)) {
        assert.ok(Number(match[1]) >= 24, `${rel} has label smaller than 24px`)
      }
      for (const match of svg.matchAll(/stroke-width="(\d+)"/g)) {
        assert.equal(Number(match[1]), 2, `${rel} must use 2px strokes`)
      }
      for (const color of ['#F4F5F7', '#A3B0BE', '#E5484D']) {
        assert.ok(svg.includes(color), `${rel} missing brand color ${color}`)
      }
    }
  }
})

test('new posts without a drawing get a distinct fallback drawing', () => {
  assert.equal(loadDrawingSvg('en', 'existing-slug'), loadDrawingSvg('en', 'existing-slug'))
  const first = loadDrawingSvg('en', 'future-post-one')
  const second = loadDrawingSvg('en', 'future-post-two')
  assert.notEqual(first, second)
  assert.equal(first, fallbackDrawingSvg('future-post-one'))
  assert.match(first, /viewBox="0 0 900 560"/)
  assert.match(first, /stroke-width="2"/)
  assert.match(first, /#E5484D/)
})
