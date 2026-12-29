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
  blogPictureGroupKey,
  blogPreviewAlt,
  blogPreviewPath,
} from './blog-assets.mjs'
import { fallbackDrawingSvg, loadDrawingSvg } from './generate-blog-covers.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const posts = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'data', 'blog-posts.json'), 'utf8'),
)

test('path functions reject slugs that could escape their directory', () => {
  for (const fn of [blogDrawingSourcePath, blogCoverPath, blogPreviewPath]) {
    assert.throws(() => fn('en', '../x'), /invalid blog slug/)
  }
})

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
      assert.match(coverAlt, /çizgi çizimi|line drawing/i)
      assert.equal(/cover for|kapak görseli|önizleme görseli/i.test(coverAlt), false)
      assert.ok(previewAlt.startsWith(post.title))
      assert.ok(previewAlt.includes(coverAlt))
    }
  }
  assert.match(blogCoverAlt('en', 'new-post'), /line drawing/i)
  assert.match(blogCoverAlt('tr', 'new-post'), /çizgi çizimi/)
  assert.doesNotMatch(blogCoverAlt('tr', 'new-post'), /kapak görseli/i)
})

function assertBaseDrawingContract(svg, label, colors) {
  assert.match(svg, /viewBox="0 0 900 560"/)
  assert.match(svg, /width="900" height="560"/)
  for (const match of svg.matchAll(/stroke-width="(\d+)"/g)) {
    assert.equal(Number(match[1]), 2, `${label} must use 2px strokes`)
  }
  for (const color of colors) {
    assert.ok(svg.includes(color), `${label} missing brand color ${color}`)
  }
}

function assertDrawingContract(svg, label) {
  assertBaseDrawingContract(svg, label, ['#F4F5F7', '#A3B0BE', '#E5484D'])
  assert.match(svg, /font-family="IBM Plex Mono"/)
  for (const match of svg.matchAll(/font-size="(\d+)"/g)) {
    assert.ok(Number(match[1]) >= 24, `${label} has label smaller than 24px`)
  }
}

function assertFallbackContract(svg, label) {
  assertBaseDrawingContract(svg, label, ['#A3B0BE', '#E5484D'])
}

const HAND_AUTHORED_SLUGS = [
  'local-first-rust-coding-agent-architecture',
  'one-sqlite-wal-daemon-and-anchored-edits',
  'os-sandboxing-and-black-box-evals',
  'vertical-packs-and-fail-closed-domain-tools',
]

test('hand-authored posts keep their valid SVG source drawings', () => {
  for (const locale of ['en', 'tr']) {
    for (const slug of HAND_AUTHORED_SLUGS) {
      const rel = blogDrawingSourcePath(locale, slug)
      const file = path.join(ROOT, rel)
      assert.ok(fs.existsSync(file), `missing drawing source ${rel}`)
      assertDrawingContract(fs.readFileSync(file, 'utf8'), rel)
    }
  }
})

test('other posts use a valid drawing or the fallback drawing', () => {
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      if (HAND_AUTHORED_SLUGS.includes(post.slug)) continue
      const rel = blogDrawingSourcePath(locale, post.slug)
      const file = path.join(ROOT, rel)
      if (fs.existsSync(file)) {
        assertDrawingContract(fs.readFileSync(file, 'utf8'), rel)
        continue
      }
      assertFallbackContract(loadDrawingSvg(locale, post.slug), `fallback for ${locale}/${post.slug}`)
    }
  }
  assertFallbackContract(loadDrawingSvg('en', 'future-post-one'), 'fallback for future post')
})

test('new posts without a drawing get a shared, distinct fallback drawing', () => {
  const first = loadDrawingSvg('en', 'future-post-one')
  const sameSlugTr = loadDrawingSvg('tr', 'future-post-one')
  const second = loadDrawingSvg('en', 'future-post-two')
  assert.equal(loadDrawingSvg('en', 'future-post-one'), first)
  assert.equal(first, sameSlugTr)
  assert.notEqual(first, second)
  assert.equal(first, fallbackDrawingSvg('future-post-one'))
  assertFallbackContract(first, 'fallback drawing')
  assert.equal(blogPictureGroupKey('cover', 'future-post-one'), blogPictureGroupKey('cover', 'future-post-one'))
  assert.notEqual(blogPictureGroupKey('cover', 'future-post-one'), blogPictureGroupKey('preview', 'future-post-one'))
  assert.notEqual(blogPictureGroupKey('cover', 'future-post-one'), blogPictureGroupKey('cover', 'future-post-two'))
  assert.equal(blogCoverAlt('en', 'future-post-one'), 'Simple line drawing of a framed panel with connected nodes.')
  assert.ok(blogPreviewAlt('en', 'future-post-one', 'Future post').startsWith('Future post.'))
})
