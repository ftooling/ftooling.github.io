#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Post-build step: publish release.json, bilingual RSS feeds, sitemap.xml with
// hreflang alternates, and the generated llms-full.txt, then verify the output
// shape expected by deploy and E2E.

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildLlmsFull } from './llms-full.mjs'
import { buildBlogRss } from './blog-rss.mjs'
import { buildSitemap } from './sitemap.mjs'
import { PRODUCT_PAGES, PRODUCT_SLUGS, productPagePath } from '../.vitepress/data/product-pages.mjs'
import {
  COVER_MAX_BYTES,
  COVER_SMALL_MAX_BYTES,
  PREVIEW_MAX_BYTES,
  blogCoverPath,
  blogCoverSmallPath,
  blogPictureGroupKey,
  blogPreviewPath,
} from './blog-assets.mjs'
import { generateBlogCovers } from './generate-blog-covers.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, '.vitepress', 'dist')
const GENERATED = path.join(ROOT, '.vitepress', 'generated', 'release.json')
const PUBLIC = path.join(ROOT, 'public')
const BLOG_POSTS_FILE = path.join(ROOT, '.vitepress', 'data', 'blog-posts.json')

function fail(message) {
  console.error(`[postbuild] ${message}`)
  process.exit(1)
}

if (!fs.existsSync(GENERATED)) fail('missing .vitepress/generated/release.json')
if (!fs.existsSync(DIST)) fail('missing .vitepress/dist; run vitepress build first')

const release = JSON.parse(fs.readFileSync(GENERATED, 'utf8'))
if (!/^v\d+\.\d+\.\d+/.test(release.tag)) fail(`invalid release tag: ${release.tag}`)

await generateBlogCovers(DIST)

fs.copyFileSync(GENERATED, path.join(DIST, 'release.json'))
fs.writeFileSync(path.join(DIST, 'llms-full.txt'), buildLlmsFull(release))

const blogPosts = JSON.parse(fs.readFileSync(BLOG_POSTS_FILE, 'utf8'))
for (const locale of ['en', 'tr']) {
  if (!Array.isArray(blogPosts[locale]) || blogPosts[locale].length === 0) {
    fail(`blog-posts.json missing ${locale} posts`)
  }
  for (const post of blogPosts[locale]) {
    if (post.updated && !/^\d{4}-\d{2}-\d{2}$/.test(post.updated)) {
      fail(`blog-posts.json ${locale}/${post.slug} invalid updated date: ${post.updated}`)
    }
  }
}
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemap(blogPosts))

for (const locale of ['en', 'tr']) {
  const dir = locale === 'tr' ? 'tr/blog' : 'blog'
  for (const post of blogPosts[locale]) {
    const source = path.join(ROOT, dir, `${post.slug}.md`)
    const target = path.join(DIST, dir, `${post.slug}.md`)
    if (!fs.existsSync(source)) fail(`missing blog markdown source ${dir}/${post.slug}.md`)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(source, target)
  }
}

const feeds = [
  { locale: 'en', file: path.join(DIST, 'blog', 'rss.xml') },
  { locale: 'tr', file: path.join(DIST, 'tr', 'blog', 'rss.xml') },
]
for (const feed of feeds) {
  fs.mkdirSync(path.dirname(feed.file), { recursive: true })
  fs.writeFileSync(feed.file, buildBlogRss(blogPosts[feed.locale], feed.locale))
}

function pictureInfo(rel, buffer) {
  if (rel.endsWith('.png')) {
    if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
  }
  if (buffer.subarray(0, 4).toString() !== 'RIFF' || buffer.subarray(8, 12).toString() !== 'WEBP') {
    return null
  }
  const chunk = buffer.subarray(12, 16).toString()
  if (chunk === 'VP8X') {
    return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 }
  }
  if (chunk === 'VP8 ') {
    return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff }
  }
  if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  return null
}

const pictureOwners = new Map()
for (const locale of ['en', 'tr']) {
  for (const post of blogPosts[locale]) {
    for (const [rel, width, height, maxBytes, kind] of [
      [blogCoverPath(locale, post.slug), 1600, 900, COVER_MAX_BYTES, 'cover'],
      [blogCoverSmallPath(locale, post.slug), 640, 360, COVER_SMALL_MAX_BYTES, 'cover'],
      [blogPreviewPath(locale, post.slug), 1200, 630, PREVIEW_MAX_BYTES, 'preview'],
    ]) {
      const file = path.join(DIST, rel.replace(/^\/+/, ''))
      if (!fs.existsSync(file)) fail(`missing generated blog picture dist${rel}`)
      else {
        const buf = fs.readFileSync(file)
        const info = pictureInfo(rel, buf)
        if (!info || info.width !== width || info.height !== height) {
          fail(`invalid blog picture dimensions dist${rel}`)
        }
        if (buf.byteLength >= maxBytes) {
          fail(`blog picture dist${rel} is ${buf.byteLength} bytes (>= ${maxBytes})`)
        }
        const digest = crypto.createHash('sha256').update(buf).digest('hex')
        const group = blogPictureGroupKey(kind, post.slug)
        const previous = pictureOwners.get(digest)
        if (previous && previous.group !== group) {
          fail(`blog cover/preview dist${rel} duplicates dist${previous.rel}`)
        } else if (!previous) {
          pictureOwners.set(digest, { group, rel })
        }
      }
    }
  }
}

const blogHtmlFiles = [
  'blog/index.html',
  'tr/blog/index.html',
  ...blogPosts.en.map((post) => `blog/${post.slug}.html`),
  ...blogPosts.tr.map((post) => `tr/blog/${post.slug}.html`),
]
for (const rel of blogHtmlFiles) {
  if (!fs.existsSync(path.join(DIST, rel))) {
    const alternative = path.join(DIST, rel.replace(/\.html$/, ''), 'index.html')
    if (!fs.existsSync(alternative)) fail(`missing built blog page ${rel}`)
  }
}
for (const locale of ['en', 'tr']) {
  const dir = locale === 'tr' ? 'tr/blog' : 'blog'
  for (const post of blogPosts[locale]) {
    if (!fs.existsSync(path.join(DIST, dir, `${post.slug}.md`))) {
      fail(`missing dist markdown ${dir}/${post.slug}.md`)
    }
  }
}

const indexNowKeys = fs
  .readdirSync(PUBLIC)
  .filter((name) => /^[a-f0-9]{32}\.txt$/.test(name))
if (indexNowKeys.length !== 1) fail(`expected exactly one IndexNow key file, found ${indexNowKeys.length}`)

const productRequired = []
for (const slug of PRODUCT_SLUGS) {
  for (const locale of ['en', 'tr']) {
    productRequired.push(
      `${productPagePath(slug, locale).replace(/^\/+/, '')}index.html`,
      `og/${slug}-og-${locale}.png`,
    )
  }
  productRequired.push(
    `marks/${slug}-mark-on-dark.svg`,
    `marks/${slug}-mark-on-light.svg`,
  )
  const page = PRODUCT_PAGES[slug]
  if (!page.repo || !page.releaseUrl) fail(`product metadata missing repo or release for ${slug}`)
}

const required = [
  'index.html',
  'tr/index.html',
  'blog/index.html',
  'tr/blog/index.html',
  'blog/rss.xml',
  'tr/blog/rss.xml',
  '404.html',
  'robots.txt',
  'llms.txt',
  'llms-full.txt',
  indexNowKeys[0],
  'CNAME',
  'sitemap.xml',
  'release.json',
  'og-image-en.png',
  'og-image-tr.png',
  'site.webmanifest',
  '.well-known/security.txt',
  'icon-192.png',
  'icon-512.png',
  'marks/ftooling-mark-on-dark.svg',
  'marks/ftooling-mark-on-light.svg',
  'fonts/archivo-latin-wght-normal.woff2',
  'demo/card/desktop-sessions.webp',
  'demo/home/diff-dark.webp',
  'demo/home/mission-dark.webp',
  'demo/home/session-dark.webp',
  'demo/home/session-light.webp',
  ...productRequired,
]
for (const rel of required) {
  if (!fs.existsSync(path.join(DIST, rel))) fail(`missing dist/${rel}`)
}

const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8')
if (!sitemap.includes('<loc>https://ftooling.dev/</loc>')) fail('sitemap missing EN root')
if (!sitemap.includes('<loc>https://ftooling.dev/tr/</loc>')) fail('sitemap missing TR root')
if (!sitemap.includes('<loc>https://ftooling.dev/tr/blog/</loc>')) fail('sitemap missing TR blog')
for (const slug of PRODUCT_SLUGS) {
  for (const locale of ['en', 'tr']) {
    const pathname = productPagePath(slug, locale)
    if (!sitemap.includes(`<loc>https://ftooling.dev${pathname}</loc>`)) {
      fail(`sitemap missing product page ${pathname}`)
    }
  }
}
if (!sitemap.includes('hreflang="x-default"')) fail('sitemap missing x-default alternates')
if (!sitemap.includes('<lastmod>')) fail('sitemap missing lastmod')

const llmsFull = fs.readFileSync(path.join(DIST, 'llms-full.txt'), 'utf8')
if (!llmsFull.includes(`Tag: ${release.tag}`)) fail('llms-full.txt missing live release tag')
if (llmsFull.includes('\u2014')) fail('llms-full.txt contains an em-dash')

console.log(
  `[postbuild] dist ready, release ${release.tag} (${release.source}), bilingual blog + sitemap, llms-full ${llmsFull.length} bytes`,
)
