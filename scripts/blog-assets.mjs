// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Shared path and alt-text contract for generated blog covers (1600x900 WebP)
// and per-post social preview pictures (1200x630 PNG). Both are rendered at
// build time by scripts/generate-blog-covers.mjs into .vitepress/dist and never
// committed. The cover path is derived only from locale and slug.

export const COVER_WIDTH = 1600
export const COVER_HEIGHT = 900
export const PREVIEW_WIDTH = 1200
export const PREVIEW_HEIGHT = 630
export const COVER_MAX_BYTES = 120 * 1024
export const PREVIEW_MAX_BYTES = 200 * 1024

const DRAWING_DESCRIPTIONS = {
  en: {
    'local-first-rust-coding-agent-architecture':
      'Line drawing of five clients labeled CLI, TUI, Desktop, MCP, and ACP joined to one daemon box inside a frame labeled your machine.',
    'one-sqlite-wal-daemon-and-anchored-edits':
      'Line drawing of five clients labeled CLI, Ratatui TUI, Tauri v2 Desktop, MCP clients, and ACP clients connected to one daemon box that appends entries to an append-only journal row.',
    'os-sandboxing-and-black-box-evals':
      'Line drawing of a process inside a sandbox with two allowed arrows to toolchain and build output, and blocked arrows to ~/.ssh and network.',
    'vertical-packs-and-fail-closed-domain-tools':
      'Line drawing of a host frame with three slots, each holding a bounded panel labeled fsecurity, fmath, or freverse.',
  },
  tr: {
    'local-first-rust-coding-agent-architecture':
      'CLI, TUI, Masaüstü, MCP ve ACP etiketli beş istemcinin, makineniz çerçevesi içindeki tek bir daemon kutusuna bağlandığını gösteren çizgi çizimi.',
    'one-sqlite-wal-daemon-and-anchored-edits':
      'CLI, Ratatui TUI, Tauri v2 Masaüstü, MCP istemcileri ve ACP istemcileri etiketli beş istemcinin, yalnızca eklenen günlük satırına kayıt ekleyen tek bir daemon kutusuna bağlandığını gösteren çizgi çizimi.',
    'os-sandboxing-and-black-box-evals':
      'Sandbox içindeki bir sürecin araç zinciri ve derleme çıktısına giden iki izinli okunu, ~/.ssh ve ağa giden engelli oklarını gösteren çizgi çizimi.',
    'vertical-packs-and-fail-closed-domain-tools':
      'Üç yuvası olan bir host çerçevesini ve her yuvada fsecurity, fmath ya da freverse etiketli sınırlı bir paneli gösteren çizgi çizimi.',
  },
}

const FALLBACK_DESCRIPTION = {
  en: 'Simple line drawing of a framed panel with connected nodes.',
  tr: 'Çerçeveli bir paneli ve birbirine bağlı düğümleri gösteren basit çizgi çizimi.',
}

export function assertBlogSlug(slug) {
  if (typeof slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`invalid blog slug: ${JSON.stringify(slug)}`)
  }
  return slug
}

export function hasDrawingDescription(locale, slug) {
  return Object.hasOwn(DRAWING_DESCRIPTIONS[locale] ?? {}, slug)
}

export function blogDrawingSourcePath(locale, slug) {
  return `blog/drawings/${locale}/${assertBlogSlug(slug)}.svg`
}

export function blogCoverPath(locale, slug) {
  assertBlogSlug(slug)
  const base = locale === 'tr' ? '/tr/blog/covers' : '/blog/covers'
  return `${base}/${slug}.webp`
}

export function blogPreviewPath(locale, slug) {
  assertBlogSlug(slug)
  const base = locale === 'tr' ? '/tr/blog/covers' : '/blog/covers'
  return `${base}/${slug}-preview.png`
}

// Duplicate detection allows the two locales of one post to share a generated
// picture (for example, the same fallback cover), while rejecting collisions
// across different posts or between a cover and a preview.
export function blogPictureGroupKey(kind, slug) {
  return `${kind}:${slug}`
}

export function blogCoverAlt(locale, slug) {
  return DRAWING_DESCRIPTIONS[locale]?.[slug] ?? FALLBACK_DESCRIPTION[locale] ?? FALLBACK_DESCRIPTION.en
}

export function blogPreviewAlt(locale, slug, title) {
  const description = blogCoverAlt(locale, slug)
  return title ? `${title}. ${description}` : description
}
