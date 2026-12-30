// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type HeadConfig } from 'vitepress'
import { COPY } from './theme/copy.ts'
import {
  PRODUCT_PAGES,
  PRODUCT_SLUGS,
  productPagePath,
} from './data/product-pages.mjs'
import { blogCoverPath, blogPreviewAlt, blogPreviewPath } from '../scripts/blog-assets.mjs'

interface ReleaseMeta {
  tag: string
  version: string
  publishedAt: string
  htmlUrl: string
  checksumsUrl: string
  source: string
}

interface BlogPostMeta {
  slug: string
  path: string
  title: string
  metaTitle: string
  description: string
  date: string
  updated?: string
  readingMinutes: number
  tags: string[]
  related: string[]
}

type BlogLocale = 'en' | 'tr'

const release = JSON.parse(
  readFileSync(new URL('./generated/release.json', import.meta.url), 'utf8'),
) as ReleaseMeta
const BLOG_POSTS = JSON.parse(
  readFileSync(new URL('./data/blog-posts.json', import.meta.url), 'utf8'),
) as Record<BlogLocale, BlogPostMeta[]>

const SITE = 'https://ftooling.dev'
const GITHUB = 'https://github.com/ftooling'
const repoUrl = 'https://github.com/ftooling/fcode'
const BLOG_TITLE: Record<BlogLocale, string> = {
  en: 'Engineering blog · ftooling tools',
  tr: 'Mühendislik blogu · ftooling araçları',
}
const BLOG_DESCRIPTION: Record<BlogLocale, string> = {
  en: 'Short posts about fcode, a local coding agent written in Rust: your files, your keys, its sandbox and its add-ons. One idea in each post.',
  tr: 'Rust ile yazılmış yerel kodlama ajanı fcode üzerine kısa yazılar: dosyaların, anahtarların, sandbox ve eklentiler. Her yazıda tek konu.',
}
const BLOG_INDEX: Record<BlogLocale, string> = {
  en: '/blog/',
  tr: '/tr/blog/',
}

const SOFTWARE_DESCRIPTION = {
  en: 'Native Rust coding agent: one event-sourced daemon behind CLI, Ratatui TUI, Tauri v2 desktop, MCP, ACP, and built-in /swarm.',
  tr: 'Yerel Rust kodlama ajanı: CLI, Ratatui TUI, Tauri v2 masaüstü, MCP, ACP ve yerleşik /swarm tek olay kaynaklı bir daemon üzerinde çalışır.',
}

const SOFTWARE_LICENSE = 'https://spdx.org/licenses/AGPL-3.0-or-later.html'

function organizationNode() {
  return {
    '@type': 'Organization',
    '@id': `${SITE}/#organization`,
    name: 'ftooling',
    url: `${SITE}/`,
    email: 'hello@ftooling.dev',
    logo: {
      '@type': 'ImageObject',
      '@id': `${SITE}/#logo`,
      url: `${SITE}/icon-512.png`,
      contentUrl: `${SITE}/icon-512.png`,
      width: 512,
      height: 512,
      caption: 'ftooling mark',
    },
    sameAs: [
      GITHUB,
      repoUrl,
      `${GITHUB}/brand`,
      `${GITHUB}/fsecurity`,
      `${GITHUB}/fmath`,
      `${GITHUB}/freverse`,
      `${GITHUB}/vertical-template`,
    ],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'security',
        email: 'security@ftooling.dev',
        url: `${SITE}/.well-known/security.txt`,
        availableLanguage: ['en', 'tr'],
      },
      {
        '@type': 'ContactPoint',
        contactType: 'general',
        email: 'hello@ftooling.dev',
        availableLanguage: ['en', 'tr'],
      },
    ],
  }
}

function websiteNode(description: string, lang: string) {
  return {
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    name: 'ftooling',
    url: `${SITE}/`,
    description,
    inLanguage: lang,
    publisher: { '@id': `${SITE}/#organization` },
  }
}

function buildStructuredData(locale: 'en' | 'tr') {
  const lang = locale === 'tr' ? 'tr-TR' : 'en-US'
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(),
      websiteNode(COPY[locale].meta.description, lang),
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE}/fcode/#software`,
        name: 'fcode',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: ['Linux', 'macOS', 'Windows'],
        description: SOFTWARE_DESCRIPTION[locale],
        url: `${SITE}/fcode/`,
        downloadUrl: release.htmlUrl,
        releaseNotes: release.htmlUrl,
        softwareVersion: release.version,
        license: SOFTWARE_LICENSE,
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
        codeRepository: repoUrl,
        softwareHelp: `${SITE}/fcode/`,
        author: { '@id': `${SITE}/#organization` },
        publisher: { '@id': `${SITE}/#organization` },
      },
    ],
  }
}

function blogAlternates(locale: BlogLocale, post: BlogPostMeta | null) {
  const enPath = post ? `/blog/${post.slug}` : '/blog/'
  const trPath = post ? `/tr/blog/${post.slug}` : '/tr/blog/'
  return {
    canonical: `${SITE}${locale === 'tr' ? trPath : enPath}`,
    en: `${SITE}${enPath}`,
    tr: `${SITE}${trPath}`,
    xDefault: `${SITE}${enPath}`,
  }
}

function blogPostingImages(locale: BlogLocale, post: BlogPostMeta) {
  return [
    {
      '@type': 'ImageObject',
      url: `${SITE}${blogPreviewPath(locale, post.slug)}`,
      width: 1200,
      height: 630,
    },
    {
      '@type': 'ImageObject',
      url: `${SITE}${blogCoverPath(locale, post.slug)}`,
      width: 1600,
      height: 900,
    },
  ]
}

function blogPostingAuthor() {
  return {
    '@type': 'Person',
    name: 'Furkan Köykıran',
    url: 'https://github.com/furkankoykiran',
  }
}

function blogPostingPublisher() {
  return {
    '@type': 'Organization',
    '@id': `${SITE}/#organization`,
    name: 'ftooling',
    url: SITE,
  }
}

function productRoute(relativePath: string) {
  const match = relativePath.match(/^(tr\/)?([a-z-]+)\/index\.md$/)
  if (!match) return null
  const locale: BlogLocale = match[1] ? 'tr' : 'en'
  const slug = match[2]
  if (!PRODUCT_SLUGS.includes(slug)) return null
  return { slug, locale }
}

function productAlternates(slug: string, locale: BlogLocale) {
  const enPath = productPagePath(slug, 'en')
  const trPath = productPagePath(slug, 'tr')
  return {
    canonical: `${SITE}${locale === 'tr' ? trPath : enPath}`,
    en: `${SITE}${enPath}`,
    tr: `${SITE}${trPath}`,
    xDefault: `${SITE}${enPath}`,
  }
}

function productImages(slug: string, locale: BlogLocale) {
  return [
    {
      '@type': 'ImageObject',
      url: `${SITE}/og/${slug}-og-${locale}.png`,
      width: 1200,
      height: 630,
    },
  ]
}

function buildProductStructuredData(slug: string, locale: BlogLocale) {
  const page = PRODUCT_PAGES[slug]
  const copy = page[locale]
  const isTr = locale === 'tr'
  const lang = isTr ? 'tr-TR' : 'en-US'
  const alternates = productAlternates(slug, locale)
  const software: Record<string, unknown> = {
    '@type': 'SoftwareApplication',
    '@id': `${alternates.canonical}#software`,
    name: slug,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: page.operatingSystem,
    description: copy.metaDescription,
    url: alternates.canonical,
    mainEntityOfPage: alternates.canonical,
    downloadUrl: page.downloadUrl,
    releaseNotes: page.releaseUrl,
    softwareVersion: '0.1.0',
    license: SOFTWARE_LICENSE,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    codeRepository: page.repo,
    image: productImages(slug, locale),
    author: { '@id': `${SITE}/#organization` },
    publisher: { '@id': `${SITE}/#organization` },
  }
  if (page.trackMcpUrl) {
    software.sameAs = [page.trackMcpUrl]
  }
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    '@id': `${alternates.canonical}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: isTr ? 'Ana sayfa' : 'Home',
        item: isTr ? `${SITE}/tr/` : `${SITE}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: slug,
        item: alternates.canonical,
      },
    ],
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(),
      websiteNode(COPY[locale].meta.description, lang),
      software,
      breadcrumb,
    ],
  }
}

function buildProductHead(relativePath: string): HeadConfig[] {
  const route = productRoute(relativePath)
  if (!route) throw new Error(`missing product route for ${relativePath}`)
  const { slug, locale } = route
  const page = PRODUCT_PAGES[slug]
  const copy = page[locale]
  const isTr = locale === 'tr'
  const alternates = productAlternates(slug, locale)
  const ogImage = `${SITE}/og/${slug}-og-${locale}.png`
  const head: HeadConfig[] = [
    ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large' }],
    ['link', { rel: 'canonical', href: alternates.canonical }],
    ['link', { rel: 'alternate', hreflang: 'en', href: alternates.en }],
    ['link', { rel: 'alternate', hreflang: 'tr', href: alternates.tr }],
    ['link', { rel: 'alternate', hreflang: 'x-default', href: alternates.xDefault }],
    ['link', { rel: 'describedby', href: '/llms.txt' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'ftooling' }],
    ['meta', { property: 'og:title', content: copy.metaTitle }],
    ['meta', { property: 'og:description', content: copy.metaDescription }],
    ['meta', { property: 'og:url', content: alternates.canonical }],
    ['meta', { property: 'og:locale', content: COPY[locale].meta.ogLocale }],
    ['meta', { property: 'og:locale:alternate', content: isTr ? 'en_US' : 'tr_TR' }],
    ['meta', { property: 'og:image', content: ogImage }],
    ['meta', { property: 'og:image:secure_url', content: ogImage }],
    ['meta', { property: 'og:image:type', content: 'image/png' }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:alt', content: copy.ogImageAlt }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:title', content: copy.metaTitle }],
    ['meta', { name: 'twitter:description', content: copy.metaDescription }],
    ['meta', { name: 'twitter:image', content: ogImage }],
    ['meta', { name: 'twitter:image:alt', content: copy.ogImageAlt }],
    ['script', { type: 'application/ld+json' }, JSON.stringify(buildProductStructuredData(slug, locale))],
  ]
  if (isTr) {
    head.push([
      'link',
      {
        rel: 'preload',
        href: '/fonts/archivo-latin-ext-wght-normal.woff2',
        as: 'font',
        type: 'font/woff2',
        crossorigin: '',
      },
    ])
  }
  return head
}

function buildBlogStructuredData(locale: BlogLocale, post: BlogPostMeta | null) {
  const isTr = locale === 'tr'
  const lang = isTr ? 'tr-TR' : 'en-US'
  const indexUrl = `${SITE}${BLOG_INDEX[locale]}`
  const blogId = `${indexUrl}#blog`
  const posts = BLOG_POSTS[locale]
  const alternates = blogAlternates(locale, post)
  const blogNode = {
    '@type': 'Blog',
    '@id': blogId,
    name: BLOG_TITLE[locale],
    url: indexUrl,
    description: BLOG_DESCRIPTION[locale],
    inLanguage: lang,
    publisher: { '@id': `${SITE}/#organization` },
    blogPost: posts.map((item) => ({
      '@type': 'BlogPosting',
      '@id': `${SITE}${item.path}#article`,
      headline: item.title,
      description: item.description,
      url: `${SITE}${item.path}`,
      mainEntityOfPage: `${SITE}${item.path}`,
      datePublished: item.date,
      dateModified: item.updated ?? item.date,
      inLanguage: lang,
      image: blogPostingImages(locale, item),
      keywords: item.tags.join(', '),
      author: blogPostingAuthor(),
      publisher: blogPostingPublisher(),
    })),
  }
  const breadcrumbNode = {
    '@type': 'BreadcrumbList',
    '@id': `${alternates.canonical}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: isTr ? 'Ana sayfa' : 'Home',
        item: isTr ? `${SITE}/tr/` : `${SITE}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: isTr ? 'Mühendislik blogu' : 'Engineering blog',
        item: indexUrl,
      },
      ...(post
        ? [
            {
              '@type': 'ListItem',
              position: 3,
              name: post.title,
              item: alternates.canonical,
            },
          ]
        : []),
    ],
  }
  const graph: Record<string, unknown>[] = [
    organizationNode(),
    websiteNode(COPY[locale].meta.description, lang),
    blogNode,
    breadcrumbNode,
  ]
  if (post) {
    graph.push({
      '@type': 'BlogPosting',
      '@id': `${SITE}${post.path}#article`,
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.updated ?? post.date,
      inLanguage: lang,
      url: alternates.canonical,
      mainEntityOfPage: alternates.canonical,
      image: blogPostingImages(locale, post),
      keywords: post.tags.join(', '),
      author: blogPostingAuthor(),
      publisher: blogPostingPublisher(),
      isPartOf: { '@id': blogId },
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

function buildBlogHead(relativePath: string): HeadConfig[] {
  const isTr = relativePath.startsWith('tr/blog/')
  const locale: BlogLocale = isTr ? 'tr' : 'en'
  const localPath = isTr ? relativePath.replace(/^tr\/blog\//, 'blog/') : relativePath
  const isIndex = localPath === 'blog/index.md'
  const slug = localPath.replace(/^blog\//, '').replace(/\.md$/, '')
  const post = isIndex ? null : (BLOG_POSTS[locale].find((item) => item.slug === slug) ?? null)
  if (!isIndex && !post) {
    throw new Error(`missing blog metadata for ${relativePath} (${locale})`)
  }
  const alternates = blogAlternates(locale, post)
  const title = post ? post.metaTitle : BLOG_TITLE[locale]
  const description = post ? post.description : BLOG_DESCRIPTION[locale]
  const ogImage = post ? `${SITE}${blogPreviewPath(locale, post.slug)}` : `${SITE}/og-image-${locale}.png`
  const ogAlt = post ? blogPreviewAlt(locale, post.slug, post.title) : COPY[locale].meta.ogImageAlt
  const rssHref = isTr ? `${SITE}/tr/blog/rss.xml` : `${SITE}/blog/rss.xml`
  const head: HeadConfig[] = [
    ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large' }],
    ['link', { rel: 'canonical', href: alternates.canonical }],
    ['link', { rel: 'alternate', hreflang: 'en', href: alternates.en }],
    ['link', { rel: 'alternate', hreflang: 'tr', href: alternates.tr }],
    ['link', { rel: 'alternate', hreflang: 'x-default', href: alternates.xDefault }],
    ['link', { rel: 'describedby', href: '/llms.txt' }],
    [
      'link',
      {
        rel: 'alternate',
        type: 'application/rss+xml',
        title: BLOG_TITLE[locale],
        href: rssHref,
      },
    ],
    ['meta', { property: 'og:type', content: post ? 'article' : 'website' }],
    ['meta', { property: 'og:site_name', content: 'ftooling' }],
    ['meta', { property: 'og:title', content: title }],
    ['meta', { property: 'og:description', content: description }],
    ['meta', { property: 'og:url', content: alternates.canonical }],
    ['meta', { property: 'og:locale', content: COPY[locale].meta.ogLocale }],
    ['meta', { property: 'og:locale:alternate', content: isTr ? 'en_US' : 'tr_TR' }],
    ['meta', { property: 'og:image', content: ogImage }],
    ['meta', { property: 'og:image:secure_url', content: ogImage }],
    ['meta', { property: 'og:image:type', content: 'image/png' }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:alt', content: ogAlt }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:title', content: title }],
    ['meta', { name: 'twitter:description', content: description }],
    ['meta', { name: 'twitter:image', content: ogImage }],
    ['meta', { name: 'twitter:image:alt', content: ogAlt }],
  ]
  if (isTr) {
    head.push([
      'link',
      {
        rel: 'preload',
        href: '/fonts/archivo-latin-ext-wght-normal.woff2',
        as: 'font',
        type: 'font/woff2',
        crossorigin: '',
      },
    ])
  }
  if (post) {
    head.push(
      [
        'link',
        {
          rel: 'alternate',
          type: 'text/markdown',
          href: `${SITE}${isTr ? '/tr/blog' : '/blog'}/${post.slug}.md`,
        },
      ],
      ['meta', { property: 'article:published_time', content: `${post.date}T00:00:00Z` }],
      ['meta', { property: 'article:author', content: 'Furkan Köykıran' }],
      ...post.tags.map(
        (tag): HeadConfig => ['meta', { property: 'article:tag', content: tag }],
      ),
    )
    if (post.updated) {
      head.push([
        'meta',
        { property: 'article:modified_time', content: `${post.updated}T00:00:00Z` },
      ])
    }
  }
  head.push([
    'script',
    { type: 'application/ld+json' },
    JSON.stringify(buildBlogStructuredData(locale, post)),
  ])
  return head
}

const DEV_COVERS_ROOT = fileURLToPath(new URL('./dist', import.meta.url))

function devBlogCovers() {
  return {
    name: 'ftooling-dev-blog-covers',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url?.split('?')[0] ?? ''
        if (!rawUrl.startsWith('/blog/covers/') && !rawUrl.startsWith('/tr/blog/covers/')) {
          return next()
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') return next()
        let pathname
        try {
          pathname = decodeURIComponent(rawUrl)
        } catch {
          return next()
        }
        const file = path.resolve(DEV_COVERS_ROOT, `.${pathname}`)
        const relative = path.relative(DEV_COVERS_ROOT, file)
        if (relative.startsWith('..') || path.isAbsolute(relative)) return next()
        if (!existsSync(file) || !statSync(file).isFile()) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.end('Not found')
          return
        }
        const ext = path.extname(file).toLowerCase()
        res.setHeader(
          'Content-Type',
          ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'application/octet-stream',
        )
        res.setHeader('Cache-Control', 'no-store')
        if (req.method === 'HEAD') {
          res.end()
          return
        }
        res.end(readFileSync(file))
      })
    },
  }
}

const themeInit = `(function(){try{var t=localStorage.getItem('ft-theme');if(t!=='light'){t='dark';}var r=document.documentElement;r.setAttribute('data-theme',t);r.classList.toggle('dark',t==='dark');r.style.colorScheme=t;}catch(e){var d=document.documentElement;d.setAttribute('data-theme','dark');d.classList.add('dark');}})();`

// Shared cross-site locale contract with ftooling.dev/fcode/:
// localStorage key "ftooling-locale" holds "en" or "tr". Visiting a /tr/* URL
// remembers Turkish; visiting an EN portal or blog URL remembers English. Only
// the bare root "/" honors a stored Turkish preference; explicit URLs (including
// bookmarks and crawlers) are never redirected away.
const localeMemory = `(function(){try{var k='ftooling-locale',p=location.pathname;var s=localStorage.getItem(k);if(p==='/'&&s==='tr'){location.replace('/tr/'+location.search+location.hash);return;}if(p==='/tr'||p.indexOf('/tr/')===0){localStorage.setItem(k,'tr');}else if(p==='/'||p.indexOf('/blog/')===0||/^\\/(fsecurity|fmath|freverse|vertical-template)(\\/|$)/.test(p)){localStorage.setItem(k,'en');}}catch(e){}})();`

// Official Microsoft Clarity inline loader for project zyxkvr3xge. The loader
// only queues calls and injects the tag script from https://www.clarity.ms
// on browser idle. It runs on the production host ftooling.dev only and
// respects Do Not Track and Global Privacy Control signals.
const clarityAnalytics = `(function(){if(location.hostname!=='ftooling.dev'||window.navigator.doNotTrack==='1'||window.doNotTrack==='1'||window.navigator.globalPrivacyControl===true)return;function load(){if(window.__ftClarityLoaded)return;window.__ftClarityLoaded=true;(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","zyxkvr3xge");}if('requestIdleCallback' in window){window.requestIdleCallback(load,{timeout:4000});}else{window.addEventListener('load',function(){window.setTimeout(load,1);},{once:true});}})();`

export default defineConfig({
  title: 'ftooling',
  titleTemplate: false,
  description: COPY.en.meta.description,
  base: '/',
  srcExclude: ['public/**', 'README.md', 'test-results/**', 'playwright-report/**', 'screenshots/**', 'node_modules/**'],
  vite: {
    plugins: [devBlogCovers()],
  },
  cleanUrls: true,
  lastUpdated: true,
  ignoreDeadLinks: false,
  appearance: false,
  useWebFonts: false,
  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
      title: 'ftooling',
      description: COPY.en.meta.description,
    },
    tr: {
      label: 'Türkçe',
      lang: 'tr-TR',
      title: 'ftooling',
      description: COPY.tr.meta.description,
    },
  },
  transformPageData(pageData) {
    const rel = pageData.relativePath
    const product = productRoute(rel)
    if (product) {
      const copy = PRODUCT_PAGES[product.slug][product.locale]
      pageData.title = copy.metaTitle
      pageData.description = copy.metaDescription
    } else if (rel === 'blog/index.md' || rel === 'tr/blog/index.md') {
      const locale: BlogLocale = rel.startsWith('tr/') ? 'tr' : 'en'
      pageData.title = BLOG_TITLE[locale]
      pageData.description = BLOG_DESCRIPTION[locale]
    } else if (rel.startsWith('blog/') || rel.startsWith('tr/blog/')) {
      const locale: BlogLocale = rel.startsWith('tr/') ? 'tr' : 'en'
      const slug = rel.replace(/^(?:tr\/)?blog\//, '').replace(/\.md$/, '')
      const post = BLOG_POSTS[locale].find((item) => item.slug === slug)
      if (post) {
        pageData.title = post.metaTitle
        pageData.description = post.description
      }
    }
  },
  head: [
    ['link', { rel: 'icon', href: '/favicon.ico', sizes: 'any' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' }],
    [
      'link',
      { rel: 'icon', type: 'image/svg+xml', href: '/marks/ftooling-mark-on-dark.svg' },
    ],
    ['link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }],
    ['link', { rel: 'manifest', href: '/site.webmanifest' }],
    ['meta', { name: 'theme-color', content: '#090d12' }],
    ['meta', { name: 'application-name', content: 'ftooling' }],
    ['meta', { name: 'author', content: 'Furkan Köykıran' }],
    [
      'link',
      {
        rel: 'preload',
        href: '/fonts/archivo-latin-wght-normal.woff2',
        as: 'font',
        type: 'font/woff2',
        crossorigin: '',
      },
    ],
    [
      'link',
      {
        rel: 'preload',
        href: '/fonts/ibm-plex-mono-latin-400-normal.woff2',
        as: 'font',
        type: 'font/woff2',
        crossorigin: '',
      },
    ],
    ['script', {}, themeInit],
    ['script', {}, localeMemory],
    ['script', {}, clarityAnalytics],
  ],
  transformHead({ pageData }): HeadConfig[] {
    const rel = pageData.relativePath
    if (rel === '404.md') {
      return [['meta', { name: 'robots', content: 'noindex, follow' }]]
    }
    if (productRoute(rel)) {
      return buildProductHead(rel)
    }
    if (rel.startsWith('blog/') || rel.startsWith('tr/blog/')) {
      return buildBlogHead(rel)
    }
    const isTr = rel.startsWith('tr/')
    const locale = isTr ? 'tr' : 'en'
    const copy = COPY[locale]
    const canonical = isTr ? `${SITE}/tr/` : `${SITE}/`
    const ogImage = `${SITE}/og-image-${locale}.png`
    const head: HeadConfig[] = [
      ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large' }],
      ['link', { rel: 'canonical', href: canonical }],
      ['link', { rel: 'alternate', hreflang: 'en', href: `${SITE}/` }],
      ['link', { rel: 'alternate', hreflang: 'tr', href: `${SITE}/tr/` }],
      ['link', { rel: 'alternate', hreflang: 'x-default', href: `${SITE}/` }],
      ['link', { rel: 'describedby', href: '/llms.txt' }],
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: 'ftooling' }],
      ['meta', { property: 'og:title', content: copy.meta.title }],
      ['meta', { property: 'og:description', content: copy.meta.description }],
      ['meta', { property: 'og:url', content: canonical }],
      ['meta', { property: 'og:locale', content: copy.meta.ogLocale }],
      ['meta', { property: 'og:locale:alternate', content: isTr ? 'en_US' : 'tr_TR' }],
      ['meta', { property: 'og:image', content: ogImage }],
      ['meta', { property: 'og:image:secure_url', content: ogImage }],
      ['meta', { property: 'og:image:type', content: 'image/png' }],
      ['meta', { property: 'og:image:width', content: '1200' }],
      ['meta', { property: 'og:image:height', content: '630' }],
      ['meta', { property: 'og:image:alt', content: copy.meta.ogImageAlt }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:title', content: copy.meta.title }],
      ['meta', { name: 'twitter:description', content: copy.meta.description }],
      ['meta', { name: 'twitter:image', content: ogImage }],
      ['meta', { name: 'twitter:image:alt', content: copy.meta.ogImageAlt }],
      ['script', { type: 'application/ld+json' }, JSON.stringify(buildStructuredData(locale))],
    ]
    if (isTr) {
      head.push([
        'link',
        {
          rel: 'preload',
          href: '/fonts/archivo-latin-ext-wght-normal.woff2',
          as: 'font',
          type: 'font/woff2',
          crossorigin: '',
        },
      ])
    }
    return head
  },
})
