#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Mathematical pixel-anomaly gate for PNG, WebP, GIF, WebM, and MP4 assets.
// Rejects blank/flat images, missing Signal Red accents, blank/static
// animations without real content or motion, and undecodable media. Shared by
// verify-site.mjs and live-qa.mjs.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

export const SIGNAL_RED = [0xe5, 0x48, 0x4d]
export const MIN_STD = 0.025
export const NEAR_WHITE_MEAN = 0.95
export const NEAR_BLACK_MEAN = 0.04
export const BLANK_STD = 0.04
export const MIN_COLORS = 16
export const MIN_CONTENT_SHARE = 0.02
export const MIN_START_CONTENT_SHARE = 0.001
export const MAX_START_RATIO = 0.25
export const MIN_MOTION_SHARE = 0.005
export const COLOR_DIFF_THRESHOLD = 32
export const SURFACE_WEBP_MAX_BYTES = 60 * 1024
export const HOME_WEBP_MAX_BYTES = 100 * 1024
export const VIDEO_MAX_BYTES = 120 * 1024
export const DEMO_TOTAL_MAX_BYTES = 350 * 1024
const LUMINANCE = [0.2126, 0.7152, 0.0722]
const IMAGE_EXTENSIONS = new Set(['.png', '.webp', '.gif', '.jpg', '.jpeg'])
const VIDEO_EXTENSIONS = new Set(['.webm', '.mp4'])
const HOME_DIMENSIONS = new Map([
  ['session-dark.webp', [1680, 1050]],
  ['session-light.webp', [1680, 1050]],
  ['mission-dark.webp', [742, 1068]],
  ['diff-dark.webp', [742, 530]],
])

function run(args, binary = false) {
  return execFileSync(args[0], args.slice(1), {
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...(binary ? {} : { encoding: 'utf8' }),
  })
}

function frameStats(raw) {
  const pixels = Math.floor(raw.length / 3)
  if (pixels === 0) return { mean: 0, std: 0, colors: 0, red: 0, pixels: 0 }
  let total = 0
  let totalSq = 0
  let red = 0
  const colors = new Set()
  for (let i = 0; i + 2 < raw.length; i += 3) {
    const r = raw[i]
    const g = raw[i + 1]
    const b = raw[i + 2]
    const luma = (LUMINANCE[0] * r + LUMINANCE[1] * g + LUMINANCE[2] * b) / 255
    total += luma
    totalSq += luma * luma
    colors.add((r << 16) | (g << 8) | b)
    if (
      Math.abs(r - SIGNAL_RED[0]) <= 20 &&
      Math.abs(g - SIGNAL_RED[1]) <= 20 &&
      Math.abs(b - SIGNAL_RED[2]) <= 20
    ) {
      red += 1
    }
  }
  const mean = total / pixels
  const variance = Math.max(0, totalSq / pixels - mean * mean)
  return { mean, std: Math.sqrt(variance), colors: colors.size, red, pixels }
}

function statsProblem(label, stats) {
  const { mean, std, colors } = stats
  if (mean > NEAR_WHITE_MEAN && std < BLANK_STD) {
    return `${label}: near-white blank frame (mean=${mean.toFixed(4)}, std=${std.toFixed(4)})`
  }
  if (mean < NEAR_BLACK_MEAN && std < BLANK_STD) {
    return `${label}: near-black blank frame (mean=${mean.toFixed(4)}, std=${std.toFixed(4)})`
  }
  if (std < MIN_STD) return `${label}: flat frame (std=${std.toFixed(4)} < ${MIN_STD})`
  if (colors < MIN_COLORS) return `${label}: too few colors (${colors} < ${MIN_COLORS})`
  return null
}

export function imageStats(file, { requireSignalRed = false } = {}) {
  const dims = run(['identify', '-format', '%wx%h', file]).trim()
  const [width, height] = dims.split('x').map(Number)
  if (!width || !height) throw new Error(`identify returned invalid geometry: ${dims}`)
  const resized = run(
    ['convert', file, '-resize', `${Math.min(width, 240)}x${Math.min(height, 240)}!`, '-depth', '8', 'rgb:-'],
    true,
  )
  const stats = frameStats(resized)
  if (requireSignalRed) {
    const full = run(['convert', file, '-depth', '8', 'rgb:-'], true)
    stats.red = frameStats(full).red
  }
  return { width, height, stats }
}

export function animationFrames(file) {
  const probe = run([
    'ffprobe',
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=width,height',
    '-of',
    'csv=p=0:s=x',
    file,
  ]).trim()
  const [width, height] = probe.split(/\r?\n/)[0].split('x').map(Number)
  if (!width || !height) throw new Error(`ffprobe returned invalid geometry: ${probe}`)
  const scaleW = 160
  const scaleH = Math.max(2, Math.round((height * scaleW) / width / 2) * 2)
  const raw = run(
    [
      'ffmpeg',
      '-v',
      'error',
      '-i',
      file,
      '-vf',
      `scale=${scaleW}:${scaleH}:flags=area`,
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    true,
  )
  const frameSize = scaleW * scaleH * 3
  const frames = []
  for (let offset = 0; offset + frameSize <= raw.length; offset += frameSize) {
    frames.push(raw.subarray(offset, offset + frameSize))
  }
  return { width, height, frames }
}

function dominantColor(raw) {
  const bins = new Map()
  for (let i = 0; i + 2 < raw.length; i += 3) {
    const r = raw[i]
    const g = raw[i + 1]
    const b = raw[i + 2]
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    let bin = bins.get(key)
    if (!bin) {
      bin = [0, 0, 0, 0]
      bins.set(key, bin)
    }
    bin[0] += 1
    bin[1] += r
    bin[2] += g
    bin[3] += b
  }
  let best = null
  for (const bin of bins.values()) {
    if (!best || bin[0] > best[0]) best = bin
  }
  if (!best) return [0, 0, 0]
  return [best[1] / best[0], best[2] / best[0], best[3] / best[0]]
}

function animationFrameStats(raw) {
  const pixels = Math.floor(raw.length / 3)
  if (pixels === 0) return { mean: 0, std: 0, contentShare: 0, dominant: [0, 0, 0] }
  const dominant = dominantColor(raw)
  const [dr, dg, db] = dominant
  const thresholdSq = COLOR_DIFF_THRESHOLD * COLOR_DIFF_THRESHOLD
  let content = 0
  let total = 0
  let totalSq = 0
  for (let i = 0; i + 2 < raw.length; i += 3) {
    const r = raw[i]
    const g = raw[i + 1]
    const b = raw[i + 2]
    const luma = (LUMINANCE[0] * r + LUMINANCE[1] * g + LUMINANCE[2] * b) / 255
    total += luma
    totalSq += luma * luma
    const rr = r - dr
    const gg = g - dg
    const bb = b - db
    if (rr * rr + gg * gg + bb * bb >= thresholdSq) content += 1
  }
  const mean = total / pixels
  const variance = Math.max(0, totalSq / pixels - mean * mean)
  return { mean, std: Math.sqrt(variance), contentShare: content / pixels, dominant }
}

function changedPixelShare(a, b) {
  const pixels = Math.floor(Math.min(a.length, b.length) / 3)
  if (pixels === 0) return 0
  const thresholdSq = COLOR_DIFF_THRESHOLD * COLOR_DIFF_THRESHOLD
  let changed = 0
  for (let i = 0; i + 2 < pixels * 3; i += 3) {
    const dr = a[i] - b[i]
    const dg = a[i + 1] - b[i + 1]
    const db = a[i + 2] - b[i + 2]
    if (dr * dr + dg * dg + db * db >= thresholdSq) changed += 1
  }
  return changed / pixels
}

export function auditMediaFile(file, options = {}) {
  const findings = []
  const label = options.label ?? path.basename(file)
  const ext = path.extname(file).toLowerCase()
  if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
    return { ok: false, findings: [`${label}: missing or empty media file`], kind: 'missing' }
  }
  try {
    if (ext === '.gif' || VIDEO_EXTENSIONS.has(ext)) {
      const { width, height, frames } = animationFrames(file)
      if (options.expectWidth && options.expectHeight && (width !== options.expectWidth || height !== options.expectHeight)) {
        findings.push(`${label}: expected ${options.expectWidth}x${options.expectHeight}, got ${width}x${height}`)
      }
      if (frames.length < 2) {
        findings.push(`${label}: animation has fewer than 2 decoded frames`)
        return { ok: false, findings, kind: 'animation', width, height, frames: frames.length }
      }
      const stats = frames.map((frame) => animationFrameStats(frame))
      if (stats.every((frame) => frame.mean > NEAR_WHITE_MEAN && frame.std < BLANK_STD)) {
        findings.push(`${label}: near-white blank animation`)
      }
      if (stats.every((frame) => frame.mean < NEAR_BLACK_MEAN && frame.std < BLANK_STD)) {
        findings.push(`${label}: near-black blank animation`)
      }
      const firstNonWhite = stats.findIndex((frame) => frame.mean <= NEAR_WHITE_MEAN)
      if (firstNonWhite > 0 && stats.some((frame) => frame.mean < 0.5)) {
        findings.push(
          `${label}: near-white start before dark content (leading near-white frames=${firstNonWhite})`,
        )
      }
      const firstContentIndex = stats.findIndex((frame) => frame.contentShare >= MIN_START_CONTENT_SHARE)
      if (firstContentIndex !== -1 && firstContentIndex > frames.length * MAX_START_RATIO) {
        findings.push(
          `${label}: real content starts too late (frame ${firstContentIndex} of ${frames.length}, ${((firstContentIndex / frames.length) * 100).toFixed(1)}% > ${(MAX_START_RATIO * 100).toFixed(0)}%)`,
        )
      }
      const sampled = [...new Set([0, Math.floor(frames.length / 4), Math.floor(frames.length / 2), Math.floor((3 * frames.length) / 4), frames.length - 1])]
      const firstContent = stats[0].contentShare
      const bestContent = Math.max(...sampled.map((index) => stats[index].contentShare))
      if (bestContent < MIN_CONTENT_SHARE) {
        findings.push(
          `${label}: no real content in sampled frames (max content share=${bestContent.toFixed(4)} < ${MIN_CONTENT_SHARE})`,
        )
      }
      const appeared = stats.findIndex((frame) => frame.contentShare >= MIN_CONTENT_SHARE)
      if (appeared !== -1) {
        const blankLater = stats.findIndex(
          (frame, index) => index > appeared && frame.contentShare < MIN_CONTENT_SHARE,
        )
        if (blankLater !== -1) {
          findings.push(
            `${label}[frame ${blankLater}]: content fell back to blank (content share=${stats[blankLater].contentShare.toFixed(4)} < ${MIN_CONTENT_SHARE})`,
          )
        }
      }
      let maxMotion = 0
      for (let i = 0; i < sampled.length - 1; i += 1) {
        maxMotion = Math.max(maxMotion, changedPixelShare(frames[sampled[i]], frames[sampled[i + 1]]))
      }
      if (maxMotion < MIN_MOTION_SHARE) {
        findings.push(
          `${label}: no motion between sampled frames (max changed share=${maxMotion.toFixed(5)} < ${MIN_MOTION_SHARE})`,
        )
      }
      return { ok: findings.length === 0, findings, kind: 'animation', width, height, frames: frames.length, frame0Std: stats[0].std, maxDelta: maxMotion, firstContentShare: firstContent, bestContentShare: bestContent, maxMotion }
    }
    if (IMAGE_EXTENSIONS.has(ext)) {
      const { width, height, stats } = imageStats(file, { requireSignalRed: options.requireSignalRed })
      if (options.expectWidth && options.expectHeight && (width !== options.expectWidth || height !== options.expectHeight)) {
        findings.push(`${label}: expected ${options.expectWidth}x${options.expectHeight}, got ${width}x${height}`)
      }
      const issue = statsProblem(label, stats)
      if (issue) findings.push(issue)
      if (options.requireSignalRed && stats.red < 24) {
        findings.push(`${label}: Signal Red #E5484D accent missing (matching pixels=${stats.red})`)
      }
      return { ok: findings.length === 0, findings, kind: 'image', width, height, mean: stats.mean, std: stats.std, colors: stats.colors, red: stats.red }
    }
    return { ok: true, findings, kind: 'skipped' }
  } catch (error) {
    findings.push(`${label}: media decode failed (${error.message.split('\n')[0]})`)
    return { ok: false, findings, kind: 'error' }
  }
}

export function auditMediaDir(dir, { labelPrefix = '' } = {}) {
  const results = []
  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else {
        const ext = path.extname(entry.name).toLowerCase()
        if (IMAGE_EXTENSIONS.has(ext) || VIDEO_EXTENSIONS.has(ext)) {
          const rel = path.relative(dir, full).split(path.sep).join('/')
          const options = { label: `${labelPrefix}${rel}` }
          const dims = HOME_DIMENSIONS.get(entry.name)
          if (rel.startsWith('home/') && dims) {
            options.expectWidth = dims[0]
            options.expectHeight = dims[1]
          } else if (rel === 'card/desktop-sessions.webp') {
            options.expectWidth = 720
            options.expectHeight = 450
          }
          results.push({ file: full, rel, ...auditMediaFile(full, options) })
        }
      }
    }
  }
  if (fs.existsSync(dir)) walk(dir)
  return results
}

export function auditDemoBudgets(dir) {
  const findings = []
  if (!fs.existsSync(dir)) return [`demo media directory missing: ${dir}`]
  let total = 0
  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      const ext = path.extname(entry.name).toLowerCase()
      if (!IMAGE_EXTENSIONS.has(ext) && !VIDEO_EXTENSIONS.has(ext)) continue
      const rel = path.relative(dir, full).split(path.sep).join('/')
      const bytes = fs.statSync(full).size
      total += bytes
      if (VIDEO_EXTENSIONS.has(ext) || ext === '.gif') {
        if (bytes > VIDEO_MAX_BYTES) {
          findings.push(`${rel} is ${bytes} bytes (> ${VIDEO_MAX_BYTES / 1024}KB video limit)`)
        }
      } else if (rel.startsWith('home/')) {
        if (bytes > HOME_WEBP_MAX_BYTES) {
          findings.push(`${rel} is ${bytes} bytes (> ${HOME_WEBP_MAX_BYTES / 1024}KB home image limit)`)
        }
      } else if (bytes > SURFACE_WEBP_MAX_BYTES) {
        findings.push(`${rel} is ${bytes} bytes (> ${SURFACE_WEBP_MAX_BYTES / 1024}KB surface WebP limit)`)
      }
    }
  }
  walk(dir)
  if (total > DEMO_TOTAL_MAX_BYTES) {
    findings.push(`demo media total is ${total} bytes (> ${DEMO_TOTAL_MAX_BYTES / 1024}KB combined limit)`)
  }
  return findings
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const target = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve('.vitepress/dist/demo')
  const results = fs.statSync(target).isDirectory()
    ? auditMediaDir(target)
    : [{ file: target, ...auditMediaFile(target) }]
  const failures = results.flatMap((item) => item.findings)
  for (const failure of failures) console.error(`MEDIA_GATE_FAIL: ${failure}`)
  if (failures.length) process.exit(1)
  console.log(`MEDIA_GATE_OK: ${results.length} media asset(s) validated`)
}
