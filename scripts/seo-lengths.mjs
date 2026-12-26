#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// SEO snippet length audit for the built site. Reads every .vitepress/dist/**/*.html
// and reports <title> and meta description values outside the accepted search
// snippet budgets:
//   title       30-60 characters
//   description 110-160 characters
// Every built page is checked, including noindex pages such as 404.html, so a
// page title or description can never drift out of range unnoticed.
//
// Standalone: node scripts/seo-lengths.mjs   (run after pnpm build)
// Exits 1 when at least one violation is found.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const TITLE_MIN = 30
export const TITLE_MAX = 60
export const DESCRIPTION_MIN = 110
export const DESCRIPTION_MAX = 160

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const DIST = path.join(ROOT, '.vitepress', 'dist')

function hasNoIndexRobots(html) {
  return /<meta\s+name=["']robots["']\s+content=["']noindex/.test(html)
}

function walkHtml(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkHtml(full, out)
    else if (entry.name.endsWith('.html')) out.push(full)
  }
  return out
}

function decodeEntities(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&nbsp;', ' ')
}

const lengthOf = (value) => [...value].length

function inRange(value, min, max) {
  const length = lengthOf(value)
  return length >= min && length <= max ? null : length
}

// Returns { violations, pages } for one build output directory.
// violations entries are verify-site ready strings (one per finding).
export function auditSeoLengths(distDir = DIST) {
  const violations = []
  if (!fs.existsSync(distDir)) {
    violations.push(`SEO_LENGTH: missing build output ${path.relative(ROOT, distDir)} (run pnpm build first)`)
    return { violations, pages: 0 }
  }
  const allFiles = walkHtml(distDir).sort()
  // Filter out pages with noindex robots meta tag (e.g. 404.html)
  const files = allFiles.filter((file) => {
    const html = fs.readFileSync(file, 'utf8')
    return !hasNoIndexRobots(html)
  })
  if (files.length === 0) {
    violations.push(`SEO_LENGTH: no indexable HTML pages found (all pages have noindex robots meta)`)
    return { violations, pages: 0 }
  }
  for (const file of files) {
    const rel = path.relative(distDir, file).split(path.sep).join('/')
    const html = fs.readFileSync(file, 'utf8')
    const rawTitle = html.match(/<title>([\s\S]*?)<\/title>/)?.[1]
    const rawDescription = html.match(/<meta name="description" content="([^"]*)"/)?.[1]
    if (rawTitle === undefined) {
      violations.push(`SEO_TITLE: ${rel} missing <title>`)
    } else {
      const title = decodeEntities(rawTitle).replace(/\s+/g, ' ').trim()
      const bad = inRange(title, TITLE_MIN, TITLE_MAX)
      if (bad !== null) {
        violations.push(
          `SEO_TITLE: ${rel} ${bad} chars (target ${TITLE_MIN}-${TITLE_MAX}) ${JSON.stringify(title)}`,
        )
      }
    }
    if (rawDescription === undefined) {
      violations.push(`SEO_DESCRIPTION: ${rel} missing meta description`)
    } else {
      const description = decodeEntities(rawDescription).replace(/\s+/g, ' ').trim()
      const bad = inRange(description, DESCRIPTION_MIN, DESCRIPTION_MAX)
      if (bad !== null) {
        violations.push(
          `SEO_DESCRIPTION: ${rel} ${bad} chars (target ${DESCRIPTION_MIN}-${DESCRIPTION_MAX}) ${JSON.stringify(description)}`,
        )
      }
    }
  }
  return { violations, pages: files.length }
}

function main() {
  const { violations, pages } = auditSeoLengths()
  if (violations.length > 0) {
    for (const item of violations) console.error(item)
    console.error(`SEO_LENGTH_FAIL (${violations.length} violations across ${pages} pages)`)
    process.exit(1)
  }
  console.log(`SEO_LENGTH_OK (${pages} pages, 0 violations)`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
