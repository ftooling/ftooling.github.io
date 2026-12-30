#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Autonomous live QA watchdog for https://ftooling.dev and https://ftooling.dev/fcode/.
// Crawls every sitemap route, runs real Chromium flows in both locales, themes,
// and desktop/mobile viewports, and applies the mathematical media pixel gate
// to live screenshots and every referenced demo asset.
// Usage: node scripts/live-qa.mjs [--json <report.json>] [--base <origin>]

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { auditMediaFile } from './media-gate.mjs'
import { partitionThirdPartyRequests } from './approved-third-party.mjs'
import { chromium } from 'playwright'

const args = process.argv.slice(2)
function argValue(flag, fallback = '') {
  const index = args.indexOf(flag)
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback
}
const BASE = argValue('--base', 'https://ftooling.dev').replace(/\/+$/, '')
const ORIGIN = new URL(BASE).origin
const SITE_ORIGIN = 'https://ftooling.dev'
const JSON_OUT = argValue('--json', '')
const MAX_ROUTES = 60
const TEMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ftooling-live-qa-'))
const failures = []
const checks = []
const routeReports = []
const mediaReports = []
const screenshotReports = []
const mediaRefs = new Set()

function fail(area, message) {
  const entry = `${area}: ${message}`
  failures.push(entry)
  console.error(`LIVE_QA_FAIL: ${entry}`)
}

function record(area, ok, detail) {
  checks.push({ area, ok, detail })
  if (!ok) fail(area, detail)
}

function normalizePath(pathname) {
  const clean = pathname.replace(/\/+$/, '')
  return clean === '' ? '/' : clean
}

function localePaths(pathname) {
  const p = normalizePath(pathname)
  if (p === '/fcode' || p.startsWith('/fcode/')) {
    const isTr = p === '/fcode/tr' || p.startsWith('/fcode/tr/')
    const rest = isTr ? p.slice('/fcode/tr'.length) : p.slice('/fcode'.length)
    const suffix = rest === '' || rest === '/' ? '/' : rest
    const en = suffix === '/' ? '/fcode/' : `/fcode${suffix}`
    const tr = suffix === '/' ? '/fcode/tr/' : `/fcode/tr${suffix}`
    return { locale: isTr ? 'tr' : 'en', en, tr, canonical: isTr ? tr : en }
  }
  const isTr = p === '/tr' || p.startsWith('/tr/')
  const rest = isTr ? p.slice('/tr'.length) : p
  const suffix = rest === '' || rest === '/' ? '/' : rest
  const en = suffix === '/' ? '/' : suffix
  const tr = suffix === '/' ? '/tr/' : `/tr${suffix}`
  return { locale: isTr ? 'tr' : 'en', en, tr, canonical: isTr ? tr : en }
}

function trackPage(page, label) {
  const tracker = { label, errors: [], badResponses: [], externalRequests: [], requests: [] }
  page.on('console', (message) => {
    if (message.type() === 'error') tracker.errors.push(message.text())
  })
  page.on('pageerror', (error) => tracker.errors.push(String(error)))
  page.on('request', (request) => {
    const url = request.url()
    tracker.requests.push(url)
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      let host = ''
      try {
        host = new URL(url).host
      } catch {
        host = ''
      }
      if (new URL(url).origin !== ORIGIN) tracker.externalRequests.push(url)
      else if (!host) tracker.externalRequests.push(url)
    }
  })
  page.on('response', (response) => {
    if (response.status() >= 400) tracker.badResponses.push(`${response.status()} ${response.url()}`)
  })
  return tracker
}

function assertCleanTracker(tracker, area) {
  record(area, tracker.errors.length === 0, `console/page errors: ${tracker.errors.join(' | ')}`)
  record(area, tracker.badResponses.length === 0, `HTTP >=400 responses: ${tracker.badResponses.join(' | ')}`)
  const { unexpected } = partitionThirdPartyRequests(tracker.externalRequests, ORIGIN)
  record(area, unexpected.length === 0, `unexpected third-party requests: ${unexpected.join(' | ')}`)
}

async function assertNoOverflow(page, label) {
  const report = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    body: document.body.scrollWidth - document.documentElement.clientWidth,
  }))
  record(label, report.doc <= 1 && report.body <= 1, `horizontal overflow doc=${report.doc} body=${report.body}`)
}

async function checkRenderedImages(page, label) {
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(window.innerHeight * 0.8))
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(250)
  const broken = await page.evaluate(() =>
    [...document.images]
      .filter((image) => {
        const rect = image.getBoundingClientRect()
        const style = getComputedStyle(image)
        return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden'
      })
      .filter((image) => !(image.complete && image.naturalWidth > 0))
      .map((image) => image.currentSrc || image.src || image.alt),
  )
  record(label, broken.length === 0, `broken/blank <img>: ${broken.join(' | ')}`)
}

async function collectMediaRefs(page) {
  const refs = await page.evaluate(() => {
    const urls = []
    for (const img of document.querySelectorAll('img[src]')) urls.push(img.getAttribute('src'))
    for (const source of document.querySelectorAll('source[src]')) urls.push(source.getAttribute('src'))
    for (const video of document.querySelectorAll('video[src]')) urls.push(video.getAttribute('src'))
    return urls
  })
  for (const raw of refs) {
    if (!raw || raw.startsWith('data:')) continue
    let url
    try {
      url = new URL(raw, page.url()).href
    } catch {
      continue
    }
    if (!/\.(png|webp|gif|jpe?g|webm|mp4)(\?|$)/i.test(url)) continue
    if (!url.startsWith(ORIGIN)) continue
    mediaRefs.add(url)
  }
}

async function visit(page, url, expectedStatus = 200) {
  const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 })
  const status = response ? response.status() : 0
  if (status !== expectedStatus) fail('NAV', `${url} returned HTTP ${status}, expected ${expectedStatus}`)
  return status
}

async function fetchSitemap(url) {
  const response = await fetch(url)
  if (!response.ok) {
    fail('SITEMAP', `${url} returned HTTP ${response.status}`)
    return []
  }
  const xml = await response.text()
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => match[1].replaceAll('&amp;', '&').trim().replace(/^https:\/\/ftooling\.dev/i, BASE))
    .filter((loc) => loc.startsWith(`${BASE}/`))
}

async function auditRoutes(browser) {
  const portalUrls = await fetchSitemap(`${BASE}/sitemap.xml`)
  const fcodeUrls = await fetchSitemap(`${BASE}/fcode/sitemap.xml`)
  const routes = [...new Set([...portalUrls, ...fcodeUrls])].slice(0, MAX_ROUTES)
  record('SITEMAP', routes.length > 0, `crawled routes: ${routes.length} (portal=${portalUrls.length}, fcode=${fcodeUrls.length})`)
  const trSite = routes.some((route) => new URL(route).pathname.startsWith('/tr/'))
  record('SITEMAP', trSite, 'sitemap must include Turkish routes')
  for (const route of routes) {
    if (route.includes('/fcode/') && route !== `${BASE}/fcode/`) {
      // fcode sitemap route present beyond portal sitemap
    }
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const tracker = trackPage(page, 'route')
  for (const route of routes) {
    const before = tracker.errors.length + tracker.badResponses.length + tracker.externalRequests.length
    const response = await page.goto(route, { waitUntil: 'networkidle', timeout: 45000 })
    const status = response ? response.status() : 0
    const pathname = new URL(route).pathname
    const info = localePaths(pathname)
    const meta = await page.evaluate(() => ({
      lang: document.documentElement.lang || '',
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
      alternates: Object.fromEntries(
        [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [
          link.getAttribute('hreflang'),
          link.getAttribute('href'),
        ]),
      ),
      jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((script) => script.textContent || ''),
      text: document.body.innerText,
    }))
    await collectMediaRefs(page)
    const routeFailures = []
    if (status !== 200) routeFailures.push(`HTTP ${status}`)
    if (info.locale === 'tr' && !meta.lang.toLowerCase().startsWith('tr')) routeFailures.push(`lang=${meta.lang}`)
    if (info.locale === 'en' && !meta.lang.toLowerCase().startsWith('en')) routeFailures.push(`lang=${meta.lang}`)
    if (!meta.canonical) routeFailures.push('missing canonical')
    else {
      const canonicalUrl = new URL(meta.canonical, ORIGIN)
      if (canonicalUrl.origin !== SITE_ORIGIN || normalizePath(canonicalUrl.pathname) !== normalizePath(pathname)) {
        routeFailures.push(`canonical drift (${meta.canonical})`)
      }
    }
    for (const [hreflang, expected] of [
      ['en', info.en],
      ['tr', info.tr],
      ['x-default', info.en],
    ]) {
      const href = meta.alternates[hreflang]
      if (!href) routeFailures.push(`missing hreflang=${hreflang}`)
      else if (normalizePath(new URL(href, ORIGIN).pathname) !== normalizePath(expected)) {
        routeFailures.push(`hreflang=${hreflang} points to ${href}, expected ${expected}`)
      }
    }
    if (meta.jsonLd.length === 0) routeFailures.push('missing JSON-LD')
    for (const block of meta.jsonLd) {
      try {
        JSON.parse(block)
      } catch {
        routeFailures.push('unparseable JSON-LD')
      }
    }
    const dotted = ['FSECURİTY', 'LİNUX', 'WİNDOWS', 'TAURİ', 'RATATUİ', 'SİGNAL', 'VERTİCAL'].filter((token) =>
      meta.text.includes(token),
    )
    if (dotted.length) routeFailures.push(`Turkish dotted brand tokens: ${dotted.join(', ')}`)
    const newErrors = tracker.errors.slice(before)
    const newBad = tracker.badResponses.slice(before)
    const newExternal = partitionThirdPartyRequests(tracker.externalRequests.slice(before), ORIGIN).unexpected
    if (newErrors.length) routeFailures.push(`console errors: ${newErrors.join(' | ')}`)
    if (newBad.length) routeFailures.push(`HTTP >=400: ${newBad.join(' | ')}`)
    if (newExternal.length) routeFailures.push(`third-party requests: ${newExternal.join(' | ')}`)
    routeReports.push({ route, status, ok: routeFailures.length === 0, failures: routeFailures })
    if (routeFailures.length) fail('ROUTE', `${route}: ${routeFailures.join('; ')}`)
  }
  await context.close()
}

async function runLocaleFlow(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const tracker = trackPage(page, 'locale')
  const areas = []
  const readLocale = () => page.evaluate(() => localStorage.getItem('ftooling-locale'))
  const assertFcodeTargets = async (expectedPrefix) => {
    const anchors = await page.locator('a[href^="https://ftooling.dev/fcode"]').evaluateAll((links) =>
      links.map((link) => ({ href: link.getAttribute('href'), target: link.getAttribute('target') })),
    )
    if (anchors.length === 0) return false
    for (const anchor of anchors) {
      if (anchor.target !== '_self') return false
      if (!anchor.href.startsWith(expectedPrefix)) return false
    }
    return true
  }

  await visit(page, `${BASE}/tr/`)
  areas.push(['tr home locale', (await readLocale()) === 'tr'])
  areas.push(['tr home fcode link targets', await assertFcodeTargets('https://ftooling.dev/fcode/tr/')])
  await visit(page, `${BASE}/fcode/tr/`)
  areas.push(['fcode tr locale persisted', (await readLocale()) === 'tr'])
  const fcodePortalTargets = await page
    .locator('a[href="https://ftooling.dev/tr/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('target')))
  areas.push(['fcode tr portal target _self', fcodePortalTargets.length > 0 && fcodePortalTargets.every((t) => t === '_self')])
  await visit(page, `${BASE}/tr/blog/`)
  areas.push(['tr blog locale persisted', (await readLocale()) === 'tr'])
  await visit(page, `${BASE}/tr/`)
  areas.push(['tr roundtrip locale', (await readLocale()) === 'tr'])

  await visit(page, `${BASE}/fcode/`)
  areas.push(['fcode en locale persisted', (await readLocale()) === 'en'])
  const fcodePortalTargetsEn = await page
    .locator('a[href="https://ftooling.dev/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('target')))
  areas.push(['fcode en portal target _self', fcodePortalTargetsEn.length > 0 && fcodePortalTargetsEn.every((t) => t === '_self')])
  await visit(page, `${BASE}/`)
  areas.push(['en home locale', (await readLocale()) === 'en'])
  areas.push(['en home fcode link targets', await assertFcodeTargets('https://ftooling.dev/fcode/')])
  await visit(page, `${BASE}/blog/`)
  areas.push(['en blog locale persisted', (await readLocale()) === 'en'])
  await visit(page, `${BASE}/`)
  areas.push(['en roundtrip locale', (await readLocale()) === 'en'])
  for (const [name, ok] of areas) record('LOCALE_FLOW', ok, name)
  assertCleanTracker(tracker, 'LOCALE_FLOW')
  await context.close()
}

async function runPortalHomeFlow(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const tracker = trackPage(page, 'HOME portal')
  await visit(page, `${BASE}/`)
  const hero = page.locator('.hero-shot img')
  record('HOME portal', (await hero.count()) === 1, 'missing hero screenshot')
  const features = page.locator('.feature')
  record('HOME portal', (await features.count()) === 3, `expected 3 feature blocks, found ${await features.count()}`)
  const addons = page.locator('.addon-card')
  record('HOME portal', (await addons.count()) === 3, `expected 3 add-on cards, found ${await addons.count()}`)
  const unsafeAddons = await addons.evaluateAll((links) =>
    links.filter((link) => {
      const rel = (link.getAttribute('rel') || '').split(/\s+/)
      return link.getAttribute('target') !== '_blank' || !rel.includes('noopener') || !rel.includes('noreferrer')
    }).length,
  )
  record('HOME portal', unsafeAddons === 0, `add-on links missing safe target/rel: ${unsafeAddons}`)
  const posts = page.locator('.home-post-card')
  record('HOME portal', (await posts.count()) === 3, `expected 3 latest posts, found ${await posts.count()}`)
  await checkRenderedImages(page, 'HOME portal images')
  await assertNoOverflow(page, 'HOME portal overflow')
  assertCleanTracker(tracker, 'HOME portal')
  await context.close()
}

async function runExplorerFlow(browser, url, label) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const page = await context.newPage()
  const tracker = trackPage(page, label)
  await visit(page, url)
  const showcase = page.locator('[data-showcase]')
  await showcase.waitFor({ state: 'visible' })
  const tabs = showcase.locator('[role="tab"]')
  const tabCount = await tabs.count()
  record(label, tabCount === 4, `expected 4 tabs, found ${tabCount}`)
  const firstId = await tabs.nth(0).getAttribute('data-showcase-tab')
  await tabs.nth(1).click()
  const secondId = await tabs.nth(1).getAttribute('data-showcase-tab')
  record(label, (await page.locator(`[data-showcase-panel="${secondId}"]`).count()) === 1, 'tab click switches panel')
  await tabs.nth(1).focus()
  await page.keyboard.press('ArrowRight')
  record(label, (await tabs.nth(2).getAttribute('aria-selected')) === 'true', 'ArrowRight selects next tab')
  record(label, await tabs.nth(2).evaluate((el) => document.activeElement === el), 'ArrowRight moves focus')
  await page.keyboard.press('ArrowLeft')
  record(label, (await tabs.nth(1).getAttribute('aria-selected')) === 'true', 'ArrowLeft selects previous tab')
  await page.keyboard.press('End')
  record(label, (await tabs.nth(3).getAttribute('aria-selected')) === 'true', 'End selects last tab')
  await page.keyboard.press('Home')
  record(label, (await tabs.nth(0).getAttribute('aria-selected')) === 'true', 'Home selects first tab')
  await tabs.nth(0).click()
  await page.locator('.showcase-copy').click()
  await page.waitForTimeout(120)
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  record(label, copied.length > 0, 'copy button copies active commands')
  const statusText = await page.locator('.showcase [role="status"]').innerText()
  record(label, /copied|kopyalandı/i.test(statusText), 'copy button announces state')
  await page.locator('.showcase-replay').click()
  const steps = await page.locator(`[data-showcase-panel="${firstId}"] .showcase-step`).count()
  await page.waitForFunction(
    (expected) => {
      const body = document.querySelector('[data-showcase] .showcase-term-body')
      return body && Number(body.getAttribute('data-visible-steps')) === expected
    },
    steps,
    { timeout: 8000 },
  )
  record(label, true, 'replay completes visible steps')
  assertCleanTracker(tracker, label)
  await context.close()
}

async function cardTopAlignment(page) {
  const tops = await page.locator('[data-surface-card] .surface-media').evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().top),
  )
  const spread = tops.length ? Math.max(...tops) - Math.min(...tops) : 999
  return { tops, spread }
}

async function captionClipping(page) {
  return page.locator('[data-surface-card] .surface-caption-text').evaluateAll((nodes) =>
    nodes
      .filter((node) => {
        const style = getComputedStyle(node)
        return (
          style.textOverflow === 'ellipsis' ||
          style.overflow === 'hidden' ||
          node.scrollWidth > node.clientWidth + 1
        )
      })
      .map((node) => node.textContent?.trim() || 'caption'),
  )
}

async function runHoverFlow(browser, url, label) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const tracker = trackPage(page, label)
  await visit(page, url)
  const cards = page.locator('[data-surface-card]')
  record(label, (await cards.count()) === 4, `expected 4 surface cards, found ${await cards.count()}`)
  const align = await cardTopAlignment(page)
  record(label, align.spread <= 2, `surface card preview tops misaligned by ${align.spread.toFixed(2)}px`)
  const clipped = await captionClipping(page)
  record(label, clipped.length === 0, `caption ellipsis/clipping: ${clipped.join(' | ')}`)
  for (const id of ['desktop', 'terminal', 'swarm', 'verticals']) {
    const card = page.locator(`[data-surface-card="${id}"]`)
    await card.scrollIntoViewIfNeeded()
    await card.hover()
    await page.waitForTimeout(120)
    if (id === 'terminal') {
      const videoInfo = await card.locator('video').evaluate((video) => {
        const sources = [...video.querySelectorAll('source')].map((source) => source.getAttribute('src') || '')
        return {
          hasVideo: Boolean(video),
          sources,
          preload: video.preload,
          paused: video.paused,
          readyState: video.readyState,
          error: video.error ? video.error.code : null,
          currentSrc: video.currentSrc,
        }
      })
      record(
        label,
        videoInfo.hasVideo && videoInfo.sources.some((src) => src.length > 0),
        'terminal video has non-empty source src',
      )
      record(label, videoInfo.preload === 'metadata', `terminal video preload=${videoInfo.preload}`)
      try {
        await page.waitForFunction(
          () => {
            const video = document.querySelector('[data-surface-card="terminal"] video')
            return Boolean(video && video.readyState >= 2 && !video.paused && video.currentTime > 0)
          },
          undefined,
          { timeout: 8000 },
        )
      } catch {
        // Handled by assertion below.
      }
      const playInfo = await card.locator('video').evaluate((video) => ({
        readyState: video.readyState,
        paused: video.paused,
        currentTime: video.currentTime,
        error: video.error ? video.error.code : null,
        currentSrc: video.currentSrc,
      }))
      record(
        label,
        playInfo.readyState >= 2 &&
          playInfo.currentTime > 0 &&
          playInfo.error === null &&
          playInfo.currentSrc.length > 0,
        `terminal video did not play cleanly: ready=${playInfo.readyState} time=${playInfo.currentTime} error=${playInfo.error} src=${playInfo.currentSrc}`,
      )
      await page.mouse.move(4, 4)
      await page.waitForTimeout(220)
      const resetInfo = await card.locator('video').evaluate((video) => ({
        paused: video.paused,
        currentTime: video.currentTime,
        active: document.querySelector('[data-surface-card="terminal"]').getAttribute('data-surface-active'),
      }))
      record(
        label,
        resetInfo.paused && resetInfo.currentTime === 0 && resetInfo.active === 'false',
        `terminal video did not reset on leave: ${JSON.stringify(resetInfo)}`,
      )
    } else {
      let frameChanged = false
      try {
        await page.waitForFunction(
          (cardId) => {
            const card = document.querySelector(`[data-surface-card="${cardId}"]`)
            return card && card.getAttribute('data-surface-frame') !== '0' && card.getAttribute('data-surface-active') === 'true'
          },
          id,
          { timeout: 4000 },
        )
        frameChanged = true
      } catch {
        frameChanged = false
      }
      record(label, frameChanged, `${id} frame preview did not activate on hover`)
      await page.mouse.move(4, 4)
      await page.waitForTimeout(180)
      const reset = await card.evaluate((el) => ({
        active: el.getAttribute('data-surface-active'),
        frame: el.getAttribute('data-surface-frame'),
      }))
      record(label, reset.active === 'false' && reset.frame === '0', `${id} card did not reset on leave`)
    }
  }
  await checkRenderedImages(page, 'SURFACES images')
  assertCleanTracker(tracker, label)
  await context.close()

  const reducedContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const reducedPage = await reducedContext.newPage()
  const reducedTracker = trackPage(reducedPage, `${label} reduced`)
  await visit(reducedPage, url)
  const reducedDesktop = reducedPage.locator('[data-surface-card="desktop"]')
  await reducedDesktop.scrollIntoViewIfNeeded()
  await reducedDesktop.hover()
  await reducedPage.waitForTimeout(1200)
  record(
    label,
    (await reducedDesktop.getAttribute('data-surface-frame')) === '0',
    'reduced motion keeps desktop still static',
  )
  const reducedTerminal = reducedPage.locator('[data-surface-card="terminal"]')
  await reducedTerminal.scrollIntoViewIfNeeded()
  await reducedTerminal.locator('.surface-media').focus()
  await reducedPage.waitForTimeout(450)
  const reducedVideo = await reducedTerminal.locator('video').evaluate((video) => ({
    paused: video.paused,
    time: video.currentTime,
  }))
  record(
    label,
    reducedVideo.paused && reducedVideo.time === 0,
    `reduced motion terminal video must stay static: ${JSON.stringify(reducedVideo)}`,
  )
  assertCleanTracker(reducedTracker, `${label} reduced`)
  await reducedContext.close()
}

async function runThemeAndMobileFlow(browser) {
  for (const [label, url, isPortal] of [
    ['THEME portal', `${BASE}/`, true],
    ['THEME fcode', `${BASE}/fcode/`, false],
  ]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    const tracker = trackPage(page, label)
    await visit(page, url)
    const initial = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      dark: document.documentElement.classList.contains('dark'),
      bg: getComputedStyle(document.body).backgroundColor,
    }))
    await page.locator('.theme-toggle').first().click()
    await page.waitForTimeout(180)
    const next = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      dark: document.documentElement.classList.contains('dark'),
      bg: getComputedStyle(document.body).backgroundColor,
    }))
    const toggled = isPortal
      ? initial.theme !== next.theme && initial.bg !== next.bg
      : initial.dark !== next.dark && initial.bg !== next.bg
    record(label, toggled, `theme toggle did not switch dark/light: ${JSON.stringify({ initial, next })}`)
    await page.locator('.theme-toggle').first().click()
    await page.waitForTimeout(150)
    const back = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      dark: document.documentElement.classList.contains('dark'),
      bg: getComputedStyle(document.body).backgroundColor,
    }))
    record(label, back.bg === initial.bg, 'theme toggle did not switch back')
    assertCleanTracker(tracker, label)
    await context.close()
  }
  for (const [label, url] of [
    ['MOBILE portal', `${BASE}/`],
    ['MOBILE fcode', `${BASE}/fcode/`],
  ]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    const tracker = trackPage(page, label)
    await visit(page, url)
    await assertNoOverflow(page, `${label} overflow`)
    const toggle = page.locator('.menu-toggle').first()
    await toggle.click()
    await page.waitForTimeout(180)
    const panelVisible = await page.locator('.mobile-panel').first().isVisible()
    record(label, panelVisible, 'mobile menu did not open')
    await toggle.click()
    await page.waitForTimeout(180)
    const panelHidden = !(await page.locator('.mobile-panel').first().isVisible())
    record(label, panelHidden, 'mobile menu did not close')
    await checkRenderedImages(page, `${label} images`)
    assertCleanTracker(tracker, label)
    await context.close()
  }
  const searchContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const searchPage = await searchContext.newPage()
  const searchTracker = trackPage(searchPage, 'SEARCH')
  await visit(searchPage, `${BASE}/fcode/getting-started`)
  await searchPage.locator('.VPNavBarSearchButton').click()
  const input = searchPage.locator('#localsearch-input')
  await input.waitFor({ state: 'visible' })
  await input.fill('benchmark')
  await searchPage
    .locator('.VPLocalSearchBox .result')
    .first()
    .waitFor({ state: 'visible', timeout: 10000 })
    .catch(() => {})
  const results = await searchPage.locator('.VPLocalSearchBox .result').count()
  record('SEARCH', results > 0, `search modal returned ${results} results for benchmark`)
  await searchPage.keyboard.press('Escape')
  await searchPage.waitForTimeout(250)
  record('SEARCH', !(await input.isVisible()), 'search modal did not close on Escape')
  assertCleanTracker(searchTracker, 'SEARCH')
  await searchContext.close()
}

async function runVisualMatrix(browser) {
  const pages = [
    ['portal EN', `${BASE}/`],
    ['portal TR', `${BASE}/tr/`],
    ['fcode EN', `${BASE}/fcode/`],
    ['fcode TR', `${BASE}/fcode/tr/`],
  ]
  const viewports = [
    { width: 1440, height: 900, screenshot: true },
    { width: 1280, height: 720, screenshot: false },
  ]
  for (const theme of ['dark', 'light']) {
    for (const [pageLabel, url] of pages) {
      for (const viewport of viewports) {
        const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } })
        await context.addInitScript((nextTheme) => {
          try {
            localStorage.setItem('ft-theme', nextTheme)
            localStorage.setItem('vitepress-theme-appearance', nextTheme)
          } catch {
            // Ignore storage failures.
          }
        }, theme)
        const page = await context.newPage()
        const tracker = trackPage(page, pageLabel)
        await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 })
        const label = `${pageLabel} ${viewport.width}x${viewport.height} ${theme}`
        await assertNoOverflow(page, label)
        await checkRenderedImages(page, label)
        const geometry = await page.evaluate(() => {
          const rect = (selector) => {
            const el = document.querySelector(selector)
            if (!el) return null
            const box = el.getBoundingClientRect()
            return { top: box.top, bottom: box.bottom, left: box.left, right: box.right, width: box.width, height: box.height }
          }
          const header = document.querySelector('.site-header .header-inner, .site-header .header-inner, .VPNavBar .container, .site-header > div')
          const cta = document.querySelector('.hero-actions .btn-primary')
          const install = document.querySelector('.hero-install, [data-hero-install]')
          const headerLinks = [...document.querySelectorAll('.site-header a, .VPNavBar a')].map((el) => {
            const box = el.getBoundingClientRect()
            return { text: (el.textContent || '').trim().slice(0, 30), left: box.left, right: box.right, w: box.width, h: box.height }
          })
          const badHeader = headerLinks.filter((item) => item.w > 0 && (item.left < -1 || item.right > window.innerWidth + 1))
          return {
            cta: cta ? { top: cta.getBoundingClientRect().top, bottom: cta.getBoundingClientRect().bottom, scroll: cta.scrollWidth, client: cta.clientWidth } : null,
            install: install ? { top: install.getBoundingClientRect().top, bottom: install.getBoundingClientRect().bottom } : null,
            headerOverflow: header ? header.scrollWidth > header.clientWidth + 1 : false,
            badHeader,
            text: document.body.innerText,
          }
        })
        record(label, geometry.cta !== null, 'missing hero primary CTA')
        if (geometry.cta) {
          record(
            label,
            geometry.cta.bottom <= 720,
            `hero primary CTA bottom ${geometry.cta.bottom.toFixed(1)}px is below y=720`,
          )
          if (viewport.width === 1440) {
            record(
              label,
              geometry.cta.bottom <= 460,
              `hero primary CTA bottom ${geometry.cta.bottom.toFixed(1)}px is below y=460 on 1440x900`,
            )
          }
          record(label, geometry.cta.scroll <= geometry.cta.client + 1, 'hero primary CTA text clipped')
        }
        if (geometry.install) {
          record(
            label,
            geometry.install.bottom <= 720,
            `hero install bar bottom ${geometry.install.bottom.toFixed(1)}px is below y=720`,
          )
        } else {
          record(label, false, 'missing hero install bar')
        }
        record(label, !geometry.headerOverflow, 'header content overflows horizontally')
        record(label, geometry.badHeader.length === 0, `clipped header links: ${JSON.stringify(geometry.badHeader)}`)
        const dotted = ['FSECURİTY', 'LİNUX', 'WİNDOWS', 'TAURİ', 'RATATUİ', 'SİGNAL', 'VERTİCAL'].filter((token) =>
          geometry.text.includes(token),
        )
        record(label, dotted.length === 0, `Turkish dotted brand tokens: ${dotted.join(', ')}`)
        if (viewport.screenshot && theme === 'dark') {
          const shotPath = path.join(TEMP_DIR, `shot-${pageLabel.replace(/\s+/g, '-')}.png`)
          await page.screenshot({ path: shotPath })
          const shotAudit = auditMediaFile(shotPath, { label: `screenshot ${pageLabel}` })
          screenshotReports.push({ page: pageLabel, file: shotAudit.kind, ok: shotAudit.ok, findings: shotAudit.findings })
          for (const finding of shotAudit.findings) fail('SCREENSHOT', finding)
        }
        const trackerErrors = tracker.errors.slice()
        const trackerBad = tracker.badResponses.slice()
        const trackerExternal = partitionThirdPartyRequests(tracker.externalRequests, ORIGIN)
        record(label, trackerErrors.length === 0, `console errors: ${trackerErrors.join(' | ')}`)
        record(label, trackerBad.length === 0, `HTTP >=400: ${trackerBad.join(' | ')}`)
        record(label, trackerExternal.unexpected.length === 0, `unexpected third-party requests: ${trackerExternal.unexpected.join(' | ')}`)
        await context.close()
      }
    }
  }
}

async function runMediaAssetGate() {
  const known = [
    `${BASE}/demo/home/session-dark.webp`,
    `${BASE}/demo/home/session-light.webp`,
    `${BASE}/demo/home/mission-dark.webp`,
    `${BASE}/demo/home/diff-dark.webp`,
    `${BASE}/demo/card/desktop-sessions.webp`,
  ]
  const dimensions = new Map([
    ['session-dark.webp', [1680, 1050]],
    ['session-light.webp', [1680, 1050]],
    ['mission-dark.webp', [742, 1068]],
    ['diff-dark.webp', [742, 530]],
    ['desktop-sessions.webp', [720, 450]],
  ])
  for (const url of known) mediaRefs.add(url)
  for (const url of [...mediaRefs].sort()) {
    let response
    try {
      response = await fetch(url)
    } catch (error) {
      fail('MEDIA', `${url} fetch failed (${error.message})`)
      continue
    }
    if (!response.ok) {
      fail('MEDIA', `${url} returned HTTP ${response.status}`)
      continue
    }
    const buffer = Buffer.from(await response.arrayBuffer())
    const basename = path.basename(new URL(url).pathname)
    const filePath = path.join(TEMP_DIR, `${mediaReports.length}-${basename}`)
    fs.writeFileSync(filePath, buffer)
    const options = { label: url }
    const dims = dimensions.get(basename)
    if (dims) {
      options.expectWidth = dims[0]
      options.expectHeight = dims[1]
    }
    const audit = auditMediaFile(filePath, options)
    mediaReports.push({ url, ok: audit.ok, kind: audit.kind, findings: audit.findings })
    for (const finding of audit.findings) fail('MEDIA', finding)
  }
  record('MEDIA', mediaReports.length > 0, `media assets audited: ${mediaReports.length}`)
}

const browser = await chromium.launch()
try {
  await auditRoutes(browser)
  await runLocaleFlow(browser)
  await runPortalHomeFlow(browser)
  await runExplorerFlow(browser, `${BASE}/fcode/`, 'EXPLORER fcode')
  await runHoverFlow(browser, `${BASE}/fcode/`, 'SURFACES fcode')
  await runThemeAndMobileFlow(browser)
  await runVisualMatrix(browser)
  await runMediaAssetGate()
} catch (error) {
  fail('FATAL', error.stack || String(error))
} finally {
  await browser.close()
  fs.rmSync(TEMP_DIR, { recursive: true, force: true })
}

const report = {
  startedAt: new Date().toISOString(),
  base: BASE,
  ok: failures.length === 0,
  failureCount: failures.length,
  failures,
  routes: routeReports,
  media: mediaReports,
  screenshots: screenshotReports,
  checksTotal: checks.length,
}
if (JSON_OUT) {
  fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true })
  fs.writeFileSync(JSON_OUT, `${JSON.stringify(report, null, 2)}\n`)
}
console.log(
  `LIVE_QA_${report.ok ? 'OK' : 'FAIL'}: routes=${routeReports.length} checks=${checks.length} media=${mediaReports.length} failures=${failures.length}`,
)
if (JSON_OUT) console.log(`LIVE_QA_JSON: ${JSON_OUT}`)
if (!report.ok) process.exit(1)
