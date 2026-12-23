#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Post-build step: publish release.json alongside the static site and verify
// the output shape expected by deploy and E2E.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildLlmsFull } from './llms-full.mjs'
import { buildBlogRss } from './blog-rss.mjs'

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

fs.copyFileSync(GENERATED, path.join(DIST, 'release.json'))
fs.writeFileSync(path.join(DIST, 'llms-full.txt'), buildLlmsFull(release))

const blogPosts = JSON.parse(fs.readFileSync(BLOG_POSTS_FILE, 'utf8'))
const rss = buildBlogRss(blogPosts)
fs.mkdirSync(path.join(DIST, 'blog'), { recursive: true })
fs.writeFileSync(path.join(DIST, 'blog', 'rss.xml'), rss)

const blogHtmlFiles = blogPosts.map((post) => `blog/${post.slug}.html`)
for (const rel of ['blog/index.html', ...blogHtmlFiles]) {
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
  'blog/rss.xml',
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
]
for (const rel of required) {
  if (!fs.existsSync(path.join(DIST, rel))) fail(`missing dist/${rel}`)
}

const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8')
if (!sitemap.includes('<loc>https://ftooling.dev/</loc>')) fail('sitemap missing EN root')
if (!sitemap.includes('<loc>https://ftooling.dev/tr/</loc>')) fail('sitemap missing TR root')
if (!sitemap.includes('<lastmod>')) fail('sitemap missing lastmod')

const llmsFull = fs.readFileSync(path.join(DIST, 'llms-full.txt'), 'utf8')
if (!llmsFull.includes(`Tag: ${release.tag}`)) fail('llms-full.txt missing live release tag')
if (llmsFull.includes('\u2014')) fail('llms-full.txt contains an em-dash')

console.log(`[postbuild] dist ready, release ${release.tag} (${release.source}), llms-full ${llmsFull.length} bytes`)
