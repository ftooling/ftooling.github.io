// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Real-browser Playwright E2E for the built ftooling.dev portal site.
// Covers live release rendering, wordmark interaction, themes, locales,
// copy buttons, mobile menu, layout matrix, accessibility, links, and anti-slop.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from 'playwright/test'
import {
  BLOG_CARD_SIZES,
  BLOG_FEATURED_SIZES,
  BLOG_POST_COVER_SIZES,
  blogCoverAlt,
} from '../scripts/blog-assets.mjs'
import { PRODUCT_SLUGS, productPagePath } from '../.vitepress/data/product-pages.mjs'

const ORIGIN = 'http://127.0.0.1:4175'
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const release = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'generated', 'release.json'), 'utf8'),
)
const distRelease = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'dist', 'release.json'), 'utf8'),
)
const blogPosts = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'data', 'blog-posts.json'), 'utf8'),
)
const newestPostPaths = (locale) =>
  [...(blogPosts[locale] ?? [])]
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, 3)
    .map((post) => post.path)
const indexNowKeyFile = fs
  .readdirSync(path.join(ROOT, 'public'))
  .find((name) => /^[a-f0-9]{32}\.txt$/.test(name))
if (!indexNowKeyFile) throw new Error('missing IndexNow key file in public/')
const pngDims = (buffer) => [buffer.readUInt32BE(16), buffer.readUInt32BE(20)]
const webpDims = (buffer) => {
  const chunk = buffer.subarray(12, 16).toString()
  if (chunk === 'VP8X') return [buffer.readUIntLE(24, 3) + 1, buffer.readUIntLE(27, 3) + 1]
  if (chunk === 'VP8 ') return [buffer.readUInt16LE(26) & 0x3fff, buffer.readUInt16LE(28) & 0x3fff]
  const bits = buffer.readUInt32LE(21)
  return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]
}

// Constructed from fragments so repository verification never mistakes this
// test file for shipped copy.
const OLD_VERSION = ['v1', '0', '2'].join('.')
const TYPOS = ['f*' + 'ccode', 'f*' + 'ccotooling', 'f*' + 'ccmath', 'f*' + 'ccsecurity']
// Built from fragments so the source guard never mistakes this spec for shipped copy.
const BANNED_TR_COPY = [
  'atö' + 'lye',
  'baş' + 'sız',
  'çap' + 'alı',
  'derleyici ' + 'harı',
  'yüksek gerilim ' + 'denetim',
  'sevk ' + 'edilir',
  'yığının ' + 'tamamı',
  "hover'da " + 'yaramaz',
  'hover\u2019da ' + 'yaramaz',
  'ka' + 'buk',
  'tasarım ' + 'belirteçleri',
  'alt bilgi ' + 'gezinmesi',
  'kanıt eğik ' + 'çizgisi',
  'denetim ' + 'kaması',
]
const BANNED_PHRASES = [
  'revolut' + 'ionary',
  'super' + 'charge',
  'un' + 'leash',
  'un' + 'lock',
  'emp' + 'ower',
  'lever' + 'age',
  'next' + '-gen',
  'ai ' + 'magic',
  'game-' + 'changer',
  'world-' + 'class',
  'seam' + 'less',
  'cutting-' + 'edge',
]
const BANNED_HEXES = ['#58c4dc', '#0f7f96', '#8b5cf6', '#a855f7', '#ec4899', '#06b6d4']
const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 390, height: 844 },
]

function trackPage(page) {
  const errors = []
  const badResponses = []
  const externalRequests = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith(ORIGIN) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalRequests.push(url)
    }
  })
  page.on('response', (response) => {
    if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`)
  })
  return { errors, badResponses, externalRequests }
}

function expectClean(tracker) {
  expect(tracker.errors, 'console errors').toEqual([])
  expect(tracker.badResponses, 'HTTP failures').toEqual([])
  const unexpected = tracker.externalRequests.filter((url) => !url.startsWith('https://api.github.com/'))
  expect(unexpected, 'unexpected third-party requests').toEqual([])
  if (release.source === 'github-api') {
    expect(tracker.externalRequests, 'no third-party requests on live builds').toEqual([])
  }
}

async function expectNoOverflow(page, label) {
  const report = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const doc = document.documentElement.scrollWidth - vw
    const body = document.body.scrollWidth - vw
    const selectors = [
      '.header-inner',
      '.hero-inner',
      '.hero-install',
      '.hero-install-row',
      '.hero-shot',
      '.feature',
      '.feature-media',
      '.addon-grid',
      '.addon-card',
      '.section-title',
      '.home-blog-grid',
      '.home-post-card',
      '.site-footer .container',
      '.footer-top',
      '.footer-links',
      '.mobile-nav',
      '.blog-featured',
      '.blog-card',
      '.post-main',
      '.post-body',
      '.post-toc',
      '.post-nav',
      '.post-cta',
      '.post-compare',
    ]
    const offenders = []
    for (const el of document.querySelectorAll(selectors.join(','))) {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && (rect.right > vw + 1 || rect.left < -1)) {
        offenders.push(`${el.className}: ${Math.round(rect.left)}..${Math.round(rect.right)} / ${vw}`)
      }
    }
    return { doc, body, offenders }
  })
  expect(report.doc, `${label}: document horizontal overflow`).toBeLessThanOrEqual(0)
  expect(report.body, `${label}: body horizontal overflow`).toBeLessThanOrEqual(0)
  expect(report.offenders, `${label}: element overflow`).toEqual([])
}

async function waitForScrollSettled(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let last = window.scrollY
        let stable = 0
        const tick = () => {
          if (Math.abs(window.scrollY - last) < 0.5) stable += 1
          else {
            stable = 0
            last = window.scrollY
          }
          if (stable >= 6) resolve()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
}

async function brokenImages(page) {
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(window.innerHeight * 0.8))
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    window.scrollTo(0, 0)
    // A fast scroll sweep can pass a lazy image before the browser starts its
    // request. Force pending images to load so a broken one never hides.
    for (const image of [...document.images]) {
      if (image.complete) continue
      image.loading = 'eager'
      await Promise.race([
        new Promise((resolve) => {
          image.addEventListener('load', resolve, { once: true })
          image.addEventListener('error', resolve, { once: true })
        }),
        new Promise((resolve) => setTimeout(resolve, 10000)),
      ])
    }
  })
  await page.waitForFunction(() => [...document.images].every((image) => image.complete), undefined, {
    timeout: 15000,
  })
  return page.evaluate(() =>
    [...document.images]
      .map((image) => ({ src: image.src, ok: image.complete && image.naturalWidth > 0 }))
      .filter((item) => !item.ok),
  )
}

async function markAudit(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('.brand-mark')].map((mark) => {
      const rect = mark.getBoundingClientRect()
      const visible = [...mark.querySelectorAll('img')].filter(
        (image) => getComputedStyle(image).display !== 'none',
      )
      const first = visible[0]
      return {
        src: first?.getAttribute('src') || '',
        square: Math.abs(rect.width - rect.height) <= 1,
        size: `${Math.round(rect.width)}x${Math.round(rect.height)}`,
        visibleCount: visible.length,
        naturalSquare: Boolean(
          first &&
            first.complete &&
            first.naturalWidth > 0 &&
            first.naturalWidth === first.naturalHeight,
        ),
      }
    }),
  )
}

function contrastEvaluate() {
  const parse = (value) => {
    const match = String(value).match(/rgba?\(([^)]+)\)/)
    if (!match) return null
    const parts = match[1]
      .split(/[,\s/]+/)
      .filter(Boolean)
      .map(Number)
    return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1]
  }
  const lum = ([r, g, b]) => {
    const channels = [r, g, b].map((channel) => {
      const s = channel / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  }
  const ratio = (a, b) => {
    const l1 = lum(a)
    const l2 = lum(b)
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  }
  const bgOf = (el) => {
    const layers = []
    let node = el
    while (node && node.nodeType === 1) {
      const color = parse(getComputedStyle(node).backgroundColor)
      if (color && color[3] > 0) {
        layers.push(color)
        if (color[3] >= 0.999) break
      }
      node = node.parentElement
    }
    let base = layers.length
      ? layers[layers.length - 1].slice(0, 3)
      : parse(getComputedStyle(document.body).backgroundColor).slice(0, 3)
    for (let i = layers.length - 2; i >= 0; i -= 1) {
      const [r, g, b, a] = layers[i]
      base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)]
    }
    return base
  }
  const selectors = [
    '.hero-title',
    '.hero-install-tab',
    '.hero-copy-btn',
    '.install-quick-label',
    '.install-managers',
    '.install-guide',
    '.btn-primary',
    '.feature-copy h2',
    '.feature-copy p',
    '.feature-source',
    '.speed-diagram-title',
    '.speed-value',
    '.speed-label',
    '.section-title',
    '.addon-card h3',
    '.addon-card p',
    '.home-post-card h3',
    '.footer-tagline',
    '.footer-links a',
    '.footer-bottom span',
  ]
  const failures = []
  for (const selector of selectors) {
    const el = [...document.querySelectorAll(selector)].find((item) => {
      const rect = item.getBoundingClientRect()
      const style = getComputedStyle(item)
      return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden'
    })
    if (!el) {
      failures.push(`${selector}: missing`)
      continue
    }
    const fg = parse(getComputedStyle(el).color)
    const bg = bgOf(el)
    const value = ratio(fg.slice(0, 3), bg)
    if (value < 4.5) {
      failures.push(`${selector}: ${value.toFixed(2)} "${el.textContent.trim().slice(0, 24)}"`)
    }
  }
  return failures
}


async function contrastFor(page, selectors) {
  return page.evaluate((selectorList) => {
    const parse = (value) => {
      const match = String(value).match(/rgba?\(([^)]+)\)/)
      if (!match) return null
      const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number)
      return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1]
    }
    const lum = ([r, g, b]) => {
      const channels = [r, g, b].map((channel) => {
        const s = channel / 255
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
    }
    const ratio = (a, b) => {
      const l1 = lum(a)
      const l2 = lum(b)
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    }
    const bgOf = (el) => {
      const layers = []
      let node = el
      while (node && node.nodeType === 1) {
        const color = parse(getComputedStyle(node).backgroundColor)
        if (color && color[3] > 0) {
          layers.push(color)
          if (color[3] >= 0.999) break
        }
        node = node.parentElement
      }
      let base = layers.length
        ? layers[layers.length - 1].slice(0, 3)
        : parse(getComputedStyle(document.body).backgroundColor).slice(0, 3)
      for (let i = layers.length - 2; i >= 0; i -= 1) {
        const [r, g, b, a] = layers[i]
        base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)]
      }
      return base
    }
    const failures = []
    for (const selector of selectorList) {
      const el = [...document.querySelectorAll(selector)].find((item) => {
        const rect = item.getBoundingClientRect()
        const style = getComputedStyle(item)
        return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden'
      })
      if (!el) {
        failures.push(`${selector}: missing`)
        continue
      }
      const fg = parse(getComputedStyle(el).color)
      const bg = bgOf(el)
      const value = ratio(fg.slice(0, 3), bg)
      if (value < 4.5) {
        failures.push(`${selector}: ${value.toFixed(2)} "${el.textContent.trim().slice(0, 24)}"`)
      }
    }
    return failures
  }, selectors)
}

test('live fcode release renders in JSON-LD and home carries no stale version', async ({
  page,
  request,
}) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  expect(release.tag).toMatch(/^v\d+\.\d+\.\d+/)
  expect(release.tag).not.toBe(OLD_VERSION)
  expect(distRelease.tag).toBe(release.tag)
  expect(distRelease.htmlUrl).toBe(release.htmlUrl)

  const audit = await page.evaluate(() => ({
    html: document.documentElement.innerHTML,
    body: document.body.innerText,
  }))
  expect(audit.body).not.toContain(OLD_VERSION)
  expect(audit.html).not.toContain(OLD_VERSION)

  const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent()
  const graph = JSON.parse(jsonLd)['@graph']
  const app = graph.find((item) => item['@type'] === 'SoftwareApplication')
  expect(app.softwareVersion).toBe(release.version)
  expect(app.downloadUrl).toBe(release.htmlUrl)

  const releaseJson = await request.get(`${ORIGIN}/release.json`)
  expect(releaseJson.ok()).toBeTruthy()
  expect((await releaseJson.json()).tag).toBe(release.tag)

  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'ftooling-e2e' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const live = await request.get('https://api.github.com/repos/ftooling/fcode/releases/latest', {
    headers,
  })
  if (live.ok()) {
    expect((await live.json()).tag_name, 'live GitHub release matches rendered release').toBe(
      release.tag,
    )
  }

  await page.goto(`${ORIGIN}/tr/`, { waitUntil: 'networkidle' })
  expect(await page.locator('body').innerText()).not.toContain(OLD_VERSION)
  await expect(page.locator('.release-tag')).toHaveCount(0)
  expectClean(tracker)
})

test('wordmark links home, reveals playful spelling with zero shift, and honors reduced motion', async ({
  page,
  browser,
}) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })

  const wordmark = page.locator('.site-header .brand-wordmark')
  const headerMark = page.locator('.site-header .brand-mark-link')
  await expect(wordmark).toHaveAttribute('aria-label', 'ftooling')
  await expect(wordmark).toHaveAttribute('href', '/')
  await expect(headerMark).toHaveAttribute('href', '/')
  await expect(wordmark.locator('.wordmark-formal')).toHaveText('ftooling')
  await expect(wordmark.locator('.wordmark-playful')).toHaveText('f*cktooling')
  expect(await wordmark.evaluate((el) => el.tagName)).toBe('A')
  expect(await headerMark.evaluate((el) => el.tagName)).toBe('A')
  await expect(page.locator('.site-footer .brand-wordmark')).toHaveAttribute('href', '/')
  await expect(page.locator('.site-footer .brand-mark-link')).toHaveAttribute('href', '/')

  const content = await page.content()
  const bodyText = await page.locator('body').innerText()
  for (const typo of TYPOS) {
    expect(content).not.toContain(typo)
    expect(bodyText).not.toContain(typo)
  }

  const beforeBox = await wordmark.boundingBox()
  const beforeScroll = await page.evaluate(() => document.documentElement.scrollWidth)
  await wordmark.hover()
  await expect(wordmark.locator('.wordmark-playful')).toHaveCSS('opacity', '1')
  await expect(wordmark.locator('.wordmark-formal')).toHaveCSS('opacity', '0')
  const hoverBox = await wordmark.boundingBox()
  expect(Math.abs(hoverBox.width - beforeBox.width)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(hoverBox.height - beforeBox.height)).toBeLessThanOrEqual(0.5)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(beforeScroll)
  await page.mouse.move(8, 420)

  let focusedWordmark = false
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab')
    const isWordmark = await page.evaluate(() =>
      document.activeElement?.matches('.site-header .brand-wordmark'),
    )
    if (isWordmark) {
      focusedWordmark = true
      break
    }
  }
  expect(focusedWordmark, 'header wordmark reachable by keyboard').toBe(true)
  await expect(wordmark.locator('.wordmark-playful')).toHaveCSS('opacity', '1')
  await expect(wordmark.locator('.wordmark-formal')).toHaveCSS('opacity', '0')
  const focusBox = await wordmark.boundingBox()
  expect(Math.abs(focusBox.width - beforeBox.width)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(focusBox.height - beforeBox.height)).toBeLessThanOrEqual(0.5)

  await page.goto(`${ORIGIN}/#addons`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.scrollY > 100)
  await waitForScrollSettled(page)
  await wordmark.click()
  await expect(page).toHaveURL(`${ORIGIN}/`)
  await page.waitForFunction(() => window.scrollY === 0)

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForFunction(() => window.scrollY > 100)
  await waitForScrollSettled(page)
  await wordmark.click()
  await expect(page).toHaveURL(`${ORIGIN}/`)
  await page.waitForFunction(() => window.scrollY === 0)

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForFunction(() => window.scrollY > 100)
  await waitForScrollSettled(page)
  await page.locator('.site-footer .brand-wordmark').click()
  await expect(page).toHaveURL(`${ORIGIN}/`)
  await page.waitForFunction(() => window.scrollY === 0)

  await page.goto(`${ORIGIN}/tr/#addons`, { waitUntil: 'networkidle' })
  const trWordmark = page.locator('.site-header .brand-wordmark')
  await expect(trWordmark).toHaveAttribute('href', '/tr/')
  await expect(page.locator('.site-footer .brand-wordmark')).toHaveAttribute('href', '/tr/')
  await page.waitForFunction(() => window.scrollY > 100)
  await waitForScrollSettled(page)
  await trWordmark.click()
  await expect(page).toHaveURL(`${ORIGIN}/tr/`)
  await page.waitForFunction(() => window.scrollY === 0)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForFunction(() => window.scrollY > 100)
  await waitForScrollSettled(page)
  await page.locator('.site-header .brand-mark-link').click()
  await expect(page).toHaveURL(`${ORIGIN}/tr/`)
  await page.waitForFunction(() => window.scrollY === 0)

  const reducedContext = await browser.newContext({ reducedMotion: 'reduce' })
  const reducedPage = await reducedContext.newPage()
  await reducedPage.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  const reducedWordmark = reducedPage.locator('.site-header .brand-wordmark')
  const duration = await reducedWordmark
    .locator('.wordmark-face')
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(duration).toBe('0s')
  await reducedWordmark.hover()
  await expect(reducedWordmark.locator('.wordmark-playful')).toHaveCSS('opacity', '1')
  await reducedContext.close()

  expectClean(tracker)
})

test('dark theme is default, light toggle persists, and marks and colors switch', async ({
  page,
}) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  const html = page.locator('html')
  const toggle = page.locator('.theme-toggle')

  const visibleMarkSrc = () =>
    page.evaluate(() => {
      const image = [...document.querySelectorAll('.site-header .brand-mark img')].find(
        (item) => getComputedStyle(item).display !== 'none',
      )
      return image?.getAttribute('src') || ''
    })

  await expect(html).toHaveAttribute('data-theme', 'dark')
  expect(await html.evaluate((el) => el.classList.contains('dark'))).toBe(true)
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#090d12')
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    'rgb(9, 13, 18)',
  )
  await expect(toggle).toHaveAttribute('aria-label', 'Switch to light theme')
  expect(await visibleMarkSrc()).toContain('ftooling-mark-on-dark.svg')

  await toggle.click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  expect(await html.evaluate((el) => el.classList.contains('dark'))).toBe(false)
  await expect(toggle).toHaveAttribute('aria-label', 'Switch to dark theme')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f4f5f7')
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    'rgb(244, 245, 247)',
  )
  expect(await page.evaluate(() => localStorage.getItem('ft-theme'))).toBe('light')
  expect(await visibleMarkSrc()).toContain('ftooling-mark-on-light.svg')

  await page.reload({ waitUntil: 'networkidle' })
  await expect(html).toHaveAttribute('data-theme', 'light')
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    'rgb(244, 245, 247)',
  )
  await page.locator('.theme-toggle').click()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  expect(await page.evaluate(() => localStorage.getItem('ft-theme'))).toBe('dark')
  expectClean(tracker)
})

test('EN and TR switcher persists choice and keeps per-locale URL and metadata', async ({
  page,
}) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page).toHaveTitle('fcode · open source Rust coding agent | ftooling')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://ftooling.dev/')
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://ftooling.dev/og-image-en.png',
  )
  await expect(page.locator('.lang-switch a[href="/"]')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('h1')).toContainText('open source coding agent')
  for (const [lang, href] of [
    ['en', 'https://ftooling.dev/'],
    ['tr', 'https://ftooling.dev/tr/'],
    ['x-default', 'https://ftooling.dev/'],
  ]) {
    await expect(page.locator(`link[rel="alternate"][hreflang="${lang}"]`)).toHaveAttribute(
      'href',
      href,
    )
  }
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('en')

  await page.locator('.lang-switch a[href="/tr/"]').click()
  await page.waitForURL(`${ORIGIN}/tr/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr-TR')
  await expect(page).toHaveTitle('fcode · açık kaynak Rust kodlama ajanı | ftooling')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://ftooling.dev/tr/',
  )
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'tr_TR')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://ftooling.dev/og-image-tr.png',
  )
  await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute('content', 'en_US')
  await expect(page.locator('.lang-switch a[href="/tr/"]')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('h1')).toContainText('açık kaynak bir kodlama ajanı')
  await expect(page.locator('body')).toContainText('Eklentiler')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /açık kaynak bir kodlama ajanı\./,
  )
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('tr')

  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await page.waitForURL(`${ORIGIN}/tr/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr-TR')

  await page.locator('.lang-switch a[href="/"]').click()
  await page.waitForURL(`${ORIGIN}/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('en')
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page).toHaveURL(`${ORIGIN}/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')

  const fresh = await page.context().browser().newContext()
  const trPage = await fresh.newPage()
  await trPage.goto(`${ORIGIN}/tr/`, { waitUntil: 'networkidle' })
  await expect(trPage).toHaveURL(`${ORIGIN}/tr/`)
  await expect(trPage.locator('html')).toHaveAttribute('lang', 'tr-TR')
  await fresh.close()
  expectClean(tracker)
})

test('copy buttons copy install commands and announce state in EN and TR', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const tracker = trackPage(page)
  const quick = 'npx @ftooling/fcode'
  const unix =
    'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash'
  const windows = 'irm https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.ps1 | iex'
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  const quickButton = page.locator('[data-copy="npx"]')
  const installerButton = page.locator('[data-copy="one-line"]')
  await expect(quickButton).toHaveCount(1)
  await expect(installerButton).toHaveCount(1)
  await expect(page.locator('[data-install-command="npx"]')).toContainText(quick)
  await page.locator('[data-install-os="unix"]').click()
  await expect(page.locator('[data-install-os="unix"]')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('[data-install-os="windows"]')).toHaveAttribute('aria-selected', 'false')
  await expect(page.locator('[data-install-command="one-line"]')).toContainText(unix)

  await quickButton.click()
  await expect(quickButton).toHaveClass(/is-copied/)
  await expect(quickButton).toContainText('Copied')
  await expect(page.locator('.hero-install [role="status"]')).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(quick)

  await installerButton.click()
  await expect(installerButton).toHaveClass(/is-copied/)
  await expect(installerButton).toContainText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(unix)

  await page.locator('[data-install-os="windows"]').click()
  await expect(page.locator('[data-install-os="windows"]')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('[data-install-command="one-line"]')).toContainText(windows)
  await installerButton.click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(windows)

  await page.goto(`${ORIGIN}/tr/`, { waitUntil: 'networkidle' })
  await page.locator('[data-install-os="unix"]').click()
  const trQuick = page.locator('[data-copy="npx"]')
  const trInstaller = page.locator('[data-copy="one-line"]')
  await expect(page.locator('[data-install-command="one-line"]')).toContainText(unix)
  await trQuick.click()
  await expect(trQuick).toContainText('Kopyalandı')
  await expect(page.locator('.hero-install [role="status"]')).toHaveText('Kopyalandı')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(quick)
  await trInstaller.click()
  await expect(trInstaller).toContainText('Kopyalandı')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(unix)
  expectClean(tracker)
})

test('install tabs default from a deterministic platform string in EN and TR', async ({
  browser,
}) => {
  const platforms = [
    { platform: 'Linux x86_64', userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', expected: 'unix' },
    { platform: 'Win32', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', expected: 'windows' },
  ]
  for (const item of platforms) {
    const context = await browser.newContext()
    await context.addInitScript(
      ({ platform, userAgent }) => {
        Object.defineProperty(window.navigator, 'platform', { get: () => platform })
        Object.defineProperty(window.navigator, 'userAgent', { get: () => userAgent })
      },
      item,
    )
    const page = await context.newPage()
    for (const path of ['/', '/tr/']) {
      await page.goto(`${ORIGIN}${path}`, { waitUntil: 'networkidle' })
      const other = item.expected === 'unix' ? 'windows' : 'unix'
      await expect(page.locator(`[data-install-os="${item.expected}"]`)).toHaveAttribute(
        'aria-selected',
        'true',
      )
      await expect(page.locator(`[data-install-os="${other}"]`)).toHaveAttribute(
        'aria-selected',
        'false',
      )
    }
    await context.close()
  }
})

test('mobile menu toggles with keyboard, locks scroll, and stays inside 390px', async ({
  page,
}) => {
  const tracker = trackPage(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await expect(page.locator('.site-nav')).toBeHidden()
  const toggle = page.locator('.menu-toggle')
  await expect(toggle).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expectNoOverflow(page, 'mobile closed')

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#mobile-menu')).toBeVisible()
  await expect(page.locator('#mobile-menu a')).toHaveCount(4)
  await expect(page.locator('#mobile-menu a[href="/blog/"]')).toBeVisible()
  await expectNoOverflow(page, 'mobile menu open')
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden')

  await page.keyboard.press('Escape')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#mobile-menu')).toBeHidden()

  await toggle.click()
  await page.locator('#mobile-menu a[href="#addons"]').click()
  await expect(page.locator('#mobile-menu')).toBeHidden()
  await expect(page).toHaveURL(/#addons$/)
  await expectNoOverflow(page, 'mobile after anchor')
  expectClean(tracker)
})

test('product mobile menu returns focus on Escape and locale links remember the choice', async ({
  page,
}) => {
  const tracker = trackPage(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${ORIGIN}/fsecurity/`, { waitUntil: 'networkidle' })
  const toggle = page.locator('.menu-toggle')
  await toggle.click()
  await expect(page.locator('#mobile-menu')).toBeVisible()
  const firstLink = page.locator('#mobile-menu a').first()
  await firstLink.focus()
  await expect(firstLink).toBeFocused()
  await expect(toggle).not.toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#mobile-menu')).toBeHidden()
  await expect(toggle).toBeFocused()

  await toggle.click()
  await page.locator('#mobile-menu a[href="/tr/fsecurity/"]').click()
  await page.waitForURL(`${ORIGIN}/tr/fsecurity/`)
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('tr')

  await toggle.click()
  await page.locator('#mobile-menu a[href="/fsecurity/"]').click()
  await page.waitForURL(`${ORIGIN}/fsecurity/`)
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('en')
  expectClean(tracker)
})

for (const viewport of VIEWPORTS) {
  test(`layout matrix ${viewport.width}x${viewport.height}: locales, themes, fonts, marks, console`, async ({
    browser,
  }) => {
    test.setTimeout(180_000)
    for (const locale of [
      { key: 'en', path: '/', lang: 'en-US' },
      { key: 'tr', path: '/tr/', lang: 'tr-TR' },
    ]) {
      for (const theme of ['dark', 'light']) {
        const context = await browser.newContext({ viewport })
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
        const tracker = trackPage(page)
        const label = `${locale.key} ${theme} ${viewport.width}x${viewport.height}`
        await page.goto(`${ORIGIN}${locale.path}`, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        await expect(page.locator('html'), label).toHaveAttribute('data-theme', theme)
        await expect(page.locator('html'), label).toHaveAttribute('lang', locale.lang)
        await expect(page.locator('h1'), label).toHaveCount(1)
        for (const id of ['main-content', 'addons', 'blog']) {
          await expect(page.locator(`#${id}`), `${label} #${id}`).toBeVisible()
        }
        await expectNoOverflow(page, label)
        expect(await brokenImages(page), `${label} broken images`).toEqual([])

        const marks = await markAudit(page)
        expect(marks.length, `${label} mark count`).toBeGreaterThanOrEqual(5)
        for (const mark of marks) {
          expect(mark.square, `${label} ${mark.size} ${mark.src}`).toBe(true)
          expect(mark.visibleCount, `${label} ${mark.src}`).toBe(1)
          expect(mark.naturalSquare, `${label} ${mark.src}`).toBe(true)
        }

        const fontInfo = await page.evaluate(() => ({
          status: document.fonts.status,
          h1Family: getComputedStyle(document.querySelector('h1')).fontFamily,
          monoFamily: getComputedStyle(document.querySelector('.hero-install-tab')).fontFamily,
          resources: performance.getEntriesByType('resource').map((entry) => entry.name),
        }))
        expect(fontInfo.status, label).toBe('loaded')
        expect(fontInfo.h1Family, label).toContain('Archivo')
        expect(fontInfo.monoFamily, label).toContain('IBM Plex Mono')
        expect(
          fontInfo.resources.some((name) => name.endsWith('/fonts/archivo-latin-wght-normal.woff2')),
          `${label} archivo latin loaded`,
        ).toBe(true)
        expect(
          fontInfo.resources.some((name) => name.includes('/fonts/ibm-plex-mono-')),
          `${label} plex mono loaded`,
        ).toBe(true)
        if (locale.key === 'tr') {
          expect(
            fontInfo.resources.some((name) =>
              name.endsWith('/fonts/archivo-latin-ext-wght-normal.woff2'),
            ),
            `${label} archivo latin-ext loaded`,
          ).toBe(true)
        }
        expectClean(tracker)
        await context.close()
      }
    }
  })
}

test('accessible contrast, skip link, keyboard focus, and alt text in both themes', async ({
  browser,
}) => {
  for (const locale of [
    { key: 'en', path: '/' },
    { key: 'tr', path: '/tr/' },
  ]) {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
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
      const tracker = trackPage(page)
      await page.goto(`${ORIGIN}${locale.path}`, { waitUntil: 'networkidle' })
      const label = `${locale.key} ${theme}`
      expect(await page.evaluate(contrastEvaluate), `${label} contrast`).toEqual([])

      const imgAlt = await page.evaluate(() =>
        [...document.images].every((image) => image.hasAttribute('alt')),
      )
      expect(imgAlt, `${label} img alt attributes`).toBe(true)
      const blankLinks = await page.evaluate(() =>
        [...document.querySelectorAll('a[target="_blank"]')].filter((link) => {
          const rel = (link.getAttribute('rel') || '').split(/\s+/)
          return !rel.includes('noopener') || !rel.includes('noreferrer')
        }).length,
      )
      expect(blankLinks, `${label} unsafe target blank links`).toBe(0)

      await page.keyboard.press('Tab')
      expect(
        await page.evaluate(() => document.activeElement?.className || ''),
        `${label} first tab reaches skip link`,
      ).toContain('skip-link')
      const skipBox = await page.locator('.skip-link').boundingBox()
      expect(skipBox.y, `${label} skip link visible on focus`).toBeGreaterThanOrEqual(0)
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/#main-content$/)

      await page.goto(`${ORIGIN}${locale.path}`, { waitUntil: 'networkidle' })
      let focusedToggle = false
      for (let i = 0; i < 24; i += 1) {
        await page.keyboard.press('Tab')
        const isToggle = await page.evaluate(() =>
          document.activeElement?.classList.contains('theme-toggle'),
        )
        if (isToggle) {
          focusedToggle = true
          break
        }
      }
      expect(focusedToggle, `${label} theme toggle reachable by keyboard`).toBe(true)
      const outline = await page.evaluate(() => {
        const style = getComputedStyle(document.activeElement)
        return { style: style.outlineStyle, width: style.outlineWidth }
      })
      expect(outline.style, `${label} focus outline visible`).not.toBe('none')
      expect(Number.parseFloat(outline.width), `${label} focus outline width`).toBeGreaterThanOrEqual(2)

      expectClean(tracker)
      await context.close()
    }
  }
})

test('hero fcode CTAs force a full document navigation instead of VitePress SPA 404', async ({
  browser,
}) => {
  const locales = [
    { path: '/', label: 'Read the docs', href: 'https://ftooling.dev/fcode/', locale: 'en' },
    { path: '/tr/', label: 'Dokümanları oku', href: 'https://ftooling.dev/fcode/tr/', locale: 'tr' },
  ]
  for (const locale of locales) {
    const context = await browser.newContext()
    let documentRequests = 0
    await context.route('https://ftooling.dev/fcode/**', async (route) => {
      documentRequests += 1
      await route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>fcode docs</title></head><body><main data-fcode-docs="live"><h1>fcode</h1><p>Local-first Rust coding agent docs.</p></main></body></html>',
      })
    })
    const page = await context.newPage()
    const errors = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(String(error)))
    await page.goto(`${ORIGIN}${locale.path}`, { waitUntil: 'networkidle' })
    const cta = page.locator('.hero-actions a.btn-primary')
    await expect(cta).toHaveText(new RegExp(locale.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    await expect(cta).toHaveAttribute('href', locale.href)
    await expect(cta).toHaveAttribute('target', '_self')
    await page.evaluate(() => {
      window.__ftPortalMarker = 'same-document'
    })
    await Promise.all([page.waitForURL(locale.href), cta.click()])
    await page.waitForLoadState('load')
    expect(context.pages(), 'CTA stays in the same tab').toHaveLength(1)
    expect(documentRequests, `full document request to ${locale.href}`).toBe(1)
    await expect(page.locator('[data-fcode-docs="live"]')).toBeVisible()
    expect(await page.locator('body').innerText()).not.toContain('404 Page Not Found')
    expect(
      await page.evaluate(() => window.__ftPortalMarker),
      'VitePress portal document was replaced, not intercepted',
    ).toBeUndefined()
    expect(errors).toEqual([])
    await context.close()
  }
})

test('internal links, assets, subpath fcode links, sitemap, robots, llms.txt, and release.json resolve', async ({
  page,
  request,
}) => {
  const tracker = trackPage(page)
  for (const pathname of ['/', '/tr/', '/blog/', '/tr/blog/']) {
    const response = await request.get(`${ORIGIN}${pathname}`)
    expect(response.status(), `${pathname} status`).toBe(200)
    const html = await response.text()
    expect(html).not.toContain(OLD_VERSION)
    const isTr = pathname.startsWith('/tr/')
    const fcodeBase = isTr ? 'https://ftooling.dev/fcode/tr/' : 'https://ftooling.dev/fcode/'
    if (pathname === '/' || pathname === '/tr/') {
      expect(html).toContain(fcodeBase)
      expect(html).toContain(`${fcodeBase}benchmarks`)
      expect(html).toContain(`${fcodeBase}standards`)
      expect(html).toContain(`${fcodeBase}security`)
    }
    const fcodeAnchors = [...html.matchAll(/<a\b[^>]*href="(https:\/\/ftooling\.dev\/fcode[^"]*)"[^>]*>/g)]
    for (const match of fcodeAnchors) {
      const tag = match[0]
      const href = match[1]
      expect(tag, `${pathname} ${href} target`).toContain('target="_self"')
      if (isTr) {
        expect(href, `TR fcode link on ${pathname}`).toMatch(/^https:\/\/ftooling\.dev\/fcode\/tr(\/|#|$)/)
      } else {
        expect(href, `EN fcode link on ${pathname}`).not.toMatch(/\/fcode\/tr(\/|#|$)/)
        expect(href, `EN fcode link on ${pathname}`).toMatch(/^https:\/\/ftooling\.dev\/fcode(\/|#|$)/)
      }
    }

    const internal = new Set()
    const assets = new Set()
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const value = match[1].replaceAll('&amp;', '&')
      if (!value || value.startsWith('#') || value.startsWith('mailto:') || value.startsWith('data:')) {
        continue
      }
      expect(value.startsWith('http://'), `insecure link ${value}`).toBe(false)
      if (value.startsWith('https://')) {
        continue
      }
      const resolved = new URL(value, `${ORIGIN}${pathname}`).href
      if (
        resolved.includes('/assets/') ||
        /\.(css|js|mjs|png|jpe?g|gif|svg|ico|webp|woff2?|json|txt|xml)(\?|$)/i.test(resolved)
      ) {
        assets.add(resolved.split('#')[0])
      } else {
        internal.add(resolved.split('#')[0])
      }
    }
    for (const link of internal) {
      const result = await request.get(link)
      expect(result.status(), `internal link ${link}`).toBeLessThan(400)
    }
    for (const asset of assets) {
      const result = await request.get(asset)
      expect(result.status(), `asset ${asset}`).toBeLessThan(400)
    }
  }

  for (const [file, needles] of [
    [
      'robots.txt',
      [
        'User-agent: *',
        'User-agent: Googlebot',
        'User-agent: Bingbot',
        'User-agent: OAI-SearchBot',
        'User-agent: ChatGPT-User',
        'User-agent: PerplexityBot',
        'User-agent: Perplexity-User',
        'User-agent: Claude-SearchBot',
        'User-agent: Claude-User',
        'User-agent: GPTBot',
        'User-agent: ClaudeBot',
        'User-agent: Google-Extended',
        'User-agent: Applebot',
        'User-agent: Yandex',
        'https://ftooling.dev/llms.txt',
        'https://ftooling.dev/llms-full.txt',
        'Sitemap: https://ftooling.dev/sitemap.xml',
        'Sitemap: https://ftooling.dev/fcode/sitemap.xml',
      ],
    ],
    [
      'sitemap.xml',
      [
        '<loc>https://ftooling.dev/</loc>',
        '<loc>https://ftooling.dev/tr/</loc>',
        '<loc>https://ftooling.dev/blog/</loc>',
        '<loc>https://ftooling.dev/tr/blog/</loc>',
        '<loc>https://ftooling.dev/blog/os-sandboxing-and-black-box-evals</loc>',
        '<loc>https://ftooling.dev/blog/local-first-rust-coding-agent-architecture</loc>',
        '<loc>https://ftooling.dev/blog/nobody-read-the-output</loc>',
        '<loc>https://ftooling.dev/blog/kill-command-ended-my-session</loc>',
        '<loc>https://ftooling.dev/tr/blog/one-sqlite-wal-daemon-and-anchored-edits</loc>',
        '<loc>https://ftooling.dev/tr/blog/vertical-packs-and-fail-closed-domain-tools</loc>',
        '<loc>https://ftooling.dev/tr/blog/os-sandboxing-and-black-box-evals</loc>',
        '<loc>https://ftooling.dev/tr/blog/local-first-rust-coding-agent-architecture</loc>',
        '<loc>https://ftooling.dev/tr/blog/nobody-read-the-output</loc>',
        '<loc>https://ftooling.dev/tr/blog/kill-command-ended-my-session</loc>',
        '<lastmod>',
        'xmlns:xhtml="http://www.w3.org/1999/xhtml"',
        'hreflang="tr"',
        'hreflang="en"',
        'hreflang="x-default"',
      ],
    ],
    [
      'llms.txt',
      [
        'fcode',
        'fmath',
        'fsecurity',
        'vertical-template',
        'freverse',
        'v0.1.0 Linux preview release',
        'github.com/ftooling/freverse',
        'static-only and fail-closed',
        'https://ftooling.dev/fcode/',
        'https://ftooling.dev/fcode/tr/',
        'https://ftooling.dev/llms-full.txt',
        'https://ftooling.dev/blog/',
        'https://ftooling.dev/blog/rss.xml',
        'https://ftooling.dev/tr/blog/',
        'https://ftooling.dev/tr/blog/rss.xml',
        'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
        'https://ftooling.dev/blog/os-sandboxing-and-black-box-evals',
        'https://ftooling.dev/blog/local-first-rust-coding-agent-architecture',
        'https://ftooling.dev/blog/nobody-read-the-output',
        'https://ftooling.dev/blog/kill-command-ended-my-session',
        'https://ftooling.dev/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
        'https://ftooling.dev/tr/blog/vertical-packs-and-fail-closed-domain-tools',
        'https://ftooling.dev/tr/blog/os-sandboxing-and-black-box-evals',
        'https://ftooling.dev/tr/blog/local-first-rust-coding-agent-architecture',
        'https://ftooling.dev/tr/blog/nobody-read-the-output',
        'https://ftooling.dev/tr/blog/kill-command-ended-my-session',
        'crates/fcode-eval',
      ],
    ],
    [
      'llms-full.txt',
      [
        `Tag: ${release.tag}`,
        `Version: ${release.version}`,
        release.htmlUrl,
        release.checksumsUrl,
        'fsecurity: v0.1.0 Linux preview release',
        'fmath: v0.1.0 Linux preview release',
        'vertical-template: v0.1.0 source release template',
        'freverse: v0.1.0 Linux preview release',
        'PREVIEW RELEASE / TEMPLATE',
        'https://github.com/ftooling/freverse/releases/tag/v0.1.0',
        'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
        'brew install ftooling/tap/fcode',
        'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
        'https://ftooling.dev/blog/os-sandboxing-and-black-box-evals',
        'https://ftooling.dev/blog/local-first-rust-coding-agent-architecture',
        'https://ftooling.dev/blog/nobody-read-the-output',
        'https://ftooling.dev/blog/kill-command-ended-my-session',
        'https://ftooling.dev/blog/rss.xml',
        'https://ftooling.dev/tr/blog/',
        'https://ftooling.dev/tr/blog/rss.xml',
        'https://ftooling.dev/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
        'https://ftooling.dev/tr/blog/vertical-packs-and-fail-closed-domain-tools',
        'https://ftooling.dev/tr/blog/os-sandboxing-and-black-box-evals',
        'https://ftooling.dev/tr/blog/local-first-rust-coding-agent-architecture',
        'https://ftooling.dev/tr/blog/nobody-read-the-output',
        'https://ftooling.dev/tr/blog/kill-command-ended-my-session',
        'v1.0.7',
        'crates/fcode-eval',
        'https://ftooling.dev/fcode/tr/',
      ],
    ],
    ['site.webmanifest', ['"name": "ftooling"', '#090d12', 'icon-192.png', 'icon-512.png']],
    [
      '.well-known/security.txt',
      [
        'Contact: mailto:security@ftooling.dev',
        'Expires: ',
        'Canonical: https://ftooling.dev/.well-known/security.txt',
      ],
    ],
    ['CNAME', ['ftooling.dev']],
    ['release.json', [release.tag, release.htmlUrl]],
    [
      indexNowKeyFile,
      [indexNowKeyFile.replace(/\.txt$/, '')],
    ],
  ]) {
    const result = await request.get(`${ORIGIN}/${file}`)
    expect(result.status(), file).toBe(200)
    const body = await result.text()
    for (const needle of needles) expect(body, `${file} missing ${needle}`).toContain(needle)
    if (file === 'robots.txt') {
      const contentSignal = 'Content-Signal: search=yes, ai-input=yes, ai-train=no'
      const blocks = body
        .split(/\n\s*\n/)
        .map((block) =>
          block
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line && !line.startsWith('#')),
        )
      for (const lines of blocks) {
        if (
          lines.some((line) => line.startsWith('Content-Signal:')) &&
          !lines.some((line) => line.startsWith('User-agent:'))
        ) {
          throw new Error('robots.txt Content-Signal must be inside a User-agent group')
        }
      }
      const groups = blocks
        .map((lines) => ({
          agents: lines
            .filter((line) => line.startsWith('User-agent:'))
            .map((line) => line.slice('User-agent:'.length).trim()),
          rules: lines.filter((line) => !line.startsWith('User-agent:')),
        }))
        .filter((group) => group.agents.length > 0)
      for (const agent of ['*', 'Googlebot', 'Bingbot', 'Applebot', 'Yandex']) {
        expect(body, `robots.txt ${agent} must block Markdown alternates`).toContain(
          `User-agent: ${agent}\nDisallow: /*.md$\nAllow: /`,
        )
      }
      for (const agent of [
        'OAI-SearchBot',
        'ChatGPT-User',
        'PerplexityBot',
        'Perplexity-User',
        'Claude-SearchBot',
        'Claude-User',
        'GPTBot',
        'ClaudeBot',
        'Google-Extended',
      ]) {
        expect(body, `robots.txt ${agent} must stay allowed`).toContain(`User-agent: ${agent}\nAllow: /`)
        expect(body, `robots.txt ${agent} must not be disallowed`).not.toMatch(
          new RegExp(`User-agent: ${agent.replace('-', '\\-')}\\nDisallow:`),
        )
      }
      for (const agent of [
        '*',
        'Googlebot',
        'Bingbot',
        'OAI-SearchBot',
        'ChatGPT-User',
        'PerplexityBot',
        'Perplexity-User',
        'Claude-SearchBot',
        'Claude-User',
        'GPTBot',
        'ClaudeBot',
        'Google-Extended',
        'Applebot',
        'Yandex',
      ]) {
        const group = groups.find((item) => item.agents.includes(agent))
        expect(group, `robots.txt missing group for ${agent}`).toBeTruthy()
        if (!group) continue
        expect(group.rules, `robots.txt ${agent} group missing Content-Signal`).toContain(
          contentSignal,
        )
      }
    }
    if (file === 'sitemap.xml') {
      const locs = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
      const expectedProductLocs = PRODUCT_SLUGS.flatMap((slug) => [
        `https://ftooling.dev${productPagePath(slug, 'en')}`,
        `https://ftooling.dev${productPagePath(slug, 'tr')}`,
      ])
      expect(locs.sort()).toEqual([
        'https://ftooling.dev/',
        'https://ftooling.dev/blog/',
        'https://ftooling.dev/blog/kill-command-ended-my-session',
        'https://ftooling.dev/blog/local-first-rust-coding-agent-architecture',
        'https://ftooling.dev/blog/nobody-read-the-output',
        'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
        'https://ftooling.dev/blog/os-sandboxing-and-black-box-evals',
        'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
        ...expectedProductLocs.filter((loc) => !loc.includes('/tr/')).sort(),
        'https://ftooling.dev/tr/',
        'https://ftooling.dev/tr/blog/',
        'https://ftooling.dev/tr/blog/kill-command-ended-my-session',
        'https://ftooling.dev/tr/blog/local-first-rust-coding-agent-architecture',
        'https://ftooling.dev/tr/blog/nobody-read-the-output',
        'https://ftooling.dev/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
        'https://ftooling.dev/tr/blog/os-sandboxing-and-black-box-evals',
        'https://ftooling.dev/tr/blog/vertical-packs-and-fail-closed-domain-tools',
        ...expectedProductLocs.filter((loc) => loc.includes('/tr/')).sort(),
      ].sort())
      expect(body).not.toContain('README')
      const urlBlocks = [...body.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1])
      for (const block of urlBlocks) {
        expect(block).toContain('hreflang="en"')
        expect(block).toContain('hreflang="tr"')
        expect(block).toContain('hreflang="x-default"')
        const en = block.match(/hreflang="en" href="([^"]+)"/)?.[1]
        const tr = block.match(/hreflang="tr" href="([^"]+)"/)?.[1]
        const xDefault = block.match(/hreflang="x-default" href="([^"]+)"/)?.[1]
        expect(tr?.startsWith('https://ftooling.dev/tr/')).toBe(true)
        expect(xDefault).toBe(en)
      }
    }
    if (file === 'llms-full.txt') {
      expect(body).not.toContain(OLD_VERSION)
      expect(body).not.toContain('\u2014')
    }
    if (file === '.well-known/security.txt') {
      const expires = body.match(/^Expires:\s*(\S+)\s*$/m)
      expect(expires).toBeTruthy()
      expect(Date.parse(expires[1])).toBeGreaterThan(Date.now())
    }
  }
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  const fcodeAnchors = await page
    .locator('a[href^="https://ftooling.dev/fcode"]')
    .evaluateAll((links) =>
      links.map((link) => ({
        href: link.getAttribute('href'),
        target: link.getAttribute('target'),
      })),
    )
  expect(fcodeAnchors.length).toBeGreaterThan(0)
  for (const link of fcodeAnchors) {
    expect(link.target, `fcode link ${link.href} must use target="_self"`).toBe('_self')
    expect(link.href).not.toContain('/fcode/tr/')
  }
  await expect(page.locator('.hero-actions a.btn-primary')).toHaveAttribute('target', '_self')
  await expectNoOverflow(page, 'link audit page')
  expect(await brokenImages(page), 'link audit broken images').toEqual([])
  expectClean(tracker)
})

test('per-locale OG and Twitter cards, manifest, and icons are complete and distinct', async ({
  page,
  request,
}) => {
  const tracker = trackPage(page)
  const locales = [
    {
      path: '/',
      image: 'https://ftooling.dev/og-image-en.png',
      locale: 'en_US',
      alternate: 'tr_TR',
      title: 'fcode · open source Rust coding agent | ftooling',
      descriptionNeedle: 'an open source coding agent that runs on your computer.',
      altNeedle: 'Autonomous agent tools for the hard verticals.',
    },
    {
      path: '/tr/',
      image: 'https://ftooling.dev/og-image-tr.png',
      locale: 'tr_TR',
      alternate: 'en_US',
      title: 'fcode · açık kaynak Rust kodlama ajanı | ftooling',
      descriptionNeedle: 'bilgisayarında çalışan açık kaynak bir kodlama ajanı.',
      altNeedle: 'Zorlu alanlar için otonom ajan araçları.',
    },
  ]
  for (const item of locales) {
    await page.goto(`${ORIGIN}${item.path}`, { waitUntil: 'networkidle' })
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website')
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'ftooling')
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', item.title)
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
      'content',
      new RegExp(item.descriptionNeedle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    )
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', item.locale)
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute(
      'content',
      item.alternate,
    )
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', item.image)
    await expect(page.locator('meta[property="og:image:secure_url"]')).toHaveAttribute(
      'content',
      item.image,
    )
    await expect(page.locator('meta[property="og:image:type"]')).toHaveAttribute('content', 'image/png')
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200')
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630')
    const ogAlt = await page.locator('meta[property="og:image:alt"]').getAttribute('content')
    expect(ogAlt).toContain(item.altNeedle)
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', item.title)
    await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute(
      'content',
      new RegExp(item.descriptionNeedle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    )
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', item.image)
    await expect(page.locator('meta[name="twitter:image:alt"]')).toHaveAttribute('content', ogAlt)
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/site.webmanifest')
    await expect(page.locator('link[rel="describedby"]')).toHaveAttribute('href', '/llms.txt')

    const localImage = new URL(item.image).pathname
    const imageResponse = await request.get(`${ORIGIN}${localImage}`)
    expect(imageResponse.status(), item.image).toBe(200)
    expect(imageResponse.headers()['content-type']).toContain('image/png')
    expect(pngDims(await imageResponse.body()), item.image).toEqual([1200, 630])
  }

  const en = await request.get(`${ORIGIN}/og-image-en.png`)
  const tr = await request.get(`${ORIGIN}/og-image-tr.png`)
  const [enBuf, trBuf] = await Promise.all([en.body(), tr.body()])
  expect(Buffer.compare(enBuf, trBuf)).not.toBe(0)
  for (const buffer of [enBuf, trBuf]) expect(pngDims(buffer)).toEqual([1200, 630])

  const manifestResponse = await request.get(`${ORIGIN}/site.webmanifest`)
  expect(manifestResponse.status()).toBe(200)
  const manifest = await manifestResponse.json()
  expect(manifest.name).toBe('ftooling')
  expect(manifest.theme_color.toLowerCase()).toBe('#090d12')
  expect(manifest.background_color.toLowerCase()).toBe('#090d12')
  expect(manifest.icons).toHaveLength(2)
  for (const [iconPath, expectedDims] of [
    ['/icon-192.png', [192, 192]],
    ['/icon-512.png', [512, 512]],
  ]) {
    const icon = await request.get(`${ORIGIN}${iconPath}`)
    expect(icon.status(), iconPath).toBe(200)
    expect(icon.headers()['content-type']).toContain('image/png')
    expect(pngDims(await icon.body()), iconPath).toEqual(expectedDims)
    expect(manifest.icons.some((item) => item.src === iconPath)).toBe(true)
  }
  expectClean(tracker)
})

test('JSON-LD graph matches the live release and locale without FAQ schema', async ({ page }) => {
  const tracker = trackPage(page)
  const locales = [
    { path: '/', lang: 'en-US' },
    { path: '/tr/', lang: 'tr-TR' },
  ]
  for (const item of locales) {
    await page.goto(`${ORIGIN}${item.path}`, { waitUntil: 'networkidle' })
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1)
    const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
    expect(data['@context']).toBe('https://schema.org')
    const graph = data['@graph']
    const byType = (type) => graph.find((node) => node['@type'] === type)
    const org = byType('Organization')
    const website = byType('WebSite')
    const app = byType('SoftwareApplication')
    expect(org).toBeTruthy()
    expect(website).toBeTruthy()
    expect(app).toBeTruthy()
    expect(byType('FAQPage')).toBeUndefined()
    await expect(page.locator('#faq, .faq-row')).toHaveCount(0)

    expect(org['@id']).toBe('https://ftooling.dev/#organization')
    expect(org.logo.url).toBe('https://ftooling.dev/icon-512.png')
    expect(org.sameAs).toEqual(
      expect.arrayContaining([
        'https://github.com/ftooling',
        'https://github.com/ftooling/fcode',
        'https://github.com/ftooling/freverse',
        'https://github.com/ftooling/brand',
      ]),
    )
    const contactEmails = org.contactPoint.map((contact) => contact.email)
    expect(contactEmails).toEqual(
      expect.arrayContaining(['security@ftooling.dev', 'hello@ftooling.dev']),
    )

    expect(website['@id']).toBe('https://ftooling.dev/#website')
    expect(website.inLanguage).toBe(item.lang)
    expect(website.publisher['@id']).toBe('https://ftooling.dev/#organization')

    expect(app.name).toBe('fcode')
    expect(app.applicationCategory).toBe('DeveloperApplication')
    expect(app.softwareVersion).toBe(release.version)
    expect(app.downloadUrl).toBe(release.htmlUrl)
    expect(app.codeRepository).toBe('https://github.com/ftooling/fcode')
    expect(app.softwareHelp).toBe('https://ftooling.dev/fcode/')
    expect(app.license).toBe('https://spdx.org/licenses/AGPL-3.0-or-later.html')
    expect(app.isAccessibleForFree).toBe(true)
    expect(app.offers.price).toBe(0)
    expect(app.operatingSystem).toEqual(expect.arrayContaining(['Linux', 'macOS', 'Windows']))
    expectClean(tracker)
  }
})

test('copy, CSS, and visuals avoid AI-slop tells, banned colors, emoji, and em-dashes', async ({
  page,
  request,
}) => {
  const tracker = trackPage(page)
  for (const pathname of ['/', '/tr/']) {
    await page.goto(`${ORIGIN}${pathname}`, { waitUntil: 'networkidle' })
    const text = await page.locator('body').innerText()
    const lower = text.toLowerCase()
    expect(text, `${pathname} em-dash`).not.toContain('\u2014')
    expect(text).not.toContain(OLD_VERSION)
    for (const phrase of BANNED_PHRASES) expect(lower, `${pathname} ${phrase}`).not.toContain(phrase)
    for (const phrase of BANNED_TR_COPY) {
      expect(lower, `${pathname} ${phrase}`).not.toContain(phrase.toLowerCase())
    }
    for (const typo of TYPOS) expect(text, `${pathname} ${typo}`).not.toContain(typo)
    expect(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text),
      `${pathname} emoji found in visible copy`,
    ).toBe(false)

    const styleTells = await page.evaluate(() => {
      const out = []
      for (const sheet of document.styleSheets) {
        let rules = []
        try {
          rules = [...sheet.cssRules]
        } catch {
          continue
        }
        const visit = (rule) => {
          if (rule.cssRules) {
            for (const child of rule.cssRules) visit(child)
          }
          const css = rule.cssText || ''
          const allowedMask =
            css.includes('mask-image: radial-gradient(') ||
            css.includes('-webkit-mask-image: radial-gradient(') ||
            css.includes('--ft-web-grid-mask')
          if (/gradient\(/.test(css) && !css.includes('--ft-grid-line') && !allowedMask) {
            out.push(`gradient: ${css.slice(0, 140)}`)
          }
          if (/(?:repeating-|conic-)gradient\(/.test(css)) {
            out.push(`banned gradient: ${css.slice(0, 140)}`)
          }
          if (/backdrop-filter|filter:\s*blur/.test(css)) out.push(`blur: ${css.slice(0, 140)}`)
        }
        for (const rule of rules) visit(rule)
      }
      return out
    })
    expect(styleTells, `${pathname} non-hairline gradients or glass blur`).toEqual([])

    const cssHrefs = await page.evaluate(() =>
      [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) =>
        link.getAttribute('href'),
      ),
    )
    for (const href of cssHrefs) {
      const result = await request.get(new URL(href, `${ORIGIN}/`).href)
      const css = (await result.text()).toLowerCase()
      for (const hex of BANNED_HEXES) expect(css, `${href} banned ${hex}`).not.toContain(hex)
      expect(css).not.toContain('backdrop-filter')
    }
  }
  expectClean(tracker)
})

test('home is short, visual, and shows install, three blocks, add-ons, and newest posts', async ({
  page,
}) => {
  const tracker = trackPage(page)
  const expected = {
    en: {
      path: '/',
      title: 'fcode, an open source coding agent that runs on your computer',
      heroKicker: 'FCODE / OPEN SOURCE RUST CODING AGENT',
      titleTail: 'that runs on your computer',
      docsCta: 'Read the docs',
      githubCta: 'View on GitHub',
      releaseLabel: 'Stable',
      features: ['Starts in 1.27 ms.', "It won't edit a line you just changed.", 'Built-in /swarm.'],
      quick: 'npx @ftooling/fcode',
      unix:
        'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
      managers: ['npm', 'Homebrew', 'Scoop'],
      diagramValue: '1.27 ms',
      sourceHrefs: [
        'https://ftooling.dev/fcode/benchmarks',
        'https://ftooling.dev/fcode/standards',
        'https://ftooling.dev/fcode/swarm',
      ],
      guideHref: 'https://ftooling.dev/fcode/getting-started',
      darkAlt: 'dark theme',
      lightAlt: 'light theme',
      featureImages: [
        { src: '/demo/home/diff-dark.webp', width: '742', height: '530', alt: 'Inspector Diff' },
        {
          src: '/demo/home/mission-dark.webp',
          width: '742',
          height: '1068',
          alt: 'Mission Control',
        },
      ],
      addons: ['fsecurity', 'fmath', 'freverse'],
      posts: newestPostPaths('en'),
      docs: 'https://ftooling.dev/fcode/',
    },
    tr: {
      path: '/tr/',
      title: 'fcode, bilgisayarında çalışan açık kaynak bir kodlama ajanı',
      heroKicker: 'FCODE / AÇIK KAYNAK RUST KODLAMA AJANI',
      titleTail: 'açık kaynak bir kodlama ajanı',
      docsCta: 'Dokümanları oku',
      githubCta: "GitHub'da gör",
      releaseLabel: 'Kararlı sürüm',
      features: ["1,27 ms'de açılır.", 'Az önce değiştirdiğin satırı düzenlemez.', 'Yerleşik /swarm.'],
      quick: 'npx @ftooling/fcode',
      unix:
        'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
      managers: ['npm', 'Homebrew', 'Scoop'],
      diagramValue: '1,27 ms',
      sourceHrefs: [
        'https://ftooling.dev/fcode/tr/benchmarks',
        'https://ftooling.dev/fcode/tr/standards',
        'https://ftooling.dev/fcode/tr/swarm',
      ],
      guideHref: 'https://ftooling.dev/fcode/tr/getting-started',
      darkAlt: 'koyu temada',
      lightAlt: 'açık temada',
      featureImages: [
        { src: '/demo/home/diff-dark.webp', width: '742', height: '530', alt: 'Denetçi Diff' },
        {
          src: '/demo/home/mission-dark.webp',
          width: '742',
          height: '1068',
          alt: 'Görev Kontrolü',
        },
      ],
      addons: ['fsecurity', 'fmath', 'freverse'],
      posts: newestPostPaths('tr'),
      docs: 'https://ftooling.dev/fcode/tr/',
    },
  }
  for (const locale of ['en', 'tr']) {
    const item = expected[locale]
    await page.goto(`${ORIGIN}${item.path}`, { waitUntil: 'networkidle' })
    await expect(page.locator('h1')).toHaveText(item.title)
    const wordCount = await page.locator('main').innerText().then((text) => text.trim().split(/\s+/).length)
    expect(wordCount, `${locale} home word budget`).toBeLessThanOrEqual(350)

    const heroDecor = await page.evaluate(() => {
      const hero = document.querySelector('.hero')
      const kicker = document.querySelector('.hero .kicker')
      const accent = document.querySelector('.hero-title-accent')
      const title = document.querySelector('.hero-title')
      const actions = [...document.querySelectorAll('.hero-actions .btn')]
      const release = document.querySelector('.hero-release-meta')
      const pseudo = (el, name, prop) => (el ? getComputedStyle(el, name)[prop] : '')
      return {
        kickerText: kicker?.textContent?.trim() || '',
        kickerMark: pseudo(kicker, '::before', 'backgroundColor'),
        accentText: accent?.textContent?.trim() || '',
        accentColor: accent ? getComputedStyle(accent).color : '',
        titleColor: title ? getComputedStyle(title).color : '',
        gridImage: pseudo(hero, '::before', 'backgroundImage'),
        gridSize: pseudo(hero, '::before', 'backgroundSize'),
        gridMask:
          pseudo(hero, '::before', 'maskImage') || pseudo(hero, '::before', 'webkitMaskImage'),
        glowColor: pseudo(hero, '::after', 'backgroundColor'),
        glowMask:
          pseudo(hero, '::after', 'maskImage') || pseudo(hero, '::after', 'webkitMaskImage'),
        actions: actions.map((el) => ({
          text: (el.textContent || '').trim().replace(/\s+/g, ' '),
          href: el.getAttribute('href'),
          target: el.getAttribute('target'),
          className: el.className,
        })),
        releaseText: release?.textContent?.trim().replace(/\s+/g, ' ') || '',
        releaseHref: release?.getAttribute('href') || '',
        releaseTarget: release?.getAttribute('target') || '',
      }
    })
    expect(heroDecor.kickerText, `${locale} hero kicker`).toBe(item.heroKicker)
    expect(heroDecor.kickerMark, `${locale} hero kicker red bar`).toBe('rgb(229, 72, 77)')
    expect(heroDecor.accentText, `${locale} hero title accent`).toBe(item.titleTail)
    expect(['rgb(255, 107, 112)', 'rgb(196, 43, 51)'], `${locale} accent color`).toContain(
      heroDecor.accentColor,
    )
    expect(heroDecor.accentColor).not.toBe(heroDecor.titleColor)
    expect(heroDecor.gridImage, `${locale} hero grid`).toContain('linear-gradient')
    expect(heroDecor.gridSize, `${locale} hero grid size`).toBe('72px 72px')
    expect(heroDecor.gridMask, `${locale} hero grid mask`).toContain('radial-gradient')
    expect(heroDecor.glowColor, `${locale} hero glow`).toMatch(/^rgba\(\d+, \d+, \d+, 0\.\d+\)$/)
    expect(heroDecor.glowMask, `${locale} hero glow mask`).toContain('radial-gradient')
    expect(heroDecor.actions, `${locale} hero actions`).toHaveLength(2)
    expect(heroDecor.actions[0].text, `${locale} hero primary button`).toContain(item.docsCta)
    expect(heroDecor.actions[0].href).toBe(item.docs)
    expect(heroDecor.actions[0].target).toBe('_self')
    expect(heroDecor.actions[0].className).toContain('btn-primary')
    expect(heroDecor.actions[1].text, `${locale} hero GitHub button`).toContain(item.githubCta)
    expect(heroDecor.actions[1].href).toBe('https://github.com/ftooling/fcode')
    expect(heroDecor.actions[1].target).toBe('_blank')
    expect(heroDecor.actions[1].className).toContain('btn-ghost')
    expect(heroDecor.actions[1].className).not.toContain('btn-primary')
    expect(heroDecor.releaseText, `${locale} hero release line`).toContain(item.releaseLabel)
    expect(heroDecor.releaseText, `${locale} hero release version`).toContain(release.tag)
    expect(heroDecor.releaseText).not.toContain(OLD_VERSION)
    expect(heroDecor.releaseHref).toBe(release.htmlUrl)
    expect(heroDecor.releaseTarget).toBe('_blank')

    const quick = page.locator('[data-install-command="npx"]')
    await expect(quick).toContainText(item.quick)
    await expect(page.locator('[data-copy="npx"]')).toHaveCount(1)
    await expect(page.locator('[data-copy="one-line"]')).toHaveCount(1)
    await page.locator('[data-install-os="unix"]').click()
    await expect(page.locator('[data-install-command="one-line"]')).toContainText(item.unix)
    const managers = page.locator('.install-managers')
    for (const name of item.managers) await expect(managers).toContainText(name)
    const guide = page.locator('.install-guide')
    await expect(guide).toHaveAttribute('href', item.guideHref)
    await expect(guide).toHaveAttribute('target', '_self')

    const hero = page.locator('.hero-shot img')
    await expect(hero).toHaveCount(1)
    await expect(hero).toHaveAttribute('src', '/demo/home/session-dark.webp')
    await expect(hero).toHaveAttribute('width', '1680')
    await expect(hero).toHaveAttribute('height', '1050')
    await expect(hero).toHaveAttribute('loading', 'eager')
    expect(await hero.getAttribute('alt')).toContain(item.darkAlt)
    await page.locator('.theme-toggle').click()
    await expect(hero).toHaveAttribute('src', '/demo/home/session-light.webp')
    expect(await hero.getAttribute('alt')).toContain(item.lightAlt)
    await page.locator('.theme-toggle').click()
    await expect(hero).toHaveAttribute('src', '/demo/home/session-dark.webp')

    await expect(page.locator('.hero-shot img, .feature-media img')).toHaveCount(3)
    await expect(page.locator('.feature')).toHaveCount(3)
    expect(await page.locator('.feature h2').allInnerTexts()).toEqual(item.features)
    const diagram = page.locator('[data-speed-diagram]')
    await expect(diagram).toHaveCount(1)
    await expect(diagram.locator('img')).toHaveCount(0)
    await expect(diagram).toContainText(item.diagramValue)
    const sources = page.locator('.feature-source')
    await expect(sources).toHaveCount(3)
    expect(await sources.evaluateAll((els) => els.map((el) => el.getAttribute('href')))).toEqual(
      item.sourceHrefs,
    )
    for (const source of await sources.all()) {
      await expect(source).toHaveAttribute('target', '_self')
    }

    const featureImages = page.locator('.feature-media img')
    expect(
      await featureImages.evaluateAll((els) => els.map((el) => el.getAttribute('src'))),
    ).toEqual(item.featureImages.map((image) => image.src))
    for (const [index, image] of item.featureImages.entries()) {
      const element = featureImages.nth(index)
      await expect(element).toHaveAttribute('width', image.width)
      await expect(element).toHaveAttribute('height', image.height)
      await expect(element).toHaveAttribute('loading', 'lazy')
      expect(await element.getAttribute('alt')).toContain(image.alt)
      expect((await element.getAttribute('alt'))?.length).toBeGreaterThan(20)
    }

    await expect(page.locator('.addon-card')).toHaveCount(3)
    expect(await page.locator('.addon-card h3').allInnerTexts()).toEqual(item.addons)
    for (const slug of item.addons) {
      const card = page.locator(`.addon-card[data-product="${slug}"]`)
      await expect(card).toHaveAttribute('href', `https://github.com/ftooling/${slug}`)
      await expect(card).toHaveAttribute('target', '_blank')
      const sentence = (await card.locator('p').innerText()).trim()
      expect(sentence.length).toBeGreaterThan(20)
    }

    await expect(page.locator('.home-post-card')).toHaveCount(3)
    expect(await page.locator('.home-post-card').evaluateAll((els) => els.map((el) => el.getAttribute('href')))).toEqual(
      item.posts,
    )
    for (const card of await page.locator('.home-post-card').all()) {
      const cover = card.locator('img')
      await expect(cover).toHaveAttribute('width', '1600')
      await expect(cover).toHaveAttribute('height', '900')
      await expect(cover).toHaveAttribute('loading', 'lazy')
      expect((await cover.getAttribute('alt'))?.length).toBeGreaterThan(20)
    }

    const footerLinks = page.locator('.footer-links a')
    const hrefs = await footerLinks.evaluateAll((els) => els.map((el) => el.getAttribute('href')))
    expect(hrefs).toEqual(
      expect.arrayContaining([
        item.docs,
        'https://github.com/ftooling/fcode',
        locale === 'tr' ? '/tr/blog/' : '/blog/',
        `${item.docs}benchmarks`,
        `${item.docs}standards`,
        `${item.docs}security`,
        'https://github.com/ftooling/brand',
        'mailto:hello@ftooling.dev',
      ]),
    )
    for (const selector of ['#faq', '[data-showcase]', '[data-surfaces]', '[data-ecosystem]', '#facts', '.release-tag']) {
      await expect(page.locator(selector)).toHaveCount(0)
    }
    expect(await brokenImages(page), `${locale} home broken images`).toEqual([])
    const postState = await page.evaluate(() =>
      [...document.querySelectorAll('.home-post-card')].map((card) => {
        const rect = card.getBoundingClientRect()
        const image = card.querySelector('img')
        return {
          href: card.getAttribute('href'),
          width: rect.width,
          height: rect.height,
          complete: Boolean(image?.complete),
          naturalWidth: image?.naturalWidth || 0,
          naturalHeight: image?.naturalHeight || 0,
        }
      }),
    )
    expect(postState, `${locale} newest posts laid out`).toHaveLength(3)
    for (const post of postState) {
      expect(post.width, `${locale} ${post.href} width`).toBeGreaterThan(0)
      expect(post.height, `${locale} ${post.href} height`).toBeGreaterThan(0)
      expect(post.complete, `${locale} ${post.href} image loaded`).toBe(true)
      expect(post.naturalWidth, `${locale} ${post.href} image width`).toBeGreaterThan(0)
      expect(post.naturalHeight, `${locale} ${post.href} image height`).toBeGreaterThan(0)
    }
    await expectNoOverflow(page, `${locale} home content`)
  }
  expectClean(tracker)
})

async function scrollThroughPage(page) {
  await page.evaluate(async () => {
    const step = Math.max(240, Math.floor(window.innerHeight * 0.7))
    const bottom = document.body.scrollHeight
    for (let y = 0; y <= bottom; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 35))
    }
    window.scrollTo(0, bottom)
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
  await page.waitForFunction(
    () => [...document.images].every((image) => image.complete && image.naturalWidth > 0),
    undefined,
    { timeout: 15000 },
  )
}

test('home install command stays fully readable at 320, 360, and 390 px', async ({ browser }) => {
  for (const locale of ['en', 'tr']) {
    for (const width of [320, 360, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 844 } })
      const page = await context.newPage()
      const tracker = trackPage(page)
      const label = `${locale} ${width}px`
      await page.goto(`${ORIGIN}${locale === 'tr' ? '/tr/' : '/'}`, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      const report = await page.evaluate(() => {
        const info = (el) => {
          const rect = el.getBoundingClientRect()
          return {
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          }
        }
        const row = document.querySelector('.install-quick-row')
        const labelEl = document.querySelector('.install-quick-label')
        const cmd = document.querySelector('[data-install-command="npx"]')
        const copy = document.querySelector('[data-copy="npx"]')
        return {
          vw: document.documentElement.clientWidth,
          docWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          row: info(row),
          label: info(labelEl),
          cmd: info(cmd),
          copy: info(copy),
          text: cmd.textContent.trim().replace(/\s+/g, ' '),
        }
      })
      expect(report.docWidth - report.vw, `${label} document overflow`).toBeLessThanOrEqual(0)
      expect(report.bodyWidth - report.vw, `${label} body overflow`).toBeLessThanOrEqual(0)
      expect(report.text, `${label} install command text`).toContain('npx @ftooling/fcode')
      expect(report.cmd.scrollWidth, `${label} command clipped`).toBeLessThanOrEqual(
        report.cmd.clientWidth + 1,
      )
      expect(report.row.scrollWidth, `${label} row clipped`).toBeLessThanOrEqual(
        report.row.clientWidth + 1,
      )
      expect(report.cmd.left, `${label} command left edge`).toBeGreaterThanOrEqual(0)
      expect(report.cmd.right, `${label} command right edge`).toBeLessThanOrEqual(report.vw)
      expect(report.copy.left, `${label} copy button left edge`).toBeGreaterThanOrEqual(0)
      expect(report.copy.right, `${label} copy button right edge`).toBeLessThanOrEqual(report.vw)
      expect(report.label.left, `${label} label left edge`).toBeGreaterThanOrEqual(0)
      expect(report.label.right, `${label} label right edge`).toBeLessThanOrEqual(report.vw)
      const overlaps =
        !(report.label.right <= report.cmd.left + 0.5 ||
          report.cmd.right <= report.label.left + 0.5 ||
          report.label.bottom <= report.cmd.top + 0.5 ||
          report.cmd.bottom <= report.label.top + 0.5)
      expect(overlaps, `${label} label overlaps command`).toBe(false)
      expectClean(tracker)
      await context.close()
    }
  }
})

test('home images keep their file aspect ratio at 390 and 1280 px', async ({ browser }) => {
  for (const width of [390, 1280]) {
    for (const locale of ['en', 'tr']) {
      const context = await browser.newContext({
        viewport: { width, height: width === 390 ? 844 : 720 },
      })
      const page = await context.newPage()
      const tracker = trackPage(page)
      const label = `${locale} ${width}px`
      await page.goto(`${ORIGIN}${locale === 'tr' ? '/tr/' : '/'}`, { waitUntil: 'networkidle' })
      await scrollThroughPage(page)
      const images = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.hero-shot img, .feature-media img, .home-post-cover img',
          ),
        ].map((image) => {
          const rect = image.getBoundingClientRect()
          const style = getComputedStyle(image)
          const borderX =
            parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth)
          const borderY =
            parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
          return {
            src: image.getAttribute('src'),
            complete: image.complete,
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
            drawnWidth: rect.width - borderX,
            drawnHeight: rect.height - borderY,
          }
        }),
      )
      expect(images.length, `${label} main images`).toBe(6)
      for (const image of images) {
        expect(image.complete, `${label} ${image.src} loaded`).toBe(true)
        expect(image.naturalWidth, `${label} ${image.src} natural width`).toBeGreaterThan(0)
        expect(image.naturalHeight, `${label} ${image.src} natural height`).toBeGreaterThan(0)
        expect(image.drawnWidth, `${label} ${image.src} drawn width`).toBeGreaterThan(0)
        expect(image.drawnHeight, `${label} ${image.src} drawn height`).toBeGreaterThan(0)
        const natural = image.naturalWidth / image.naturalHeight
        const drawn = image.drawnWidth / image.drawnHeight
        expect(
          Math.abs(drawn - natural) / natural,
          `${label} ${image.src} drawn ${drawn.toFixed(4)} vs file ${natural.toFixed(4)}`,
        ).toBeLessThan(0.005)
      }
      expectClean(tracker)
      await context.close()
    }
  }
})

const BLOG_POSTS = {
  en: [
    {
      slug: 'one-sqlite-wal-daemon-and-anchored-edits',
      path: '/blog/one-sqlite-wal-daemon-and-anchored-edits',
      title: 'You changed line 12 before your agent did',
      metaTitle: 'How does fcode reject stale line edits? | ftooling',
      related: ['local-first-rust-coding-agent-architecture', 'os-sandboxing-and-black-box-evals'],
      date: '2026-12-23',
      updated: '2026-12-30',
      needles: [
        'stale anchor 12#173e4451',
        'SHA-256',
        '/undo',
        'not a lock',
      ],
    },
    {
      slug: 'vertical-packs-and-fail-closed-domain-tools',
      path: '/blog/vertical-packs-and-fail-closed-domain-tools',
      title: 'The security add-on that says no',
      metaTitle: 'How does fsecurity keep a scan in scope? | ftooling',
      related: ['os-sandboxing-and-black-box-evals', 'one-sqlite-wal-daemon-and-anchored-edits'],
      date: '2026-12-23',
      updated: '2026-12-30',
      needles: [
        'scope.toml',
        'metadata_endpoint',
        'prefix_not_allowed',
        'Linux x86_64',
      ],
    },
    {
      slug: 'os-sandboxing-and-black-box-evals',
      path: '/blog/os-sandboxing-and-black-box-evals',
      title: "Your coding agent can't read your SSH keys",
      metaTitle: 'How does fcode keep agents away from SSH keys? | ftooling',
      related: ['vertical-packs-and-fail-closed-domain-tools', 'local-first-rust-coding-agent-architecture'],
      date: '2026-12-25',
      updated: '2026-12-30',
      needles: [
        'Landlock',
        'Seatbelt',
        'AppContainer',
        '126',
        'does not cut the network',
      ],
    },
    {
      slug: 'local-first-rust-coding-agent-architecture',
      path: '/blog/local-first-rust-coding-agent-architecture',
      title: 'Your coding agent lives on your computer',
      metaTitle: 'What is a local-first Rust coding agent? | ftooling',
      related: ['one-sqlite-wal-daemon-and-anchored-edits', 'vertical-packs-and-fail-closed-domain-tools'],
      date: '2026-12-25',
      updated: '2026-12-30',
      needles: [
        'SQLite',
        '/connect',
        'Local does not mean offline',
        'not signed yet',
      ],
    },
    {
      slug: 'kill-command-ended-my-session',
      path: '/blog/kill-command-ended-my-session',
      title: 'The kill command ended my session on Ubuntu',
      metaTitle: 'Why did the kill command end my session? | ftooling',
      related: ['local-first-rust-coding-agent-architecture', 'os-sandboxing-and-black-box-evals'],
      date: '2026-12-31',
      updated: '2026-12-31',
      needles: [
        'my whole session ended with it',
        'procps 4.0.4',
        'asks the kernel directly',
        '1.0.10 or newer',
        'PR #103',
      ],
    },
    {
      slug: 'nobody-read-the-output',
      path: '/blog/nobody-read-the-output',
      title: 'Why your PowerShell command never returns',
      metaTitle: 'Why does your PowerShell command never return? | ftooling',
      related: ['kill-command-ended-my-session', 'os-sandboxing-and-black-box-evals'],
      date: '2027-01-02',
      updated: '2027-01-02',
      needles: [
        'tap that somebody left open',
        'inherits every inheritable handle',
        'null input',
        'ships with the next version',
        'PR #134',
      ],
    },
  ],
  tr: [
    {
      slug: 'one-sqlite-wal-daemon-and-anchored-edits',
      path: '/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
      title: 'Ajandan önce 12. satırı sen değiştirdin',
      metaTitle: 'fcode eski satır düzenlemesini nasıl reddeder? | ftooling',
      related: ['local-first-rust-coding-agent-architecture', 'os-sandboxing-and-black-box-evals'],
      date: '2026-12-23',
      updated: '2026-12-30',
      needles: [
        'stale anchor 12#173e4451',
        'SHA-256',
        '/undo',
        'kilit de değil',
      ],
    },
    {
      slug: 'vertical-packs-and-fail-closed-domain-tools',
      path: '/tr/blog/vertical-packs-and-fail-closed-domain-tools',
      title: 'Güvenlik eklentisi hayır demeyi biliyor',
      metaTitle: 'fsecurity taramayı kapsamda nasıl tutar? | ftooling',
      related: ['os-sandboxing-and-black-box-evals', 'one-sqlite-wal-daemon-and-anchored-edits'],
      date: '2026-12-23',
      updated: '2026-12-30',
      needles: [
        'scope.toml',
        'metadata_endpoint',
        'prefix_not_allowed',
        'Linux x86_64',
      ],
    },
    {
      slug: 'os-sandboxing-and-black-box-evals',
      path: '/tr/blog/os-sandboxing-and-black-box-evals',
      title: 'Kodlama ajanın SSH anahtarını okuyamaz',
      metaTitle: 'fcode SSH anahtarlarını ajanlardan nasıl korur? | ftooling',
      related: ['vertical-packs-and-fail-closed-domain-tools', 'local-first-rust-coding-agent-architecture'],
      date: '2026-12-25',
      updated: '2026-12-30',
      needles: [
        'Landlock',
        'Seatbelt',
        'AppContainer',
        '126',
        'ağını kesmiyor',
      ],
    },
    {
      slug: 'local-first-rust-coding-agent-architecture',
      path: '/tr/blog/local-first-rust-coding-agent-architecture',
      title: 'Kodlama ajanın kendi bilgisayarında yaşar',
      metaTitle: 'Yerel öncelikli Rust kodlama ajanı nedir? | ftooling',
      related: ['one-sqlite-wal-daemon-and-anchored-edits', 'vertical-packs-and-fail-closed-domain-tools'],
      date: '2026-12-25',
      updated: '2026-12-30',
      needles: [
        'SQLite',
        '/connect',
        'internetsiz demek değil',
        'imzalı değil',
      ],
    },
    {
      slug: 'kill-command-ended-my-session',
      path: '/tr/blog/kill-command-ended-my-session',
      title: "kill komutu Ubuntu'da oturumumu bitirdi",
      metaTitle: 'kill komutu neden oturumumu bitirdi? | ftooling',
      related: ['local-first-rust-coding-agent-architecture', 'os-sandboxing-and-black-box-evals'],
      date: '2026-12-31',
      updated: '2026-12-31',
      needles: [
        'bütün oturumum onunla bitti',
        'procps 4.0.4',
        'doğrudan çekirdeğe soruyor',
        '1.0.10 ya da daha yeni',
        'PR #103',
      ],
    },
    {
      slug: 'nobody-read-the-output',
      path: '/tr/blog/nobody-read-the-output',
      title: 'PowerShell komutu neden hiç dönmüyor?',
      metaTitle: 'PowerShell komutu neden hiç dönmüyor? | ftooling',
      related: ['kill-command-ended-my-session', 'os-sandboxing-and-black-box-evals'],
      date: '2027-01-02',
      updated: '2027-01-02',
      needles: [
        'açık bıraktığı musluktur',
        'devralınabilir tüm tanıtıcılarını',
        'bir günlük dosyasına',
        'bir sonraki sürümle geliyor',
        'PR #134',
      ],
    },
  ],
}

const BLOG_COPY = {
  en: {
    index: '/blog/',
    rss: '/blog/rss.xml',
    rssTitle: 'ftooling engineering blog',
    rssLanguage: 'en-us',
    h1: 'How fcode works.',
    pageTitle: 'Engineering blog · ftooling tools',
    ogLocale: 'en_US',
    altLocale: 'tr_TR',
    ogImage: 'https://ftooling.dev/og-image-en.png',
    rssLabel: 'RSS feed',
  },
  tr: {
    index: '/tr/blog/',
    rss: '/tr/blog/rss.xml',
    rssTitle: 'ftooling mühendislik blogu',
    rssLanguage: 'tr-tr',
    h1: 'fcode nasıl çalışıyor?',
    pageTitle: 'Mühendislik blogu · ftooling araçları',
    ogLocale: 'tr_TR',
    altLocale: 'en_US',
    ogImage: 'https://ftooling.dev/og-image-tr.png',
    rssLabel: 'RSS akışı',
  },
}

function blogPreviewUrl(locale, slug) {
  return `https://ftooling.dev${locale === 'tr' ? '/tr' : ''}/blog/covers/${slug}-preview.png`
}
function blogCoverPath(locale, slug) {
  return `${locale === 'tr' ? '/tr' : ''}/blog/covers/${slug}.webp`
}
function blogCoverSmallPath(locale, slug) {
  return `${locale === 'tr' ? '/tr' : ''}/blog/covers/${slug}-640.webp`
}

test('blog index, posts, bilingual RSS feeds, hreflang, and article metadata are live and clean', async ({
  page,
  request,
  browser,
}) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await expect(page.locator('.site-nav a[href="/blog/"]')).toBeVisible()

  for (const locale of ['en', 'tr']) {
    const copy = BLOG_COPY[locale]
    const posts = BLOG_POSTS[locale]
    const isTr = locale === 'tr'
    const lang = isTr ? 'tr-TR' : 'en-US'
    await page.goto(`${ORIGIN}${copy.index}`, { waitUntil: 'networkidle' })
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('h1')).toContainText(copy.h1)
    await expect(page.locator('.blog-featured')).toHaveCount(1)
    await expect(page.locator('.blog-card')).toHaveCount(posts.length - 1)
    for (const post of posts) {
      expect(await page.locator(`.blog-index-page a[href="${post.path}"]`).count()).toBeGreaterThan(0)
    }
    const featuredHref = await page.locator('.blog-featured-title a').getAttribute('href')
    for (const post of posts) {
      const cover = page.locator(`img[src="${blogCoverPath(locale, post.slug)}"]`)
      expect(await cover.count(), `${locale} index missing cover for ${post.slug}`).toBeGreaterThan(0)
      await expect(cover.first()).toHaveAttribute(
        'srcset',
        `${blogCoverSmallPath(locale, post.slug)} 640w, ${blogCoverPath(locale, post.slug)} 1600w`,
      )
      await expect(cover.first()).toHaveAttribute(
        'sizes',
        post.path === featuredHref ? BLOG_FEATURED_SIZES : BLOG_CARD_SIZES,
      )
      await expect(cover.first()).toHaveAttribute('alt', '')
      const coverLink = page.locator(`.blog-cover-link[href="${post.path}"]`)
      await expect(coverLink).toHaveCount(1)
      await expect(coverLink).toHaveAttribute('aria-hidden', 'true')
      await expect(coverLink).toHaveAttribute('tabindex', '-1')
      const titleLink = page.locator(
        `.blog-featured-title a[href="${post.path}"], .blog-card-title a[href="${post.path}"]`,
      )
      await expect(titleLink).toHaveCount(1)
      await expect(titleLink).toBeVisible()
      await expect(titleLink).toHaveText(post.title)
      await expect(titleLink).not.toHaveAttribute('aria-hidden', 'true')
      await expect(titleLink).not.toHaveAttribute('tabindex', '-1')
    }
    await expect(page.locator('.rss-link')).toHaveAttribute('href', copy.rss)
    await expect(page.locator('.rss-link')).toContainText(copy.rssLabel)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page).toHaveTitle(copy.pageTitle)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://ftooling.dev${copy.index}`,
    )
    for (const [hreflang, href] of [
      ['en', 'https://ftooling.dev/blog/'],
      ['tr', 'https://ftooling.dev/tr/blog/'],
      ['x-default', 'https://ftooling.dev/blog/'],
    ]) {
      await expect(page.locator(`link[rel="alternate"][hreflang="${hreflang}"]`)).toHaveAttribute(
        'href',
        href,
      )
    }
    await expect(page.locator('link[type="application/rss+xml"]')).toHaveAttribute(
      'href',
      `https://ftooling.dev${copy.rss}`,
    )
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website')
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', copy.pageTitle)
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', copy.ogLocale)
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute(
      'content',
      copy.altLocale,
    )
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', copy.ogImage)
    const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
    const blog = ld['@graph'].find((node) => node['@type'] === 'Blog')
    expect(blog?.inLanguage).toBe(lang)
    expect(blog?.url).toBe(`https://ftooling.dev${copy.index}`)
    expect(blog?.blogPost).toHaveLength(posts.length)
    for (const ref of blog.blogPost) {
      expect(ref.inLanguage).toBe(lang)
      expect(Array.isArray(ref.image)).toBe(true)
      expect(ref.image).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            '@type': 'ImageObject',
            url: expect.stringMatching(
              /^https:\/\/ftooling\.dev\/(tr\/)?blog\/covers\/.+-preview\.png$/,
            ),
            width: 1200,
            height: 630,
          }),
          expect.objectContaining({
            '@type': 'ImageObject',
            url: expect.stringMatching(/^https:\/\/ftooling\.dev\/(tr\/)?blog\/covers\/.+\.webp$/),
            width: 1600,
            height: 900,
          }),
        ]),
      )
      expect(ref.keywords).toBeTruthy()
      expect(ref.author?.url).toBe('https://github.com/furkankoykiran')
      expect(ref.mainEntityOfPage).toBe(ref.url)
    }
    const indexBreadcrumb = ld['@graph'].find((node) => node['@type'] === 'BreadcrumbList')
    expect(indexBreadcrumb?.itemListElement).toHaveLength(2)
    await expectNoOverflow(page, `${locale} blog index`)
    expect(
      await contrastFor(page, [
        '.blog-featured-dek',
        '.blog-card-dek',
        '.blog-featured-meta time',
        '.blog-card-meta time',
        '.blog-hero .section-lead',
        '.footer-tagline',
      ]),
    ).toEqual([])
    await page.locator('.theme-toggle').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      'rgb(244, 245, 247)',
    )
    await page.locator('.theme-toggle').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    for (const post of posts) {
      const response = await request.get(`${ORIGIN}${post.path}`)
      expect(response.status(), post.path).toBe(200)
      await page.goto(`${ORIGIN}${post.path}`, { waitUntil: 'networkidle' })
      await expect(page.locator('h1')).toHaveCount(1)
      await expect(page.locator('.post-title')).toHaveText(post.title)
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `https://ftooling.dev${post.path}`,
      )
      const enPath = `/blog/${post.slug}`
      const trPath = `/tr/blog/${post.slug}`
      for (const [hreflang, href] of [
        ['en', `https://ftooling.dev${enPath}`],
        ['tr', `https://ftooling.dev${trPath}`],
        ['x-default', `https://ftooling.dev${enPath}`],
      ]) {
        await expect(page.locator(`link[rel="alternate"][hreflang="${hreflang}"]`)).toHaveAttribute(
          'href',
          href,
        )
      }
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article')
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
        'content',
        post.metaTitle,
      )
      await expect(page).toHaveTitle(post.metaTitle)
      const markdownHref = `https://ftooling.dev${post.path}.md`
      await expect(page.locator('link[rel="alternate"][type="text/markdown"]')).toHaveAttribute(
        'href',
        markdownHref,
      )
      const markdownResponse = await request.get(`${ORIGIN}${post.path}.md`)
      expect(markdownResponse.status(), `${post.path}.md`).toBe(200)
      const sourceMarkdown = fs.readFileSync(path.join(ROOT, `${post.path}.md`))
      expect(
        Buffer.compare(await markdownResponse.body(), sourceMarkdown),
        `${post.path}.md must match its source file`,
      ).toBe(0)
      await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', copy.ogLocale)
      await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute(
        'content',
        copy.altLocale,
      )
      await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute(
        'content',
        `${post.date}T00:00:00Z`,
      )
      if (post.updated) {
        await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute(
          'content',
          `${post.updated}T00:00:00Z`,
        )
      }
      const preview = blogPreviewUrl(locale, post.slug)
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', preview)
      await expect(page.locator('meta[property="og:image:secure_url"]')).toHaveAttribute('content', preview)
      await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', /.+/)
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', preview)
      await expect(page.locator('meta[name="twitter:image:alt"]')).toHaveAttribute('content', /.+/)
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
        'content',
        'summary_large_image',
      )
      const coverPath = blogCoverPath(locale, post.slug)
      const coverSmallPath = blogCoverSmallPath(locale, post.slug)
      const coverImg = page.locator(`.post-cover img[src="${coverPath}"]`)
      await expect(coverImg).toHaveCount(1)
      await expect(coverImg).toHaveAttribute('width', '1600')
      await expect(coverImg).toHaveAttribute('height', '900')
      await expect(coverImg).toHaveAttribute(
        'srcset',
        `${coverSmallPath} 640w, ${coverPath} 1600w`,
      )
      await expect(coverImg).toHaveAttribute('sizes', BLOG_POST_COVER_SIZES)
      await expect(coverImg).toHaveAttribute('alt', blogCoverAlt(locale, post.slug))
      const coverResponse = await request.get(`${ORIGIN}${coverPath}`)
      expect(coverResponse.status(), coverPath).toBe(200)
      expect(coverResponse.headers()['content-type']).toContain('image/webp')
      expect(webpDims(await coverResponse.body()), coverPath).toEqual([1600, 900])
      const coverSmallResponse = await request.get(`${ORIGIN}${coverSmallPath}`)
      expect(coverSmallResponse.status(), coverSmallPath).toBe(200)
      expect(coverSmallResponse.headers()['content-type']).toContain('image/webp')
      expect(webpDims(await coverSmallResponse.body()), coverSmallPath).toEqual([640, 360])
      const previewPath = new URL(preview).pathname
      const previewResponse = await request.get(`${ORIGIN}${previewPath}`)
      expect(previewResponse.status(), previewPath).toBe(200)
      expect(previewResponse.headers()['content-type']).toContain('image/png')
      expect(pngDims(await previewResponse.body()), previewPath).toEqual([1200, 630])
      const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
      const posting = ld['@graph'].find((node) => node['@type'] === 'BlogPosting')
      expect(posting?.headline).toBe(post.title)
      expect(posting?.datePublished).toBe(post.date)
      expect(posting?.dateModified).toBe(post.updated ?? post.date)
      expect(posting?.url).toBe(`https://ftooling.dev${post.path}`)
      expect(posting?.mainEntityOfPage).toBe(`https://ftooling.dev${post.path}`)
      expect(posting?.inLanguage).toBe(lang)
      expect(Array.isArray(posting?.image)).toBe(true)
      expect(posting?.image).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            '@type': 'ImageObject',
            url: preview,
            width: 1200,
            height: 630,
          }),
          expect.objectContaining({
            '@type': 'ImageObject',
            url: `https://ftooling.dev${coverPath}`,
            width: 1600,
            height: 900,
          }),
        ]),
      )
      expect(posting?.keywords).toBeTruthy()
      expect(posting?.isPartOf?.['@id']).toBe(`https://ftooling.dev${copy.index}#blog`)
      expect(posting?.author?.name).toBe('Furkan Köykıran')
      expect(posting?.author?.url).toBe('https://github.com/furkankoykiran')
      expect(posting?.publisher?.name).toBe('ftooling')
      expect(posting?.publisher?.url).toBe('https://ftooling.dev')
      const breadcrumb = ld['@graph'].find((node) => node['@type'] === 'BreadcrumbList')
      expect(breadcrumb?.itemListElement).toHaveLength(3)
      await expect(page.locator('.post-progress')).toBeVisible()
      await expect(page.locator('.post-toc')).toHaveCount(1)
      await expect(page.locator('details.post-toc-mobile')).toHaveCount(1)
      await expect(page.locator('.post-cta')).toBeVisible()
      await expect(page.locator('.post-cta-command code')).toContainText('install.sh')
      await expect(page.locator('.post-nav')).toBeVisible()
      await expect(page.locator('.post-related')).toBeVisible()
      const relatedHrefs = await page
        .locator('.post-related-link')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')))
      expect(relatedHrefs).toEqual(post.related.map((slug) => `${copy.index}${slug}`))
      for (const href of relatedHrefs) {
        await expect(
          page.locator(`.post-related-link[href="${href}"]`),
          `${post.slug} related ${href}`,
        ).toHaveCount(1)
        await expect(
          page.locator(`.post-body a[href="${href}"]`),
          `${post.slug} body repeats ${href}`,
        ).toHaveCount(0)
      }
      await expect(page.locator('.post-diagram svg')).toHaveCount(1)
      await expect(page.locator('.post-tldr, .post-warstory, .post-compare')).toHaveCount(0)
      await page.waitForFunction(() => document.querySelectorAll('.post-toc .post-toc-link').length > 2)
      expect(await page.locator('.post-toc .post-toc-link').count()).toBeGreaterThan(2)
      await page.evaluate(() => {
        document.documentElement.style.scrollBehavior = 'auto'
        window.scrollTo(0, document.documentElement.scrollHeight)
      })
      await page.waitForFunction(() => {
        const progress = document.querySelector('.post-progress')
        return Number(progress?.getAttribute('aria-valuenow') ?? 0) > 50
      })
      expect(await page.locator('.post-body div[class*="language-"]').count()).toBeGreaterThan(0)
      const text = await page.locator('.post-body').innerText()
      for (const needle of post.needles) expect(text, `${post.slug} missing ${needle}`).toContain(needle)
      expect(text).not.toContain('\u2014')
      const fcodeLinks = page.locator('.post-body a[href^="https://ftooling.dev/fcode"]')
      const fcodeCount = await fcodeLinks.count()
      expect(fcodeCount).toBeGreaterThan(0)
      for (let index = 0; index < fcodeCount; index += 1) {
        const href = await fcodeLinks.nth(index).getAttribute('href')
        if (isTr) expect(href.startsWith('https://ftooling.dev/fcode/tr/')).toBe(true)
        else expect(href.includes('/fcode/tr/')).toBe(false)
        await expect(fcodeLinks.nth(index)).toHaveAttribute('target', '_self')
      }
      await expect(page.locator('.post-foot a').first()).toHaveAttribute('href', copy.index)
      const counter = isTr ? enPath : trPath
      await expect(page.locator(`.header-controls .lang-switch a[href="${counter}"]`)).toHaveCount(1)
      await expectNoOverflow(page, `post ${post.slug} ${locale}`)
      expect(
        await contrastFor(page, [
          '.post-dek',
          '.post-meta span',
          '.post-body p',
          '.post-body h2',
          '.post-body a',
        ]),
      ).toEqual([])
    }

    const rss = await request.get(`${ORIGIN}${copy.rss}`)
    expect(rss.status()).toBe(200)
    expect(rss.headers()['content-type']).toContain('xml')
    const rssBody = await rss.text()
    for (const needle of [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0"',
      `<title>${copy.rssTitle}</title>`,
      `<link>https://ftooling.dev${copy.index}</link>`,
      `href="https://ftooling.dev${copy.rss}"`,
      `<language>${copy.rssLanguage}</language>`,
    ]) {
      expect(rssBody, `${copy.rss} missing ${needle}`).toContain(needle)
    }
    for (const post of posts) {
      const url = `https://ftooling.dev${post.path}`
      expect(rssBody).toContain(`<link>${url}</link>`)
      expect(rssBody).toContain(`<guid isPermaLink="true">${url}</guid>`)
      expect(rssBody).toContain(`<title>${post.title.replaceAll('&', '&amp;').replaceAll("'", '&apos;')}</title>`)
      expect(rssBody).toContain(blogPreviewUrl(locale, post.slug))
    }
    expect(rssBody).not.toContain('\u2014')
  }

  const sitemap = await (await request.get(`${ORIGIN}/sitemap.xml`)).text()
  for (const loc of [
    'https://ftooling.dev/blog/',
    'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
    'https://ftooling.dev/blog/os-sandboxing-and-black-box-evals',
    'https://ftooling.dev/blog/local-first-rust-coding-agent-architecture',
    'https://ftooling.dev/blog/nobody-read-the-output',
    'https://ftooling.dev/blog/kill-command-ended-my-session',
    'https://ftooling.dev/tr/blog/',
    'https://ftooling.dev/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/tr/blog/vertical-packs-and-fail-closed-domain-tools',
    'https://ftooling.dev/tr/blog/os-sandboxing-and-black-box-evals',
    'https://ftooling.dev/tr/blog/local-first-rust-coding-agent-architecture',
    'https://ftooling.dev/tr/blog/nobody-read-the-output',
    'https://ftooling.dev/tr/blog/kill-command-ended-my-session',
  ]) {
    expect(sitemap).toContain(`<loc>${loc}</loc>`)
  }
  const sitemapBlocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1])
  for (const block of sitemapBlocks) {
    expect(block).toContain('xhtml:link rel="alternate" hreflang="en"')
    expect(block).toContain('xhtml:link rel="alternate" hreflang="tr"')
    expect(block).toContain('xhtml:link rel="alternate" hreflang="x-default"')
  }

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mobilePage = await mobileContext.newPage()
  for (const pathname of [
    '/blog/',
    '/blog/one-sqlite-wal-daemon-and-anchored-edits',
    '/blog/os-sandboxing-and-black-box-evals',
    '/blog/kill-command-ended-my-session',
    '/blog/nobody-read-the-output',
    '/tr/blog/',
    '/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
    '/tr/blog/local-first-rust-coding-agent-architecture',
    '/tr/blog/kill-command-ended-my-session',
    '/tr/blog/nobody-read-the-output',
  ]) {
    await mobilePage.goto(`${ORIGIN}${pathname}`, { waitUntil: 'networkidle' })
    await expect(mobilePage.locator('h1')).toHaveCount(1)
    await expectNoOverflow(mobilePage, `mobile blog ${pathname}`)
  }
  await mobilePage.goto(`${ORIGIN}/tr/blog/`, { waitUntil: 'networkidle' })
  await mobilePage.locator('.menu-toggle').click()
  await expect(mobilePage.locator('#mobile-menu')).toBeVisible()
  await expectNoOverflow(mobilePage, 'mobile TR blog menu')
  await mobileContext.close()
  expectClean(tracker)
})

test('blog index card serves the 640px cover at a 1440px viewport', async ({ page }) => {
  const tracker = trackPage(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${ORIGIN}/blog/`, { waitUntil: 'networkidle' })
  const card = page.locator('.blog-card').first()
  const slug = await card.getAttribute('data-post')
  const image = card.locator('.blog-card-cover img')
  await image.scrollIntoViewIfNeeded()
  await expect
    .poll(async () => image.evaluate((el) => (el.complete ? el.currentSrc : '')))
    .toBe(`${ORIGIN}/blog/covers/${slug}-640.webp`)
  const renderedWidth = await image.evaluate((el) => el.getBoundingClientRect().width)
  expect(renderedWidth).toBeGreaterThan(400)
  expect(renderedWidth).toBeLessThanOrEqual(640)
  await expect(card.locator('.blog-card-cover')).toHaveAttribute('aria-hidden', 'true')
  await expect(card.locator('.blog-card-cover')).toHaveAttribute('tabindex', '-1')
  await expect(card.locator('.blog-card-cover img')).toHaveAttribute('alt', '')
  await expect(card.locator('.blog-card-title a')).toBeVisible()
  expectClean(tracker)
})

test('clicking a blog cover opens its post', async ({ page }) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/blog/`, { waitUntil: 'networkidle' })
  const card = page.locator('.blog-card').first()
  const href = await card.locator('.blog-card-title a').getAttribute('href')
  expect(href).toMatch(/^\/blog\/[a-z0-9-]+$/)
  await card.locator('.blog-card-cover').click()
  await expect(page).toHaveURL(`${ORIGIN}${href}`)
  await expect(page.locator('.post-title')).toBeVisible()
  await expect(page.locator('.post-cover')).toBeVisible()
  await page.goto(`${ORIGIN}/tr/blog/`, { waitUntil: 'networkidle' })
  const featured = page.locator('.blog-featured')
  const featuredHref = await featured.locator('.blog-featured-title a').getAttribute('href')
  expect(featuredHref).toMatch(/^\/tr\/blog\/[a-z0-9-]+$/)
  await featured.locator('.blog-featured-cover').click()
  await expect(page).toHaveURL(`${ORIGIN}${featuredHref}`)
  await expect(page.locator('.post-title')).toBeVisible()
  expectClean(tracker)
})

test('blog EN/TR switcher preserves the page, syncs ftooling-locale, and never redirects explicit URLs', async ({
  page,
}) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/blog/`, { waitUntil: 'networkidle' })
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('en')
  await page.locator('.header-controls .lang-switch a[href="/tr/blog/"]').click()
  await page.waitForURL(`${ORIGIN}/tr/blog/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr-TR')
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('tr')

  await page.goto(`${ORIGIN}/tr/blog/one-sqlite-wal-daemon-and-anchored-edits`, {
    waitUntil: 'networkidle',
  })
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('tr')
  const enPost = page.locator(
    '.header-controls .lang-switch a[href="/blog/one-sqlite-wal-daemon-and-anchored-edits"]',
  )
  await expect(enPost).toHaveCount(1)
  await enPost.click()
  await page.waitForURL(`${ORIGIN}/blog/one-sqlite-wal-daemon-and-anchored-edits`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('en')

  await page.goto(`${ORIGIN}/tr/blog/`, { waitUntil: 'networkidle' })
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('tr')
  await page.goto(`${ORIGIN}/blog/`, { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(`${ORIGIN}/blog/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('en')

  await page.goto(`${ORIGIN}/tr/`, { waitUntil: 'networkidle' })
  expect(await page.evaluate(() => localStorage.getItem('ftooling-locale'))).toBe('tr')
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await page.waitForURL(`${ORIGIN}/tr/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr-TR')
  expectClean(tracker)
})

test('hero install and primary button fit narrow phones in EN and TR', async ({ page }) => {
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 })
    for (const pathname of ['/', '/tr/']) {
      await page.goto(`${ORIGIN}${pathname}`, { waitUntil: 'networkidle' })
      const at = `${pathname} at ${width}px`
      const button = page.locator('.hero-actions .btn-primary')
      await expect(button).toHaveCount(1)
      const metrics = await button.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return {
          height: rect.height,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          paddingLeft: Number.parseFloat(style.paddingLeft),
          paddingRight: Number.parseFloat(style.paddingRight),
          fontSize: Number.parseFloat(style.fontSize),
          letterSpacingPx: Number.parseFloat(style.letterSpacing),
        }
      })
      expect(metrics.height, `${at}: button height >= 44`).toBeGreaterThanOrEqual(44)
      expect(metrics.scrollWidth, `${at}: label is not clipped`).toBeLessThanOrEqual(metrics.clientWidth)
      expect(metrics.paddingLeft, `${at}: left padding`).toBeGreaterThanOrEqual(10)
      expect(metrics.paddingRight, `${at}: right padding`).toBeGreaterThanOrEqual(10)
      expect(metrics.fontSize, `${at}: font size`).toBeGreaterThanOrEqual(width >= 390 ? 15 : 14)
      expect(metrics.letterSpacingPx, `${at}: letter spacing`).toBeGreaterThanOrEqual(
        -0.01 * metrics.fontSize - 0.01,
      )
      await expectNoOverflow(page, at)
      expect(await brokenImages(page), `${at}: broken images`).toEqual([])
    }
  }
})
