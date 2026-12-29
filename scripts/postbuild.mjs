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
import { blogCoverPath, blogPreviewPath } from './blog-assets.mjs'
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
    if (!post.tldr) fail(`blog-posts.json ${locale}/${post.slug} missing tldr`)
    if (post.updated && !/^\d{4}-\d{2}-\d{2}$/.test(post.updated)) {
      fail(`blog-posts.json ${locale}/${post.slug} invalid updated date: ${post.updated}`)
    }
  }
}
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemap(blogPosts))

const feeds = [
  { locale: 'en', file: path.join(DIST, 'blog', 'rss.xml') },
  { locale: 'tr', file: path.join(DIST, 'tr', 'blog', 'rss.xml') },
]
for (const feed of feeds) {
  fs.mkdirSync(path.dirname(feed.file), { recursive: true })
  fs.writeFileSync(feed.file, buildBlogRss(blogPosts[feed.locale], feed.locale))
}

const coverHashes = new Set()
for (const locale of ['en', 'tr']) {
  for (const post of blogPosts[locale]) {
    for (const [rel, width, height] of [
      [blogCoverPath(locale, post.slug), 1600, 900],
      [blogPreviewPath(locale, post.slug), 1200, 630],
    ]) {
      const file = path.join(DIST, rel.replace(/^\/+/, ''))
      if (!fs.existsSync(file)) fail(`missing generated blog picture dist${rel}`)
      else {
        const buf = fs.readFileSync(file)
        if (buf.readUInt32BE(16) !== width || buf.readUInt32BE(20) !== height) {
          fail(`invalid blog picture dimensions dist${rel}`)
        }
        coverHashes.add(crypto.createHash('sha256').update(buf).digest('hex'))
      }
    }
  }
}
if (coverHashes.size !== blogPosts.en.length * 4) {
  fail(`blog covers and previews are not distinct for every post (${coverHashes.size} unique)`)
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

const indexNowKeys = fs
  .readdirSync(PUBLIC)
  .filter((name) => /^[a-f0-9]{32}\.txt$/.test(name))
if (indexNowKeys.length !== 1) fail(`expected exactly one IndexNow key file, found ${indexNowKeys.length}`)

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
  'og-image.png',
  'og-image-en.png',
  'og-image-tr.png',
  'site.webmanifest',
  '.well-known/security.txt',
  'icon-192.png',
  'icon-512.png',
  'marks/fcode-mark-on-dark.svg',
  'fonts/archivo-latin-wght-normal.woff2',
  'demo/tui-welcome.mp4',
  'demo/tui-welcome.webm',
  'demo/card/tui-welcome.webp',
  'demo/card/desktop-sessions.webp',
  'demo/card/desktop-notes.webp',
  'demo/card/desktop-mcp.webp',
  'demo/card/desktop-automations.webp',
  'demo/card/swarm-mission.webp',
  'demo/card/swarm-agents.webp',
  'demo/card/verticals-pack.webp',
  'demo/card/verticals-status.webp',
]
for (const rel of required) {
  if (!fs.existsSync(path.join(DIST, rel))) fail(`missing dist/${rel}`)
}

const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8')
if (!sitemap.includes('<loc>https://ftooling.dev/</loc>')) fail('sitemap missing EN root')
if (!sitemap.includes('<loc>https://ftooling.dev/tr/</loc>')) fail('sitemap missing TR root')
if (!sitemap.includes('<loc>https://ftooling.dev/tr/blog/</loc>')) fail('sitemap missing TR blog')
if (!sitemap.includes('hreflang="x-default"')) fail('sitemap missing x-default alternates')
if (!sitemap.includes('<lastmod>')) fail('sitemap missing lastmod')

const llmsFull = fs.readFileSync(path.join(DIST, 'llms-full.txt'), 'utf8')
if (!llmsFull.includes(`Tag: ${release.tag}`)) fail('llms-full.txt missing live release tag')
if (llmsFull.includes('\u2014')) fail('llms-full.txt contains an em-dash')

console.log(
  `[postbuild] dist ready, release ${release.tag} (${release.source}), bilingual blog + sitemap, llms-full ${llmsFull.length} bytes`,
)
