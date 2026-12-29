// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Shared path and alt-text contract for generated blog covers (1600x900) and
// per-post social preview pictures (1200x630). Both are rendered at build time
// by scripts/generate-blog-covers.mjs into .vitepress/dist and never committed.

export const COVER_WIDTH = 1600
export const COVER_HEIGHT = 900
export const PREVIEW_WIDTH = 1200
export const PREVIEW_HEIGHT = 630

export function blogCoverPath(locale, slug) {
  const base = locale === 'tr' ? '/tr/blog/covers' : '/blog/covers'
  return `${base}/${slug}.png`
}

export function blogPreviewPath(locale, slug) {
  const base = locale === 'tr' ? '/tr/blog/covers' : '/blog/covers'
  return `${base}/${slug}-preview.png`
}

export function blogCoverAlt(locale, title) {
  return locale === 'tr'
    ? `${title} için ftooling mühendislik blogu kapak görseli`
    : `ftooling engineering blog cover for ${title}`
}

export function blogPreviewAlt(locale, title) {
  return locale === 'tr'
    ? `${title} · ftooling mühendislik blogu önizleme görseli`
    : `ftooling engineering blog preview card for ${title}`
}
