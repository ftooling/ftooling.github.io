#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Post-build step: publish release.json alongside the static site and verify
// the output shape expected by deploy and E2E.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, '.vitepress', 'dist')
const GENERATED = path.join(ROOT, '.vitepress', 'generated', 'release.json')

function fail(message) {
  console.error(`[postbuild] ${message}`)
  process.exit(1)
}

if (!fs.existsSync(GENERATED)) fail('missing .vitepress/generated/release.json')
if (!fs.existsSync(DIST)) fail('missing .vitepress/dist; run vitepress build first')

const release = JSON.parse(fs.readFileSync(GENERATED, 'utf8'))
if (!/^v\d+\.\d+\.\d+/.test(release.tag)) fail(`invalid release tag: ${release.tag}`)

fs.copyFileSync(GENERATED, path.join(DIST, 'release.json'))

const required = [
  'index.html',
  'tr/index.html',
  '404.html',
  'robots.txt',
  'llms.txt',
  'CNAME',
  'sitemap.xml',
  'release.json',
  'og-image.png',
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

console.log(`[postbuild] dist ready, release ${release.tag} (${release.source})`)
