// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import {
  COVER_MAX_BYTES,
  COVER_SMALL_MAX_BYTES,
  PHOTO_MAX_BYTES,
  PHOTO_MAX_EDGE,
  PREVIEW_MAX_BYTES,
  blogCoverAlt,
  blogCoverPath,
  blogCoverSmallPath,
  blogPhotoSourcePath,
  blogPreviewAlt,
  blogPreviewPath,
} from './blog-assets.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const posts = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'data', 'blog-posts.json'), 'utf8'),
)

test('path functions reject slugs that could escape their directory', () => {
  for (const fn of [blogCoverPath, blogCoverSmallPath, blogPreviewPath]) {
    assert.throws(() => fn('en', '../x'), /invalid blog slug/)
  }
  assert.throws(() => blogPhotoSourcePath('../x'), /invalid blog slug/)
})

test('cover and preview paths come only from locale and slug', () => {
  assert.equal(blogCoverPath('en', 'sample-post'), '/blog/covers/sample-post.webp')
  assert.equal(blogCoverPath('tr', 'sample-post'), '/tr/blog/covers/sample-post.webp')
  assert.equal(blogCoverSmallPath('en', 'sample-post'), '/blog/covers/sample-post-640.webp')
  assert.equal(blogCoverSmallPath('tr', 'sample-post'), '/tr/blog/covers/sample-post-640.webp')
  assert.equal(blogPreviewPath('en', 'sample-post'), '/blog/covers/sample-post-preview.png')
  assert.equal(blogPreviewPath('tr', 'sample-post'), '/tr/blog/covers/sample-post-preview.png')
  assert.equal(COVER_MAX_BYTES, 90 * 1024)
  assert.equal(COVER_SMALL_MAX_BYTES, 45 * 1024)
  assert.equal(PREVIEW_MAX_BYTES, 200 * 1024)
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      assert.equal('cover' in post, false)
      assert.equal('preview' in post, false)
    }
  }
})

test('every post has a small source photo with a credit line', async () => {
  const credits = fs.readFileSync(path.join(ROOT, 'public', 'blog', 'covers', 'CREDITS.md'), 'utf8')
  for (const post of posts.en) {
    const file = path.join(ROOT, blogPhotoSourcePath(post.slug))
    assert.ok(fs.existsSync(file), `missing photo for ${post.slug}`)
    assert.ok(fs.statSync(file).size < PHOTO_MAX_BYTES, `photo too large: ${post.slug}`)
    const { width, height } = await sharp(file).metadata()
    assert.ok(Math.max(width, height) <= PHOTO_MAX_EDGE, `photo too wide: ${post.slug}`)
    const row = credits.split('\n').find((line) => line.startsWith(`| ${post.slug}.jpg |`))
    assert.match(row ?? '', /https:\/\/\S+ \| (CC0|Public domain)/, `missing credit for ${post.slug}`)
  }
})

test('alt text describes each photo instead of calling it a cover', () => {
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      const coverAlt = blogCoverAlt(locale, post.slug)
      const previewAlt = blogPreviewAlt(locale, post.slug, post.title)
      assert.match(coverAlt, /photo of|fotoğrafı/i)
      assert.equal(/cover for|kapak görseli|önizleme görseli/i.test(coverAlt), false)
      assert.ok(previewAlt.startsWith(post.title))
      assert.ok(previewAlt.includes(coverAlt))
    }
  }
  assert.throws(() => blogCoverAlt('en', 'new-post'), /alt text/)
})
