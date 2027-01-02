#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Autonomous live QA watchdog for https://ftooling.dev and https://ftooling.dev/fcode/.
// Crawls every sitemap route, runs real Chromium flows in both locales, themes,
// and desktop/mobile viewports, and applies the mathematical media pixel gate
// to live screenshots and every referenced demo asset.
// Every observed 502/503/504 from the edge CDN gets exactly one retry after a
// brief delay; 404s, broken images, and persistent 5xx still fail hard, and a
// URL that recovered on the retry also stops tripping the console-error check.
// Usage: node scripts/live-qa.mjs [--json <report.json>] [--base <origin>] [--portal-only]
// --base also accepts --base-url or LIVE_QA_URL. --portal-only is for local
// portal previews that do not serve the separate /fcode/ docs deployment.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { auditMediaFile } from './media-gate.mjs'
import { partitionThirdPartyRequests } from './approved-third-party.mjs'
import { chromium } from 'playwright'

const args = process.argv.slice(2)
function failFast(message) {
  console.error(`LIVE_QA_FAIL: CONFIG: ${message}`)
  process.exit(1)
}
function argValue(flag, fallback = '') {
  const inline = args.find((arg) => arg.startsWith(`${flag}=`))
  if (inline !== undefined) {
    const value = inline.slice(flag.length + 1)
    if (!value || value.startsWith('--')) failFast(`${flag} requires a value`)
    return value
  }
  const index = args.indexOf(flag)
  if (index < 0) return fallback
  const value = args[index + 1]
  if (!value || value.startsWith('--')) failFast(`${flag} requires a value`)
  return value
}
function httpOrigin(value, source) {
  let url
  try {
    url = new URL(value)
  } catch {
    failFast(`${source} is not a valid URL: ${value}`)
  }
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    failFast(`${source} must be an HTTP(S) origin: ${value}`)
  }
  return url.origin
}
function hasFlag(flag) {
  return args.some((arg) => arg === flag || arg.startsWith(`${flag}=`))
}
function resolveBase() {
  for (const flag of ['--base', '--base-url']) {
    if (hasFlag(flag)) return httpOrigin(argValue(flag), flag)
  }
  const envBase = process.env.LIVE_QA_URL?.trim()
  if (envBase) return httpOrigin(envBase, 'LIVE_QA_URL')
  return httpOrigin('https://ftooling.dev', 'default base URL')
}
const BASE = resolveBase()
const PORTAL_ONLY = args.includes('--portal-only')
const ORIGIN = new URL(BASE).origin
const SITE_ORIGIN = 'https://ftooling.dev'
const JSON_OUT = argValue('--json', '')
const MAX_ROUTES = 60
// Transient edge CDN statuses during bursty crawling. Each observation gets
// exactly one retry after a brief delay, then fails hard. 404s and other 4xx
// are never retried.
const TRANSIENT_STATUSES = new Set([502, 503, 504])
const TRANSIENT_RETRY_DELAY_MS = 1500
const NAV_TIMEOUT_MS = 45000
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isTransientStatus(status) {
  return TRANSIENT_STATUSES.has(status)
}

function retrySuffix(attempts) {
  return attempts > 1 ? ` after ${attempts - 1} transient retry` : ''
}

// One navigation per call site plus a single retry when the edge CDN answers
// 502/503/504 during bursty crawling. Any other status (404, 500, ...) is
// returned untouched so the caller still fails hard on it.
async function gotoWithTransientRetry(page, url) {
  const tracker = pageTrackers.get(page)
  let response = null
  let attempts = 0
  for (;;) {
    attempts += 1
    response = await page.goto(url, { waitUntil: 'networkidle', timeout: NAV_TIMEOUT_MS })
    if (attempts >= 2 || !isTransientStatus(response ? response.status() : 0)) break
    await sleep(TRANSIENT_RETRY_DELAY_MS)
  }
  if (attempts > 1 && tracker) {
    // This navigation already spent its single retry, so record the outcome for
    // the transient observation it recovered. Each outcome is consumed once, so
    // a later transient response for the same URL gets its own verification.
    const status = response ? response.status() : 0
    const queue = tracker.browserRetried.get(url) ?? []
    queue.push({
      ok: status >= 200 && status < 300,
      detail: status > 0 ? `HTTP ${status}` : 'navigation failed',
    })
    tracker.browserRetried.set(url, queue)
  }
  return { response, attempts }
}

// One direct GET per observed transient URL after a brief delay, but only for
// observations that have NOT already spent their retry in the browser: a
// navigation or image retry recorded on the tracker decides that observation's
// outcome directly, so a recovered URL is never fetched again (its console noise
// stays filtered) and a failed URL stays failed without a redundant verification
// GET. Browser retry outcomes are consumed one-per-observation, so a later
// transient response for the same URL gets its own verification. The body is
// discarded; only the status decides. Anything that is not a 2xx on that single
// retry (another 503, a new 404, a network error) fails the run; URLs that came
// back healthy are returned so their first-load console noise can be dropped.
async function verifyTransientResponses(entries, tracker) {
  const needsVerify = new Map()
  const persisted = []
  const recovered = new Set()
  for (const entry of entries) {
    const queue = tracker.browserRetried.get(entry.url)
    if (queue && queue.length > 0) {
      // Consume the browser retry outcome that belongs to this observation.
      const browserRetry = queue.shift()
      if (queue.length === 0) tracker.browserRetried.delete(entry.url)
      if (browserRetry.ok) recovered.add(entry.url)
      else persisted.push(`${entry.status} ${entry.url} (browser retry ${browserRetry.detail})`)
      continue
    }
    // No browser retry claimed this observation; verify the URL once per batch.
    if (!needsVerify.has(entry.url)) needsVerify.set(entry.url, entry)
  }
  for (const [url, entry] of needsVerify) {
    await sleep(TRANSIENT_RETRY_DELAY_MS)
    let status = 0
    let detail = ''
    try {
      const response = await fetch(url, { redirect: 'follow' })
      status = response.status
      detail = `HTTP ${status}`
      try {
        await response.body?.cancel()
      } catch {
        // The status is all that matters here.
      }
    } catch (error) {
      detail = error.message
    }
    if (status < 200 || status >= 300) {
      persisted.push(`${entry.status} ${url} (retry ${detail})`)
    } else {
      recovered.add(url)
    }
  }
  return { persisted, recovered }
}

// verifyTransientResponses sleeps and fetches, so the page can still emit new
// transient entries while it runs. Repeat it until no new transient entries
// arrive during the wait, so every observation is verified exactly once and
// nothing observed in the meantime is dropped.
async function verifyTransientResponsesUntilStable(tracker, from = 0) {
  const persisted = []
  const recovered = new Set()
  let pendingFrom = from
  for (;;) {
    const pendingTo = tracker.transient.length
    const round = await verifyTransientResponses(tracker.transient.slice(pendingFrom, pendingTo), tracker)
    pendingFrom = pendingTo
    persisted.push(...round.persisted)
    for (const url of round.recovered) recovered.add(url)
    // Another round is only needed when the wait pulled in fresh entries.
    if (tracker.transient.length === pendingTo) break
  }
  return { persisted, recovered }
}

// Chromium logs "Failed to load resource: ... 503" for every dropped asset.
// When the single transient retry proved that exact URL healthy again, the
// console line is noise from the same blip, not a failure. Every other error,
// and every error for a URL that never recovered, still fails the run.
function unrecoveredConsoleErrors(errors, recoveredUrls) {
  return errors.filter(
    (entry) => !(entry.url && recoveredUrls.has(entry.url) && entry.text.startsWith('Failed to load resource')),
  )
}

// Direct fetch for sitemap and media assets with the same single transient
// retry contract. Network level throws are returned to the caller untouched.
async function fetchWithTransientRetry(url, init) {
  let response = null
  let attempts = 0
  for (;;) {
    attempts += 1
    try {
      response = await fetch(url, init)
    } catch (error) {
      return { response: null, error, attempts }
    }
    if (attempts >= 2 || !isTransientStatus(response.status)) break
    await sleep(TRANSIENT_RETRY_DELAY_MS)
  }
  return { response, error: null, attempts }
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

// Trackers are looked up by page inside gotoWithTransientRetry and
// checkRenderedImages so every browser retry can record its outcome without
// threading a tracker argument through each call site.
const pageTrackers = new WeakMap()

function trackPage(page, label) {
  const tracker = {
    label,
    errors: [],
    badResponses: [],
    transient: [],
    externalRequests: [],
    requests: [],
    // URL -> [{ ok, detail }] outcomes for browser retries (navigation or
    // rendered-image reload). Each entry is consumed by one transient
    // observation, so a later transient response for the same URL is verified
    // independently instead of being hidden by a stale page-lifetime cache.
    browserRetried: new Map(),
  }
  pageTrackers.set(page, tracker)
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    // Keep the failing resource URL so a recovered transient blip can be told
    // apart from a real script error.
    let url = ''
    try {
      url = message.location()?.url || ''
    } catch {
      url = ''
    }
    tracker.errors.push({ text: message.text(), url })
  })
  page.on('pageerror', (error) => tracker.errors.push({ text: String(error), url: '' }))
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
    const status = response.status()
    // 502/503/504 are retried once before they are allowed to fail the run.
    if (isTransientStatus(status)) {
      tracker.transient.push({ status, url: response.url() })
      return
    }
    if (status >= 400) tracker.badResponses.push(`${status} ${response.url()}`)
  })
  return tracker
}

async function assertCleanTracker(tracker, area) {
  const { persisted, recovered } = await verifyTransientResponsesUntilStable(tracker)
  const errors = unrecoveredConsoleErrors(tracker.errors, recovered)
  record(area, errors.length === 0, `console/page errors: ${errors.map((entry) => entry.text).join(' | ')}`)
  record(area, tracker.badResponses.length === 0, `HTTP >=400 responses: ${tracker.badResponses.join(' | ')}`)
  record(
    area,
    persisted.length === 0,
    `HTTP 502/503/504 still failing after one retry: ${persisted.join(' | ')}`,
  )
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

async function collectBrokenImages(page) {
  return page.evaluate(() =>
    [...document.images]
      .filter((image) => {
        const rect = image.getBoundingClientRect()
        const style = getComputedStyle(image)
        return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden'
      })
      .filter((image) => !(image.complete && image.naturalWidth > 0))
      .map((image) => ({ src: image.currentSrc || image.src || '', alt: image.alt || '' })),
  )
}

async function checkRenderedImages(page, label) {
  const tracker = pageTrackers.get(page)
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(window.innerHeight * 0.8))
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(250)
  let broken = await collectBrokenImages(page)
  if (broken.length > 0) {
    // One retry: the edge CDN can drop a single image with 502/503/504 while
    // the crawler bursts. Re-request those exact sources once, then fail hard
    // on anything still blank, including a real 404.
    await sleep(TRANSIENT_RETRY_DELAY_MS)
    const sources = broken.map((image) => image.src).filter(Boolean)
    await page.evaluate((urls) => {
      for (const image of document.images) {
        const src = image.currentSrc || image.src
        if (urls.includes(src)) image.src = src
      }
    }, sources)
    await page.waitForTimeout(1000)
    const retried = await collectBrokenImages(page)
    if (tracker) {
      // Record the image retry outcome per source for this retry pass. Each
      // outcome is consumed by one transient observation, so a later transient
      // response for the same URL gets its own verification.
      const stillBroken = new Set(retried.map((image) => image.src))
      for (const source of sources) {
        const blank = stillBroken.has(source)
        const queue = tracker.browserRetried.get(source) ?? []
        queue.push({ ok: !blank, detail: blank ? 'image still blank' : 'image reloaded' })
        tracker.browserRetried.set(source, queue)
      }
    }
    broken = retried
  }
  const describe = (images) => images.map((image) => image.src || image.alt).join(' | ')
  record(label, broken.length === 0, `broken/blank <img>: ${describe(broken)}`)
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
  const { response, attempts } = await gotoWithTransientRetry(page, url)
  const status = response ? response.status() : 0
  if (status !== expectedStatus) fail('NAV', `${url} returned HTTP ${status}, expected ${expectedStatus}${retrySuffix(attempts)}`)
  return status
}

async function fetchSitemap(url) {
  const { response, error, attempts } = await fetchWithTransientRetry(url)
  if (error) {
    fail('SITEMAP', `${url} fetch failed (${error.message})${retrySuffix(attempts)}`)
    return []
  }
  if (!response.ok) {
    fail('SITEMAP', `${url} returned HTTP ${response.status}${retrySuffix(attempts)}`)
    return []
  }
  const xml = await response.text()
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => match[1].replaceAll('&amp;', '&').trim().replace(/^https:\/\/ftooling\.dev/i, BASE))
    .filter((loc) => loc.startsWith(`${BASE}/`))
}

async function auditRoutes(browser) {
  const portalUrls = await fetchSitemap(`${BASE}/sitemap.xml`)
  const fcodeUrls = PORTAL_ONLY ? [] : await fetchSitemap(`${BASE}/fcode/sitemap.xml`)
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
    // Separate offsets per array: a combined sum would slice past the end of a
    // short array and silently drop this route's failures (fake green).
    const errorsBefore = tracker.errors.length
    const badBefore = tracker.badResponses.length
    const externalBefore = tracker.externalRequests.length
    const transientBefore = tracker.transient.length
    const { response } = await gotoWithTransientRetry(page, route)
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
    // The verification pass sleeps and fetches, so late console errors, bad
    // responses, and fresh transient entries can land while it runs. Verify
    // until the wait produces nothing new, THEN take this iteration's slices,
    // so nothing emitted during the wait is skipped: each offset only
    // advances to the array length evaluated in this iteration.
    const { persisted, recovered } = await verifyTransientResponsesUntilStable(tracker, transientBefore)
    const newErrors = tracker.errors.slice(errorsBefore)
    const newBad = tracker.badResponses.slice(badBefore)
    const newExternal = partitionThirdPartyRequests(tracker.externalRequests.slice(externalBefore), ORIGIN).unexpected
    if (persisted.length) routeFailures.push(`HTTP 502/503/504 still failing after one retry: ${persisted.join(' | ')}`)
    const realErrors = unrecoveredConsoleErrors(newErrors, recovered)
    if (realErrors.length) routeFailures.push(`console errors: ${realErrors.map((entry) => entry.text).join(' | ')}`)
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
  if (!PORTAL_ONLY) {
    await visit(page, `${BASE}/fcode/tr/`)
    areas.push(['fcode tr locale persisted', (await readLocale()) === 'tr'])
    const fcodePortalTargets = await page
      .locator('a[href="https://ftooling.dev/tr/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('target')))
    areas.push(['fcode tr portal target _self', fcodePortalTargets.length > 0 && fcodePortalTargets.every((t) => t === '_self')])
  }
  await visit(page, `${BASE}/tr/blog/`)
  areas.push(['tr blog locale persisted', (await readLocale()) === 'tr'])
  await visit(page, `${BASE}/tr/`)
  areas.push(['tr roundtrip locale', (await readLocale()) === 'tr'])

  if (!PORTAL_ONLY) {
    await visit(page, `${BASE}/fcode/`)
    areas.push(['fcode en locale persisted', (await readLocale()) === 'en'])
    const fcodePortalTargetsEn = await page
      .locator('a[href="https://ftooling.dev/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('target')))
    areas.push(['fcode en portal target _self', fcodePortalTargetsEn.length > 0 && fcodePortalTargetsEn.every((t) => t === '_self')])
  } else {
    await visit(page, `${BASE}/blog/`)
  }
  await visit(page, `${BASE}/`)
  areas.push(['en home locale', (await readLocale()) === 'en'])
  areas.push(['en home fcode link targets', await assertFcodeTargets('https://ftooling.dev/fcode/')])
  await visit(page, `${BASE}/blog/`)
  areas.push(['en blog locale persisted', (await readLocale()) === 'en'])
  await visit(page, `${BASE}/`)
  areas.push(['en roundtrip locale', (await readLocale()) === 'en'])
  for (const [name, ok] of areas) record('LOCALE_FLOW', ok, name)
  await assertCleanTracker(tracker, 'LOCALE_FLOW')
  await context.close()
}

async function auditPortalHomeLayout(page, label) {
  const hero = page.locator('.hero-shot img')
  record(label, (await hero.count()) === 1, 'missing hero screenshot')
  const features = page.locator('.feature')
  record(label, (await features.count()) === 3, `expected 3 feature blocks, found ${await features.count()}`)
  const addons = page.locator('.addon-card')
  record(label, (await addons.count()) === 3, `expected 3 add-on cards, found ${await addons.count()}`)
  const unsafeAddons = await addons.evaluateAll((links) =>
    links.filter((link) => {
      const rel = (link.getAttribute('rel') || '').split(/\s+/)
      return link.getAttribute('target') !== '_blank' || !rel.includes('noopener') || !rel.includes('noreferrer')
    }).length,
  )
  record(label, unsafeAddons === 0, `add-on links missing safe target/rel: ${unsafeAddons}`)
  const posts = page.locator('.home-post-card')
  record(label, (await posts.count()) === 3, `expected 3 latest posts, found ${await posts.count()}`)
  await checkRenderedImages(page, `${label} images`)
  await assertNoOverflow(page, `${label} overflow`)
}

async function auditExternalLinkSafety(page, label) {
  const unsafe = await page.locator('a[target="_blank"]').evaluateAll((links) =>
    links.filter((link) => {
      const rel = (link.getAttribute('rel') || '').split(/\s+/)
      return !rel.includes('noopener') || !rel.includes('noreferrer')
    }).length,
  )
  record(label, unsafe === 0, `target=_blank links missing noopener noreferrer: ${unsafe}`)
}

async function installOneLineCommand(install) {
  return install.evaluate((root) => {
    const explicit = root.querySelector('[data-install-command="one-line"]')
    const target = explicit || [...root.querySelectorAll('.hero-install-cmd')].at(-1)
    return (target?.textContent || '').replace(/^\s*\$\s*/, '').replace(/\s+/g, ' ').trim()
  })
}

async function auditInstallInteractions(page, label, { expectedTabs, expectedCopyButtons, requireGuide = true }) {
  const install = page.locator('[data-hero-install]')
  const installCount = await install.count()
  record(label, installCount === 1, `expected 1 hero install block, found ${installCount}`)
  if (installCount !== 1) return
  const tabs = install.locator('[role="tab"]')
  const tabCount = await tabs.count()
  if (expectedTabs === null) {
    record(label, tabCount >= 2, `expected at least 2 install tabs, found ${tabCount}`)
  } else {
    record(label, tabCount === expectedTabs, `expected ${expectedTabs} install tabs, found ${tabCount}`)
  }
  const unixTab = install.locator('[data-install-os="unix"]')
  const windowsTab = install.locator('[data-install-os="windows"]')
  const hasOsTabs = (await unixTab.count()) === 1 && (await windowsTab.count()) === 1
  record(label, hasOsTabs, 'missing unix/windows install tabs')
  if (hasOsTabs) {
    await unixTab.click()
    record(
      label,
      (await unixTab.getAttribute('aria-selected')) === 'true' &&
        (await windowsTab.getAttribute('aria-selected')) === 'false',
      'unix install tab did not become active',
    )
    const unixCommand = await installOneLineCommand(install)
    record(label, /install\.sh\s*\|\s*bash/.test(unixCommand), `unix install command not shown: ${unixCommand}`)
    await windowsTab.click()
    record(
      label,
      (await windowsTab.getAttribute('aria-selected')) === 'true' &&
        (await unixTab.getAttribute('aria-selected')) === 'false',
      'windows install tab did not become active',
    )
    const windowsCommand = await installOneLineCommand(install)
    record(label, /install\.ps1\s*\|\s*iex/.test(windowsCommand), `windows install command not shown: ${windowsCommand}`)
    await unixTab.click()
  }
  const copyButtons = install.locator('[data-hero-copy]')
  const copyCount = await copyButtons.count()
  if (expectedCopyButtons === null) {
    record(label, copyCount >= 1, `expected at least 1 hero copy button, found ${copyCount}`)
  } else {
    record(label, copyCount === expectedCopyButtons, `expected ${expectedCopyButtons} hero copy buttons, found ${copyCount}`)
  }
  for (let index = 0; index < copyCount; index += 1) {
    const button = copyButtons.nth(index)
    const expectedCopy = await button.evaluate((node) => {
      const row = node.closest('.hero-install-row')
      const code = row?.querySelector('.hero-install-cmd')
      return (code?.textContent || '').replace(/^\s*\$\s*/, '').replace(/\s+/g, ' ').trim()
    })
    const previousCleared = await page
      .waitForFunction(
        () =>
          ![...document.querySelectorAll('[role="status"]')].some((node) =>
            /copied|kopyalandı/i.test(node.textContent || ''),
          ),
        null,
        { timeout: 3500 },
      )
      .then(() => true)
      .catch(() => false)
    record(
      label,
      previousCleared,
      `copy button ${index + 1} previous copied announcement did not clear before click`,
    )
    await button.click()
    await page.waitForTimeout(120)
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).trim()
    record(
      label,
      expectedCopy.length > 0 && copied === expectedCopy,
      `copy button ${index + 1} copied "${copied}", expected "${expectedCopy}"`,
    )
    const announced = await page
      .waitForFunction(
        () =>
          [...document.querySelectorAll('[role="status"]')].some((node) =>
            /copied|kopyalandı/i.test(node.textContent || ''),
          ),
        null,
        { timeout: 2000 },
      )
      .then(() => true)
      .catch(() => false)
    record(label, announced, `copy button ${index + 1} did not announce copied state`)
  }
  if (requireGuide) {
    const guide = install.locator('.install-guide')
    record(label, (await guide.count()) === 1, 'missing install guide link')
    if ((await guide.count()) === 1) {
      record(label, (await guide.getAttribute('target')) === '_self', 'install guide link missing target=_self')
      const href = await guide.getAttribute('href')
      record(
        label,
        typeof href === 'string' && href.startsWith('https://ftooling.dev/fcode/'),
        `install guide href drift: ${href}`,
      )
    }
  }
}

async function runPortalHomeFlow(browser) {
  for (const [label, viewport, mobile] of [
    ['HOME portal', { width: 1440, height: 900 }, false],
    ['HOME portal mobile', { width: 390, height: 844 }, true],
  ]) {
    const context = await browser.newContext({
      viewport,
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    const tracker = trackPage(page, label)
    await visit(page, `${BASE}/`)
    await auditPortalHomeLayout(page, label)
    await auditInstallInteractions(page, label, { expectedTabs: 2, expectedCopyButtons: 2 })
    await auditExternalLinkSafety(page, label)
    const hero = page.locator('.hero-shot img')
    const heroSrc = await hero.getAttribute('src')
    await page.locator('.theme-toggle').first().click()
    const heroSwapped = await page
      .waitForFunction(
        (previous) => document.querySelector('.hero-shot img')?.getAttribute('src') !== previous,
        heroSrc,
        { timeout: 2000 },
      )
      .then(() => true)
      .catch(() => false)
    const toggledSrc = await hero.getAttribute('src')
    record(
      label,
      heroSwapped && toggledSrc !== heroSrc && /session-(dark|light)\.webp$/.test(toggledSrc || ''),
      `hero screenshot did not swap with theme: ${heroSrc} -> ${toggledSrc}`,
    )
    await page.locator('.theme-toggle').first().click()
    const heroRestored = await page
      .waitForFunction(
        (expected) => document.querySelector('.hero-shot img')?.getAttribute('src') === expected,
        heroSrc,
        { timeout: 2000 },
      )
      .then(() => true)
      .catch(() => false)
    record(
      label,
      heroRestored,
      `hero screenshot did not restore after theme toggle: ${toggledSrc} -> ${await hero.getAttribute('src')}`,
    )
    if (mobile) {
      const toggle = page.locator('.menu-toggle').first()
      await toggle.click()
      await page.waitForTimeout(120)
      record(label, (await toggle.getAttribute('aria-expanded')) === 'true', 'menu toggle aria-expanded did not become true')
      record(label, await page.locator('.mobile-panel').first().isVisible(), 'mobile menu did not open')
      await page.keyboard.press('Escape')
      await page.waitForTimeout(120)
      record(label, (await toggle.getAttribute('aria-expanded')) === 'false', 'menu toggle aria-expanded did not reset on Escape')
      record(label, !(await page.locator('.mobile-panel').first().isVisible()), 'mobile menu did not close on Escape')
    }
    await assertCleanTracker(tracker, label)
    await context.close()
  }
}

async function runFcodeHomeFlow(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const page = await context.newPage()
  const label = 'HOME fcode'
  const tracker = trackPage(page, label)
  await visit(page, `${BASE}/fcode/`)
  const hero = page.locator('.hero')
  record(label, (await hero.count()) === 1, 'missing fcode hero')
  await auditInstallInteractions(page, label, { expectedTabs: null, expectedCopyButtons: null, requireGuide: false })
  await auditExternalLinkSafety(page, label)
  await checkRenderedImages(page, `${label} images`)
  await assertNoOverflow(page, `${label} overflow`)
  await assertCleanTracker(tracker, label)
  await context.close()
}

async function runThemeAndMobileFlow(browser) {
  const themeTargets = [['THEME portal', `${BASE}/`, true]]
  if (!PORTAL_ONLY) themeTargets.push(['THEME fcode', `${BASE}/fcode/`, false])
  for (const [label, url, isPortal] of themeTargets) {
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
    await assertCleanTracker(tracker, label)
    await context.close()
  }
  const mobileTargets = [['MOBILE portal', `${BASE}/`]]
  if (!PORTAL_ONLY) mobileTargets.push(['MOBILE fcode', `${BASE}/fcode/`])
  for (const [label, url] of mobileTargets) {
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
    await assertCleanTracker(tracker, label)
    await context.close()
  }
  if (!PORTAL_ONLY) {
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
    await assertCleanTracker(searchTracker, 'SEARCH')
    await searchContext.close()
  }
}

async function runVisualMatrix(browser) {
  const pages = [
    ['portal EN', `${BASE}/`],
    ['portal TR', `${BASE}/tr/`],
  ]
  if (!PORTAL_ONLY) {
    pages.push(
      ['fcode EN', `${BASE}/fcode/`],
      ['fcode TR', `${BASE}/fcode/tr/`],
    )
  }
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
        await gotoWithTransientRetry(page, url)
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
        // Verify until the wait produces nothing new, THEN slice the arrays,
        // so console errors, bad responses, and third-party requests that
        // arrive during the verification wait are never dropped when this
        // context closes.
        const { persisted, recovered } = await verifyTransientResponsesUntilStable(tracker)
        const trackerErrors = tracker.errors.slice()
        const trackerBad = tracker.badResponses.slice()
        const trackerExternal = partitionThirdPartyRequests(tracker.externalRequests, ORIGIN)
        const realErrors = unrecoveredConsoleErrors(trackerErrors, recovered)
        record(label, realErrors.length === 0, `console errors: ${realErrors.map((entry) => entry.text).join(' | ')}`)
        record(label, trackerBad.length === 0, `HTTP >=400: ${trackerBad.join(' | ')}`)
        record(
          label,
          persisted.length === 0,
          `HTTP 502/503/504 still failing after one retry: ${persisted.join(' | ')}`,
        )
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
    const { response, error, attempts } = await fetchWithTransientRetry(url)
    if (error) {
      fail('MEDIA', `${url} fetch failed (${error.message})${retrySuffix(attempts)}`)
      continue
    }
    if (!response.ok) {
      fail('MEDIA', `${url} returned HTTP ${response.status}${retrySuffix(attempts)}`)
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
  if (!PORTAL_ONLY) await runFcodeHomeFlow(browser)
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
