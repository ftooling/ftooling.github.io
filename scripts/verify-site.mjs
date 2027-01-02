#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Repository and built-output verification for ftooling.dev.
// Run after pnpm build. Fails on stale versions, em-dashes, hype phrases,
// broken internal links, missing metadata, structured data drift
// without visible parity, sitemap regressions, social/IndexNow drift, or SEO
// title/description lengths outside the snippet budgets.

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { auditDemoBudgets, auditMediaDir } from './media-gate.mjs'
import { auditSeoLengths } from './seo-lengths.mjs'
import {
  BLOG_CARD_SIZES,
  BLOG_FEATURED_SIZES,
  BLOG_POST_COVER_SIZES,
  COVER_MAX_BYTES,
  COVER_SMALL_MAX_BYTES,
  PREVIEW_MAX_BYTES,
  blogCoverAlt,
  blogCoverPath,
  blogCoverSmallPath,
  blogPreviewAlt,
  blogPreviewPath,
} from './blog-assets.mjs'
import {
  PRODUCT_PAGES,
  PRODUCT_SLUGS,
  productPagePath,
} from '../.vitepress/data/product-pages.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, '.vitepress', 'dist')
const GENERATED = path.join(ROOT, '.vitepress', 'generated', 'release.json')
const SITE = 'https://ftooling.dev'
const REPO_URL = 'https://github.com/ftooling/fcode'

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
  '.webmanifest',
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
  "hover'da yaramaz",
  'hover\u2019da yaramaz',
  'kabuk',
  'tasarım belirteçleri',
  'alt bilgi gezinmesi',
  'kanıt eğik çizgisi',
  'denetim kaması',
  'kapalı kalan',
  'düzeneği',
  'küçük ve inatçı',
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
const SEARCH_ROBOTS_AGENTS = ['Googlebot', 'Bingbot', 'Applebot', 'Yandex']
const AI_ROBOTS_AGENTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
]
const REQUIRED_ROBOTS_AGENTS = [...SEARCH_ROBOTS_AGENTS, ...AI_ROBOTS_AGENTS]
const ROBOTS_CONTENT_SIGNAL = 'Content-Signal: search=yes, ai-input=yes, ai-train=no'
const TITLE_STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'is', 'are', 'was',
  'were', 'be', 'been', 'being', 'do', 'does', 'did', 'your', 'you', 'yours', 'it', 'its',
  'that', 'this', 'these', 'those', 'what', 'how', 'why', 'when', 'where', 'which', 'who',
  'can', 'cannot', 'not', 'no', 'from', 'at', 'by', 'as', 'into', 'about', 'if', 'then',
  'than', 'so', 'but', 'also', 'just', 'one',
  'bir', 'bu', 'şu', 've', 'veya', 'ile', 'için', 'de', 'da', 'ne', 'nasıl', 'neden', 'niçin',
  'kimin', 'neyi', 'mi', 'mı', 'mu', 'mü', 'sen', 'senin', 'seni', 'sana', 'sende', 'senden',
  'biz', 'bizim', 'ben', 'benim', 'o', 'onun', 'onu', 'ona', 'onda', 'olan', 'olarak', 'ama',
  'fakat', 'ancak', 'çok', 'daha', 'gibi', 'kadar', 'sonra', 'önce', 'her', 'şey', 'şeyi',
  'şeyler', 'var', 'yok', 'değil', 'kendi',
])
const EXPECTED_FAQ_COUNT = 5
const ADMIN_EMAILS = ['hello@ftooling.dev', 'security@ftooling.dev']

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

function decodeEntities(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&nbsp;', ' ')
}

function normalizeText(value) {
  return decodeEntities(String(value)).replace(/\s+/g, ' ').trim()
}

function pngDimensions(file) {
  const buffer = fs.readFileSync(file)
  const signature = buffer.subarray(0, 8).toString('hex')
  if (signature !== '89504e470d0a1a0a') return null
  return {
    bytes: buffer.length,
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
  }
}

function pictureDimensions(file) {
  const buffer = fs.readFileSync(file)
  if (buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') {
    return pngDimensions(file)
  }
  if (buffer.subarray(0, 4).toString() !== 'RIFF' || buffer.subarray(8, 12).toString() !== 'WEBP') {
    return null
  }
  const chunk = buffer.subarray(12, 16).toString()
  let width
  let height
  if (chunk === 'VP8X') {
    width = buffer.readUIntLE(24, 3) + 1
    height = buffer.readUIntLE(27, 3) + 1
  } else if (chunk === 'VP8 ') {
    width = buffer.readUInt16LE(26) & 0x3fff
    height = buffer.readUInt16LE(28) & 0x3fff
  } else if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21)
    width = (bits & 0x3fff) + 1
    height = ((bits >> 14) & 0x3fff) + 1
  } else {
    return null
  }
  return {
    bytes: buffer.length,
    width,
    height,
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
  }
}

function checkSourceText() {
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
      for (const match of text.matchAll(/(?:repeating-|conic-)gradient\(/g)) {
        fail(`BANNED_GRADIENT: ${rel} uses ${match[0]}`)
      }
      for (const line of lines) {
        const allowedMask =
          line.includes('mask-image: radial-gradient(') ||
          line.includes('-webkit-mask-image: radial-gradient(') ||
          line.includes('--ft-web-grid-mask')
        if (line.includes('gradient(') && !line.includes('--ft-grid-line') && !allowedMask) {
          fail(`BANNED_GRADIENT: ${rel} non-hairline or non-mask gradient line`)
        }
        for (const hex of BANNED_HEXES) {
          if (line.toLowerCase().includes(hex)) fail(`BANNED_COLOR: ${rel} uses ${hex}`)
        }
      }
    }
  }
}

function readJsonLd(html, rel) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  if (blocks.length !== 1) {
    fail(`DIST_JSONLD: ${rel} expected exactly 1 JSON-LD block, found ${blocks.length}`)
    return null
  }
  try {
    return JSON.parse(blocks[0][1])
  } catch (error) {
    fail(`DIST_JSONLD: ${rel} invalid JSON (${error.message})`)
    return null
  }
}

function checkStructuredData(html, rel, release, expected) {
  const data = readJsonLd(html, rel)
  if (!data) return
  if (data['@context'] !== 'https://schema.org') fail(`DIST_JSONLD: ${rel} invalid @context`)
  const graph = Array.isArray(data['@graph']) ? data['@graph'] : []
  if (!graph.length) {
    fail(`DIST_JSONLD: ${rel} missing @graph`)
    return
  }
  const byType = (type) => graph.filter((node) => node['@type'] === type)
  const org = byType('Organization')[0]
  const website = byType('WebSite')[0]
  const app = byType('SoftwareApplication')[0]
  if (!org) fail(`DIST_JSONLD: ${rel} missing Organization`)
  if (!website) fail(`DIST_JSONLD: ${rel} missing WebSite`)
  if (!app) fail(`DIST_JSONLD: ${rel} missing SoftwareApplication`)
  if (byType('FAQPage').length) fail(`DIST_JSONLD: ${rel} FAQPage must be removed`)

  if (org) {
    if (org['@id'] !== `${SITE}/#organization`) fail(`DIST_JSONLD: ${rel} Organization @id drift`)
    if (org.email !== 'hello@ftooling.dev') fail(`DIST_JSONLD: ${rel} Organization email drift`)
    const logoUrl = typeof org.logo === 'string' ? org.logo : org.logo?.url
    if (logoUrl !== `${SITE}/icon-512.png`) fail(`DIST_JSONLD: ${rel} Organization logo drift`)
    const sameAs = Array.isArray(org.sameAs) ? org.sameAs : []
    for (const link of ['https://github.com/ftooling', REPO_URL, 'https://github.com/ftooling/brand']) {
      if (!sameAs.includes(link)) fail(`DIST_JSONLD: ${rel} Organization sameAs missing ${link}`)
    }
    const contacts = Array.isArray(org.contactPoint) ? org.contactPoint : []
    const emails = contacts.map((item) => item.email)
    for (const email of ADMIN_EMAILS) {
      if (!emails.includes(email)) fail(`DIST_JSONLD: ${rel} Organization contactPoint missing ${email}`)
    }
  }

  if (website) {
    if (website['@id'] !== `${SITE}/#website`) fail(`DIST_JSONLD: ${rel} WebSite @id drift`)
    if (website.inLanguage !== expected.inLanguage) {
      fail(`DIST_JSONLD: ${rel} WebSite inLanguage ${website.inLanguage} != ${expected.inLanguage}`)
    }
    if (website.publisher?.['@id'] !== `${SITE}/#organization`) fail(`DIST_JSONLD: ${rel} WebSite publisher drift`)
  }

  if (app) {
    if (app.name !== 'fcode') fail(`DIST_JSONLD: ${rel} SoftwareApplication name drift`)
    if (app.applicationCategory !== 'DeveloperApplication') fail(`DIST_JSONLD: ${rel} applicationCategory drift`)
    if (app.softwareVersion !== release.version) {
      fail(`DIST_JSONLD: ${rel} softwareVersion ${app.softwareVersion} != ${release.version}`)
    }
    if (app.downloadUrl !== release.htmlUrl) fail(`DIST_JSONLD: ${rel} downloadUrl drift`)
    if (app.codeRepository !== REPO_URL) fail(`DIST_JSONLD: ${rel} codeRepository drift`)
    if (app.softwareHelp !== `${SITE}/fcode/`) fail(`DIST_JSONLD: ${rel} softwareHelp drift`)
    if (app.license !== 'https://spdx.org/licenses/AGPL-3.0-or-later.html') {
      fail(`DIST_JSONLD: ${rel} license drift`)
    }
    if (app.isAccessibleForFree !== true) fail(`DIST_JSONLD: ${rel} isAccessibleForFree must be true`)
    if (app.offers?.price !== 0) fail(`DIST_JSONLD: ${rel} offers.price must be 0`)
    const os = Array.isArray(app.operatingSystem) ? app.operatingSystem : []
    for (const item of ['Linux', 'macOS', 'Windows']) {
      if (!os.includes(item)) fail(`DIST_JSONLD: ${rel} operatingSystem missing ${item}`)
    }
    if (app.publisher?.['@id'] !== `${SITE}/#organization`) fail(`DIST_JSONLD: ${rel} SoftwareApplication publisher drift`)
  }

}

function checkDistHtml(rel, release, expected) {
  const file = path.join(DIST, rel)
  if (!fs.existsSync(file)) {
    fail(`DIST_MISSING: ${rel}`)
    return ''
  }
  const html = fs.readFileSync(file, 'utf8')
  const needles = [
    `<html lang="${expected.lang}"`,
    `<title>${expected.title}</title>`,
    `<meta name="description" content="${expected.description}">`,
    `rel="canonical" href="${expected.canonical}"`,
    'rel="alternate" hreflang="en" href="https://ftooling.dev/"',
    'rel="alternate" hreflang="tr" href="https://ftooling.dev/tr/"',
    'rel="alternate" hreflang="x-default" href="https://ftooling.dev/"',
    '<meta name="robots" content="index, follow, max-image-preview:large">',
    'rel="describedby" href="/llms.txt"',
    'rel="manifest" href="/site.webmanifest"',
    'property="og:type" content="website"',
    'property="og:site_name" content="ftooling"',
    `property="og:title" content="${expected.title}"`,
    `property="og:description" content="${expected.description}"`,
    `property="og:url" content="${expected.canonical}"`,
    `property="og:locale" content="${expected.ogLocale}"`,
    `property="og:locale:alternate" content="${expected.altLocale}"`,
    `property="og:image" content="${expected.ogImageUrl}"`,
    `property="og:image:secure_url" content="${expected.ogImageUrl}"`,
    'property="og:image:type" content="image/png"',
    'property="og:image:width" content="1200"',
    'property="og:image:height" content="630"',
    `property="og:image:alt" content="${expected.ogImageAlt}"`,
    'name="twitter:card" content="summary_large_image"',
    `name="twitter:title" content="${expected.title}"`,
    `name="twitter:description" content="${expected.description}"`,
    `name="twitter:image" content="${expected.ogImageUrl}"`,
    `name="twitter:image:alt" content="${expected.ogImageAlt}"`,
    `"softwareVersion":"${release.version}"`,
    release.tag,
    'id="main-content"',
  ]
  for (const needle of needles) {
    if (!html.includes(needle)) fail(`DIST_HTML: ${rel} missing ${needle}`)
  }
  const descriptionTags = html.match(/<meta name="description"/g) || []
  if (descriptionTags.length !== 1) {
    fail(`DIST_HTML: ${rel} expected exactly 1 meta description, found ${descriptionTags.length}`)
  }
  const ogImageTags = html.match(/property="og:image"/g) || []
  if (ogImageTags.length !== 1) fail(`DIST_HTML: ${rel} expected exactly 1 og:image, found ${ogImageTags.length}`)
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
  checkStructuredData(html, rel, release, expected)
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
  if (!sitemap.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"')) {
    fail('SITEMAP: missing xhtml namespace')
  }
  if (!sitemap.includes('<lastmod>')) fail('SITEMAP: missing lastmod')
  const blocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1])
  const byLoc = new Map()
  for (const block of blocks) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1]
    if (!loc) {
      fail('SITEMAP: url block without loc')
      continue
    }
    if (byLoc.has(loc)) fail(`SITEMAP: duplicate loc ${loc}`)
    if (!loc.startsWith('https://ftooling.dev/')) fail(`SITEMAP: unexpected loc ${loc}`)
    if (!/<lastmod>[^<]+<\/lastmod>/.test(block)) fail(`SITEMAP: missing lastmod for ${loc}`)
    const alternates = {}
    for (const link of block.matchAll(
      /<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\s*\/>/g,
    )) {
      alternates[link[1]] = link[2]
    }
    byLoc.set(loc, alternates)
  }
  const prefix = 'https://ftooling.dev'
  const pairs = [
    ['/', '/tr/'],
    ['/blog/', '/tr/blog/'],
    ...PRODUCT_SLUGS.map((slug) => [
      productPagePath(slug, 'en'),
      productPagePath(slug, 'tr'),
    ]),
    ...BLOG_POSTS.en.map((post) => [post.path, `/tr/blog/${post.slug}`]),
  ]
  const expectedLocs = []
  for (const [en, tr] of pairs) {
    expectedLocs.push(`${prefix}${en}`, `${prefix}${tr}`)
    for (const loc of [`${prefix}${en}`, `${prefix}${tr}`]) {
      const alternates = byLoc.get(loc)
      if (!alternates) {
        fail(`SITEMAP: missing loc ${loc}`)
        continue
      }
      if (alternates.en !== `${prefix}${en}`) fail(`SITEMAP: ${loc} hreflang en drift`)
      if (alternates.tr !== `${prefix}${tr}`) fail(`SITEMAP: ${loc} hreflang tr drift`)
      if (alternates['x-default'] !== `${prefix}${en}`) fail(`SITEMAP: ${loc} hreflang x-default drift`)
    }
  }
  const locs = [...byLoc.keys()].sort()
  const sortedExpected = [...expectedLocs].sort()
  if (JSON.stringify(locs) !== JSON.stringify(sortedExpected)) {
    fail(`SITEMAP: unexpected page set, found ${locs.join(', ')}`)
  }
  if (fs.existsSync(path.join(DIST, 'README.html'))) {
    fail('EXTRA_PAGE: dist/README.html must not be built; exclude README.md via srcExclude')
  }
  if (release && sitemap.includes(RETIRED_VERSION)) fail('SITEMAP: stale version')
}

function checkPngAsset(rel, width, height, minBytes, maxBytes) {
  const file = path.join(DIST, rel)
  if (!fs.existsSync(file)) {
    fail(`DIST_MISSING: ${rel}`)
    return null
  }
  const info = pngDimensions(file)
  if (!info) {
    fail(`PNG_INVALID: ${rel}`)
    return null
  }
  if (info.width !== width || info.height !== height) {
    fail(`PNG_DIMENSIONS: ${rel} ${info.width}x${info.height} != ${width}x${height}`)
  }
  if (info.bytes < minBytes || info.bytes > maxBytes) {
    fail(`PNG_SIZE: ${rel} ${info.bytes} bytes outside ${minBytes}..${maxBytes}`)
  }
  return info
}

function checkManifest() {
  const file = path.join(DIST, 'site.webmanifest')
  if (!fs.existsSync(file)) {
    fail('DIST_MISSING: site.webmanifest')
    return
  }
  let manifest
  try {
    manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    fail(`MANIFEST_INVALID: ${error.message}`)
    return
  }
  if (manifest.name !== 'ftooling' || manifest.short_name !== 'ftooling') fail('MANIFEST: name drift')
  if (manifest.start_url !== '/') fail('MANIFEST: start_url must be /')
  if (manifest.theme_color?.toLowerCase() !== '#090d12') fail('MANIFEST: theme_color must be #090d12')
  if (manifest.background_color?.toLowerCase() !== '#090d12') fail('MANIFEST: background_color must be #090d12')
  if (!manifest.description) fail('MANIFEST: missing description')
  const icons = Array.isArray(manifest.icons) ? manifest.icons : []
  const expected = new Map([
    ['192x192', 'icon-192.png'],
    ['512x512', 'icon-512.png'],
  ])
  for (const [sizes, name] of expected) {
    const icon = icons.find((item) => item.sizes === sizes)
    if (!icon) {
      fail(`MANIFEST: missing ${sizes} icon`)
      continue
    }
    if (icon.type !== 'image/png') fail(`MANIFEST: icon ${sizes} type must be image/png`)
    if (icon.src !== `/${name}`) fail(`MANIFEST: icon ${sizes} src drift (${icon.src})`)
    if (!icon.purpose) fail(`MANIFEST: icon ${sizes} missing purpose`)
    const iconPath = path.join(DIST, name)
    if (!fs.existsSync(iconPath)) {
      fail(`MANIFEST: icon file missing dist/${name}`)
      continue
    }
    const dims = pngDimensions(iconPath)
    const [width, height] = sizes.split('x').map(Number)
    if (!dims || dims.width !== width || dims.height !== height) {
      fail(`MANIFEST: icon ${sizes} dimensions do not match ${name}`)
    }
  }
}

function checkSecurityTxt() {
  const file = path.join(DIST, '.well-known', 'security.txt')
  if (!fs.existsSync(file)) {
    fail('DIST_MISSING: .well-known/security.txt')
    return
  }
  const text = fs.readFileSync(file, 'utf8')
  if (!text.includes('Contact: mailto:security@ftooling.dev')) fail('SECURITY_TXT: missing Contact')
  const expires = text.match(/^Expires:\s*(\S+)\s*$/m)
  if (!expires) fail('SECURITY_TXT: missing Expires')
  else if (!(Date.parse(expires[1]) > Date.now())) fail(`SECURITY_TXT: expired (${expires[1]})`)
  if (!text.includes('Canonical: https://ftooling.dev/.well-known/security.txt')) {
    fail('SECURITY_TXT: missing Canonical')
  }
  if (!/^Preferred-Languages:.*\ben\b/m.test(text) || !/^Preferred-Languages:.*\btr\b/m.test(text)) {
    fail('SECURITY_TXT: missing Preferred-Languages en, tr')
  }
  if (text.includes('\u2014')) fail('EM_DASH: .well-known/security.txt')
}

function checkIndexNow() {
  const rootTextFiles = fs
    .readdirSync(DIST)
    .filter((name) => name.endsWith('.txt') && !['robots.txt', 'llms.txt', 'llms-full.txt'].includes(name))
  const keyFiles = rootTextFiles.filter((name) => /^[a-f0-9]{32}\.txt$/.test(name))
  if (keyFiles.length !== 1) {
    fail(`INDEXNOW: expected exactly one 32-hex key file in dist, found ${keyFiles.join(', ') || 'none'}`)
    return
  }
  const keyFile = keyFiles[0]
  const key = keyFile.replace(/\.txt$/, '')
  const body = fs.readFileSync(path.join(DIST, keyFile), 'utf8').trim()
  if (body !== key) fail(`INDEXNOW: key file content drift (${keyFile})`)
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'pages.yml'), 'utf8')
  for (const needle of [
    'https://api.indexnow.org/indexnow',
    key,
    'https://ftooling.dev/',
    'https://ftooling.dev/tr/',
    'https://ftooling.dev/blog/',
    'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
    'https://ftooling.dev/blog/os-sandboxing-and-black-box-evals',
    'https://ftooling.dev/blog/local-first-rust-coding-agent-architecture',
    'https://ftooling.dev/tr/blog/',
    'https://ftooling.dev/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/tr/blog/vertical-packs-and-fail-closed-domain-tools',
    'https://ftooling.dev/tr/blog/os-sandboxing-and-black-box-evals',
    'https://ftooling.dev/tr/blog/local-first-rust-coding-agent-architecture',
    'https://ftooling.dev/blog/nobody-read-the-output',
    'https://ftooling.dev/tr/blog/nobody-read-the-output',
    'https://ftooling.dev/blog/kill-command-ended-my-session',
    'https://ftooling.dev/tr/blog/kill-command-ended-my-session',
    'https://ftooling.dev/fcode/',
    'https://ftooling.dev/fcode/tr/',
    'continue-on-error: true',
  ]) {
    if (!workflow.includes(needle)) fail(`INDEXNOW: pages.yml missing ${needle}`)
  }
  if (!/indexnow:[\s\S]*?permissions: \{\}/.test(workflow)) fail('INDEXNOW: job must run with permissions: {}')
  if (!/indexnow:[\s\S]*?github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/.test(workflow)) {
    fail('INDEXNOW: job must run on main pushes only')
  }
  if (!/upload-pages-artifact[\s\S]*?include-hidden-files: true/.test(workflow)) {
    fail('WORKFLOW: upload-pages-artifact must set include-hidden-files: true for .well-known/security.txt')
  }
}

function checkPublicFiles(release) {
  const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8')
  if (!robots.includes('Sitemap: https://ftooling.dev/sitemap.xml')) fail('ROBOTS: missing root sitemap')
  if (!robots.includes('Sitemap: https://ftooling.dev/fcode/sitemap.xml')) fail('ROBOTS: missing fcode sitemap')
  const robotBlocks = robots
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#')),
    )
  for (const lines of robotBlocks) {
    if (
      lines.some((line) => line.startsWith('Content-Signal:')) &&
      !lines.some((line) => line.startsWith('User-agent:'))
    ) {
      fail('ROBOTS: Content-Signal must be inside a User-agent group')
    }
  }
  const robotGroups = robotBlocks
    .map((lines) => ({
      agents: lines
        .filter((line) => line.startsWith('User-agent:'))
        .map((line) => line.slice('User-agent:'.length).trim()),
      rules: lines.filter((line) => !line.startsWith('User-agent:')),
    }))
    .filter((group) => group.agents.length > 0)
  const checkRobotGroup = (agent, { disallowMarkdown }) => {
    const group = robotGroups.find((item) => item.agents.includes(agent))
    if (!group) {
      fail(`ROBOTS: missing group for ${agent}`)
      return
    }
    if (!group.rules.includes('Allow: /')) fail(`ROBOTS: missing allow for ${agent}`)
    if (!group.rules.includes(ROBOTS_CONTENT_SIGNAL)) {
      fail(`ROBOTS: ${agent} group missing Content-Signal policy`)
    }
    if (disallowMarkdown) {
      if (!group.rules.includes('Disallow: /*.md$')) {
        fail(`ROBOTS: ${agent} must disallow raw Markdown alternates`)
      }
      if (group.rules.includes('Disallow: /')) fail(`ROBOTS: ${agent} must not disallow the whole site`)
    } else {
      if (group.rules.some((rule) => rule.startsWith('Disallow:'))) {
        fail(`ROBOTS: AI crawler group ${agent} must not be blocked`)
      }
    }
  }
  checkRobotGroup('*', { disallowMarkdown: true })
  for (const agent of SEARCH_ROBOTS_AGENTS) checkRobotGroup(agent, { disallowMarkdown: true })
  for (const agent of AI_ROBOTS_AGENTS) checkRobotGroup(agent, { disallowMarkdown: false })
  for (const agent of REQUIRED_ROBOTS_AGENTS) {
    if (!robotGroups.some((group) => group.agents.includes(agent))) {
      fail(`ROBOTS: missing required agent ${agent}`)
    }
  }
  if (/^Disallow:\s*\/\s*$/m.test(robots)) fail('ROBOTS: must not disallow the whole site')
  if (!robots.includes('https://ftooling.dev/llms.txt')) fail('ROBOTS: missing llms.txt reference')
  if (!robots.includes('https://ftooling.dev/llms-full.txt')) fail('ROBOTS: missing llms-full.txt reference')

  const cname = fs.readFileSync(path.join(DIST, 'CNAME'), 'utf8').trim()
  if (cname !== 'ftooling.dev') fail(`CNAME: expected ftooling.dev, found ${cname}`)

  const llms = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8')
  const llmsLower = llms.toLowerCase()
  for (const needle of [
    'fcode',
    'fmath',
    'fsecurity',
    'vertical-template',
    'freverse',
    'v0.1.0 linux preview release',
    'github.com/ftooling/freverse',
    'static-only and fail-closed',
    'https://ftooling.dev/fcode/',
    'https://ftooling.dev/fcode/tr/',
    'https://ftooling.dev/fcode/security',
    'https://ftooling.dev/fcode/benchmarks',
    'llms-full.txt',
    'https://ftooling.dev/llms-full.txt',
    'https://ftooling.dev/blog/',
    'https://ftooling.dev/blog/rss.xml',
    'https://ftooling.dev/tr/blog/',
    'https://ftooling.dev/tr/blog/rss.xml',
    'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/tr/blog/one-sqlite-wal-daemon-and-anchored-edits',
    'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
    'https://ftooling.dev/tr/blog/vertical-packs-and-fail-closed-domain-tools',
    'https://ftooling.dev/blog/os-sandboxing-and-black-box-evals',
    'https://ftooling.dev/tr/blog/os-sandboxing-and-black-box-evals',
    'https://ftooling.dev/blog/local-first-rust-coding-agent-architecture',
    'https://ftooling.dev/blog/nobody-read-the-output',
    'https://ftooling.dev/tr/blog/local-first-rust-coding-agent-architecture',
    'https://ftooling.dev/tr/blog/nobody-read-the-output',
    'https://ftooling.dev/blog/kill-command-ended-my-session',
    'https://ftooling.dev/tr/blog/kill-command-ended-my-session',
    ...PRODUCT_SLUGS.flatMap((slug) => [
      `https://ftooling.dev${productPagePath(slug, 'en')}`,
      `https://ftooling.dev${productPagePath(slug, 'tr')}`,
    ]),
    'crates/fcode-eval',
    'os-independent-placeholder-never',
  ]) {
    if (needle === 'os-independent-placeholder-never') continue
    if (!llmsLower.includes(needle)) fail(`LLMS: missing ${needle}`)
  }
  if (llms.includes(release.tag) || llms.includes(`version ${release.version}`)) {
    fail('LLMS: index must not pin the live fcode release version')
  }
  if (llms.includes('\u2014')) fail('EM_DASH: llms.txt')

  const llmsFullFile = path.join(DIST, 'llms-full.txt')
  if (!fs.existsSync(llmsFullFile)) {
    fail('DIST_MISSING: llms-full.txt')
  } else {
    const full = fs.readFileSync(llmsFullFile, 'utf8')
    const publishedDay = release.publishedAt ? release.publishedAt.slice(0, 10) : 'unknown'
    for (const needle of [
      '# ftooling: full technical reference',
      `Tag: ${release.tag}`,
      `Version: ${release.version}`,
      `Published: ${publishedDay}`,
      release.htmlUrl,
      release.checksumsUrl,
      'fsecurity: v0.1.0 Linux preview release',
      'fmath: v0.1.0 Linux preview release',
      'vertical-template: v0.1.0 source release template',
      'freverse: v0.1.0 Linux preview release',
      'PREVIEW RELEASE / TEMPLATE',
      'https://github.com/ftooling/freverse/releases/tag/v0.1.0',
      'freverse-v0.1.0-x86_64-unknown-linux-gnu.tar.gz',
      'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
      'brew install ftooling/tap/fcode',
      'https://ftooling.dev/llms.txt',
      'https://ftooling.dev/blog/one-sqlite-wal-daemon-and-anchored-edits',
      'https://ftooling.dev/blog/vertical-packs-and-fail-closed-domain-tools',
      'https://ftooling.dev/blog/os-sandboxing-and-black-box-evals',
      'https://ftooling.dev/blog/local-first-rust-coding-agent-architecture',
      'https://ftooling.dev/blog/nobody-read-the-output',
      'https://ftooling.dev/blog/kill-command-ended-my-session',
      ...PRODUCT_SLUGS.flatMap((slug) => [
        `https://ftooling.dev${productPagePath(slug, 'en')}`,
        `https://ftooling.dev${productPagePath(slug, 'tr')}`,
      ]),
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
      'https://ftooling.dev/fcode/security',
      '51396888809',
    ]) {
      if (!full.includes(needle)) fail(`LLMS_FULL: missing ${needle}`)
    }
    if (full.length < 5000) fail(`LLMS_FULL: suspiciously short (${full.length} bytes)`)
    if (full.includes(RETIRED_VERSION)) fail('LLMS_FULL: stale version')
    if (full.includes('\u2014')) fail('EM_DASH: llms-full.txt')
    if (BANNED_PHRASES.test(full)) fail('BANNED_PHRASE: llms-full.txt')
    for (const typo of DOUBLE_C_TYPOS) {
      if (full.includes(typo)) fail(`WORDMARK_TYPO: llms-full.txt (${typo})`)
    }
    const versionLines = [...full.matchAll(/^- Version: (.+)$/gm)].map((match) => match[1].trim())
    if (versionLines.length !== 1 || versionLines[0] !== release.version) {
      fail(`LLMS_FULL: version lines drift (${versionLines.join(', ')})`)
    }
    if ((release.prerelease || /-/.test(release.tag)) && /latest stable/i.test(full)) {
      fail(`LLMS_FULL: prerelease tag ${release.tag} must not be labeled latest stable`)
    }
    if (!full.includes('## Common questions')) fail('LLMS_FULL: missing common questions')
  }

  const distRelease = JSON.parse(fs.readFileSync(path.join(DIST, 'release.json'), 'utf8'))
  if (release && distRelease.tag !== release.tag) fail('RELEASE_JSON: dist copy drift')

  const ogEn = checkPngAsset('og-image-en.png', 1200, 630, 20000, 300000)
  const ogTr = checkPngAsset('og-image-tr.png', 1200, 630, 20000, 300000)
  if (ogEn && ogTr && ogEn.sha256 === ogTr.sha256) fail('OG_IMAGE: EN and TR cards must be distinct')
  checkPngAsset('icon-192.png', 192, 192, 1000, 100000)
  checkPngAsset('icon-512.png', 512, 512, 1000, 100000)

  checkManifest()
  checkSecurityTxt()
  checkIndexNow()
}

const BLOG_POSTS = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.vitepress', 'data', 'blog-posts.json'), 'utf8'),
)
const BLOG_LOCALES = ['en', 'tr']
const BLOG_COPY = {
  en: {
    lang: 'en-US',
    inLanguage: 'en-US',
    ogLocale: 'en_US',
    altLocale: 'tr_TR',
    title: 'Engineering blog · ftooling tools',
    description:
      'Short posts about fcode, a local coding agent written in Rust: your files, your keys, its sandbox and its add-ons. One idea in each post.',
    ogImage: 'https://ftooling.dev/og-image-en.png',
    ogAlt:
      'ftooling card: Autonomous agent tools for the hard verticals. One native Rust core; fcode is shipped, fsecurity, fmath, and freverse ship v0.1.0 preview releases, vertical-template is a v0.1.0 source template.',
    index: '/blog/',
    rss: '/blog/rss.xml',
    rssTitle: 'ftooling engineering blog',
    rssLanguage: 'en-us',
    indexHtml: 'blog/index.html',
    htmlDir: 'blog',
  },
  tr: {
    lang: 'tr-TR',
    inLanguage: 'tr-TR',
    ogLocale: 'tr_TR',
    altLocale: 'en_US',
    title: 'Mühendislik blogu · ftooling araçları',
    description:
      'Rust ile yazılmış yerel kodlama ajanı fcode üzerine kısa yazılar: dosyaların, anahtarların, sandbox ve eklentiler. Her yazıda tek konu.',
    ogImage: 'https://ftooling.dev/og-image-tr.png',
    ogAlt:
      'ftooling kartı: Zorlu alanlar için otonom ajan araçları. Tek yerel Rust çekirdeği; fcode yayında, fsecurity, fmath ve freverse v0.1.0 önizleme sürümleri yayınlıyor, vertical-template v0.1.0 kaynak şablonu.',
    index: '/tr/blog/',
    rss: '/tr/blog/rss.xml',
    rssTitle: 'ftooling mühendislik blogu',
    rssLanguage: 'tr-tr',
    indexHtml: 'tr/blog/index.html',
    htmlDir: 'tr/blog',
  },
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function readSingleJsonLd(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  if (blocks.length !== 1) return { error: `expected 1 JSON-LD block, found ${blocks.length}` }
  try {
    return { data: JSON.parse(blocks[0][1]) }
  } catch (error) {
    return { error: `invalid JSON: ${error.message}` }
  }
}

function blogAltPaths(locale, slug) {
  const en = slug ? `/blog/${slug}` : '/blog/'
  const tr = slug ? `/tr/blog/${slug}` : '/tr/blog/'
  return { en, tr, xDefault: en, canonical: locale === 'tr' ? tr : en }
}

function checkBlogHead(rel, html, expected) {
  const copy = BLOG_COPY[expected.locale]
  const alts = blogAltPaths(expected.locale, expected.slug ?? null)
  const canonical = `https://ftooling.dev${alts.canonical}`
  const image = expected.slug
    ? `https://ftooling.dev${blogPreviewPath(expected.locale, expected.slug)}`
    : copy.ogImage
  const imageAlt = expected.slug
    ? blogPreviewAlt(expected.locale, expected.slug, expected.postTitle ?? expected.title)
    : copy.ogAlt
  const needles = [
    `<html lang="${copy.lang}"`,
    `<title>${expected.title}</title>`,
    `<meta name="description" content="${expected.description}">`,
    `rel="canonical" href="${canonical}"`,
    `rel="alternate" hreflang="en" href="https://ftooling.dev${alts.en}"`,
    `rel="alternate" hreflang="tr" href="https://ftooling.dev${alts.tr}"`,
    `rel="alternate" hreflang="x-default" href="https://ftooling.dev${alts.xDefault}"`,
    '<meta name="robots" content="index, follow, max-image-preview:large">',
    'rel="describedby" href="/llms.txt"',
    `rel="alternate" type="application/rss+xml" title="${copy.title}" href="https://ftooling.dev${copy.rss}"`,
    `<meta property="og:type" content="${expected.ogType}">`,
    'property="og:site_name" content="ftooling"',
    `<meta property="og:title" content="${expected.title}">`,
    `<meta property="og:description" content="${expected.description}">`,
    `<meta property="og:url" content="${canonical}">`,
    `property="og:locale" content="${copy.ogLocale}"`,
    `property="og:locale:alternate" content="${copy.altLocale}"`,
    `property="og:image" content="${image}"`,
    `property="og:image:secure_url" content="${image}"`,
    'property="og:image:type" content="image/png"',
    'property="og:image:width" content="1200"',
    'property="og:image:height" content="630"',
    `property="og:image:alt" content="${imageAlt}"`,
    'name="twitter:card" content="summary_large_image"',
    `<meta name="twitter:title" content="${expected.title}">`,
    `<meta name="twitter:description" content="${expected.description}">`,
    `name="twitter:image" content="${image}"`,
    `name="twitter:image:alt" content="${imageAlt}"`,
    'id="main-content"',
  ]
  if (expected.date) {
    needles.push(
      'rel="alternate" type="text/markdown"',
      `href="${canonical}.md"`,
      `property="article:published_time" content="${expected.date}T00:00:00Z"`,
      'property="article:author" content="Furkan Köykıran"',
    )
  }
  if (expected.updated) {
    needles.push(`property="article:modified_time" content="${expected.updated}T00:00:00Z"`)
  }
  for (const needle of needles) {
    if (!html.includes(needle)) fail(`DIST_BLOG: ${rel} missing ${needle}`)
  }
  if ((html.match(/<meta name="description"/g) || []).length !== 1) {
    fail(`DIST_BLOG: ${rel} expected exactly 1 meta description`)
  }
  if ((html.match(/property="og:image"/g) || []).length !== 1) {
    fail(`DIST_BLOG: ${rel} expected exactly 1 og:image`)
  }
  const textOnly = html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
  if (textOnly.includes('\u2014')) fail(`EM_DASH: dist/${rel}`)
  if (BANNED_PHRASES.test(textOnly)) fail(`BANNED_PHRASE: dist/${rel}`)
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(textOnly)) fail(`EMOJI_FOUND: dist/${rel}`)
  const parsed = readSingleJsonLd(html)
  if (parsed.error) {
    fail(`DIST_BLOG_JSONLD: ${rel} ${parsed.error}`)
  } else {
    const graph = parsed.data?.['@graph'] || []
    const org = graph.find((node) => node['@type'] === 'Organization')
    const website = graph.find((node) => node['@type'] === 'WebSite')
    const blog = graph.find((node) => node['@type'] === 'Blog')
    if (!org) fail(`DIST_BLOG_JSONLD: ${rel} missing Organization`)
    if (!website) fail(`DIST_BLOG_JSONLD: ${rel} missing WebSite`)
    const breadcrumb = graph.find((node) => node['@type'] === 'BreadcrumbList')
    if (!breadcrumb) {
      fail(`DIST_BLOG_JSONLD: ${rel} missing BreadcrumbList`)
    } else {
      if (breadcrumb['@id'] !== `${canonical}#breadcrumb`) {
        fail(`DIST_BLOG_JSONLD: ${rel} BreadcrumbList @id drift`)
      }
      const items = Array.isArray(breadcrumb.itemListElement) ? breadcrumb.itemListElement : []
      const expectedItems = [
        expected.locale === 'tr' ? 'https://ftooling.dev/tr/' : 'https://ftooling.dev/',
        `https://ftooling.dev${copy.index}`,
        ...(expected.date ? [canonical] : []),
      ]
      if (items.length !== expectedItems.length) {
        fail(`DIST_BLOG_JSONLD: ${rel} BreadcrumbList expected ${expectedItems.length} items`)
      }
      items.forEach((item, index) => {
        if (item['@type'] !== 'ListItem') fail(`DIST_BLOG_JSONLD: ${rel} breadcrumb item ${index + 1} type drift`)
        if (item.position !== index + 1) fail(`DIST_BLOG_JSONLD: ${rel} breadcrumb item ${index + 1} position drift`)
        if (!item.name) fail(`DIST_BLOG_JSONLD: ${rel} breadcrumb item ${index + 1} missing name`)
        if (item.item !== expectedItems[index]) {
          fail(`DIST_BLOG_JSONLD: ${rel} breadcrumb item ${index + 1} url drift (${item.item})`)
        }
      })
    }
    if (website && website.inLanguage !== copy.inLanguage) {
      fail(`DIST_BLOG_JSONLD: ${rel} WebSite inLanguage drift`)
    }
    if (!blog) fail(`DIST_BLOG_JSONLD: ${rel} missing Blog`)
    else {
      if (blog.inLanguage !== copy.inLanguage) fail(`DIST_BLOG_JSONLD: ${rel} Blog inLanguage drift`)
      if (blog.name !== copy.title) fail(`DIST_BLOG_JSONLD: ${rel} Blog name drift`)
      if (blog.url !== `https://ftooling.dev${copy.index}`) fail(`DIST_BLOG_JSONLD: ${rel} Blog url drift`)
      if (blog['@id'] !== `https://ftooling.dev${copy.index}#blog`) {
        fail(`DIST_BLOG_JSONLD: ${rel} Blog @id drift`)
      }
      const refs = Array.isArray(blog.blogPost) ? blog.blogPost : []
      if (refs.length !== BLOG_POSTS[expected.locale].length) {
        fail(`DIST_BLOG_JSONLD: ${rel} expected ${BLOG_POSTS[expected.locale].length} blogPost refs`)
      }
      for (const ref of refs) {
        if (ref.inLanguage !== copy.inLanguage) fail(`DIST_BLOG_JSONLD: ${rel} blogPost ref inLanguage drift`)
        if (!ref.url?.startsWith(`https://ftooling.dev/${copy.htmlDir}/`)) {
          fail(`DIST_BLOG_JSONLD: ${rel} blogPost ref url drift (${ref.url})`)
        }
        const refPost = BLOG_POSTS[expected.locale].find(
          (item) => `https://ftooling.dev${item.path}` === ref.url,
        )
        if (!refPost) {
          fail(`DIST_BLOG_JSONLD: ${rel} unknown blogPost ref (${ref.url})`)
          continue
        }
        const refImages = Array.isArray(ref.image) ? ref.image : []
        const refPreview = `https://ftooling.dev${blogPreviewPath(expected.locale, refPost.slug)}`
        const refCover = `https://ftooling.dev${blogCoverPath(expected.locale, refPost.slug)}`
        if (
          !refImages.some(
            (img) =>
              img?.['@type'] === 'ImageObject' &&
              img.url === refPreview &&
              img.width === 1200 &&
              img.height === 630,
          )
        ) {
          fail(`DIST_BLOG_JSONLD: ${rel} blogPost ref ${refPost.slug} missing 1200x630 preview image`)
        }
        if (
          !refImages.some(
            (img) =>
              img?.['@type'] === 'ImageObject' &&
              img.url === refCover &&
              img.width === 1600 &&
              img.height === 900,
          )
        ) {
          fail(`DIST_BLOG_JSONLD: ${rel} blogPost ref ${refPost.slug} missing cover image`)
        }
        if (ref.keywords !== refPost.tags.join(', ')) {
          fail(`DIST_BLOG_JSONLD: ${rel} blogPost ref ${refPost.slug} keywords drift`)
        }
        if (ref.author?.['@type'] !== 'Person' || !ref.author?.url) {
          fail(`DIST_BLOG_JSONLD: ${rel} blogPost ref ${refPost.slug} author drift`)
        }
        if (ref.publisher?.name !== 'ftooling') {
          fail(`DIST_BLOG_JSONLD: ${rel} blogPost ref ${refPost.slug} publisher drift`)
        }
        if (ref.mainEntityOfPage !== ref.url) {
          fail(`DIST_BLOG_JSONLD: ${rel} blogPost ref ${refPost.slug} mainEntityOfPage drift`)
        }
      }
    }
    if (expected.date) {
      const posting = graph.find((node) => node['@type'] === 'BlogPosting')
      if (!posting) fail(`DIST_BLOG_JSONLD: ${rel} missing BlogPosting`)
      else {
        if (posting.headline !== expected.postTitle) fail(`DIST_BLOG_JSONLD: ${rel} headline drift`)
        if (posting.description !== expected.description) fail(`DIST_BLOG_JSONLD: ${rel} description drift`)
        if (posting.datePublished !== expected.date) fail(`DIST_BLOG_JSONLD: ${rel} datePublished drift`)
        if (posting.dateModified !== (expected.updated ?? expected.date)) {
          fail(`DIST_BLOG_JSONLD: ${rel} dateModified drift`)
        }
        if (posting.url !== canonical) fail(`DIST_BLOG_JSONLD: ${rel} url drift`)
        if (posting.mainEntityOfPage !== canonical) fail(`DIST_BLOG_JSONLD: ${rel} mainEntityOfPage drift`)
        if (posting.inLanguage !== copy.inLanguage) fail(`DIST_BLOG_JSONLD: ${rel} inLanguage drift`)
        const expectedPreview = `https://ftooling.dev${blogPreviewPath(expected.locale, expected.slug)}`
        const expectedCover = `https://ftooling.dev${blogCoverPath(expected.locale, expected.slug)}`
        const postingImages = Array.isArray(posting.image) ? posting.image : []
        if (
          !postingImages.some(
            (img) =>
              img?.['@type'] === 'ImageObject' &&
              img.url === expectedPreview &&
              img.width === 1200 &&
              img.height === 630,
          )
        ) {
          fail(`DIST_BLOG_JSONLD: ${rel} missing 1200x630 preview image`)
        }
        if (
          !postingImages.some(
            (img) =>
              img?.['@type'] === 'ImageObject' &&
              img.url === expectedCover &&
              img.width === 1600 &&
              img.height === 900,
          )
        ) {
          fail(`DIST_BLOG_JSONLD: ${rel} missing cover image`)
        }
        if (posting.keywords !== (expected.tags ?? []).join(', ')) {
          fail(`DIST_BLOG_JSONLD: ${rel} keywords drift`)
        }
        if (posting.author?.['@type'] !== 'Person') fail(`DIST_BLOG_JSONLD: ${rel} author type drift`)
        if (posting.author?.name !== 'Furkan Köykıran') fail(`DIST_BLOG_JSONLD: ${rel} author name drift`)
        if (posting.author?.url !== 'https://github.com/furkankoykiran') fail(`DIST_BLOG_JSONLD: ${rel} author url drift`)
        if (posting.publisher?.['@type'] !== 'Organization') fail(`DIST_BLOG_JSONLD: ${rel} publisher type drift`)
        if (posting.publisher?.name !== 'ftooling') fail(`DIST_BLOG_JSONLD: ${rel} publisher name drift`)
        if (posting.publisher?.url !== 'https://ftooling.dev') fail(`DIST_BLOG_JSONLD: ${rel} publisher url drift`)
        if (posting.isPartOf?.['@id'] !== `https://ftooling.dev${copy.index}#blog`) {
          fail(`DIST_BLOG_JSONLD: ${rel} isPartOf drift`)
        }
      }
    }
  }
  checkLinks(rel, html)
}

function checkBlogFcodeLinks(rel, html, locale) {
  const anchors = [...html.matchAll(/<a\b[^>]*href="(https:\/\/ftooling\.dev\/fcode[^"]*)"[^>]*>/g)]
  if (!anchors.length) fail(`BLOG_FCODE: ${rel} missing fcode docs link`)
  for (const match of anchors) {
    const tag = match[0]
    const href = match[1]
    if (!tag.includes('target="_self"')) fail(`BLOG_FCODE: ${rel} ${href} must use target="_self"`)
    if (locale === 'tr') {
      if (!href.startsWith('https://ftooling.dev/fcode/tr/')) {
        fail(`BLOG_FCODE: ${rel} TR post links to non-TR fcode URL ${href}`)
      }
    } else if (href.startsWith('https://ftooling.dev/fcode/tr/')) {
      fail(`BLOG_FCODE: ${rel} EN post links to TR fcode URL ${href}`)
    }
  }
  const expected = locale === 'tr' ? 'https://ftooling.dev/fcode/tr/' : 'https://ftooling.dev/fcode/'
  if (!anchors.some((match) => match[1] === expected)) {
    fail(`BLOG_FCODE: ${rel} missing ${expected}`)
  }
}

function checkBlogPages() {
  const seenTitles = new Set()
  const seenDescriptions = new Set()
  for (const locale of BLOG_LOCALES) {
    const copy = BLOG_COPY[locale]
    const posts = BLOG_POSTS[locale]
    const indexPath = path.join(DIST, copy.indexHtml)
    if (!fs.existsSync(indexPath)) {
      fail(`DIST_BLOG: missing ${copy.indexHtml}`)
    } else {
      const html = fs.readFileSync(indexPath, 'utf8')
      checkBlogHead(copy.indexHtml, html, {
        locale,
        title: copy.title,
        description: copy.description,
        ogType: 'website',
      })
      const featuredSlug = [...posts].sort((left, right) => right.date.localeCompare(left.date))[0]?.slug
      const imageTags = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0])
      const anchorTags = [...html.matchAll(/<a\b[^>]*>/g)].map((match) => match[0])
      const titleHeadings = [
        ...html.matchAll(/<h2\b[^>]*class="[^"]*blog-(?:featured|card)-title[^"]*"[^>]*>\s*(<a\b[^>]*>)/g),
      ]
      for (const post of posts) {
        if (post.path !== `${copy.index}${post.slug}`) {
          fail(`DIST_BLOG: ${locale} post path drift (${post.path})`)
        }
        if (!html.includes(`href="${post.path}"`)) fail(`DIST_BLOG: ${locale} index missing link to ${post.path}`)
        if (!html.includes(post.title)) fail(`DIST_BLOG: ${locale} index missing title ${post.title}`)
        const indexCover = blogCoverPath(locale, post.slug)
        const indexCoverSmall = blogCoverSmallPath(locale, post.slug)
        if (!html.includes(`srcset="${indexCoverSmall} 640w, ${indexCover} 1600w"`)) {
          fail(`DIST_BLOG: ${locale} index missing responsive srcset for ${post.slug}`)
        }
        const coverImg = imageTags.find((tag) => tag.includes(`src="${indexCover}"`))
        if (!coverImg) {
          fail(`DIST_BLOG: ${locale} index missing cover image tag for ${post.slug}`)
        } else {
          const expectedSizes = post.slug === featuredSlug ? BLOG_FEATURED_SIZES : BLOG_CARD_SIZES
          if (!coverImg.includes(`sizes="${expectedSizes}"`)) {
            fail(`DIST_BLOG: ${locale} index cover ${post.slug} sizes drift`)
          }
          if (!coverImg.includes('alt=""')) {
            fail(`DIST_BLOG: ${locale} index cover ${post.slug} must have empty alt`)
          }
        }
        const coverLink = anchorTags.find(
          (tag) => tag.includes('blog-cover') && tag.includes(`href="${post.path}"`),
        )
        if (!coverLink) {
          fail(`DIST_BLOG: ${locale} index missing cover link for ${post.slug}`)
        } else {
          if (!coverLink.includes('aria-hidden="true"')) {
            fail(`DIST_BLOG: ${locale} index cover link ${post.slug} must be aria-hidden`)
          }
          if (!coverLink.includes('tabindex="-1"')) {
            fail(`DIST_BLOG: ${locale} index cover link ${post.slug} must have tabindex -1`)
          }
        }
        const titleLink = titleHeadings.find((match) => match[1].includes(`href="${post.path}"`))
        if (!titleLink) {
          fail(`DIST_BLOG: ${locale} index missing visible title link for ${post.slug}`)
        } else {
          if (titleLink[1].includes('aria-hidden') || titleLink[1].includes('tabindex="-1"')) {
            fail(`DIST_BLOG: ${locale} index title link ${post.slug} must remain accessible`)
          }
        }
      }
      if (!html.includes(`href="${copy.rss}"`)) fail(`DIST_BLOG: ${locale} index missing visible RSS link`)
      if (!html.includes(`href="${copy.index}"`)) fail(`DIST_BLOG: ${locale} index missing blog nav link`)
      if (!html.includes('class="blog-featured"')) fail(`DIST_BLOG: ${locale} index missing featured card`)
      if (!html.includes('class="blog-grid"')) fail(`DIST_BLOG: ${locale} index missing post grid`)
      if (!html.includes('lang-switch')) fail(`DIST_BLOG: ${locale} index missing language switcher`)
      const counter = locale === 'tr' ? '/blog/' : '/tr/blog/'
      if (!html.includes(`href="${counter}"`)) fail(`DIST_BLOG: ${locale} index missing counterpart link ${counter}`)
    }

    for (const post of posts) {
      const titleLength = [...post.metaTitle].length
      if (titleLength === 0 || titleLength > 60) {
        fail(`DIST_BLOG_META: ${locale}/${post.slug} title tag is ${titleLength} chars (max 60)`)
      }
      if (!/\? \| ftooling$/.test(post.metaTitle)) {
        fail(`DIST_BLOG_META: ${locale}/${post.slug} title tag must ask a question and end with | ftooling`)
      }
      const descriptionLength = [...post.description].length
      if (descriptionLength < 120 || descriptionLength > 155) {
        fail(
          `DIST_BLOG_META: ${locale}/${post.slug} description is ${descriptionLength} chars (target 120-155)`,
        )
      }
      if (seenTitles.has(post.metaTitle)) fail(`DIST_BLOG_META: duplicate title tag ${post.metaTitle}`)
      seenTitles.add(post.metaTitle)
      if (seenDescriptions.has(post.description)) {
        fail(`DIST_BLOG_META: duplicate description for ${locale}/${post.slug}`)
      }
      seenDescriptions.add(post.description)
      if (!Array.isArray(post.related) || post.related.length < 2) {
        fail(`DIST_BLOG_LINKS: ${locale}/${post.slug} needs two related posts`)
      } else {
        if (post.related.includes(post.slug)) {
          fail(`DIST_BLOG_LINKS: ${locale}/${post.slug} must not relate to itself`)
        }
        for (const relatedSlug of post.related) {
          if (!posts.some((item) => item.slug === relatedSlug)) {
            fail(`DIST_BLOG_LINKS: ${locale}/${post.slug} unknown related post ${relatedSlug}`)
          }
        }
      }
      const rel = `${copy.htmlDir}/${post.slug}.html`
      const file = path.join(DIST, rel)
      if (!fs.existsSync(file)) {
        fail(`DIST_BLOG: missing ${rel}`)
        continue
      }
      const html = fs.readFileSync(file, 'utf8')
      checkBlogHead(rel, html, {
        locale,
        slug: post.slug,
        title: post.metaTitle,
        description: post.description,
        ogType: 'article',
        date: post.date,
        updated: post.updated,
        postTitle: post.title,
        tags: post.tags,
      })
      if (!html.includes('class="post-title"')) fail(`DIST_BLOG: ${rel} missing post title header`)
      const coverRel = blogCoverPath(locale, post.slug)
      const coverSmallRel = blogCoverSmallPath(locale, post.slug)
      const previewRel = blogPreviewPath(locale, post.slug)
      if (!html.includes(`src="${coverRel}"`)) fail(`DIST_BLOG: ${rel} missing cover image`)
      if (!html.includes(`alt="${blogCoverAlt(locale, post.slug)}"`)) {
        fail(`DIST_BLOG: ${rel} missing descriptive cover alt`)
      }
      if (!html.includes(`srcset="${coverSmallRel} 640w, ${coverRel} 1600w"`)) {
        fail(`DIST_BLOG: ${rel} missing responsive cover srcset`)
      }
      const postCoverImg = [...html.matchAll(/<img\b[^>]*>/g)]
        .map((match) => match[0])
        .find((tag) => tag.includes(`src="${coverRel}"`))
      if (!postCoverImg) {
        fail(`DIST_BLOG: ${rel} missing post cover image tag`)
      } else {
        if (!postCoverImg.includes(`sizes="${BLOG_POST_COVER_SIZES}"`)) {
          fail(`DIST_BLOG: ${rel} post cover sizes drift`)
        }
        const expectedAlt = blogCoverAlt(locale, post.slug)
        if (!postCoverImg.includes(`alt="${expectedAlt}"`)) {
          fail(`DIST_BLOG: ${rel} post cover alt drift`)
        }
      }
      if (!html.includes('width="1600"') || !html.includes('height="900"')) {
        fail(`DIST_BLOG: ${rel} missing cover dimensions`)
      }
      const markdownFile = path.join(DIST, copy.htmlDir, `${post.slug}.md`)
      const sourceMarkdown = path.join(ROOT, copy.htmlDir, `${post.slug}.md`)
      if (!fs.existsSync(markdownFile)) {
        fail(`DIST_BLOG_MD: missing ${copy.htmlDir}/${post.slug}.md`)
      } else if (!fs.existsSync(sourceMarkdown)) {
        fail(`DIST_BLOG_MD: missing source ${copy.htmlDir}/${post.slug}.md`)
      } else if (!fs.readFileSync(markdownFile).equals(fs.readFileSync(sourceMarkdown))) {
        fail(`DIST_BLOG_MD: ${copy.htmlDir}/${post.slug}.md does not match its source file`)
      }
      const relatedSection = html.match(
        /<section[^>]*class="post-related"[^>]*>([\s\S]*?)<\/section>/,
      )
      if (!relatedSection) {
        fail(`DIST_BLOG_LINKS: ${rel} missing related posts section`)
      } else {
        const renderedRelated = [...relatedSection[1].matchAll(/<a\b[^>]*>/g)]
          .map((match) => match[0])
          .filter((tag) => tag.includes('post-related-link'))
          .map((tag) => tag.match(/\bhref="([^"]+)"/)?.[1])
          .filter(Boolean)
        const expectedRelated = (post.related ?? []).map(
          (relatedSlug) => `${copy.index}${relatedSlug}`,
        )
        if (JSON.stringify(renderedRelated) !== JSON.stringify(expectedRelated)) {
          fail(
            `DIST_BLOG_LINKS: ${rel} related section links drift (${renderedRelated.join(', ')})`,
          )
        }
        const bodyStartIndex = html.indexOf('<div class="post-body">')
        const navIndex = html.indexOf('class="post-nav"', bodyStartIndex)
        const postBodyHtml =
          bodyStartIndex >= 0
            ? html.slice(bodyStartIndex, navIndex >= 0 ? navIndex : undefined)
            : ''
        for (const href of expectedRelated) {
          if (postBodyHtml.includes(`href="${href}"`)) {
            fail(`DIST_BLOG_LINKS: ${rel} related link ${href} repeated in post body`)
          }
        }
      }
      const bodyStart = html.indexOf('<div class="post-body">')
      const firstParagraph =
        bodyStart >= 0 ? html.slice(bodyStart).match(/<p[^>]*>([\s\S]*?)<\/p>/) : null
      if (!firstParagraph) {
        fail(`DIST_BLOG: ${rel} missing first paragraph`)
      } else {
        const paragraphText = firstParagraph[1]
          .replace(/<[^>]+>/g, ' ')
          .replace(/&[a-z#0-9]+;/gi, ' ')
          .toLowerCase()
        const paragraphTokens = paragraphText.match(/[\p{L}\p{N}]+/gu) ?? []
        const titleTokens = (post.title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
          (token) => token.length >= 2 && !TITLE_STOPWORDS.has(token),
        )
        const matches = titleTokens.filter((token) =>
          paragraphTokens.some((word) => {
            if (token === word) return true
            if (/^\d+$/.test(token)) return false
            if (token.length < 4 || word.length < 4) return false
            return token.slice(0, 4) === word.slice(0, 4)
          }),
        )
        const required = Math.min(2, titleTokens.length)
        if (matches.length < required) {
          fail(
            `DIST_BLOG: ${rel} first paragraph does not answer the title (matched ${matches.join(', ')})`,
          )
        }
      }
      for (const [assetRel, w, h, maxBytes] of [
        [coverRel, 1600, 900, COVER_MAX_BYTES],
        [coverSmallRel, 640, 360, COVER_SMALL_MAX_BYTES],
        [previewRel, 1200, 630, PREVIEW_MAX_BYTES],
      ]) {
        const assetFile = path.join(DIST, assetRel.replace(/^\/+/, ''))
        if (!fs.existsSync(assetFile)) fail(`DIST_BLOG_MEDIA: missing ${assetRel}`)
        else {
          const info = pictureDimensions(assetFile)
          if (!info || info.width !== w || info.height !== h) {
            fail(`DIST_BLOG_MEDIA: bad dimensions ${assetRel}`)
          } else if (info.bytes >= maxBytes) {
            fail(`DIST_BLOG_MEDIA: ${assetRel} is ${info.bytes} bytes (>= ${maxBytes})`)
          }
        }
      }
      if (!html.includes('class="post-layout container"')) fail(`DIST_BLOG: ${rel} missing post layout grid`)
      if (!html.includes('class="post-body"')) fail(`DIST_BLOG: ${rel} missing post body`)
      if (!html.includes('class="post-progress"')) fail(`DIST_BLOG: ${rel} missing reading progress bar`)
      if (!html.includes('class="post-toc"')) fail(`DIST_BLOG: ${rel} missing desktop table of contents`)
      if (!html.includes('<details class="post-toc-mobile">')) {
        fail(`DIST_BLOG: ${rel} missing mobile table of contents details`)
      }
      if (!html.includes('class="post-nav"')) fail(`DIST_BLOG: ${rel} missing prev/next navigation`)
      if (!html.includes('class="post-cta"')) fail(`DIST_BLOG: ${rel} missing builder sign-off CTA`)
      if (!html.includes('class="post-diagram"')) fail(`DIST_BLOG: ${rel} missing post-diagram component`)
      if (!html.includes('class="post-diagram"') || !/<svg[^>]+viewBox=/.test(html)) {
        fail(`DIST_BLOG: ${rel} missing inline SVG diagram`)
      }
      if (!/class="language-[a-z]+/.test(html)) {
        fail(`DIST_BLOG: ${rel} expected syntax-highlighted code block`)
      }
      const bodyText = html
        .replace(/<script[\s\S]*?<\/script>/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
      if (bodyText.length < 3000) fail(`DIST_BLOG: ${rel} post body suspiciously short (${bodyText.length})`)
      if (html.includes(RETIRED_VERSION)) fail(`STALE_VERSION: dist/${rel}`)
      if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(bodyText)) fail(`EMOJI_FOUND: dist/${rel}`)
      checkBlogFcodeLinks(rel, html, locale)
      const counter = locale === 'tr' ? '/blog/' : '/tr/blog/'
      const counterpart = locale === 'tr' ? `/blog/${post.slug}` : `/tr/blog/${post.slug}`
      if (!html.includes(`href="${counter}"`)) fail(`DIST_BLOG: ${rel} missing locale index link ${counter}`)
      if (!html.includes(`href="${counterpart}"`)) fail(`DIST_BLOG: ${rel} missing locale switcher link ${counterpart}`)
    }

    const rssPath = path.join(DIST, copy.htmlDir, 'rss.xml')
    if (!fs.existsSync(rssPath)) {
      fail(`DIST_BLOG: missing ${copy.htmlDir}/rss.xml`)
    } else {
      const rss = fs.readFileSync(rssPath, 'utf8')
      for (const needle of [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0"',
        `<title>${escapeXml(copy.rssTitle)}</title>`,
        `<link>https://ftooling.dev${copy.index}</link>`,
        `href="https://ftooling.dev${copy.rss}"`,
        `<language>${copy.rssLanguage}</language>`,
      ]) {
        if (!rss.includes(needle)) fail(`BLOG_RSS: ${copy.rss} missing ${needle}`)
      }
      for (const post of posts) {
        const url = `https://ftooling.dev${post.path}`
        for (const needle of [
          `<link>${url}</link>`,
          `<guid isPermaLink="true">${url}</guid>`,
          `<title>${escapeXml(post.title)}</title>`,
          `url="https://ftooling.dev${blogPreviewPath(locale, post.slug)}"`,
        ]) {
          if (!rss.includes(needle)) fail(`BLOG_RSS: ${copy.rss} missing ${needle}`)
        }
      }
      if (rss.includes('\u2014')) fail(`EM_DASH: ${copy.htmlDir}/rss.xml`)
      if (rss.includes(RETIRED_VERSION)) fail(`STALE_VERSION: ${copy.htmlDir}/rss.xml`)
      const links = [...rss.matchAll(/<link>([^<]+)<\/link>/g)].map((match) => match[1])
      for (const link of links) {
        if (!link.startsWith('https://ftooling.dev/')) fail(`BLOG_RSS: unexpected link ${link}`)
      }
      const items = [...rss.matchAll(/<item>/g)].length
      if (items !== posts.length) fail(`BLOG_RSS: ${copy.rss} expected ${posts.length} items, found ${items}`)
    }
  }
  checkBlogLocaleParity()
}

function checkBlogLocaleParity() {
  for (const slug of BLOG_POSTS.en.map((post) => post.slug)) {
    const en = BLOG_POSTS.en.find((post) => post.slug === slug)
    const tr = BLOG_POSTS.tr.find((post) => post.slug === slug)
    if (!en || !tr) {
      fail(`BLOG_PARITY: missing EN or TR post for ${slug}`)
      continue
    }
    for (const field of ['date', 'updated', 'readingMinutes']) {
      if (en[field] !== tr[field]) {
        fail(`BLOG_PARITY: ${slug} ${field} differs between EN and TR`)
      }
    }
    const bodyOf = (file) =>
      fs
        .readFileSync(file, 'utf8')
        .split(/^---[ \t]*$/m)
        .slice(2)
        .join('---')
    const enSource = bodyOf(path.join(ROOT, 'blog', `${slug}.md`))
    const trSource = bodyOf(path.join(ROOT, 'tr', 'blog', `${slug}.md`))
    for (const [label, pattern] of [
      ['fenced code blocks', /^```/gm],
      ['figures', /<figure\b/g],
      ['diagrams', /<svg\b/g],
    ]) {
      const enCount = (enSource.match(pattern) ?? []).length
      const trCount = (trSource.match(pattern) ?? []).length
      if (enCount !== trCount) {
        fail(`BLOG_PARITY: ${slug} ${label} differ between EN (${enCount}) and TR (${trCount})`)
      }
    }
  }
}

function productAltPaths(slug, locale) {
  const en = productPagePath(slug, 'en')
  const tr = productPagePath(slug, 'tr')
  return { en, tr, xDefault: en, canonical: locale === 'tr' ? tr : en }
}

function markdownWordCount(text) {
  const body = text.split(/^---[ \t]*$/m).slice(2).join('---')
  return body
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#`*_\[\]()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length
}

function hasAnchorHref(html, href) {
  return [...html.matchAll(/<a\b[^>]*>/g)].some((match) => {
    const value = match[0].match(/\bhref="([^"]*)"/)?.[1]
    return value?.replaceAll('&amp;', '&') === href
  })
}

function checkProductPages(release) {
  const seenTitles = new Set([
    'fcode · open source Rust coding agent | ftooling',
    'fcode · açık kaynak Rust kodlama ajanı | ftooling',
    ...Object.values(BLOG_COPY).map((copy) => copy.title),
    ...BLOG_POSTS.en.map((post) => post.metaTitle),
    ...BLOG_POSTS.tr.map((post) => post.metaTitle),
  ])
  const seenDescriptions = new Set([
    'fcode is an open source coding agent that runs on your computer. In the v1.0.6 Ubuntu benchmark, fcode --version took 1.27 ms and peaked at 4.1 MiB RSS.',
    'fcode bilgisayarında çalışan açık kaynak bir kodlama ajanı. v1.0.6 Ubuntu kıyaslamasında fcode --version 1,27 ms sürdü ve tepe RSS 4,1 MiB oldu.',
    ...Object.values(BLOG_COPY).map((copy) => copy.description),
    ...BLOG_POSTS.en.map((post) => post.description),
    ...BLOG_POSTS.tr.map((post) => post.description),
  ])
  const ogHashes = new Map()
  for (const slug of PRODUCT_SLUGS) {
    const page = PRODUCT_PAGES[slug]
    if (!page) {
      fail(`PRODUCT_META: missing metadata for ${slug}`)
      continue
    }
    if (!/^https:\/\/github\.com\/ftooling\/[a-z-]+$/.test(page.repo)) {
      fail(`PRODUCT_META: ${slug} invalid repo ${page.repo}`)
    }
    if (!page.releaseUrl.startsWith(`${page.repo}/releases/tag/`)) {
      fail(`PRODUCT_META: ${slug} invalid release URL ${page.releaseUrl}`)
    }
    if (!page.downloadUrl.startsWith(page.repo)) {
      fail(`PRODUCT_META: ${slug} invalid download URL ${page.downloadUrl}`)
    }
    if (!Array.isArray(page.operatingSystem) || page.operatingSystem.length === 0) {
      fail(`PRODUCT_META: ${slug} missing operatingSystem`)
    }
    if (slug === 'vertical-template') {
      if (page.checksumsUrl !== null) fail(`PRODUCT_META: ${slug} must not claim checksums`)
      if (page.trackMcpUrl !== null) fail(`PRODUCT_META: ${slug} must not claim TrackMCP listing`)
    } else {
      if (!page.checksumsUrl?.startsWith(`${page.repo}/releases/download/`)) {
        fail(`PRODUCT_META: ${slug} missing checksums URL`)
      }
      if (!page.trackMcpUrl?.startsWith('https://trackmcp.com/tool/ftooling--')) {
        fail(`PRODUCT_META: ${slug} missing TrackMCP URL`)
      }
    }

    for (const locale of ['en', 'tr']) {
      const copy = page[locale]
      if (!copy) {
        fail(`PRODUCT_META: ${slug} missing ${locale} copy`)
        continue
      }
      const isTr = locale === 'tr'
      const titleLength = [...copy.metaTitle].length
      if (titleLength < 30 || titleLength > 60) {
        fail(`PRODUCT_META: ${slug} ${locale} title is ${titleLength} chars (target 30-60)`)
      }
      const descriptionLength = [...copy.metaDescription].length
      if (descriptionLength < 110 || descriptionLength > 160) {
        fail(
          `PRODUCT_META: ${slug} ${locale} description is ${descriptionLength} chars (target 110-160)`,
        )
      }
      if (seenTitles.has(copy.metaTitle)) fail(`PRODUCT_META: duplicate title ${copy.metaTitle}`)
      seenTitles.add(copy.metaTitle)
      if (seenDescriptions.has(copy.metaDescription)) {
        fail(`PRODUCT_META: duplicate description for ${slug} ${locale}`)
      }
      seenDescriptions.add(copy.metaDescription)
      if (!copy.kicker || !copy.tagline || !Array.isArray(copy.facts) || copy.facts.length !== 3) {
        fail(`PRODUCT_META: ${slug} ${locale} missing kicker, tagline, or three facts`)
      }

      const sourcePath = isTr ? path.join('tr', slug, 'index.md') : path.join(slug, 'index.md')
      if (!fs.existsSync(path.join(ROOT, sourcePath))) {
        fail(`PRODUCT_SOURCE: missing ${sourcePath}`)
      } else {
        const source = fs.readFileSync(path.join(ROOT, sourcePath), 'utf8')
        if (!/^layout:\s*product\s*$/m.test(source)) {
          fail(`PRODUCT_SOURCE: ${sourcePath} must use layout: product`)
        }
        if (!new RegExp(`^slug:\\s*${slug}\\s*$`, 'm').test(source)) {
          fail(`PRODUCT_SOURCE: ${sourcePath} slug drift`)
        }
        if (!new RegExp(`^locale:\\s*${locale}\\s*$`, 'm').test(source)) {
          fail(`PRODUCT_SOURCE: ${sourcePath} locale drift`)
        }
        const words = markdownWordCount(source)
        if (words > 350) fail(`PRODUCT_SOURCE: ${sourcePath} is ${words} words (max 350)`)
      }

      const alts = productAltPaths(slug, locale)
      const canonical = `${SITE}${alts.canonical}`
      const lang = isTr ? 'tr-TR' : 'en-US'
      const ogLocale = isTr ? 'tr_TR' : 'en_US'
      const altLocale = isTr ? 'en_US' : 'tr_TR'
      const image = `${SITE}/og/${slug}-og-${locale}.png`
      const rel = isTr ? `tr/${slug}/index.html` : `${slug}/index.html`
      const file = path.join(DIST, rel)
      if (!fs.existsSync(file)) {
        fail(`DIST_PRODUCT: missing ${rel}`)
        continue
      }
      const html = fs.readFileSync(file, 'utf8')
      const needles = [
        `<html lang="${lang}"`,
        `<title>${copy.metaTitle}</title>`,
        `<meta name="description" content="${copy.metaDescription}">`,
        `rel="canonical" href="${canonical}"`,
        `rel="alternate" hreflang="en" href="${SITE}${alts.en}"`,
        `rel="alternate" hreflang="tr" href="${SITE}${alts.tr}"`,
        `rel="alternate" hreflang="x-default" href="${SITE}${alts.xDefault}"`,
        '<meta name="robots" content="index, follow, max-image-preview:large">',
        'rel="describedby" href="/llms.txt"',
        'property="og:type" content="website"',
        'property="og:site_name" content="ftooling"',
        `property="og:title" content="${copy.metaTitle}"`,
        `property="og:description" content="${copy.metaDescription}"`,
        `property="og:url" content="${canonical}"`,
        `property="og:locale" content="${ogLocale}"`,
        `property="og:locale:alternate" content="${altLocale}"`,
        `property="og:image" content="${image}"`,
        `property="og:image:secure_url" content="${image}"`,
        'property="og:image:type" content="image/png"',
        'property="og:image:width" content="1200"',
        'property="og:image:height" content="630"',
        `property="og:image:alt" content="${copy.ogImageAlt}"`,
        'name="twitter:card" content="summary_large_image"',
        `name="twitter:title" content="${copy.metaTitle}"`,
        `name="twitter:description" content="${copy.metaDescription}"`,
        `name="twitter:image" content="${image}"`,
        `name="twitter:image:alt" content="${copy.ogImageAlt}"`,
        'id="main-content"',
        `class="portal product-page"`,
        `data-locale="${locale}"`,
        `data-product="${slug}"`,
        'class="product-title"',
        `>${slug}</h1>`,
        `class="product-tagline"`,
        copy.tagline,
        'class="product-facts"',
        'class="product-actions"',
        'class="product-body"',
        'class="product-lead"',
        `src="/marks/${slug}-mark-on-dark.svg"`,
        `src="/marks/${slug}-mark-on-light.svg"`,
        `href="/${locale === 'tr' ? `tr/${slug}` : slug}/"`,
        `href="/${locale === 'tr' ? slug : `tr/${slug}`}/"`,
        copy.kicker,
        ...copy.facts.map((fact) => fact.value),
      ]
      for (const needle of needles) {
        if (!html.includes(needle)) fail(`DIST_PRODUCT: ${rel} missing ${needle}`)
      }
      if ((html.match(/<meta name="description"/g) || []).length !== 1) {
        fail(`DIST_PRODUCT: ${rel} expected exactly 1 meta description`)
      }
      if ((html.match(/property="og:image"/g) || []).length !== 1) {
        fail(`DIST_PRODUCT: ${rel} expected exactly 1 og:image`)
      }
      if ((html.match(/class="product-fact"/g) || []).length !== 3) {
        fail(`DIST_PRODUCT: ${rel} expected 3 fact cells`)
      }
      const textOnly = html
        .replace(/<script[\s\S]*?<\/script>/g, ' ')
        .replace(/<style[\s\S]*?<\/style>/g, ' ')
        .replace(/<[^>]+>/g, ' ')
      if (html.includes(RETIRED_VERSION)) fail(`STALE_VERSION: dist/${rel}`)
      if (html.includes('\u2014')) fail(`EM_DASH: dist/${rel}`)
      if (BANNED_PHRASES.test(textOnly)) fail(`BANNED_PHRASE: dist/${rel}`)
      for (const typo of DOUBLE_C_TYPOS) {
        if (html.includes(typo)) fail(`WORDMARK_TYPO: dist/${rel} (${typo})`)
      }
      if (isTr) {
        const lowerText = textOnly.toLowerCase()
        for (const phrase of BANNED_TR_PHRASES) {
          if (lowerText.includes(phrase)) fail(`BANNED_TR_PHRASE: dist/${rel} (${phrase})`)
        }
      }
      if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(textOnly)) {
        fail(`EMOJI_FOUND: dist/${rel}`)
      }

      for (const match of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
        const tag = match[0]
        const relTokens = (tag.match(/\brel="([^"]*)"/)?.[1] ?? '').split(/\s+/)
        if (!relTokens.includes('noopener') || !relTokens.includes('noreferrer')) {
          fail(`DIST_PRODUCT: ${rel} unsafe target=_blank anchor ${tag.slice(0, 120)}`)
        }
      }
      const fcodeBase = isTr
        ? 'https://ftooling.dev/fcode/tr/'
        : 'https://ftooling.dev/fcode/'
      const fcodeAnchors = [...html.matchAll(/<a\b[^>]*href="(https:\/\/ftooling\.dev\/fcode[^"]*)"[^>]*>/g)]
      if (!fcodeAnchors.length) fail(`DIST_PRODUCT: ${rel} missing fcode docs link`)
      for (const match of fcodeAnchors) {
        const tag = match[0]
        const href = match[1]
        if (!tag.includes('target="_self"')) {
          fail(`DIST_PRODUCT: ${rel} ${href} must use target="_self"`)
        }
        if (isTr && !href.startsWith(fcodeBase)) {
          fail(`DIST_PRODUCT: ${rel} TR page links to non-TR fcode URL ${href}`)
        }
        if (!isTr && href.startsWith('https://ftooling.dev/fcode/tr/')) {
          fail(`DIST_PRODUCT: ${rel} EN page links to TR fcode URL ${href}`)
        }
      }
      for (const href of [
        fcodeBase,
        `${fcodeBase}extensions`,
        page.repo,
        page.releaseUrl,
        page.downloadUrl,
        ...(page.checksumsUrl ? [page.checksumsUrl] : []),
        ...(page.trackMcpUrl ? [page.trackMcpUrl] : []),
      ]) {
        if (!hasAnchorHref(html, href)) fail(`DIST_PRODUCT: ${rel} missing anchor ${href}`)
      }
      if (page.trackMcpUrl === null && html.includes('trackmcp.com')) {
        fail(`DIST_PRODUCT: ${rel} must not claim a TrackMCP listing`)
      }

      const parsed = readSingleJsonLd(html)
      if (parsed.error) {
        fail(`DIST_PRODUCT_JSONLD: ${rel} ${parsed.error}`)
      } else {
        const graph = parsed.data?.['@graph'] || []
        const byType = (type) => graph.find((node) => node['@type'] === type)
        const org = byType('Organization')
        const website = byType('WebSite')
        const app = byType('SoftwareApplication')
        const breadcrumb = byType('BreadcrumbList')
        if (parsed.data?.['@context'] !== 'https://schema.org') {
          fail(`DIST_PRODUCT_JSONLD: ${rel} invalid @context`)
        }
        if (!org) fail(`DIST_PRODUCT_JSONLD: ${rel} missing Organization`)
        if (!website) fail(`DIST_PRODUCT_JSONLD: ${rel} missing WebSite`)
        if (!app) fail(`DIST_PRODUCT_JSONLD: ${rel} missing SoftwareApplication`)
        if (!breadcrumb) fail(`DIST_PRODUCT_JSONLD: ${rel} missing BreadcrumbList`)
        if (byType('FAQPage')) fail(`DIST_PRODUCT_JSONLD: ${rel} FAQPage must be absent`)
        if (org && !org.sameAs?.includes(page.repo)) {
          fail(`DIST_PRODUCT_JSONLD: ${rel} Organization sameAs missing ${page.repo}`)
        }
        if (website) {
          if (website['@id'] !== `${SITE}/#website`) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} WebSite @id drift`)
          }
          if (website.inLanguage !== lang) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} WebSite inLanguage drift`)
          }
        }
        if (app) {
          if (app.name !== slug) fail(`DIST_PRODUCT_JSONLD: ${rel} name drift`)
          if (app.applicationCategory !== 'DeveloperApplication') {
            fail(`DIST_PRODUCT_JSONLD: ${rel} applicationCategory drift`)
          }
          if (app.softwareVersion !== '0.1.0') {
            fail(`DIST_PRODUCT_JSONLD: ${rel} softwareVersion drift`)
          }
          if (app.license !== 'https://spdx.org/licenses/AGPL-3.0-or-later.html') {
            fail(`DIST_PRODUCT_JSONLD: ${rel} license drift`)
          }
          if (app.isAccessibleForFree !== true || app.offers?.price !== 0) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} offer drift`)
          }
          if (app.description !== copy.metaDescription) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} description drift`)
          }
          if (app.url !== canonical || app.mainEntityOfPage !== canonical) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} url drift`)
          }
          if (app.downloadUrl !== page.downloadUrl) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} downloadUrl drift`)
          }
          if (app.releaseNotes !== page.releaseUrl) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} releaseNotes drift`)
          }
          if (app.codeRepository !== page.repo) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} codeRepository drift`)
          }
          if (JSON.stringify(app.operatingSystem) !== JSON.stringify(page.operatingSystem)) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} operatingSystem drift`)
          }
          const images = Array.isArray(app.image) ? app.image : []
          if (
            !images.some(
              (img) =>
                img?.['@type'] === 'ImageObject' &&
                img.url === image &&
                img.width === 1200 &&
                img.height === 630,
            )
          ) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} missing 1200x630 product image`)
          }
          if (app.publisher?.['@id'] !== `${SITE}/#organization`) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} publisher drift`)
          }
          if (page.trackMcpUrl) {
            if (!Array.isArray(app.sameAs) || !app.sameAs.includes(page.trackMcpUrl)) {
              fail(`DIST_PRODUCT_JSONLD: ${rel} sameAs missing TrackMCP URL`)
            }
          } else if (app.sameAs !== undefined) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} sameAs must be absent without a listing`)
          }
        }
        if (breadcrumb) {
          if (breadcrumb['@id'] !== `${canonical}#breadcrumb`) {
            fail(`DIST_PRODUCT_JSONLD: ${rel} breadcrumb @id drift`)
          }
          const items = Array.isArray(breadcrumb.itemListElement)
            ? breadcrumb.itemListElement
            : []
          const expectedItems = [
            isTr ? `${SITE}/tr/` : `${SITE}/`,
            canonical,
          ]
          if (items.length !== 2) fail(`DIST_PRODUCT_JSONLD: ${rel} expected 2 breadcrumb items`)
          items.forEach((item, index) => {
            if (item['@type'] !== 'ListItem') {
              fail(`DIST_PRODUCT_JSONLD: ${rel} breadcrumb item ${index + 1} type drift`)
            }
            if (item.position !== index + 1) {
              fail(`DIST_PRODUCT_JSONLD: ${rel} breadcrumb item ${index + 1} position drift`)
            }
            if (item.item !== expectedItems[index]) {
              fail(`DIST_PRODUCT_JSONLD: ${rel} breadcrumb item ${index + 1} url drift`)
            }
          })
          if (items[1]?.name !== slug) fail(`DIST_PRODUCT_JSONLD: ${rel} breadcrumb name drift`)
        }
      }
      checkLinks(rel, html)

      const ogInfo = checkPngAsset(
        `og/${slug}-og-${locale}.png`,
        1200,
        630,
        20000,
        300000,
      )
      if (ogInfo) {
        const previous = ogHashes.get(ogInfo.sha256)
        if (previous) fail(`PRODUCT_OG: ${slug} ${locale} duplicates ${previous}`)
        else ogHashes.set(ogInfo.sha256, `${slug} ${locale}`)
      }
    }
  }
  if (release && release.tag === RETIRED_VERSION) fail('PRODUCT_PAGES: stale release state')
}

function checkPortalExtras(rel, html, locale) {
  const isTr = locale === 'tr'
  if (!html.includes('ftooling-locale')) fail(`PORTAL_LOCALE: ${rel} missing ftooling-locale sync`)
  if (html.includes('ft-locale')) fail(`PORTAL_LOCALE: ${rel} still references legacy ft-locale key`)
  const localeScript = html.match(/<script>[^<]*ftooling-locale[^<]*<\/script>/)?.[0] ?? ''
  if (!localeScript.includes('localStorage.setItem')) {
    fail(`PORTAL_LOCALE: ${rel} missing locale memory write in head script`)
  }
  if (!localeScript.includes('/tr/')) {
    fail(`PORTAL_LOCALE: ${rel} missing /tr/ locale handling in head script`)
  }

  const fcodeAnchors = [...html.matchAll(/<a\b[^>]*href="(https:\/\/ftooling\.dev\/fcode[^"]*)"[^>]*>/g)]
  if (!fcodeAnchors.length) fail(`PORTAL_FCODE: ${rel} has no fcode links`)
  for (const match of fcodeAnchors) {
    const tag = match[0]
    const href = match[1]
    if (!tag.includes('target="_self"')) fail(`PORTAL_FCODE: ${rel} ${href} must use target="_self"`)
    if (isTr) {
      if (!href.startsWith('https://ftooling.dev/fcode/tr/')) {
        fail(`PORTAL_FCODE: ${rel} TR page links to non-TR fcode URL ${href}`)
      }
    } else if (href.startsWith('https://ftooling.dev/fcode/tr/')) {
      fail(`PORTAL_FCODE: ${rel} EN page links to TR fcode URL ${href}`)
    }
  }
  const fcodeBase = isTr ? 'https://ftooling.dev/fcode/tr/' : 'https://ftooling.dev/fcode/'
  for (const suffix of ['', 'benchmarks', 'standards', 'security']) {
    if (!html.includes(`href="${fcodeBase}${suffix}"`)) {
      fail(`PORTAL_FCODE: ${rel} missing link ${fcodeBase}${suffix}`)
    }
  }
  const blogHref = isTr ? '/tr/blog/' : '/blog/'
  if (!html.includes(`href="${blogHref}"`)) fail(`PORTAL_BLOG: ${rel} missing blog link ${blogHref}`)
  for (const slug of PRODUCT_SLUGS) {
    const href = productPagePath(slug, locale)
    if (!html.includes(`href="${href}"`)) {
      fail(`PORTAL_PRODUCT: ${rel} missing product page link ${href}`)
    }
    if (!html.includes(`data-product-page="${slug}"`)) {
      fail(`PORTAL_PRODUCT: ${rel} missing product page link marker for ${slug}`)
    }
  }

  for (const needle of [
    'id="hero-title"',
    'data-hero-install',
    'data-install-command="npx"',
    'npx @ftooling/fcode',
    'data-install-command="one-line"',
    'data-speed-diagram',
    '/demo/home/session-dark.webp',
    '/demo/home/diff-dark.webp',
    '/demo/home/mission-dark.webp',
    `https://ftooling.dev/fcode/${isTr ? 'tr/' : ''}getting-started`,
    'id="addons"',
    'data-product="fsecurity"',
    'data-product="fmath"',
    'data-product="freverse"',
    'id="blog"',
  ]) {
    if (!html.includes(needle)) fail(`PORTAL_HOME: ${rel} missing ${needle}`)
  }
  if (!html.includes('npm, Homebrew')) fail(`PORTAL_HOME: ${rel} missing package manager names`)
  const homePosts = (BLOG_POSTS[locale] || [])
    .slice()
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, 3)
  const prefix = isTr ? '/tr' : ''
  for (const post of homePosts) {
    if (!html.includes(`href="${post.path}"`)) {
      fail(`PORTAL_HOME: ${rel} missing newest post link ${post.path}`)
    }
    if (!html.includes(`/blog/covers/${post.slug}.webp`)) {
      fail(`PORTAL_HOME: ${rel} missing cover for ${post.slug}`)
    }
  }
  if (!html.includes(`src="${prefix}/blog/covers/${homePosts[0].slug}.webp"`)) {
    fail(`PORTAL_HOME: ${rel} missing newest post cover`)
  }
  if (/\u2014/.test(html)) fail(`EM_DASH: ${rel}`)
}

function checkSurfaceMediaBudget() {
  for (const finding of auditDemoBudgets(path.join(DIST, 'demo'))) {
    fail(`MEDIA_BUDGET: ${finding}`)
  }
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

  checkSourceText()

  const enHtml = checkDistHtml('index.html', release, {
    lang: 'en-US',
    inLanguage: 'en-US',
    title: 'fcode · open source Rust coding agent | ftooling',
    description:
      'fcode is an open source coding agent that runs on your computer. In the v1.0.6 Ubuntu benchmark, fcode --version took 1.27 ms and peaked at 4.1 MiB RSS.',
    canonical: 'https://ftooling.dev/',
    ogLocale: 'en_US',
    altLocale: 'tr_TR',
    ogImageUrl: 'https://ftooling.dev/og-image-en.png',
    ogImageAlt:
      'ftooling card: Autonomous agent tools for the hard verticals. One native Rust core; fcode is shipped, fsecurity, fmath, and freverse ship v0.1.0 preview releases, vertical-template is a v0.1.0 source template.',
  })
  const trHtml = checkDistHtml('tr/index.html', release, {
    lang: 'tr-TR',
    inLanguage: 'tr-TR',
    title: 'fcode · açık kaynak Rust kodlama ajanı | ftooling',
    description:
      "fcode bilgisayarında çalışan açık kaynak bir kodlama ajanı. v1.0.6 Ubuntu kıyaslamasında fcode --version 1,27 ms sürdü ve tepe RSS 4,1 MiB oldu.",
    canonical: 'https://ftooling.dev/tr/',
    ogLocale: 'tr_TR',
    altLocale: 'en_US',
    ogImageUrl: 'https://ftooling.dev/og-image-tr.png',
    ogImageAlt:
      'ftooling kartı: Zorlu alanlar için otonom ajan araçları. Tek yerel Rust çekirdeği; fcode yayında, fsecurity, fmath ve freverse v0.1.0 önizleme sürümleri yayınlıyor, vertical-template v0.1.0 kaynak şablonu.',
  })
  if (enHtml) {
    checkLinks('index.html', enHtml)
    checkPortalExtras('index.html', enHtml, 'en')
  }
  if (trHtml) {
    checkLinks('tr/index.html', trHtml)
    checkPortalExtras('tr/index.html', trHtml, 'tr')
  }
  checkBlogPages(release)
  checkProductPages(release)

  checkSitemap(release)
  checkPublicFiles(release)
  for (const finding of auditSeoLengths(DIST).violations) fail(finding)
  checkSurfaceMediaBudget()
  for (const result of auditMediaDir(path.join(DIST, 'demo'), { labelPrefix: 'demo/' })) {
    for (const finding of result.findings) fail(`MEDIA_GATE: ${finding}`)
  }

  if (errors.length > 0) {
    for (const item of errors) console.error(item)
    console.error(`SITE_VERIFY_FAIL (${errors.length})`)
    process.exit(1)
  }
  console.log(`SITE_VERIFY_OK (${release.tag}, ${release.source})`)
}

main()
