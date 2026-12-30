// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Shared path and alt-text contract for generated blog covers (1600x900 and
// 640x360 WebP) and per-post social preview pictures (1200x630 PNG). Both are rendered at
// build time by scripts/generate-blog-covers.mjs into .vitepress/dist from one
// committed picture per post (public/blog/covers/<slug>.jpg, credits next to it).
// The cover path is derived only from locale and slug.

export const COVER_WIDTH = 1600
export const COVER_HEIGHT = 900
export const COVER_SMALL_WIDTH = 640
export const COVER_SMALL_HEIGHT = 360
export const PREVIEW_WIDTH = 1200
export const PREVIEW_HEIGHT = 630
export const COVER_MAX_BYTES = 90 * 1024
export const COVER_SMALL_MAX_BYTES = 45 * 1024
export const PHOTO_MAX_BYTES = 250 * 1024
export const PHOTO_MAX_EDGE = 1600
export const PREVIEW_MAX_BYTES = 200 * 1024

// Container-relative sizes attributes shared by the Vue layouts, the dist
// verifier, and the browser tests. Each value tracks the rendered image width:
// featured column 44% capped at 493px; card cell capped at 535px; post cover
// fills the 1200px container minus the figure border; mobile card tile is 94px.
export const BLOG_FEATURED_SIZES =
  '(min-width: 900px) min(calc(42vw - 2rem), 493px), calc(100vw - clamp(2rem, 6vw, 4rem) - 2 * clamp(1.35rem, 3vw, 2.25rem) - 4px)'
export const BLOG_CARD_SIZES = '(min-width: 761px) min(calc(50vw - 4.5rem), 535px), 94px'
export const BLOG_POST_COVER_SIZES =
  '(min-width: 1264px) 1198px, calc(100vw - 2 * clamp(1rem, 3vw, 2rem) - 2px)'

const PHOTO_DESCRIPTIONS = {
  en: {
    'local-first-rust-coding-agent-architecture':
      'Illustration of an open dark-metal laptop glowing softly on a dark wooden desk beside a metal house key with a small warm red accent, with a rain-streaked window behind it at night.',
    'one-sqlite-wal-daemon-and-anchored-edits':
      'Illustration of a single sheet of paper with blurred grey lines and one line marked by a warm red strip, with a warm red wooden pencil lying beside it on a dark slate table.',
    'os-sandboxing-and-black-box-evals':
      'Illustration of a small matte-metal toy robot standing in front of a glass display box locked with a warm red padlock, with brass and iron keys inside on a dark slate surface.',
    'vertical-packs-and-fail-closed-domain-tools':
      'Illustration of a small brushed-metal toy robot standing in front of a closed warm red barrier arm on a dark checkpoint post.',
    'kill-command-ended-my-session':
      'Illustration of a pulled-out warm red electrical plug with bare metal prongs on a dark slate floor, its cable trailing behind, and a row of unlit black desk lamps fading into the deep blue-black background.',
    'nobody-read-the-output':
      'Illustration of an open red water tap pouring water into a full glass that overflows onto a dark table, against a deep blue-black background.',
  },
  tr: {
    'local-first-rust-coding-agent-architecture':
      'Karanlık ahşap bir masada yumuşakça parlayan açık koyu metalik dizüstü bilgisayarın yanında küçük sıcak kırmızı aksanlı metal bir ev anahtarı ve arkada yağmur damlalarıyla ıslanmış bir pencerenin illüstrasyonu.',
    'one-sqlite-wal-daemon-and-anchored-edits':
      'Koyu kayrak bir masada üzerinde bulanık gri çizgiler bulunan tek bir kâğıt ve sıcak kırmızı bir şeritle işaretlenmiş bir çizgi, yanında duran sıcak kırmızı ahşap bir kalemin illüstrasyonu.',
    'os-sandboxing-and-black-box-evals':
      'Koyu kayrak bir yüzeyde sıcak kırmızı bir asma kilitle kilitlenmiş cam vitrinin önünde duran küçük mat metal oyuncak robot ve vitrinin içindeki pirinç ve demir anahtarların illüstrasyonu.',
    'vertical-packs-and-fail-closed-domain-tools':
      'Koyu bir kontrol direğindeki kapalı sıcak kırmızı bariyer kolunun önünde duran küçük fırçalanmış metal oyuncak robotun illüstrasyonu.',
    'kill-command-ended-my-session':
      'Koyu kayrak bir zeminde duran, çıplak metal uçları görünen sıcak kırmızı bir elektrik fişi, arkasında uzanan kablo ve koyu mavi-siyah arka planda kaybolan sıra sıra yanmayan siyah masa lambalarının illüstrasyonu.',
    'nobody-read-the-output':
      'Koyu mavi-siyah bir arka planda, açık kırmızı bir musluktan koyu renkli masaya dolup taşan bir bardağa akan suyun illüstrasyonu.',
  },
}

export function assertBlogSlug(slug) {
  if (typeof slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`invalid blog slug: ${JSON.stringify(slug)}`)
  }
  return slug
}

export function blogPhotoSourcePath(slug) {
  return `public/blog/covers/${assertBlogSlug(slug)}.jpg`
}

export function blogCoverPath(locale, slug) {
  assertBlogSlug(slug)
  const base = locale === 'tr' ? '/tr/blog/covers' : '/blog/covers'
  return `${base}/${slug}.webp`
}

export function blogCoverSmallPath(locale, slug) {
  assertBlogSlug(slug)
  const base = locale === 'tr' ? '/tr/blog/covers' : '/blog/covers'
  return `${base}/${slug}-640.webp`
}

export function blogPreviewPath(locale, slug) {
  assertBlogSlug(slug)
  const base = locale === 'tr' ? '/tr/blog/covers' : '/blog/covers'
  return `${base}/${slug}-preview.png`
}

// Duplicate detection allows the two locales of one post to share a generated
// picture (both use the same photo), while rejecting collisions across different
// posts or between a cover and a preview.
export function blogPictureGroupKey(kind, slug) {
  return `${kind}:${slug}`
}

export function blogCoverAlt(locale, slug) {
  const alt = PHOTO_DESCRIPTIONS[locale]?.[slug]
  if (!alt) throw new Error(`blog photo ${slug} has no ${locale} alt text in PHOTO_DESCRIPTIONS`)
  return alt
}

export function blogPreviewAlt(locale, slug, title) {
  const description = blogCoverAlt(locale, slug)
  return title ? `${title}. ${description}` : description
}
