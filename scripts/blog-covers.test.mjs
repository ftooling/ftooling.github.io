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

const IMAGE_MODEL_CREDIT = 'Made for this post with an image model (Google Nano Banana)'

test('every post has a small source picture with a credit line', async () => {
  const credits = fs.readFileSync(path.join(ROOT, 'public', 'blog', 'covers', 'CREDITS.md'), 'utf8')
  for (const post of posts.en) {
    const file = path.join(ROOT, blogPhotoSourcePath(post.slug))
    assert.ok(fs.existsSync(file), `missing picture for ${post.slug}`)
    assert.ok(fs.statSync(file).size < PHOTO_MAX_BYTES, `picture too large: ${post.slug}`)
    const { width, height } = await sharp(file).metadata()
    assert.ok(Math.max(width, height) <= PHOTO_MAX_EDGE, `picture too wide: ${post.slug}`)
    const row = credits.split('\n').find((line) => line.startsWith(`| ${post.slug}.jpg |`))
    assert.ok(row, `missing credit for ${post.slug}`)
    if (row.includes(`| ${IMAGE_MODEL_CREDIT} |`)) {
      assert.equal(row.endsWith(`| ${IMAGE_MODEL_CREDIT} | | |`), true, `bad image-model row for ${post.slug}`)
      assert.equal(/https?:\/\//.test(row), false, `image-model row has a source link: ${post.slug}`)
      assert.equal(/\b(CC0|Public domain)\b/.test(row), false, `image-model row has a stock licence: ${post.slug}`)
    } else {
      assert.match(row, /https:\/\/\S+ \| (CC0|Public domain)/, `missing credit for ${post.slug}`)
    }
  }
})

test('alt text describes each picture and image-model covers say they are illustrations', () => {
  const credits = fs.readFileSync(path.join(ROOT, 'public', 'blog', 'covers', 'CREDITS.md'), 'utf8')
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      const coverAlt = blogCoverAlt(locale, post.slug)
      const previewAlt = blogPreviewAlt(locale, post.slug, post.title)
      const row = credits.split('\n').find((line) => line.startsWith(`| ${post.slug}.jpg |`)) ?? ''
      if (row.includes(`| ${IMAGE_MODEL_CREDIT} |`)) {
        assert.match(coverAlt, /illustration|illüstrasyon/i)
        assert.equal(/\b(photo|photograph|fotoğraf)\b/i.test(coverAlt), false)
      } else {
        assert.match(coverAlt, /photo of|fotoğrafı/i)
      }
      assert.equal(/cover for|kapak görseli|önizleme görseli/i.test(coverAlt), false)
      assert.ok(previewAlt.startsWith(post.title))
      assert.ok(previewAlt.includes(coverAlt))
    }
  }
  assert.throws(() => blogCoverAlt('en', 'new-post'), /alt text/)
})
