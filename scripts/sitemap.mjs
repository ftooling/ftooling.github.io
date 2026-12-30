// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Builds /sitemap.xml from one source of truth: the portal, product page, and
// bilingual blog post locale pairs. Every URL carries bidirectional xhtml:link
// hreflang alternates (en, tr) plus x-default pointing at the English URL.

import { PRODUCT_SLUGS, productPagePath } from '../.vitepress/data/product-pages.mjs'

export const SITE = 'https://ftooling.dev'

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function sitemapGroups(blogPosts) {
  if (!blogPosts || !Array.isArray(blogPosts.en) || !Array.isArray(blogPosts.tr)) {
    throw new Error('blog posts must carry en and tr arrays')
  }
  const enBySlug = new Map(blogPosts.en.map((post) => [post.slug, post]))
  const trBySlug = new Map(blogPosts.tr.map((post) => [post.slug, post]))
  if (enBySlug.size !== trBySlug.size) throw new Error('blog locale parity mismatch')
  for (const slug of enBySlug.keys()) {
    if (!trBySlug.has(slug)) throw new Error(`missing TR blog post for ${slug}`)
  }
  const groups = [
    { en: '/', tr: '/tr/', xDefault: '/' },
    { en: '/blog/', tr: '/tr/blog/', xDefault: '/blog/' },
    ...PRODUCT_SLUGS.map((slug) => {
      const en = productPagePath(slug, 'en')
      return { en, tr: productPagePath(slug, 'tr'), xDefault: en }
    }),
  ]
  for (const post of blogPosts.en) {
    const trPost = trBySlug.get(post.slug)
    if (post.path !== `/blog/${post.slug}`) throw new Error(`invalid EN post path: ${post.path}`)
    if (trPost.path !== `/tr/blog/${post.slug}`) throw new Error(`invalid TR post path: ${trPost.path}`)
    groups.push({ en: post.path, tr: trPost.path, xDefault: post.path })
  }
  return groups
}

export function buildSitemap(blogPosts, lastmod = new Date().toISOString()) {
  if (Number.isNaN(Date.parse(lastmod))) throw new Error(`invalid sitemap lastmod: ${lastmod}`)
  const groups = sitemapGroups(blogPosts)
  const urls = []
  for (const group of groups) {
    for (const loc of [group.en, group.tr]) {
      urls.push(
        [
          '  <url>',
          `    <loc>${escapeXml(`${SITE}${loc}`)}</loc>`,
          `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
          `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(`${SITE}${group.en}`)}" />`,
          `    <xhtml:link rel="alternate" hreflang="tr" href="${escapeXml(`${SITE}${group.tr}`)}" />`,
          `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${SITE}${group.xDefault}`)}" />`,
          '  </url>',
        ].join('\n'),
      )
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`
}
