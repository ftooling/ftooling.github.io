// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Builds the static /blog/rss.xml feed from .vitepress/data/blog-posts.json.

export const SITE = 'https://ftooling.dev'
export const FEED_TITLE = 'ftooling engineering blog'
export const FEED_DESCRIPTION =
  'Engineering notes from ftooling on local-first Rust tools, SQLite WAL architecture, and fail-closed domain verticals for fcode.'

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

export function buildBlogRss(posts) {
  if (!Array.isArray(posts) || posts.length === 0) throw new Error('blog posts are required')
  const ordered = [...posts].sort((left, right) => right.date.localeCompare(left.date))
  const lastBuild = rfc822(ordered[0].date)
  const items = ordered
    .map((post) => {
      if (!/^\/blog\/[a-z0-9-]+$/.test(post.path)) throw new Error(`invalid post path: ${post.path}`)
      const url = `${SITE}${post.path}`
      const categories = (post.tags || [])
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n')
      return [
        '    <item>',
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${rfc822(post.date)}</pubDate>`,
        `      <description>${escapeXml(post.description)}</description>`,
        categories,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(FEED_TITLE)}</title>
    <link>${SITE}/blog/</link>
    <atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml" />
    <description>${escapeXml(FEED_DESCRIPTION)}</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <generator>ftooling.dev static build</generator>
${items}
  </channel>
</rss>
`
}
