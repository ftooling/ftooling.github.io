// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { after, test } from 'node:test'
import {
  DEMO_TOTAL_MAX_BYTES,
  HOME_WEBP_MAX_BYTES,
  MIN_CONTENT_SHARE,
  MIN_MOTION_SHARE,
  SURFACE_WEBP_MAX_BYTES,
  VIDEO_MAX_BYTES,
  auditDemoBudgets,
  auditMediaFile,
} from './media-gate.mjs'

const WIDTH = 160
const HEIGHT = 90
const FPS = 10
const FRAME_COUNT = 12
const FORMATS = ['gif', 'mp4', 'webm']
const TEMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'media-gate-'))

after(() => fs.rmSync(TEMP_DIR, { recursive: true, force: true }))

function solidFrame(r, g, b) {
  const frame = Buffer.alloc(WIDTH * HEIGHT * 3)
  for (let i = 0; i < frame.length; i += 3) {
    frame[i] = r
    frame[i + 1] = g
    frame[i + 2] = b
  }
  return frame
}

const GLYPHS = [
  ['111', '100', '111', '001', '111'],
  ['101', '101', '111', '101', '101'],
  ['111', '100', '111', '100', '111'],
]
const TEXT_COLOR = [215, 220, 230]

function drawGlyph(frame, x, y, index) {
  const glyph = GLYPHS[index % GLYPHS.length]
  for (let row = 0; row < glyph.length; row += 1) {
    for (let col = 0; col < glyph[row].length; col += 1) {
      if (glyph[row][col] !== '1') continue
      const offset = ((y + row) * WIDTH + x + col) * 3
      frame[offset] = TEXT_COLOR[0]
      frame[offset + 1] = TEXT_COLOR[1]
      frame[offset + 2] = TEXT_COLOR[2]
    }
  }
}

function terminalFrame(visibleGlyphs) {
  const frame = solidFrame(30, 30, 46)
  for (let index = 0; index < visibleGlyphs; index += 1) {
    const col = index % 30
    const row = Math.floor(index / 30)
    drawGlyph(frame, 4 + col * 4, 4 + row * 7, index)
  }
  return frame
}

function noiseFrame(seed) {
  const frame = solidFrame(30, 30, 46)
  let state = seed >>> 0
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return (state >>> 16) % 13 - 6
  }
  for (let i = 0; i < frame.length; i += 3) {
    frame[i] += next()
    frame[i + 1] += next()
    frame[i + 2] += next()
  }
  return frame
}

function encode(name, frames, format) {
  const file = path.join(TEMP_DIR, `${name}.${format}`)
  const args = [
    '-v',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-s',
    `${WIDTH}x${HEIGHT}`,
    '-r',
    String(FPS),
    '-i',
    'pipe:0',
  ]
  if (format === 'gif') {
    args.push(
      '-vf',
      'split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none',
      '-loop',
      '0',
    )
  } else if (format === 'webm') {
    args.push('-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '30', '-pix_fmt', 'yuv420p')
  } else {
    args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18')
  }
  args.push(file)
  const result = spawnSync('ffmpeg', args, {
    input: Buffer.concat(frames),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  if (result.status !== 0) throw new Error(`ffmpeg failed for ${name}: ${result.stderr}`)
  return file
}

for (const format of FORMATS) {
  test(`rejects all blank dark ${format} animations`, () => {
    const frames = Array.from({ length: FRAME_COUNT }, () => solidFrame(5, 5, 7))
    const result = auditMediaFile(encode(`blank-dark-${format}`, frames, format))
    assert.equal(result.ok, false)
    assert.ok(result.findings.some((finding) => finding.includes('near-black blank animation')))
  })

  test(`rejects all blank white ${format} animations`, () => {
    const frames = Array.from({ length: FRAME_COUNT }, () => solidFrame(255, 255, 255))
    const result = auditMediaFile(encode(`blank-white-${format}`, frames, format))
    assert.equal(result.ok, false)
    assert.ok(result.findings.some((finding) => finding.includes('near-white blank animation')))
  })

  test(`rejects static content in ${format} animations`, () => {
    const content = terminalFrame(60)
    const frames = Array.from({ length: FRAME_COUNT }, () => Buffer.from(content))
    const result = auditMediaFile(encode(`static-content-${format}`, frames, format))
    assert.equal(result.ok, false)
    assert.ok(result.findings.some((finding) => finding.includes('no motion')))
  })

  test(`rejects compression-noise-only ${format} animations`, () => {
    const frames = Array.from({ length: FRAME_COUNT }, (_, index) => noiseFrame(index + 1))
    const result = auditMediaFile(encode(`noise-only-${format}`, frames, format))
    assert.equal(result.ok, false)
    assert.ok(
      result.findings.some((finding) => /no real content|no motion|content fell back/.test(finding)),
    )
  })

  test(`rejects ${format} animations whose content disappears in the middle`, () => {
    const frames = Array.from({ length: FRAME_COUNT }, (_, index) => {
      const hasContent = index < 3 || index >= 8
      return hasContent ? terminalFrame(60) : solidFrame(30, 30, 46)
    })
    const result = auditMediaFile(encode(`content-gap-${format}`, frames, format))
    assert.equal(result.ok, false)
    assert.ok(result.findings.some((finding) => finding.includes('content fell back to blank')))
  })

  test(`rejects ${format} animations with a long blank dark start`, () => {
    const frames = Array.from({ length: 20 }, (_, index) =>
      index < 18 ? solidFrame(30, 30, 46) : terminalFrame(60),
    )
    const result = auditMediaFile(encode(`late-dark-${format}`, frames, format))
    assert.equal(result.ok, false)
    assert.ok(result.findings.some((finding) => finding.includes('real content starts too late')))
  })

  test(`rejects ${format} animations that start near-white before dark content`, () => {
    const frames = Array.from({ length: FRAME_COUNT }, (_, index) =>
      index < 10 ? solidFrame(255, 255, 255) : terminalFrame(60),
    )
    const result = auditMediaFile(encode(`white-start-${format}`, frames, format))
    assert.equal(result.ok, false)
    assert.ok(result.findings.some((finding) => finding.includes('near-white start before dark content')))
  })

  test(`rejects near-white starts even within ${format} animations' first quarter`, () => {
    const glyphCounts = [8, 20, 32, 44, 56, 68, 80, 92, 104, 116]
    const frames = [
      solidFrame(255, 255, 255),
      solidFrame(255, 255, 255),
      ...glyphCounts.map((count) => terminalFrame(count)),
    ]
    const result = auditMediaFile(encode(`short-white-start-${format}`, frames, format))
    assert.equal(result.ok, false)
    assert.ok(result.findings.some((finding) => finding.includes('near-white start before dark content')))
  })

  test(`accepts sparse dark terminal-like text that grows in ${format} animations`, () => {
    const visibleGlyphs = [1, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88]
    const frames = visibleGlyphs.map((count) => terminalFrame(count))
    const result = auditMediaFile(encode(`growing-${format}`, frames, format))
    assert.equal(result.ok, true, result.findings.join('; '))
    assert.ok(result.bestContentShare >= MIN_CONTENT_SHARE)
    assert.ok(result.maxMotion >= MIN_MOTION_SHARE)
  })
}


test('media budget gate enforces surface, home, video, and combined limits', () => {
  const root = path.join(TEMP_DIR, 'budgets')
  const home = path.join(root, 'home')
  const card = path.join(root, 'card')
  fs.mkdirSync(home, { recursive: true })
  fs.mkdirSync(card, { recursive: true })
  fs.writeFileSync(path.join(card, 'surface.webp'), Buffer.alloc(SURFACE_WEBP_MAX_BYTES))
  fs.writeFileSync(path.join(home, 'hero.webp'), Buffer.alloc(HOME_WEBP_MAX_BYTES))
  assert.deepEqual(auditDemoBudgets(root), [])

  fs.writeFileSync(path.join(home, 'big.webp'), Buffer.alloc(HOME_WEBP_MAX_BYTES + 1))
  fs.writeFileSync(path.join(card, 'big.webp'), Buffer.alloc(SURFACE_WEBP_MAX_BYTES + 1))
  fs.writeFileSync(path.join(home, 'clip.webm'), Buffer.alloc(VIDEO_MAX_BYTES + 1))
  const findings = auditDemoBudgets(root)
  assert.ok(findings.some((finding) => finding.includes('big.webp') && finding.includes('home image limit')))
  assert.ok(findings.some((finding) => finding.includes('big.webp') && finding.includes('surface WebP limit')))
  assert.ok(findings.some((finding) => finding.includes('clip.webm') && finding.includes('video limit')))

  const combined = path.join(TEMP_DIR, 'combined')
  fs.mkdirSync(path.join(combined, 'card'), { recursive: true })
  const chunks = Math.ceil(DEMO_TOTAL_MAX_BYTES / SURFACE_WEBP_MAX_BYTES) + 1
  for (let index = 0; index < chunks; index += 1) {
    fs.writeFileSync(path.join(combined, 'card', `frame-${index}.webp`), Buffer.alloc(SURFACE_WEBP_MAX_BYTES))
  }
  assert.ok(auditDemoBudgets(combined).some((finding) => finding.includes('combined limit')))
})
