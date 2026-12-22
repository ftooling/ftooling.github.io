#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Repository and built-output verification for ftooling.dev.
// Run after pnpm build. Fails on stale versions, em-dashes, hype phrases,
// broken internal links, missing metadata, or sitemap regressions.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, '.vitepress', 'dist')
const GENERATED = path.join(ROOT, '.vitepress', 'generated', 'release.json')

const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  '.vitepress/cache',
  '.vitepress/dist',
  '.vitepress/generated',
  'test-results',
  'playwright-report',
])
const TEXT_EXTENSIONS = new Set([
  '.md',
  '.ts',
  '.vue',
  '.mjs',
  '.mts',
  '.js',
  '.css',
  '.json',
  '.txt',
  '.yml',
  '.yaml',
  '.svg',
  '.html',
  '.xml',
])
const BANNED_PHRASES =
  /\b(revolutionary|supercharg\w*|unleash\w*|unlock\w*|empower\w*|leverag\w*|next-gen|ai magic|game[- ]changer\w*|world[- ]class|seamless\w*|cutting[- ]edge)\b/i
const DOUBLE_C_TYPOS = ['f*ccode', 'f*ccotooling', 'f*ccmath', 'f*ccsecurity']
const BANNED_TR_PHRASES = [
  'atölye',
  'başsız',
  'çapalı',
  'derleyici harı',
  'yüksek gerilim denetim',
  'sevk edilir',
  'yığının tamamı',
  'hover’da yaramaz',
  "hover'da yaramaz",
  'kabuk',
  'tasarım belirteçleri',
  'alt bilgi gezinmesi',
  'kanıt eğik çizgisi',
  'denetim kaması',
]
const RETIRED_VERSION = ['v1', '0', '2'].join('.')
// Retired cyan and generic purple/pink/cyan SaaS gradient hexes.
const BANNED_HEXES = [
  '#58c4dc',
  '#0f7f96',
  '#ff4d4d',
  '#c02f3a',
  '#8b5cf6',
  '#a855f7',
  '#ec4899',
  '#d946ef',
  '#06b6d4',
  '#22d3ee',
]

const errors = []
const fail = (message) => errors.push(message)

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    const rel = path.relative(ROOT, full).split(path.sep).join('/')
    if ([...SKIP_DIRS].some((skip) => rel === skip || rel.startsWith(`${skip}/`))) continue
    if (entry.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

function readRelease() {
  if (!fs.existsSync(GENERATED)) {
    fail('missing .vitepress/generated/release.json')
    return null
  }
  return JSON.parse(fs.readFileSync(GENERATED, 'utf8'))
}

function checkSourceText(release) {
  for (const file of walk(ROOT)) {
    const ext = path.extname(file)
    if (!TEXT_EXTENSIONS.has(ext)) continue
    const rel = path.relative(ROOT, file).split(path.sep).join('/')
    // This verifier names the banned patterns and the retired version on purpose.
    if (rel === 'scripts/verify-site.mjs') continue
    const text = fs.readFileSync(file, 'utf8')
    const lines = text.split('\n')
    lines.forEach((line, index) => {
      if (line.includes('\u2014')) fail(`EM_DASH: ${rel}:${index + 1}`)
      if (line.includes(RETIRED_VERSION)) fail(`STALE_VERSION: ${rel}:${index + 1}`)
      if (BANNED_PHRASES.test(line)) fail(`BANNED_PHRASE: ${rel}:${index + 1} (${line.match(BANNED_PHRASES)[0]})`)
      for (const typo of DOUBLE_C_TYPOS) {
        if (line.includes(typo)) fail(`WORDMARK_TYPO: ${rel}:${index + 1} (${typo})`)
      }
      const lowerLine = line.toLowerCase()
      for (const phrase of BANNED_TR_PHRASES) {
        if (lowerLine.includes(phrase)) fail(`BANNED_TR_PHRASE: ${rel}:${index + 1} (${phrase})`)
      }
    })
    if (ext === '.css' || ext === '.vue') {
      for (const match of text.matchAll(/(?:repeating-)?(?:radial|conic)-gradient\(/g)) {
        fail(`BANNED_GRADIENT: ${rel} uses ${match[0]}`)
      }
      for (const line of lines) {
        if (line.includes('gradient(') && !line.includes('--ft-grid-line')) {
          fail(`BANNED_GRADIENT: ${rel} non-hairline gradient line`)
        }
        for (const hex of BANNED_HEXES) {
          if (line.toLowerCase().includes(hex)) fail(`BANNED_COLOR: ${rel} uses ${hex}`)
        }
      }
    }
    if (rel === 'README.md' || rel === 'llms.txt') {
      if (release && !text.includes(release.tag) && rel === 'llms.txt') {
        // llms.txt is narrative; it must not pin an old version but may omit the tag.
      }
    }
  }
}

function checkDistHtml(rel, release, expected) {
  const file = path.join(DIST, rel)
  if (!fs.existsSync(file)) {
    fail(`DIST_MISSING: ${rel}`)
    return ''
  }
  const html = fs.readFileSync(file, 'utf8')
  for (const needle of [
    `<html lang="${expected.lang}"`,
    `<title>${expected.title}</title>`,
    `<meta name="description" content="${expected.description}">`,
    `rel="canonical" href="${expected.canonical}"`,
    'rel="alternate" hreflang="en" href="https://ftooling.dev/"',
    'rel="alternate" hreflang="tr" href="https://ftooling.dev/tr/"',
    'rel="alternate" hreflang="x-default" href="https://ftooling.dev/"',
    `property="og:url" content="${expected.canonical}"`,
    `property="og:locale" content="${expected.ogLocale}"`,
    'property="og:image" content="https://ftooling.dev/og-image.png"',
    'name="twitter:card" content="summary_large_image"',
    `"softwareVersion":"${release.version}"`,
    release.tag,
    'id="main-content"',
  ]) {
    if (!html.includes(needle)) fail(`DIST_HTML: ${rel} missing ${needle}`)
  }
  const descriptionTags = html.match(/<meta name="description"/g) || []
  if (descriptionTags.length !== 1) {
    fail(`DIST_HTML: ${rel} expected exactly 1 meta description, found ${descriptionTags.length}`)
  }
  if (html.includes(RETIRED_VERSION)) fail(`STALE_VERSION: dist/${rel}`)
  if (html.includes('\u2014')) fail(`EM_DASH: dist/${rel}`)
  const textOnly = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
  if (BANNED_PHRASES.test(textOnly)) fail(`BANNED_PHRASE: dist/${rel}`)
  if (expected.lang === 'tr-TR') {
    const lowerText = textOnly.toLowerCase()
    for (const phrase of BANNED_TR_PHRASES) {
      if (lowerText.includes(phrase)) fail(`BANNED_TR_PHRASE: dist/${rel} (${phrase})`)
    }
  }
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(textOnly)) fail(`EMOJI_FOUND: dist/${rel}`)
  return html
}

function resolveInternal(baseRel, href) {
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return null
  if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//')) {
    if (!href.startsWith('https://')) fail(`INSECURE_EXTERNAL: ${baseRel} -> ${href}`)
    return null
  }
  if (href.startsWith('data:')) return null
  const clean = href.split('#')[0].split('?')[0]
  if (!clean) return null
  if (clean.startsWith('/')) return clean
  return path.posix.normalize(path.posix.join(path.posix.dirname(`/${baseRel}`), clean))
}

function existsInDist(pathname) {
  const clean = decodeURIComponent(pathname).replace(/^\/+/, '')
  const direct = path.join(DIST, clean)
  if (clean === '') return fs.existsSync(path.join(DIST, 'index.html'))
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return true
  if (fs.existsSync(path.join(direct, 'index.html'))) return true
  if (fs.existsSync(`${direct}.html`)) return true
  return false
}

function checkLinks(rel, html) {
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1])
  for (const raw of refs) {
    const decoded = raw.replaceAll('&amp;', '&')
    if (decoded.startsWith('http://')) fail(`INSECURE_EXTERNAL: ${rel} -> ${decoded}`)
    const internal = resolveInternal(rel, decoded)
    if (internal && !existsInDist(internal)) {
      fail(`BROKEN_INTERNAL: ${rel} -> ${decoded}`)
    }
  }
}

function checkSitemap(release) {
  const file = path.join(DIST, 'sitemap.xml')
  if (!fs.existsSync(file)) {
    fail('DIST_MISSING: sitemap.xml')
    return
  }
  const sitemap = fs.readFileSync(file, 'utf8')
  if (!sitemap.includes('<loc>https://ftooling.dev/</loc>')) fail('SITEMAP: missing EN root')
  if (!sitemap.includes('<loc>https://ftooling.dev/tr/</loc>')) fail('SITEMAP: missing TR root')
  if (!sitemap.includes('<lastmod>')) fail('SITEMAP: missing lastmod')
  const hasAlternates =
    (sitemap.includes('hreflang="tr"') || sitemap.includes('hreflang="tr-TR"')) &&
    (sitemap.includes('hreflang="en"') || sitemap.includes('hreflang="en-US"')) &&
    sitemap.includes('href="https://ftooling.dev/tr/"')
  if (!hasAlternates) fail('SITEMAP: missing hreflang alternates')
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
  for (const loc of locs) {
    if (!loc.startsWith('https://ftooling.dev/')) fail(`SITEMAP: unexpected loc ${loc}`)
  }
  const sorted = [...locs].sort()
  if (sorted.length !== 2 || sorted[0] !== 'https://ftooling.dev/' || sorted[1] !== 'https://ftooling.dev/tr/') {
    fail(`SITEMAP: expected exactly root and /tr/, found ${locs.join(', ')}`)
  }
  if (fs.existsSync(path.join(DIST, 'README.html'))) {
    fail('EXTRA_PAGE: dist/README.html must not be built; exclude README.md via srcExclude')
  }
  if (release && sitemap.includes(RETIRED_VERSION)) fail('SITEMAP: stale version')
}

function checkPublicFiles(release) {
  const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8')
  if (!robots.includes('Sitemap: https://ftooling.dev/sitemap.xml')) fail('ROBOTS: missing root sitemap')
  if (!robots.includes('Sitemap: https://ftooling.dev/fcode/sitemap.xml')) fail('ROBOTS: missing fcode sitemap')
  const cname = fs.readFileSync(path.join(DIST, 'CNAME'), 'utf8').trim()
  if (cname !== 'ftooling.dev') fail(`CNAME: expected ftooling.dev, found ${cname}`)
  const llms = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8')
  const llmsLower = llms.toLowerCase()
  for (const needle of ['fcode', 'fmath', 'fsecurity', 'blueprint', 'https://ftooling.dev/fcode/']) {
    if (!llmsLower.includes(needle)) fail(`LLMS: missing ${needle}`)
  }
  const distRelease = JSON.parse(fs.readFileSync(path.join(DIST, 'release.json'), 'utf8'))
  if (release && distRelease.tag !== release.tag) fail('RELEASE_JSON: dist copy drift')
  const og = fs.statSync(path.join(DIST, 'og-image.png'))
  if (og.size < 5000) fail('OG_IMAGE: suspiciously small')
}

function main() {
  const release = readRelease()
  if (!release) {
    for (const item of errors) console.error(item)
    process.exit(1)
  }
  if (!/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(release.tag)) fail(`RELEASE_TAG_INVALID: ${release.tag}`)
  if (release.tag === RETIRED_VERSION) fail(`RELEASE_TAG_STALE: ${release.tag}`)
  if (!release.htmlUrl.startsWith(`https://github.com/ftooling/fcode/releases/tag/${release.tag}`)) {
    fail(`RELEASE_URL_INVALID: ${release.htmlUrl}`)
  }
  if (
    process.env.CI === 'true' &&
    release.source !== 'github-api' &&
    process.env.ALLOW_RELEASE_FALLBACK !== '1'
  ) {
    fail(`RELEASE_SOURCE_NOT_LIVE: ${release.source} (CI builds must resolve the live GitHub release)`)
  }

  checkSourceText(release)

  const enHtml = checkDistHtml('index.html', release, {
    lang: 'en-US',
    title: 'ftooling · local-first Rust agent tools',
    description:
      'ftooling builds native, local-first Rust tools where autonomous agents plan, edit, verify, and ship across hard technical verticals. First shipped product: fcode.',
    canonical: 'https://ftooling.dev/',
    ogLocale: 'en_US',
  })
  const trHtml = checkDistHtml('tr/index.html', release, {
    lang: 'tr-TR',
    title: 'ftooling · yerel Rust ajan araçları',
    description:
      'ftooling, otonom ajanların zorlu teknik alanlarda planlayıp düzenlemesi, doğrulaması ve kanıtla teslim etmesi için yerel Rust araçları geliştirir. İlk yayındaki ürün: fcode.',
    canonical: 'https://ftooling.dev/tr/',
    ogLocale: 'tr_TR',
  })
  if (enHtml) checkLinks('index.html', enHtml)
  if (trHtml) checkLinks('tr/index.html', trHtml)

  checkSitemap(release)
  checkPublicFiles(release)

  if (errors.length > 0) {
    for (const item of errors) console.error(item)
    console.error(`SITE_VERIFY_FAIL (${errors.length})`)
    process.exit(1)
  }
  console.log(`SITE_VERIFY_OK (${release.tag}, ${release.source})`)
}

main()
