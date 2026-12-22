// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import { readFileSync } from 'node:fs'
import { defineConfig, type HeadConfig } from 'vitepress'
import { COPY } from './theme/copy.ts'

interface ReleaseMeta {
  tag: string
  version: string
  publishedAt: string
  htmlUrl: string
  checksumsUrl: string
  source: string
}

const release = JSON.parse(
  readFileSync(new URL('./generated/release.json', import.meta.url), 'utf8'),
) as ReleaseMeta

const SITE = 'https://ftooling.dev'
const GITHUB = 'https://github.com/ftooling'
const repoUrl = 'https://github.com/ftooling/fcode'

const SOFTWARE_DESCRIPTION = {
  en: 'Native Rust coding agent: one event-sourced daemon behind CLI, Ratatui TUI, Tauri v2 desktop, MCP, ACP, and built-in /swarm.',
  tr: 'Yerel Rust kodlama ajanı: CLI, Ratatui TUI, Tauri v2 masaüstü, MCP, ACP ve yerleşik /swarm tek olay kaynaklı bir daemon üzerinde çalışır.',
}

const SOFTWARE_LICENSE = 'https://spdx.org/licenses/AGPL-3.0-or-later.html'

function buildStructuredData(locale: 'en' | 'tr') {
  const isTr = locale === 'tr'
  const canonical = isTr ? `${SITE}/tr/` : `${SITE}/`
  const lang = isTr ? 'tr-TR' : 'en-US'
  const faq = COPY[locale].faq
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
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
        sameAs: [GITHUB, repoUrl, `${GITHUB}/brand`],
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
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE}/#website`,
        name: 'ftooling',
        url: `${SITE}/`,
        description: COPY[locale].meta.description,
        inLanguage: lang,
        publisher: { '@id': `${SITE}/#organization` },
      },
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
      {
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        url: canonical,
        inLanguage: lang,
        isPartOf: { '@id': `${SITE}/#website` },
        mainEntity: faq.items.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  }
}

const themeInit = `(function(){try{var t=localStorage.getItem('ft-theme');if(t!=='light'){t='dark';}var r=document.documentElement;r.setAttribute('data-theme',t);r.classList.toggle('dark',t==='dark');r.style.colorScheme=t;}catch(e){var d=document.documentElement;d.setAttribute('data-theme','dark');d.classList.add('dark');}})();`

const localeMemory = `(function(){try{if(location.pathname==='/'&&localStorage.getItem('ft-locale')==='tr'){location.replace('/tr/'+location.search+location.hash);}}catch(e){}})();`

export default defineConfig({
  title: 'ftooling',
  titleTemplate: false,
  description: COPY.en.meta.description,
  base: '/',
  srcExclude: ['README.md'],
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
      link: '/tr/',
      title: 'ftooling',
      description: COPY.tr.meta.description,
    },
  },
  sitemap: {
    hostname: `${SITE}/`,
    transformItems(items) {
      const now = new Date().toISOString()
      return items.map((item) => ({
        ...item,
        lastmod: item.lastmod || now,
      }))
    },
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
  ],
  transformHead({ pageData }): HeadConfig[] {
    if (pageData.relativePath === '404.md') {
      return [['meta', { name: 'robots', content: 'noindex, follow' }]]
    }
    const isTr = pageData.relativePath.startsWith('tr/')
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
