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
  en: 'Native Rust coding-agent harness: one event-sourced daemon behind a CLI, Ratatui TUI, Tauri v2 desktop app, MCP, ACP, and built-in /swarm.',
  tr: 'Yerel Rust kodlama ajanı altyapısı: tek olay kaynaklı daemon; CLI, Ratatui TUI, Tauri v2 masaüstü uygulaması, MCP, ACP ve yerleşik /swarm.',
}

function buildStructuredData(locale: 'en' | 'tr') {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE}/#organization`,
        name: 'ftooling',
        url: `${SITE}/`,
        email: 'hello@ftooling.dev',
        logo: `${SITE}/marks/ftooling-mark-on-dark.svg`,
        sameAs: [GITHUB, repoUrl, `${GITHUB}/brand`],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE}/#website`,
        name: 'ftooling',
        url: `${SITE}/`,
        description: COPY[locale].meta.description,
        inLanguage: ['en', 'tr'],
        publisher: { '@id': `${SITE}/#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        name: 'fcode',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Linux, macOS, Windows',
        description: SOFTWARE_DESCRIPTION[locale],
        url: `${SITE}/fcode/`,
        downloadUrl: release.htmlUrl,
        softwareVersion: release.version,
        license: 'https://www.gnu.org/licenses/agpl-3.0.html',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: { '@id': `${SITE}/#organization` },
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
    [
      'link',
      { rel: 'icon', type: 'image/svg+xml', href: '/marks/ftooling-mark-on-dark.svg' },
    ],
    ['link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }],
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
    const head: HeadConfig[] = [
      ['meta', { name: 'robots', content: 'index, follow' }],
      ['link', { rel: 'canonical', href: canonical }],
      ['link', { rel: 'alternate', hreflang: 'en', href: `${SITE}/` }],
      ['link', { rel: 'alternate', hreflang: 'tr', href: `${SITE}/tr/` }],
      ['link', { rel: 'alternate', hreflang: 'x-default', href: `${SITE}/` }],
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: 'ftooling' }],
      ['meta', { property: 'og:title', content: copy.meta.title }],
      ['meta', { property: 'og:description', content: copy.meta.description }],
      ['meta', { property: 'og:url', content: canonical }],
      ['meta', { property: 'og:locale', content: copy.meta.ogLocale }],
      ['meta', { property: 'og:locale:alternate', content: isTr ? 'en_US' : 'tr_TR' }],
      ['meta', { property: 'og:image', content: `${SITE}/og-image.png` }],
      ['meta', { property: 'og:image:width', content: '1200' }],
      ['meta', { property: 'og:image:height', content: '630' }],
      ['meta', { property: 'og:image:alt', content: copy.meta.ogImageAlt }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:title', content: copy.meta.title }],
      ['meta', { name: 'twitter:description', content: copy.meta.description }],
      ['meta', { name: 'twitter:image', content: `${SITE}/og-image.png` }],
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
