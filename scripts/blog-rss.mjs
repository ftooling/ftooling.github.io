// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Builds the static blog RSS feeds (/blog/rss.xml and /tr/blog/rss.xml)
// from .vitepress/data/blog-posts.json. Each item carries its own generated
// 1200x630 preview picture via Media RSS.

import { blogPreviewPath } from './blog-assets.mjs'

export const SITE = 'https://ftooling.dev'

export const FEEDS = {
  en: {
    feedPath: '/blog/rss.xml',
    homePath: '/blog/',
    title: 'ftooling engineering blog',
    description:
      'Short posts about fcode, a local coding agent written in Rust: your files, your keys, its sandbox and its add-ons. One idea in each post.',
    language: 'en-us',
    pathPattern: /^\/blog\/[a-z0-9-]+$/,
  },
  tr: {
    feedPath: '/tr/blog/rss.xml',
    homePath: '/tr/blog/',
    title: 'ftooling mühendislik blogu',
    description:
      'Rust ile yazılmış yerel kodlama ajanı fcode üzerine kısa yazılar: dosyaların, anahtarların, sandbox ve eklentiler. Her yazıda tek konu.',
    language: 'tr-tr',
    pathPattern: /^\/tr\/blog\/[a-z0-9-]+$/,
  },
}

export const FEED_TITLE = FEEDS.en.title
export const FEED_DESCRIPTION = FEEDS.en.description

export function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function rfc822(date) {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) throw new Error(`invalid post date: ${date}`)
  return parsed.toUTCString()
}

export function buildBlogRss(posts, locale = 'en') {
  const feed = FEEDS[locale]
  if (!feed) throw new Error(`unknown feed locale: ${locale}`)
  if (!Array.isArray(posts) || posts.length === 0) throw new Error('blog posts are required')
  const ordered = [...posts].sort((left, right) => right.date.localeCompare(left.date))
  const lastBuild = rfc822(ordered[0].date)
  const items = ordered
    .map((post) => {
      if (!feed.pathPattern.test(post.path)) throw new Error(`invalid post path: ${post.path}`)
      const url = `${SITE}${post.path}`
      const categories = (post.tags || [])
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n')
      const image = `${SITE}${blogPreviewPath(locale, post.slug)}`
      return [
        '    <item>',
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${rfc822(post.date)}</pubDate>`,
        `      <description>${escapeXml(post.description)}</description>`,
        `      <media:content url="${escapeXml(image)}" type="image/png" width="1200" height="630" medium="image" />`,
        categories,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${escapeXml(feed.title)}</title>
    <link>${SITE}${feed.homePath}</link>
    <atom:link href="${SITE}${feed.feedPath}" rel="self" type="application/rss+xml" />
    <description>${escapeXml(feed.description)}</description>
    <language>${feed.language}</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <generator>ftooling.dev static build</generator>
${items}
  </channel>
</rss>
`
}
