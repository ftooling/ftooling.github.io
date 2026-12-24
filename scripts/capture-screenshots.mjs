#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Capture above-the-fold and full-page screenshots across viewports, locales,
// and themes. Starts a local preview server unless --base is provided.
// Usage: node scripts/capture-screenshots.mjs --out <dir> [--base http://127.0.0.1:4176]

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const args = process.argv.slice(2)
function argValue(flag, fallback) {
  const index = args.indexOf(flag)
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback
}

const OUT = path.resolve(argValue('--out', path.join(ROOT, 'screenshots')))
const PORT = Number(argValue('--port', '4176'))
const BASE = argValue('--base', `http://127.0.0.1:${PORT}`)

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 390, height: 844 },
]
const LOCALES = [
  { key: 'en', path: '/' },
  { key: 'tr', path: '/tr/' },
]
const THEMES = ['dark', 'light']

async function waitForServer(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // Server not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`preview server did not answer at ${url}`)
}

let server = null
if (!args.includes('--base')) {
  server = spawn('pnpm', ['exec', 'vitepress', 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  })
  await waitForServer(BASE)
}

fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const captured = []
try {
  for (const viewport of VIEWPORTS) {
    for (const locale of LOCALES) {
      for (const theme of THEMES) {
        const context = await browser.newContext({
          viewport,
          deviceScaleFactor: 1,
          reducedMotion: 'no-preference',
        })
        await context.addInitScript(
          ({ nextTheme, nextLocale }) => {
            try {
              localStorage.setItem('ft-theme', nextTheme)
              localStorage.setItem('ftooling-locale', nextLocale)
            } catch {
              // Ignore storage errors.
            }
          },
          { nextTheme: theme, nextLocale: locale.key },
        )
        const page = await context.newPage()
        await page.goto(`${BASE}${locale.path}`, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        await new Promise((resolve) => setTimeout(resolve, 250))
        const stem = `${locale.key}-${theme}-${viewport.width}x${viewport.height}`
        const fold = path.join(OUT, `${stem}-fold.png`)
        const full = path.join(OUT, `${stem}-full.png`)
        await page.screenshot({ path: fold })
        await page.screenshot({ path: full, fullPage: true })
        captured.push(fold, full)
        await context.close()
      }
    }
  }

  // Interaction evidence: wordmark reveal and mobile menu open.
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.site-header .brand-wordmark').hover()
    await new Promise((resolve) => setTimeout(resolve, 250))
    const hoverShot = path.join(OUT, 'wordmark-hover-en-dark-1440x900.png')
    await page.screenshot({ path: hoverShot })
    captured.push(hoverShot)
    await context.close()
  }
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.menu-toggle').click()
    const menuShot = path.join(OUT, 'mobile-menu-en-dark-390x844.png')
    await page.screenshot({ path: menuShot })
    captured.push(menuShot)
    await context.close()
  }
} finally {
  await browser.close()
  if (server) server.kill('SIGTERM')
}

console.log(`[screenshots] captured ${captured.length} files in ${OUT}`)
