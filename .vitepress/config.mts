// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import { defineConfig } from 'vitepress'

const description =
  'Native developer tooling built in Rust: fast, auditable, local-first.'
const site = 'https://ftooling.dev'
const github = 'https://github.com/ftooling'

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'ftooling',
      url: site,
      email: 'hello@ftooling.dev',
      logo: `${site}/f-mark-on-dark.svg`,
      sameAs: [github, `${github}/fcode`, `${github}/brand`],
    },
    {
      '@type': 'WebSite',
      name: 'ftooling',
      url: site,
      description,
    },
  ],
}

export default defineConfig({
  title: 'ftooling',
  description,
  base: '/',
  cleanUrls: true,
  lastUpdated: false,
  ignoreDeadLinks: false,
  sitemap: {
    hostname: `${site}/`,
  },
  head: [
    ['link', { rel: 'icon', href: '/favicon.ico' }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/f-mark.svg' }],
    ['link', { rel: 'canonical', href: `${site}/` }],
    ['meta', { name: 'theme-color', content: '#090d12' }],
    ['meta', { name: 'application-name', content: 'ftooling' }],
    ['meta', { name: 'author', content: 'Furkan Köykıran' }],
    ['meta', { name: 'robots', content: 'index, follow' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'ftooling' }],
    ['meta', { property: 'og:title', content: 'ftooling · native developer tooling' }],
    ['meta', { property: 'og:description', content: description }],
    ['meta', { property: 'og:url', content: `${site}/` }],
    ['meta', { property: 'og:image', content: `${site}/f-mark-on-dark.svg` }],
    ['meta', { property: 'og:image:alt', content: 'ftooling mark' }],
    ['meta', { name: 'twitter:card', content: 'summary' }],
    ['meta', { name: 'twitter:title', content: 'ftooling · native developer tooling' }],
    ['meta', { name: 'twitter:description', content: description }],
    ['meta', { name: 'twitter:image', content: `${site}/f-mark-on-dark.svg` }],
    ['script', { type: 'application/ld+json' }, JSON.stringify(structuredData)],
  ],
  themeConfig: {
    logo: '/f-mark.svg',
    // The custom theme renders the stacked ftooling / f*cktooling wordmark in the top-left lockup.
    siteTitle: false,
    nav: [
      { text: 'fcode', link: 'https://ftooling.dev/fcode/' },
      { text: 'Benchmarks', link: 'https://ftooling.dev/fcode/benchmarks' },
      { text: 'Brand', link: 'https://github.com/ftooling/brand' },
      { text: 'Releases', link: 'https://github.com/ftooling/fcode/releases' },
    ],
    search: {
      provider: 'local',
      options: {
        detailedView: true,
      },
    },
    socialLinks: [{ icon: 'github', link: github }],
    darkModeSwitchLabel: 'Theme',
    lightModeSwitchTitle: 'Switch to light theme',
    darkModeSwitchTitle: 'Switch to dark theme',
    externalLinkIcon: true,
    footer: {
      message: 'Native developer tooling · AGPL-3.0-or-later',
      copyright: 'Copyright (C) 2026 Furkan Köykıran · hello@ftooling.dev',
    },
  },
})
