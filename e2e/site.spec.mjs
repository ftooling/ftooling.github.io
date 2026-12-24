// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Real-browser Playwright E2E for the built ftooling.dev portal site.
// Covers live release rendering, wordmark interaction, themes, locales,
// copy buttons, mobile menu, layout matrix, accessibility, links, and anti-slop.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from 'playwright/test'

const ORIGIN = 'http://127.0.0.1:4175'
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const release = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'generated', 'release.json'), 'utf8'),
)
const distRelease = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'dist', 'release.json'), 'utf8'),
)
const indexNowKeyFile = fs
  .readdirSync(path.join(ROOT, 'public'))
  .find((name) => /^[a-f0-9]{32}\.txt$/.test(name))
if (!indexNowKeyFile) throw new Error('missing IndexNow key file in public/')
const pngDims = (buffer) => [buffer.readUInt32BE(16), buffer.readUInt32BE(20)]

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
  'hover’da ' + 'yaramaz',
  "hover'da " + 'yaramaz',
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
      '.hero-copy',
      '.showcase',
      '.showcase-panel',
      '.showcase-term-body',
      '.showcase-shot-grid',
      '.ledger',
      '.faq-ledger',
      '.docket-featured',
      '.vertical-grid',
      '.product-card',
      '.stats',
      '.install',
      '.family-grid',
      '.site-footer .container',
      '.mobile-nav',
      '.blog-row',
      '.post-body',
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
  await page.waitForFunction(() => [...document.images].every((image) => image.complete))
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
    '.hero-lead',
    '.section-lead',
    '.kicker',
    '.site-nav a',
    '.text-link',
    '.btn-primary',
    '.btn-ghost',
    '.ledger-body',
    '.ledger-num',
    '.faq-q',
    '.faq-a',
    '.docket-role',
    '.docket-blurb',
    '.docket-platforms',
    '.status-shipped',
    '.docket-release-date',
    '.docket-foot',
    '.highlight-list li',
    '.cap-list li',
    '.boundary-note',
    '.product-version',
    '.stat-label',
    '.stat-note',
    '.install-head p',
    '.install-cmd',
    '.copy-btn',
    '.family-role',
    '.family-accent .mono-label',
    '.footer-tagline',
    '.footer-col a',
    '.footer-bottom span',
    '.showcase-tab',
    '.showcase-action',
    '.showcase-status',
    '.showcase-summary',
    '.showcase-cmd',
    '.showcase-step .term-out',
    '.showcase-note',
    '.showcase-term-foot',
    '.showcase-source',
    '.showcase-shot figcaption',
    '.showcase-links .text-link',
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

test('live fcode release renders everywhere and the stale version is gone', async ({ page, request }) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  expect(release.tag).toMatch(/^v\d+\.\d+\.\d+/)
  expect(release.tag).not.toBe(OLD_VERSION)
  expect(distRelease.tag).toBe(release.tag)
  expect(distRelease.htmlUrl).toBe(release.htmlUrl)

  const audit = await page.evaluate(() => ({
    tags: [...document.querySelectorAll('.release-tag')].map((el) => el.textContent.trim()),
    links: [...document.querySelectorAll('a[href*="github.com/ftooling/fcode/releases/tag/"]')].map((a) =>
      a.getAttribute('href'),
    ),
    html: document.documentElement.innerHTML,
    body: document.body.innerText,
  }))
  expect(audit.tags.length).toBeGreaterThanOrEqual(4)
  for (const tag of audit.tags) expect(tag).toBe(release.tag)
  expect(audit.body).not.toContain(OLD_VERSION)
  expect(audit.html).not.toContain(OLD_VERSION)
  expect(audit.links.length).toBeGreaterThanOrEqual(3)
  for (const href of audit.links) expect(href).toBe(release.htmlUrl)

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
  const trTags = await page.locator('.release-tag').allTextContents()
  expect(trTags.length).toBeGreaterThanOrEqual(4)
  for (const tag of trTags) expect(tag.trim()).toBe(release.tag)
  expect(await page.locator('body').innerText()).not.toContain(OLD_VERSION)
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

  const pairs = [
    ['.docket-featured .brand-wordmark', 'fcode', 'f*ckcode', 'https://ftooling.dev/fcode/'],
    ['.product-card[data-product="fsecurity"] .brand-wordmark', 'fsecurity', 'f*cksecurity', 'https://github.com/ftooling/fsecurity'],
    ['.product-card[data-product="fmath"] .brand-wordmark', 'fmath', 'f*ckmath', 'https://github.com/ftooling/fmath'],
    ['.product-card[data-product="vertical-template"] .brand-wordmark', 'vertical-template', 'vertical-template', 'https://github.com/ftooling/vertical-template'],
    ['.product-card[data-product="freverse"] .brand-wordmark', 'freverse', 'f*ckreverse', 'https://github.com/ftooling/freverse'],
  ]
  for (const [selector, formal, playful, href] of pairs) {
    const item = page.locator(selector).first()
    await expect(item.locator('.wordmark-formal')).toHaveText(formal)
    await expect(item.locator('.wordmark-playful')).toHaveText(playful)
    expect(await item.evaluate((el) => el.tagName)).toBe('A')
    await expect(item).toHaveAttribute('href', href)
  }
  const familyLinks = page.locator('.family-tile .brand-wordmark')
  await expect(familyLinks.nth(0)).toHaveAttribute('href', '/')
  await expect(familyLinks.nth(1)).toHaveAttribute('href', 'https://ftooling.dev/fcode/')
  await expect(familyLinks.nth(1)).toHaveAttribute('target', '_self')
  await expect(familyLinks.nth(2)).toHaveAttribute('href', 'https://github.com/ftooling/fsecurity')
  await expect(familyLinks.nth(3)).toHaveAttribute('href', 'https://github.com/ftooling/fmath')
  await expect(familyLinks.nth(4)).toHaveAttribute('href', 'https://github.com/ftooling/vertical-template')
  await expect(familyLinks.nth(5)).toHaveAttribute('href', 'https://github.com/ftooling/freverse')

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

  await page.goto(`${ORIGIN}/#brand`, { waitUntil: 'networkidle' })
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

  await page.goto(`${ORIGIN}/tr/#brand`, { waitUntil: 'networkidle' })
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
  await expect(page).toHaveTitle('ftooling · local-first Rust agent tools')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://ftooling.dev/')
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://ftooling.dev/og-image-en.png',
  )
  await expect(page.locator('.lang-switch a[href="/"]')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('h1')).toContainText('Autonomous agent tools')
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
  expect(await page.evaluate(() => localStorage.getItem('ft-locale'))).toBeNull()

  await page.locator('.lang-switch a[href="/tr/"]').click()
  await page.waitForURL(`${ORIGIN}/tr/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr-TR')
  await expect(page).toHaveTitle('ftooling · yerel Rust ajan araçları')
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
  await expect(page.locator('h1')).toContainText('otonom ajan araçları')
  await expect(page.locator('body')).toContainText('Ürünler')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /fcode, fsecurity, fmath, freverse ve vertical-template\./,
  )
  expect(await page.evaluate(() => localStorage.getItem('ft-locale'))).toBe('tr')

  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await page.waitForURL(`${ORIGIN}/tr/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr-TR')

  await page.locator('.lang-switch a[href="/"]').click()
  await page.waitForURL(`${ORIGIN}/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  expect(await page.evaluate(() => localStorage.getItem('ft-locale'))).toBe('en')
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
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  const buttons = page.locator('.copy-btn')
  await expect(buttons).toHaveCount(3)
  const rows = (await page.locator('.install-row').allInnerTexts()).join('\n')
  expect(rows).toContain(
    'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
  )
  expect(rows).toContain('irm https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.ps1 | iex')
  expect(rows).toContain('brew install ftooling/tap/fcode')

  await buttons.nth(0).click()
  await expect(buttons.nth(0)).toHaveClass(/is-copied/)
  await expect(buttons.nth(0)).toContainText('Copied')
  await expect(page.locator('.install [role="status"]')).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
  )

  await page.goto(`${ORIGIN}/tr/`, { waitUntil: 'networkidle' })
  const trButtons = page.locator('.copy-btn')
  await trButtons.nth(2).click()
  await expect(trButtons.nth(2)).toContainText('Kopyalandı')
  await expect(page.locator('.install [role="status"]')).toHaveText('Kopyalandı')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'brew install ftooling/tap/fcode',
  )
  expectClean(tracker)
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
  await expect(page.locator('#mobile-menu a')).toHaveCount(8)
  await expect(page.locator('#mobile-menu a[href="/blog/"]')).toBeVisible()
  await expectNoOverflow(page, 'mobile menu open')
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden')

  await page.keyboard.press('Escape')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#mobile-menu')).toBeHidden()

  await toggle.click()
  await page.locator('#mobile-menu a[href="#verticals"]').click()
  await expect(page.locator('#mobile-menu')).toBeHidden()
  await expect(page).toHaveURL(/#verticals$/)
  await expectNoOverflow(page, 'mobile after anchor')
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
              localStorage.setItem('ft-locale', nextLocale)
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
        for (const id of ['main-content', 'substrate', 'verticals', 'principles', 'evidence', 'brand', 'faq']) {
          await expect(page.locator(`#${id}`), `${label} #${id}`).toBeVisible()
        }
        await expectNoOverflow(page, label)
        expect(await brokenImages(page), `${label} broken images`).toEqual([])

        const marks = await markAudit(page)
        expect(marks.length, `${label} mark count`).toBeGreaterThanOrEqual(8)
        for (const mark of marks) {
          expect(mark.square, `${label} ${mark.size} ${mark.src}`).toBe(true)
          expect(mark.visibleCount, `${label} ${mark.src}`).toBe(1)
          expect(mark.naturalSquare, `${label} ${mark.src}`).toBe(true)
        }

        const fontInfo = await page.evaluate(() => ({
          status: document.fonts.status,
          h1Family: getComputedStyle(document.querySelector('h1')).fontFamily,
          monoFamily: getComputedStyle(document.querySelector('.kicker')).fontFamily,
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
            localStorage.setItem('ft-locale', nextLocale)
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
    { path: '/', label: 'Explore fcode' },
    { path: '/tr/', label: 'fcode’u incele' },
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
    await expect(cta).toHaveAttribute('href', 'https://ftooling.dev/fcode/')
    await expect(cta).toHaveAttribute('target', '_self')
    await page.evaluate(() => {
      window.__ftPortalMarker = 'same-document'
    })
    await Promise.all([page.waitForURL('https://ftooling.dev/fcode/'), cta.click()])
    await page.waitForLoadState('load')
    expect(context.pages(), 'CTA stays in the same tab').toHaveLength(1)
    expect(documentRequests, 'full document request to /fcode/').toBe(1)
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
  for (const pathname of ['/', '/tr/']) {
    const response = await request.get(`${ORIGIN}${pathname}`)
    expect(response.status(), `${pathname} status`).toBe(200)
    const html = await response.text()
    expect(html).not.toContain(OLD_VERSION)
    expect(html).toContain('https://ftooling.dev/fcode/')
    expect(html).toContain('https://ftooling.dev/fcode/benchmarks')
    expect(html).toContain('https://ftooling.dev/fcode/standards')

    const internal = new Set()
    const assets = new Set()
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const value = match[1].replaceAll('&amp;', '&')
      if (!value || value.startsWith('#') || value.startsWith('mailto:') || value.startsWith('data:')) {
        continue
      }
      expect(value.startsWith('http://'), `insecure link ${value}`).toBe(false)
      if (value.startsWith('https://')) {
        if (value.startsWith('https://ftooling.dev/fcode')) {
          expect(value, `fcode link on ${pathname}`).toMatch(
            /^https:\/\/ftooling\.dev\/fcode(\/|#|$)/,
          )
        }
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
        'User-agent: Claude-SearchBot',
        'User-agent: Applebot',
        'User-agent: Yandex',
        'Sitemap: https://ftooling.dev/sitemap.xml',
        'Sitemap: https://ftooling.dev/fcode/sitemap.xml',
      ],
    ],
    [
      'sitemap.xml',
      [
        '<loc>https://ftooling.dev/</loc>',
        '<loc>https://ftooling.dev/tr/</loc>',
        '<lastmod>',
        'hreflang="tr-TR"',
        'hreflang="en-US"',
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
        'https://ftooling.dev/llms-full.txt',
        'https://ftooling.dev/blog/',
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
    if (file === 'sitemap.xml') {
      const locs = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
      expect(locs.sort()).toEqual([
        'https://ftooling.dev/',
        'https://ftooling.dev/blog/',
        'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
        'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
        'https://ftooling.dev/tr/',
      ])
      expect(body).not.toContain('README')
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
  const og = await request.get(`${ORIGIN}/og-image.png`)
  expect(og.status()).toBe(200)
  expect(og.headers()['content-type']).toContain('image/png')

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
    expect(link.target, `fcode link ${link.href} must set target to bypass the SPA router`).toBeTruthy()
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
      title: 'ftooling · local-first Rust agent tools',
      descriptionNeedle: 'fcode, fsecurity, fmath, freverse, and vertical-template.',
      altNeedle: 'Autonomous agent tools for the hard verticals.',
    },
    {
      path: '/tr/',
      image: 'https://ftooling.dev/og-image-tr.png',
      locale: 'tr_TR',
      alternate: 'en_US',
      title: 'ftooling · yerel Rust ajan araçları',
      descriptionNeedle: 'fcode, fsecurity, fmath, freverse ve vertical-template.',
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

  const alias = await request.get(`${ORIGIN}/og-image.png`)
  const en = await request.get(`${ORIGIN}/og-image-en.png`)
  const tr = await request.get(`${ORIGIN}/og-image-tr.png`)
  const [aliasBuf, enBuf, trBuf] = await Promise.all([alias.body(), en.body(), tr.body()])
  expect(Buffer.compare(aliasBuf, enBuf)).toBe(0)
  expect(Buffer.compare(enBuf, trBuf)).not.toBe(0)
  for (const buffer of [aliasBuf, enBuf, trBuf]) expect(pngDims(buffer)).toEqual([1200, 630])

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

test('JSON-LD graph matches the live release, locale, and visible FAQ parity', async ({ page }) => {
  const tracker = trackPage(page)
  const locales = [
    { path: '/', lang: 'en-US', faqKicker: '06 / FAQ' },
    { path: '/tr/', lang: 'tr-TR', faqKicker: '06 / SSS' },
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
    const faq = byType('FAQPage')
    expect(org).toBeTruthy()
    expect(website).toBeTruthy()
    expect(app).toBeTruthy()
    expect(faq).toBeTruthy()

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

    expect(faq.inLanguage).toBe(item.lang)
    const rows = await page.locator('.faq-row').evaluateAll((items) =>
      items.map((row) => ({
        q: row.querySelector('.faq-q')?.textContent?.trim() || '',
        a: row.querySelector('.faq-a')?.textContent?.trim() || '',
      })),
    )
    expect(rows).toHaveLength(5)
    expect(faq.mainEntity).toHaveLength(rows.length)
    for (let index = 0; index < rows.length; index += 1) {
      const question = faq.mainEntity[index]
      expect(question['@type']).toBe('Question')
      expect(rows[index].q).toBe(question.name)
      expect(rows[index].a).toBe(question.acceptedAnswer.text)
    }
    const faqText = (await page.locator('#faq').innerText()).toLowerCase()
    for (const question of faq.mainEntity) {
      expect(faqText).toContain(question.name.toLowerCase())
      expect(faqText).toContain(question.acceptedAnswer.text.toLowerCase())
    }
    await expect(page.locator('#faq')).toBeVisible()
    expect((await page.locator('#faq .kicker').innerText()).trim()).toBe(item.faqKicker)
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

test('interactive product showcase switches tabs, copies commands, replays steps, and honors reduced motion', async ({
  page,
  context,
  browser,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  const showcase = page.locator('[data-showcase]')
  await expect(showcase).toBeVisible()
  await expect(showcase).toHaveAttribute('data-product', 'fcode')
  const tabs = page.locator('[data-showcase-tab]')
  await expect(tabs).toHaveCount(4)
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'false')
  await expect(page.locator('[data-showcase-panel="fcode"]')).toBeVisible()
  await expect(page.locator('[data-showcase-panel="fcode"]')).toContainText(`fcode ${release.version}`)
  await expect(page.locator('[data-showcase-panel="fcode"] .showcase-shot')).toHaveCount(3)
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-showcase-panel="fcode"] img')].every(
      (image) => image.complete && image.naturalWidth > 0,
    ),
  )

  await tabs.nth(1).click()
  await expect(showcase).toHaveAttribute('data-product', 'fsecurity')
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  const fsecPanel = page.locator('[data-showcase-panel="fsecurity"]')
  await expect(fsecPanel).toBeVisible()
  await expect(fsecPanel).toContainText('prefix_not_allowed')
  await expect(fsecPanel).toContainText('metadata_endpoint')
  await expect(fsecPanel).toContainText('/sec-audit + /hack')

  await tabs.nth(1).focus()
  await page.keyboard.press('ArrowRight')
  await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true')
  await expect(tabs.nth(2)).toBeFocused()
  await expect(showcase).toHaveAttribute('data-product', 'fmath')
  const fmathPanel = page.locator('[data-showcase-panel="fmath"]')
  await expect(fmathPanel).toContainText('"canonical": "1/4"')
  await expect(fmathPanel).toContainText('rational_function_normalization')
  await expect(fmathPanel).toContainText('"x": "-3"')
  await page.keyboard.press('ArrowRight')
  await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'true')
  await expect(tabs.nth(3)).toBeFocused()
  await expect(showcase).toHaveAttribute('data-product', 'freverse')
  const freversePanel = page.locator('[data-showcase-panel="freverse"]')
  await expect(freversePanel).toBeVisible()
  await expect(freversePanel).toContainText('/reverse + /decompile')
  await expect(freversePanel).toContainText('"format": "elf64"')
  await expect(freversePanel).toContainText('"static_only": true')
  await expect(freversePanel).toContainText('fail closed')
  await expect(freversePanel).toContainText('Acid Lime')
  await page.keyboard.press('Home')
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true')

  await page.locator('.showcase-copy').click()
  await expect(page.locator('.showcase-copy')).toContainText('Copied')
  const copiedAll = await page.evaluate(() => navigator.clipboard.readText())
  expect(copiedAll).toContain('fcode --version')
  expect(copiedAll).toContain('fcode swarm "Add a small health-check endpoint')
  await page.locator('[data-showcase-panel="fcode"] .showcase-step-copy').first().click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('fcode --version')

  await page.locator('.showcase-replay').click()
  await expect(page.locator('.showcase-replay')).toHaveAttribute('aria-busy', 'true')
  await expect(page.locator('.showcase-term-body')).toHaveAttribute('data-visible-steps', '3', {
    timeout: 8000,
  })
  await expect(page.locator('.showcase-replay')).toHaveAttribute('aria-busy', 'false')
  await expect(page.locator('.showcase-term-foot')).toContainText('3 / 3')

  await page.goto(`${ORIGIN}/tr/`, { waitUntil: 'networkidle' })
  await page.locator('[data-showcase-tab="fsecurity"]').click()
  await expect(page.locator('[data-showcase-panel="fsecurity"]')).toContainText('Kapsam')
  await expect(page.locator('.showcase-replay')).toContainText('Adımları oynat')
  await expect(page.locator('.showcase-copy')).toContainText('Komutu kopyala')
  await expect(page.locator('[data-showcase-tab="freverse"]')).toHaveCount(1)
  await page.locator('[data-showcase-tab="freverse"]').click()
  await expect(page.locator('[data-showcase-panel="freverse"]')).toContainText('Önizleme sürümü')
  await expect(page.locator('[data-showcase-panel="freverse"]')).toContainText('yalnızca statik')
  expectClean(tracker)

  const reducedContext = await browser.newContext({ reducedMotion: 'reduce' })
  const reducedPage = await reducedContext.newPage()
  await reducedPage.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await reducedPage.locator('[data-showcase-tab="fmath"]').click()
  const duration = await reducedPage
    .locator('.showcase-tab')
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(duration).toBe('0s')
  const actionDuration = await reducedPage
    .locator('.showcase-action')
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(actionDuration).toBe('0s')
  await reducedPage.locator('.showcase-replay').click()
  await expect(reducedPage.locator('.showcase-term-body')).toHaveAttribute('data-visible-steps', '4')
  await reducedContext.close()
})

test('ecosystem catalog shows fcode v1.0.6 highlights and honest public product cards', async ({
  page,
}) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await expect(page.locator('.hero-release-meta .release-tag')).toHaveText(release.tag)
  await expect(page.locator('.highlight-list li')).toHaveCount(5)
  const highlightText = await page.locator('.highlight-list').innerText()
  for (const needle of [
    'Vertical Pack v2',
    'Detached background turns',
    'Per-session notes',
    'MCP bridge session cwd',
    'SignPath Foundation test-signing verified',
  ]) {
    expect(highlightText).toContain(needle)
  }

  const cards = page.locator('.vertical-grid .product-card')
  await expect(cards).toHaveCount(4)
  expect(await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-product')))).toEqual([
    'fsecurity',
    'fmath',
    'vertical-template',
    'freverse',
  ])
  const expectedCards = [
    ['fsecurity', 'Preview release', 'Linux x86_64 tarball'],
    ['fmath', 'Preview release', 'Linux fmath and fmath-mcp binaries'],
    ['vertical-template', 'Source release', 'no binary assets'],
    ['freverse', 'Preview release', 'Linux x86_64 tarball'],
  ]
  for (const [slug, status, boundary] of expectedCards) {
    const card = page.locator(`.product-card[data-product="${slug}"]`)
    await expect(card.locator('.status-stamp')).toContainText(status)
    await expect(card).toContainText('v0.1.0')
    await expect(card).toContainText(boundary)
    expect(await card.locator(`a[href="https://github.com/ftooling/${slug}"]`).count()).toBeGreaterThanOrEqual(1)
    await expect(
      card.locator(`a[href="https://github.com/ftooling/${slug}/releases/tag/v0.1.0"]`),
    ).toHaveCount(1)
  }
  const free = page.locator('.product-card[data-product="freverse"]')
  await expect(free.locator('.status-stamp')).toContainText('Preview release')
  await expect(free).toContainText('#84CC16')
  await expect(free).toContainText('goblin 0.10.7')
  await expect(free).toContainText('10 schema-locked MCP tools')
  await expect(free).toContainText('static-only')
  await expect(free).toContainText('never executed, debugged, or emulated')
  await expect(free).toContainText('fail closed')
  expect(await free.locator('a[href="https://github.com/ftooling/freverse"]').count()).toBeGreaterThanOrEqual(1)
  await expect(
    free.locator('a[href="https://github.com/ftooling/freverse/releases/tag/v0.1.0"]'),
  ).toHaveCount(1)
  expect(
    await page
      .locator(
        '.vertical-grid a[href$="/releases/tag/v0.1.0"]',
      )
      .count(),
  ).toBe(4)

  const tiles = page.locator('.family-tile')
  await expect(tiles).toHaveCount(6)
  expect(await tiles.evaluateAll((els) => els.map((el) => el.getAttribute('data-product')))).toEqual([
    'ftooling',
    'fcode',
    'fsecurity',
    'fmath',
    'vertical-template',
    'freverse',
  ])
  const brand = page.locator('#brand')
  await expect(brand).toContainText('Steel Slate #64748B')
  await expect(brand).toContainText('Acid Lime #84CC16')
  await expect(brand.locator('a[href*="brand/blob/main/docs/WEB_SYSTEM.md"]')).toHaveCount(1)

  await page.goto(`${ORIGIN}/tr/`, { waitUntil: 'networkidle' })
  await expect(page.locator('.vertical-grid .product-card')).toHaveCount(4)
  await expect(page.locator('.highlight-list li')).toHaveCount(5)
  await expect(page.locator('.product-card[data-product="freverse"]')).toContainText('Önizleme sürümü')
  await expect(page.locator('.product-card[data-product="freverse"]')).toContainText('v0.1.0')
  await expect(page.locator('.product-card[data-product="freverse"]')).toContainText('Linux x86_64 arşivi')
  await expect(page.locator('.product-card[data-product="freverse"]')).toContainText('yalnızca statik')
  await expect(page.locator('.product-card[data-product="fsecurity"]')).toContainText('v0.1.0')
  expectClean(tracker)
})

const BLOG_POSTS = [
  {
    slug: 'one-sqlite-wal-daemon-and-anchored-edits',
    title: 'One SQLite WAL daemon and anchored edits',
    needles: ['UNIQUE(session_id, seq)', 'LINE#HASH', 'SIGKILL', '46,269 edits/s', '51396888809'],
  },
  {
    slug: 'vertical-packs-and-fail-closed-domain-tools',
    title: 'Vertical packs and fail-closed domain tools',
    needles: [
      'scope_guard_status',
      'metadata_endpoint',
      'sorryAx',
      'rational_function_normalization',
      'mode_capability_missing',
      'goblin',
      'freverse-v0.1.0-x86_64-unknown-linux-gnu.tar.gz',
      'dynamic_disabled',
    ],
  },
]

test('blog index, posts, RSS feed, sitemap, and article metadata are live and clean', async ({
  page,
  request,
  browser,
}) => {
  const tracker = trackPage(page)
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
  await expect(page.locator('.site-nav a[href="/blog/"]')).toBeVisible()

  await page.goto(`${ORIGIN}/blog/`, { waitUntil: 'networkidle' })
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.locator('h1')).toContainText('Notes from a small Rust shop.')
  await expect(page.locator('.blog-row')).toHaveCount(2)
  for (const post of BLOG_POSTS) {
    await expect(page.locator(`.blog-row a[href="/blog/${post.slug}"]`)).toHaveCount(1)
  }
  await expect(page.locator('.rss-link')).toHaveAttribute('href', '/blog/rss.xml')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://ftooling.dev/blog/')
  await expect(page.locator('link[type="application/rss+xml"]')).toHaveAttribute(
    'href',
    'https://ftooling.dev/blog/rss.xml',
  )
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website')
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Engineering blog · ftooling',
  )
  await expectNoOverflow(page, 'blog index')
  expect(
    await contrastFor(page, [
      '.blog-row-main p',
      '.blog-row-meta time',
      '.blog-tags .mono-label',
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
  expectClean(tracker)

  for (const post of BLOG_POSTS) {
    const pathname = `/blog/${post.slug}`
    const response = await request.get(`${ORIGIN}${pathname}`)
    expect(response.status(), pathname).toBe(200)
    await page.goto(`${ORIGIN}${pathname}`, { waitUntil: 'networkidle' })
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('.post-title')).toHaveText(post.title)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://ftooling.dev/blog/${post.slug}`,
    )
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article')
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      `${post.title} · ftooling blog`,
    )
    await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute(
      'content',
      '2026-12-23T00:00:00Z',
    )
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    )
    const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
    const posting = ld['@graph'].find((node) => node['@type'] === 'BlogPosting')
    expect(posting?.headline).toBe(post.title)
    expect(posting?.datePublished).toBe('2026-12-23')
    expect(posting?.url).toBe(`https://ftooling.dev${pathname}`)
    expect(
      await page
        .locator('.post-body .language-toml, .post-body .language-rust, .post-body .language-bash')
        .count(),
    ).toBeGreaterThan(0)
    const text = await page.locator('.post-body').innerText()
    for (const needle of post.needles) expect(text, `${post.slug} missing ${needle}`).toContain(needle)
    expect(text).not.toContain('\u2014')
    if (post.slug === 'vertical-packs-and-fail-closed-domain-tools') {
      await expect(
        page.locator('.post-body a[href="https://ftooling.dev/fcode/"]'),
      ).toHaveAttribute('target', '_self')
    }
    await expect(page.locator('.post-foot a[href="/blog/"]')).toBeVisible()
    await expectNoOverflow(page, `post ${post.slug}`)
    expect(
      await contrastFor(page, [
        '.post-dek',
        '.post-meta span',
        '.post-body p',
        '.post-body h2',
        '.post-body li',
        '.post-body th',
        '.post-body a',
      ]),
    ).toEqual([])
    expectClean(tracker)
  }

  const rss = await request.get(`${ORIGIN}/blog/rss.xml`)
  expect(rss.status()).toBe(200)
  expect(rss.headers()['content-type']).toContain('xml')
  const rssBody = await rss.text()
  for (const needle of [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0"',
    '<link>https://ftooling.dev/blog/</link>',
    'href="https://ftooling.dev/blog/rss.xml"',
    '<language>en-us</language>',
  ]) {
    expect(rssBody, `rss missing ${needle}`).toContain(needle)
  }
  for (const post of BLOG_POSTS) {
    const url = `https://ftooling.dev/blog/${post.slug}`
    expect(rssBody).toContain(`<link>${url}</link>`)
    expect(rssBody).toContain(`<guid isPermaLink="true">${url}</guid>`)
    expect(rssBody).toContain(`<title>${post.title}</title>`)
  }
  expect(rssBody).not.toContain('\u2014')

  const sitemap = await (await request.get(`${ORIGIN}/sitemap.xml`)).text()
  for (const loc of [
    'https://ftooling.dev/blog/',
    'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
  ]) {
    expect(sitemap).toContain(`<loc>${loc}</loc>`)
  }

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mobilePage = await mobileContext.newPage()
  for (const pathname of ['/blog/', '/blog/one-sqlite-wal-daemon-and-anchored-edits']) {
    await mobilePage.goto(`${ORIGIN}${pathname}`, { waitUntil: 'networkidle' })
    await expect(mobilePage.locator('h1')).toHaveCount(1)
    await expectNoOverflow(mobilePage, `mobile blog ${pathname}`)
  }
  await mobilePage.goto(`${ORIGIN}/blog/`, { waitUntil: 'networkidle' })
  await mobilePage.locator('.menu-toggle').click()
  await expect(mobilePage.locator('#mobile-menu')).toBeVisible()
  await expectNoOverflow(mobilePage, 'mobile blog menu')
  await mobileContext.close()
})

