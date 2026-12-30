#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Renders one photo cover (1600x900 WebP, no title) and one social preview
// (1200x630 PNG, title over the photo) for every EN and TR blog post into
// .vitepress/dist at build time. The photo of a post is
// public/blog/covers/<slug>.jpg; both languages share it. Uses satori, sharp,
// and subset-font, with no browser. Outputs are generated, not committed.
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
  COVER_SMALL_HEIGHT,
  COVER_SMALL_MAX_BYTES,
  COVER_SMALL_WIDTH,
  COVER_WIDTH,
  PREVIEW_HEIGHT,
  PREVIEW_MAX_BYTES,
  PREVIEW_WIDTH,
  blogCoverPath,
  blogCoverSmallPath,
  blogPhotoSourcePath,
  blogPictureGroupKey,
  blogPreviewPath,
} from './blog-assets.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, '.vitepress', 'dist')
const POSTS_FILE = path.join(ROOT, '.vitepress', 'data', 'blog-posts.json')
const PUBLIC_FONTS = path.join(ROOT, 'public', 'fonts')
const PREVIEW_MARK = path.join(ROOT, 'public', 'marks', 'ftooling-mark-on-dark.svg')

const BRAND = {
  bg: '#090D12',
  text: '#F4F5F7',
  muted: '#A3B0BE',
  accent: '#E5484D',
  border: '#1E2935',
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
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

async function renderPng(input, width, height) {
  const png = await sharp(input)
    .resize(width, height, { fit: 'cover' })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer()
  return `data:image/png;base64,${png.toString('base64')}`
}

function previewTree(post, locale, markUri) {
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
              width: 700,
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
                    fontSize: 20,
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
                    fontSize: 54,
                    fontWeight: 800,
                    lineHeight: 1.1,
                    letterSpacing: -1,
                    color: BRAND.text,
                    width: 700,
                  },
                  children: post.title,
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontFamily: ['IBM Plex Mono', 'IBM Plex Mono Ext'],
                    fontSize: 20,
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
  const { channels } = await sharp(buffer).stats()
  if (channels.every((channel) => channel.stdev < 2)) throw new Error(`blog picture ${label} looks blank`)
}

async function encodeCover(pngBuffer, label, maxBytes = COVER_MAX_BYTES) {
  for (const quality of [86, 80, 74, 66, 58, 50]) {
    const webp = await sharp(pngBuffer)
      .flatten({ background: BRAND.bg })
      .removeAlpha()
      .webp({ quality, effort: 6 })
      .toBuffer()
    if (webp.byteLength < maxBytes) return webp
  }
  throw new Error(`blog picture ${label} could not be compressed under ${maxBytes} bytes`)
}

// Darkens the left side of the photo so that the title stays readable.
const PREVIEW_SHADE = `<svg xmlns="http://www.w3.org/2000/svg" width="${PREVIEW_WIDTH}" height="${PREVIEW_HEIGHT}">
  <defs><linearGradient id="shade">
    <stop offset="0" stop-color="${BRAND.bg}" stop-opacity="0.94"/>
    <stop offset="0.45" stop-color="${BRAND.bg}" stop-opacity="0.78"/>
    <stop offset="0.72" stop-color="${BRAND.bg}" stop-opacity="0.2"/>
    <stop offset="1" stop-color="${BRAND.bg}" stop-opacity="0"/>
  </linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#shade)"/>
</svg>`

// A palette keeps the photo PNG small. A busy photo falls back to 16 colours.
async function encodePreview(photo, textSvg) {
  const background = await sharp(photo).resize(PREVIEW_WIDTH, PREVIEW_HEIGHT, { fit: 'cover' }).median(3).png().toBuffer()
  const flat = await sharp(background)
    .composite([{ input: Buffer.from(PREVIEW_SHADE) }, { input: Buffer.from(textSvg) }])
    .removeAlpha()
    .png()
    .toBuffer()
  let png
  for (const colours of [256, 16]) {
    png = await sharp(flat).png({ compressionLevel: 9, palette: true, colours, dither: 0 }).toBuffer()
    if (png.byteLength < PREVIEW_MAX_BYTES) break
  }
  return png
}

export async function generateBlogCovers(outDir = DIST) {
  fs.mkdirSync(outDir, { recursive: true })
  const posts = JSON.parse(fs.readFileSync(POSTS_FILE, 'utf8'))
  const fonts = await loadSatoriFonts(posts)
  const markUri = await renderPng(fs.readFileSync(PREVIEW_MARK), 128, 128)
  const written = []
  const seen = new Map()
  for (const locale of ['en', 'tr']) {
    for (const post of posts[locale]) {
      const photo = fs.readFileSync(path.join(ROOT, blogPhotoSourcePath(post.slug)))
      const coverSource = await sharp(photo)
        .resize(COVER_WIDTH, COVER_HEIGHT, { fit: 'cover' })
        .png()
        .toBuffer()
      const coverLabels = [
        [blogCoverPath(locale, post.slug), COVER_WIDTH, COVER_HEIGHT, COVER_MAX_BYTES, coverSource],
        [
          blogCoverSmallPath(locale, post.slug),
          COVER_SMALL_WIDTH,
          COVER_SMALL_HEIGHT,
          COVER_SMALL_MAX_BYTES,
          await sharp(coverSource)
            .resize(COVER_SMALL_WIDTH, COVER_SMALL_HEIGHT, { fit: 'cover' })
            .png()
            .toBuffer(),
        ],
      ]
      for (const [coverLabel, width, height, maxBytes, source] of coverLabels) {
        const coverBuffer = await encodeCover(source, coverLabel, maxBytes)
        await assertPicture(coverBuffer, {
          label: coverLabel,
          width,
          height,
          format: 'webp',
          maxBytes,
        })
        const coverFile = path.join(outDir, coverLabel.replace(/^\/+/, ''))
        fs.mkdirSync(path.dirname(coverFile), { recursive: true })
        fs.writeFileSync(coverFile, coverBuffer)
        written.push({
          rel: coverLabel,
          width,
          height,
          bytes: coverBuffer.byteLength,
        })
        const digest = crypto.createHash('sha256').update(coverBuffer).digest('hex')
        const group = blogPictureGroupKey('cover', post.slug)
        const previous = seen.get(digest)
        if (previous && previous.group !== group) {
          throw new Error(`blog picture ${coverLabel} duplicates ${previous.label}`)
        }
        if (!previous) seen.set(digest, { label: coverLabel, group })
      }

      const previewLabel = blogPreviewPath(locale, post.slug)
      const previewSvg = await satori(previewTree(post, locale, markUri), {
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
        fonts,
      })
      const previewBuffer = await encodePreview(photo, previewSvg)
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

      {
        const digest = crypto.createHash('sha256').update(previewBuffer).digest('hex')
        const group = blogPictureGroupKey('preview', post.slug)
        const previous = seen.get(digest)
        if (previous && previous.group !== group) {
          throw new Error(`blog picture ${previewLabel} duplicates ${previous.label}`)
        }
        if (!previous) seen.set(digest, { label: previewLabel, group })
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
