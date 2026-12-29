#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Renders one brand-constrained cover (1600x900) and one social preview
// (1200x630) PNG for every EN and TR blog post into .vitepress/dist at build
// time. Outputs are generated, not committed.
// Usage: node scripts/generate-blog-covers.mjs [--out <dir>]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import {
  COVER_HEIGHT,
  COVER_WIDTH,
  PREVIEW_HEIGHT,
  PREVIEW_WIDTH,
  blogCoverPath,
  blogPreviewPath,
} from './blog-assets.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, '.vitepress', 'dist')
const POSTS_FILE = path.join(ROOT, '.vitepress', 'data', 'blog-posts.json')

const BRAND = {
  bg: '#090D12',
  text: '#F4F5F7',
  muted: '#A3B0BE',
  dim: '#7C8A99',
  accent: '#E5484D',
  border: '#1E2935',
}

// Four distinct fine-line motifs, one per post slug. Each uses 1px strokes in
// the ftooling surface/accent palette and scales to both cover and preview.
const PATTERNS = {
  'local-first-rust-coding-agent-architecture': (accent) => `
    <defs>
      <pattern id="ft-pattern" width="72" height="72" patternUnits="userSpaceOnUse">
        <path d="M72 0 H0 V72" fill="none" stroke="${accent}" stroke-width="1" opacity="0.22"/>
        <circle cx="0" cy="0" r="2" fill="${accent}" opacity="0.35"/>
      </pattern>
    </defs>
    <rect width="1600" height="900" fill="url(#ft-pattern)"/>
    <path d="M980 0 L1600 620 M1100 0 L1600 500 M1220 0 L1600 380"
      fill="none" stroke="${accent}" stroke-width="1" opacity="0.16"/>
  `,
  'one-sqlite-wal-daemon-and-anchored-edits': (accent) => `
    <defs>
      <pattern id="ft-pattern" width="48" height="48" patternUnits="userSpaceOnUse">
        <path d="M0 48 L48 0 M-12 12 L12 -12 M36 60 L60 36"
          fill="none" stroke="${accent}" stroke-width="1" opacity="0.17"/>
      </pattern>
    </defs>
    <rect width="1600" height="900" fill="url(#ft-pattern)"/>
    <rect x="1080" y="120" width="420" height="420" fill="none" stroke="${accent}" stroke-width="1" opacity="0.20"/>
    <rect x="1120" y="160" width="340" height="340" fill="none" stroke="${accent}" stroke-width="1" opacity="0.13"/>
  `,
  'vertical-packs-and-fail-closed-domain-tools': (accent) => `
    <defs>
      <pattern id="ft-pattern" width="64" height="64" patternUnits="userSpaceOnUse">
        <circle cx="32" cy="32" r="1.5" fill="${accent}" opacity="0.30"/>
      </pattern>
    </defs>
    <rect width="1600" height="900" fill="url(#ft-pattern)"/>
    <g stroke="${accent}" stroke-width="1" fill="none" opacity="0.18">
      <path d="M980 140 H1500 M980 220 H1500 M980 300 H1500 M980 380 H1500 M980 460 H1500 M980 540 H1500 M980 620 H1500 M980 700 H1500"/>
      <path d="M1060 80 V820 M1140 80 V820 M1220 80 V820 M1300 80 V820 M1380 80 V820 M1460 80 V820"/>
    </g>
  `,
  'os-sandboxing-and-black-box-evals': (accent) => `
    <defs>
      <pattern id="ft-pattern" width="80" height="40" patternUnits="userSpaceOnUse">
        <path d="M0 20 H80 M0 0 H80" fill="none" stroke="${accent}" stroke-width="1" opacity="0.14"/>
      </pattern>
    </defs>
    <rect width="1600" height="900" fill="url(#ft-pattern)"/>
    <g stroke="${accent}" stroke-width="1" fill="none">
      <rect x="1040" y="180" width="420" height="260" rx="2" opacity="0.22"/>
      <rect x="1080" y="220" width="340" height="180" rx="2" opacity="0.15"/>
      <rect x="1120" y="260" width="260" height="100" rx="2" opacity="0.10"/>
      <path d="M1250 180 V120 M1250 440 V760" opacity="0.18"/>
    </g>
  `,
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function fontFace(file, weight) {
  const b64 = fs.readFileSync(path.join(ROOT, 'public', 'fonts', file)).toString('base64')
  return `@font-face{font-family:'ft-cover';src:url(data:font/woff2;base64,${b64}) format('woff2');font-weight:${weight};font-style:normal;font-display:block;}`
}

function fontFaceMono(file, weight) {
  const b64 = fs.readFileSync(path.join(ROOT, 'public', 'fonts', file)).toString('base64')
  return `@font-face{font-family:'ft-mono';src:url(data:font/woff2;base64,${b64}) format('woff2');font-weight:${weight};font-style:normal;font-display:block;}`
}

// Explicit two-line split so every cover has the same editorial rhythm.
const TITLE_LINES = {
  en: {
    'one-sqlite-wal-daemon-and-anchored-edits': ['One SQLite WAL daemon', 'and anchored edits'],
    'vertical-packs-and-fail-closed-domain-tools': ['Vertical packs and', 'fail-closed domain tools'],
    'os-sandboxing-and-black-box-evals': ['OS sandboxing and', 'black-box evals'],
    'local-first-rust-coding-agent-architecture': ['Local-first Rust coding', 'agent architecture'],
  },
  tr: {
    'one-sqlite-wal-daemon-and-anchored-edits': ['Tek SQLite WAL daemon’u', 've hash doğrulama'],
    'vertical-packs-and-fail-closed-domain-tools': ['Vertical Pack’ler,', 'fail-closed alan araçları'],
    'os-sandboxing-and-black-box-evals': ['OS sandbox’ları ve', 'kara kutu senaryoları'],
    'local-first-rust-coding-agent-architecture': ['Yerel öncelikli Rust', 'kodlama ajanı mimarisi'],
  },
}

function renderHtml(post, locale, kind) {
  const isOg = kind === 'preview'
  const width = isOg ? PREVIEW_WIDTH : COVER_WIDTH
  const height = isOg ? PREVIEW_HEIGHT : COVER_HEIGHT
  const pad = isOg ? 76 : 110
  const titleSize = isOg ? 58 : 80
  const labelSize = isOg ? 17 : 22
  const dateSize = isOg ? 17 : 22
  const brandSize = isOg ? 28 : 36
  const markSize = isOg ? 48 : 60
  const lines = TITLE_LINES[locale][post.slug]
  if (!lines || lines.join(' ') !== post.title) {
    throw new Error(`cover title drift for ${locale}/${post.slug}`)
  }
  const patternFn = PATTERNS[post.slug]
  if (!patternFn) throw new Error(`missing cover pattern for ${post.slug}`)
  const phase = locale === 'tr' ? 24 : 0
  const pattern = patternFn(BRAND.accent)
  const label = locale === 'tr' ? 'FTOOLING MÜHENDİSLİK' : 'FTOOLING ENGINEERING'
  const date = post.updated || post.date
  const markData = fs
    .readFileSync(path.join(ROOT, 'public', 'marks', 'ftooling-mark-on-dark.svg'))
    .toString('base64')
  const fonts = [
    fontFace('archivo-latin-wght-normal.woff2', '100 900'),
    fontFace('archivo-latin-ext-wght-normal.woff2', '100 900'),
    fontFaceMono('ibm-plex-mono-latin-400-normal.woff2', '400'),
    fontFaceMono('ibm-plex-mono-latin-500-normal.woff2', '500'),
    fontFaceMono('ibm-plex-mono-latin-ext-400-normal.woff2', '400'),
    fontFaceMono('ibm-plex-mono-latin-ext-500-normal.woff2', '500'),
  ].join('')

  return `<!doctype html>
<html><head><meta charset="utf-8">
<style>
${fonts}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${width}px;height:${height}px;overflow:hidden;background:${BRAND.bg}}
.wrap{position:relative;width:${width}px;height:${height}px;background:${BRAND.bg};overflow:hidden}
.bg{position:absolute;inset:0}
.content{position:absolute;inset:0;padding:${pad}px;display:flex;flex-direction:column;justify-content:space-between}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:24px}
.label{font-family:'ft-mono',monospace;font-size:${labelSize}px;font-weight:500;letter-spacing:0.08em;color:${BRAND.muted};text-transform:uppercase}
.date{font-family:'ft-mono',monospace;font-size:${dateSize}px;font-weight:400;color:${BRAND.dim};letter-spacing:0.02em}
.mid{margin-top:auto;margin-bottom:auto;padding-top:${isOg ? 24 : 44}px;padding-bottom:${isOg ? 24 : 44}px}
.rule{width:112px;height:3px;background:${BRAND.accent};margin-bottom:${isOg ? 22 : 30}px}
.title{font-family:'ft-cover',sans-serif;font-weight:800;font-size:${titleSize}px;line-height:1.08;letter-spacing:-0.02em;color:${BRAND.text};max-width:${isOg ? 1000 : 1360}px}
.title-line{white-space:nowrap}
.footer{display:flex;align-items:flex-end;justify-content:space-between;gap:24px}
.brand{display:flex;align-items:center;gap:${isOg ? 14 : 18}px}
.brand img{width:${markSize}px;height:${markSize}px;display:block}
.brand-name{font-family:'ft-cover',sans-serif;font-weight:700;font-size:${brandSize}px;color:${BRAND.text};letter-spacing:-0.5px}
.url{font-family:'ft-mono',monospace;font-size:${isOg ? 16 : 20}px;color:${BRAND.dim}}
.accent-line{position:absolute;left:0;top:0;bottom:0;width:6px;background:${BRAND.accent}}
.corner{position:absolute;right:${pad}px;bottom:${pad}px;width:${isOg ? 150 : 240}px;height:${isOg ? 150 : 240}px;border-right:1px solid rgba(229,72,77,0.35);border-bottom:1px solid rgba(229,72,77,0.35)}
</style></head>
<body>
<div class="wrap">
  <svg class="bg" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
    <rect width="${width}" height="${height}" fill="${BRAND.bg}"/>
    <g transform="translate(${phase} 0) scale(${width / 1600} ${height / 900})">${pattern}</g>
    <line x1="${pad}" y1="${height - pad + 22}" x2="${width - pad}" y2="${height - pad + 22}" stroke="${BRAND.border}" stroke-width="1"/>
  </svg>
  <div class="accent-line"></div>
  <div class="corner"></div>
  <div class="content">
    <div class="top">
      <div class="label">${escapeXml(label)}</div>
      <div class="date">${escapeXml(date)}</div>
    </div>
    <div class="mid">
      <div class="rule"></div>
      <div class="title">${lines.map((line) => `<div class="title-line">${escapeXml(line)}</div>`).join('')}</div>
    </div>
    <div class="footer">
      <div class="brand">
        <img src="data:image/svg+xml;base64,${markData}" alt="">
        <span class="brand-name">ftooling</span>
      </div>
      <div class="url">ftooling.dev</div>
    </div>
  </div>
</div>
</body></html>`
}

export async function generateBlogCovers(outDir = DIST) {
  if (!fs.existsSync(outDir)) throw new Error(`missing output directory: ${outDir}`)
  const posts = JSON.parse(fs.readFileSync(POSTS_FILE, 'utf8'))
  const browser = await chromium.launch()
  const written = []
  try {
    for (const locale of ['en', 'tr']) {
      for (const post of posts[locale]) {
        for (const kind of ['cover', 'preview']) {
          const isOg = kind === 'preview'
          const width = isOg ? PREVIEW_WIDTH : COVER_WIDTH
          const height = isOg ? PREVIEW_HEIGHT : COVER_HEIGHT
          const context = await browser.newContext({
            viewport: { width, height },
            deviceScaleFactor: 1,
          })
          const page = await context.newPage()
          await page.setContent(renderHtml(post, locale, kind), { waitUntil: 'load' })
          await page.evaluate(() => document.fonts.ready)
          const fits = await page.evaluate(() => {
            const box = document.querySelector('.title').getBoundingClientRect()
            const lines = [...document.querySelectorAll('.title-line')]
            return {
              count: lines.length,
              overflow: lines.some((line) => line.getBoundingClientRect().width > box.width + 1),
              clipped: lines.some(
                (line) => line.getBoundingClientRect().right > document.documentElement.clientWidth - 60,
              ),
            }
          })
          if (fits.count !== 2 || fits.overflow || fits.clipped) {
            throw new Error(`cover layout failed for ${locale}/${post.slug}/${kind}: ${JSON.stringify(fits)}`)
          }
          const rel = isOg ? blogPreviewPath(locale, post.slug) : blogCoverPath(locale, post.slug)
          const file = path.join(outDir, rel.replace(/^\/+/, ''))
          fs.mkdirSync(path.dirname(file), { recursive: true })
          await page.screenshot({ path: file, type: 'png' })
          await context.close()
          written.push({ rel, width, height, bytes: fs.statSync(file).size })
        }
      }
    }
  } finally {
    await browser.close()
  }
  return written
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2)
  const outIndex = args.indexOf('--out')
  const out = outIndex >= 0 && args[outIndex + 1]
    ? path.resolve(args[outIndex + 1])
    : DIST
  generateBlogCovers(out)
    .then((files) => console.log(`[blog-covers] generated ${files.length} images in ${out}`))
    .catch((error) => {
      console.error(`[blog-covers] ${error.message}`)
      process.exit(1)
    })
}
