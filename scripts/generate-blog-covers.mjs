#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Renders one brand line-drawing cover (1600x900 WebP, no title) and one social
// preview (1200x630 PNG, title left + drawing right) for every EN and TR blog
// post into .vitepress/dist at build time. Drawings are SVG source files in
// blog/drawings/<locale>/<slug>.svg; a new post without a drawing gets a
// deterministic fallback drawing. Uses satori, sharp, and subset-font, with no
// browser. Outputs are generated, not committed.
// Usage: node scripts/generate-blog-covers.mjs [--out <dir>]

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import satori from 'satori'
import sharp from 'sharp'
import subsetFont from 'subset-font'
import {
  COVER_HEIGHT,
  COVER_MAX_BYTES,
  COVER_WIDTH,
  PREVIEW_HEIGHT,
  PREVIEW_MAX_BYTES,
  PREVIEW_WIDTH,
  blogCoverPath,
  blogDrawingSourcePath,
  blogPictureGroupKey,
  blogPreviewPath,
  hasDrawingDescription,
} from './blog-assets.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, '.vitepress', 'dist')
const POSTS_FILE = path.join(ROOT, '.vitepress', 'data', 'blog-posts.json')
const FONT_DIR = path.join(ROOT, '.vitepress', 'generated', 'blog-fonts')
const PUBLIC_FONTS = path.join(ROOT, 'public', 'fonts')
const PREVIEW_MARK = path.join(ROOT, 'public', 'marks', 'ftooling-mark-on-dark.svg')

const BRAND = {
  bg: '#090D12',
  text: '#F4F5F7',
  muted: '#A3B0BE',
  accent: '#E5484D',
  border: '#1E2935',
}

const DRAWING_WIDTH = 900
const DRAWING_HEIGHT = 560
const COVER_DRAWING_WIDTH = 1260
const COVER_DRAWING_HEIGHT = 784
const PREVIEW_DRAWING_WIDTH = 585
const PREVIEW_DRAWING_HEIGHT = 364
const SAFE_MARGIN = 32
const BACKGROUND_RGB = [9, 13, 18]

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

// Deterministic abstract line drawing for posts that do not have an SVG source
// yet. Geometry is seeded from the slug so a new post gets its own drawing
// without editing the generator; the EN and TR locales of one slug share it.
export function fallbackDrawingSvg(slug) {
  const hash = crypto.createHash('sha256').update(slug).digest()
  const picks = Array.from(hash.subarray(0, 12), (byte) => byte / 255)
  const hub = { x: 450 + Math.round((picks[0] - 0.5) * 50), y: 280 + Math.round((picks[1] - 0.5) * 40) }
  const nodes = [
    { x: 205 + Math.round(picks[2] * 110), y: 150 + Math.round(picks[3] * 80) },
    { x: 690 - Math.round(picks[4] * 110), y: 165 + Math.round(picks[5] * 80) },
    { x: 235 + Math.round(picks[6] * 100), y: 420 - Math.round(picks[7] * 80) },
    { x: 665 - Math.round(picks[8] * 100), y: 425 - Math.round(picks[9] * 80) },
  ]
  const links = nodes
    .map((node) => `M${node.x} ${node.y} L${hub.x} ${hub.y}`)
    .join(' ')
  const rings = nodes
    .map(
      (node) =>
        `<circle cx="${node.x}" cy="${node.y}" r="${22 + Math.round(picks[10] * 8)}" stroke="${BRAND.muted}" stroke-width="2"/>`,
    )
    .join('')
  const tick = 40 + Math.round(picks[11] * 70)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DRAWING_WIDTH} ${DRAWING_HEIGHT}" width="${DRAWING_WIDTH}" height="${DRAWING_HEIGHT}" role="img" aria-label="Abstract line drawing of a framed panel with connected nodes.">
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect x="56" y="56" width="788" height="448" rx="20" stroke="${BRAND.muted}" stroke-width="2"/>
    <path d="${links}" stroke="${BRAND.accent}" stroke-width="2"/>
    ${rings}
    <rect x="${hub.x - 96}" y="${hub.y - 50}" width="192" height="100" rx="14" stroke="${BRAND.accent}" stroke-width="2"/>
    <path d="M${56 + tick} 104 H${56 + tick + 120}" stroke="${BRAND.accent}" stroke-width="2"/>
  </g>
</svg>`
}

function assertDrawingDescriptions() {
  const drawingsRoot = path.join(ROOT, 'blog', 'drawings')
  if (!fs.existsSync(drawingsRoot)) return
  const walk = (dir, relParts) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = [...relParts, entry.name].join('/')
      if (entry.isDirectory()) {
        walk(path.join(dir, entry.name), [...relParts, entry.name])
      } else if (entry.isFile() && entry.name.endsWith('.svg')) {
        const parts = rel.split('/')
        const slug = parts.at(-1).slice(0, -4)
        const locale = parts.length === 2 ? parts[0] : ''
        if (!hasDrawingDescription(locale, slug)) {
          throw new Error(`blog drawing blog/drawings/${rel} has no entry in DRAWING_DESCRIPTIONS`)
        }
      }
    }
  }
  walk(drawingsRoot, [])
}

export function loadDrawingSvg(locale, slug) {
  const sourceFile = path.join(ROOT, blogDrawingSourcePath(locale, slug))
  if (fs.existsSync(sourceFile)) return fs.readFileSync(sourceFile, 'utf8')
  return fallbackDrawingSvg(slug)
}

async function prepareDrawingFonts(drawingSvgs) {
  const charset = new Set([
    ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;/()+-_~#&?',
    ...'ÇĞİÖŞÜçğıöşü',
  ])
  for (const svg of drawingSvgs) {
    for (const char of svg) charset.add(char)
  }
  const text = [...charset].join('')
  fs.rmSync(path.join(FONT_DIR, 'cache'), { recursive: true, force: true })
  fs.mkdirSync(FONT_DIR, { recursive: true })
  for (const [name, source] of [
    ['mono-latin.ttf', 'ibm-plex-mono-latin-500-normal.woff2'],
    ['mono-latin-ext.ttf', 'ibm-plex-mono-latin-ext-500-normal.woff2'],
  ]) {
    const subset = await subsetFont(fs.readFileSync(path.join(PUBLIC_FONTS, source)), text, {
      targetFormat: 'sfnt',
    })
    fs.writeFileSync(path.join(FONT_DIR, name), subset)
  }
  const conf = path.join(FONT_DIR, 'fonts.conf')
  fs.writeFileSync(
    conf,
    `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig>
  <dir>${escapeXml(FONT_DIR)}</dir>
  <cachedir>${escapeXml(path.join(FONT_DIR, 'cache'))}</cachedir>
</fontconfig>
`,
  )
  process.env.FONTCONFIG_FILE = conf
}

async function loadSatoriFonts(posts) {
  const charset = new Set([
    ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;/()+-_\'&',
    ...'ÇĞİÖŞÜçğıöşü',
  ])
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      for (const char of `${post.title} ${post.updated || post.date} 2026 2027 2028 2029 2030 ENGINEERING BLOG MÜHENDİSLİK BLOGU`) {
        charset.add(char)
      }
    }
  }
  const text = [...charset].join('')
  const [latinBold, extBold, monoLatin, monoExt] = await Promise.all([
    subsetFont(fs.readFileSync(path.join(PUBLIC_FONTS, 'archivo-latin-wght-normal.woff2')), text, {
      targetFormat: 'sfnt',
      variationAxes: { wght: 800 },
    }),
    subsetFont(fs.readFileSync(path.join(PUBLIC_FONTS, 'archivo-latin-ext-wght-normal.woff2')), text, {
      targetFormat: 'sfnt',
      variationAxes: { wght: 800 },
    }),
    subsetFont(fs.readFileSync(path.join(PUBLIC_FONTS, 'ibm-plex-mono-latin-500-normal.woff2')), text, {
      targetFormat: 'sfnt',
    }),
    subsetFont(
      fs.readFileSync(path.join(PUBLIC_FONTS, 'ibm-plex-mono-latin-ext-500-normal.woff2')),
      text,
      { targetFormat: 'sfnt' },
    ),
  ])
  return [
    { name: 'Archivo', data: latinBold, weight: 800, style: 'normal' },
    { name: 'Archivo Ext', data: extBold, weight: 800, style: 'normal' },
    { name: 'IBM Plex Mono', data: monoLatin, weight: 500, style: 'normal' },
    { name: 'IBM Plex Mono Ext', data: monoExt, weight: 500, style: 'normal' },
  ]
}

async function renderDrawingPng(svg, width, height) {
  const png = await sharp(Buffer.from(svg))
    .resize(width, height)
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer()
  return `data:image/png;base64,${png.toString('base64')}`
}

function coverTree(drawingUri) {
  return {
    type: 'div',
    props: {
      style: {
        width: COVER_WIDTH,
        height: COVER_HEIGHT,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: BRAND.bg,
      },
      children: [
        {
          type: 'img',
          props: {
            src: drawingUri,
            width: COVER_DRAWING_WIDTH,
            height: COVER_DRAWING_HEIGHT,
          },
        },
      ],
    },
  }
}

function previewTree(post, locale, drawingUri, markUri) {
  const isTr = locale === 'tr'
  const kicker = isTr ? 'MÜHENDİSLİK BLOGU' : 'ENGINEERING BLOG'
  const date = post.updated || post.date
  return {
    type: 'div',
    props: {
      style: {
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 56,
        boxSizing: 'border-box',
        background: BRAND.bg,
        color: BRAND.text,
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: 16,
            },
            children: [
              {
                type: 'img',
                props: {
                  src: markUri,
                  width: 64,
                  height: 64,
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontFamily: ['Archivo', 'Archivo Ext'],
                    fontSize: 44,
                    fontWeight: 800,
                    letterSpacing: -0.8,
                    color: BRAND.text,
                  },
                  children: 'ftooling',
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: 28,
            },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    width: 475,
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 18,
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: ['IBM Plex Mono', 'IBM Plex Mono Ext'],
                          fontSize: 18,
                          fontWeight: 500,
                          letterSpacing: 1.6,
                          color: BRAND.muted,
                        },
                        children: kicker,
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: ['Archivo', 'Archivo Ext'],
                          fontSize: 46,
                          fontWeight: 800,
                          lineHeight: 1.1,
                          letterSpacing: -0.8,
                          color: BRAND.text,
                          width: 475,
                        },
                        children: post.title,
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: ['IBM Plex Mono', 'IBM Plex Mono Ext'],
                          fontSize: 18,
                          fontWeight: 500,
                          color: BRAND.muted,
                        },
                        children: date,
                      },
                    },
                  ],
                },
              },
              {
                type: 'img',
                props: {
                  src: drawingUri,
                  width: PREVIEW_DRAWING_WIDTH,
                  height: PREVIEW_DRAWING_HEIGHT,
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              fontFamily: ['IBM Plex Mono', 'IBM Plex Mono Ext'],
              fontSize: 16,
              fontWeight: 500,
              letterSpacing: 2,
              color: BRAND.muted,
            },
            children: 'ftooling.dev',
          },
        },
      ],
    },
  }
}

async function assertPicture(buffer, { label, width, height, format, maxBytes }) {
  const metadata = await sharp(buffer).metadata()
  if (metadata.format !== format || metadata.width !== width || metadata.height !== height) {
    throw new Error(
      `blog picture ${label} has ${metadata.width}x${metadata.height} ${metadata.format}, expected ${width}x${height} ${format}`,
    )
  }
  if (buffer.byteLength >= maxBytes) {
    throw new Error(`blog picture ${label} is ${buffer.byteLength} bytes, expected under ${maxBytes}`)
  }
  const { data, info } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let minX = info.width
  let minY = info.height
  let maxX = -1
  let maxY = -1
  let changed = 0
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const offset = (y * info.width + x) * info.channels
      const different =
        Math.abs(data[offset] - BACKGROUND_RGB[0]) > 4 ||
        Math.abs(data[offset + 1] - BACKGROUND_RGB[1]) > 4 ||
        Math.abs(data[offset + 2] - BACKGROUND_RGB[2]) > 4
      if (!different) continue
      changed += 1
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
  if (changed < 500) throw new Error(`blog picture ${label} looks blank`)
  if (
    minX < SAFE_MARGIN ||
    minY < SAFE_MARGIN ||
    maxX >= info.width - SAFE_MARGIN ||
    maxY >= info.height - SAFE_MARGIN
  ) {
    throw new Error(
      `blog picture ${label} content outside ${SAFE_MARGIN}px safe margin (${minX},${minY})-(${maxX},${maxY})`,
    )
  }
}

async function encodeCover(pngBuffer, label) {
  for (const quality of [92, 88, 82, 74, 66]) {
    const webp = await sharp(pngBuffer)
      .flatten({ background: BRAND.bg })
      .removeAlpha()
      .webp({ quality, effort: 6 })
      .toBuffer()
    if (webp.byteLength < COVER_MAX_BYTES) return webp
  }
  throw new Error(`blog picture ${label} could not be compressed under ${COVER_MAX_BYTES} bytes`)
}

export async function generateBlogCovers(outDir = DIST) {
  assertDrawingDescriptions()
  fs.mkdirSync(outDir, { recursive: true })
  const posts = JSON.parse(fs.readFileSync(POSTS_FILE, 'utf8'))
  const drawingSvgs = new Map()
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      drawingSvgs.set(`${locale}/${post.slug}`, loadDrawingSvg(locale, post.slug))
    }
  }
  await prepareDrawingFonts([...drawingSvgs.values()])
  const fonts = await loadSatoriFonts(posts)
  const markUri = await renderDrawingPng(fs.readFileSync(PREVIEW_MARK, 'utf8'), 128, 128)
  const written = []
  const seen = new Map()
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      const svgSource = drawingSvgs.get(`${locale}/${post.slug}`)
      const coverDrawing = await renderDrawingPng(
        svgSource,
        COVER_DRAWING_WIDTH,
        COVER_DRAWING_HEIGHT,
      )
      const previewDrawing = await renderDrawingPng(
        svgSource,
        PREVIEW_DRAWING_WIDTH,
        PREVIEW_DRAWING_HEIGHT,
      )

      const coverLabel = blogCoverPath(locale, post.slug)
      const coverSvg = await satori(coverTree(coverDrawing), {
        width: COVER_WIDTH,
        height: COVER_HEIGHT,
        fonts,
      })
      const coverPng = await sharp(Buffer.from(coverSvg))
        .flatten({ background: BRAND.bg })
        .removeAlpha()
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toBuffer()
      const coverBuffer = await encodeCover(coverPng, coverLabel)
      await assertPicture(coverBuffer, {
        label: coverLabel,
        width: COVER_WIDTH,
        height: COVER_HEIGHT,
        format: 'webp',
        maxBytes: COVER_MAX_BYTES,
      })
      const coverFile = path.join(outDir, coverLabel.replace(/^\/+/, ''))
      fs.mkdirSync(path.dirname(coverFile), { recursive: true })
      fs.writeFileSync(coverFile, coverBuffer)
      written.push({
        rel: coverLabel,
        width: COVER_WIDTH,
        height: COVER_HEIGHT,
        bytes: coverBuffer.byteLength,
      })

      const previewLabel = blogPreviewPath(locale, post.slug)
      const previewSvg = await satori(previewTree(post, locale, previewDrawing, markUri), {
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
        fonts,
      })
      const previewBuffer = await sharp(Buffer.from(previewSvg))
        .flatten({ background: BRAND.bg })
        .removeAlpha()
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toBuffer()
      await assertPicture(previewBuffer, {
        label: previewLabel,
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
        format: 'png',
        maxBytes: PREVIEW_MAX_BYTES,
      })
      const previewFile = path.join(outDir, previewLabel.replace(/^\/+/, ''))
      fs.mkdirSync(path.dirname(previewFile), { recursive: true })
      fs.writeFileSync(previewFile, previewBuffer)
      written.push({
        rel: previewLabel,
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
        bytes: previewBuffer.byteLength,
      })

      for (const [label, buffer, kind] of [
        [coverLabel, coverBuffer, 'cover'],
        [previewLabel, previewBuffer, 'preview'],
      ]) {
        const digest = crypto.createHash('sha256').update(buffer).digest('hex')
        const group = blogPictureGroupKey(kind, post.slug)
        const previous = seen.get(digest)
        if (previous && previous.group !== group) {
          throw new Error(`blog picture ${label} duplicates ${previous.label}`)
        }
        if (!previous) seen.set(digest, { label, group })
      }
    }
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
