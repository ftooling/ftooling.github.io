#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Resolve the latest ftooling/fcode release at build time.
// Order: live GitHub Releases API, then FCODE_RELEASE_TAG env, then cached fallback.
// Writes .vitepress/generated/release.json consumed by the portal SSR build.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPO = 'ftooling/fcode'
export const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`
export const TAG_PATTERN = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const GENERATED = path.join(ROOT, '.vitepress', 'generated', 'release.json')
const FALLBACK = path.join(ROOT, '.vitepress', 'data', 'release-fallback.json')

export function normalizeTag(tag) {
  if (typeof tag !== 'string') return null
  const trimmed = tag.trim()
  const normalized = /^\d/.test(trimmed) ? `v${trimmed}` : trimmed
  return TAG_PATTERN.test(normalized) ? normalized : null
}

export function normalizeRelease(raw, source = 'github-api', fetchedAt = new Date().toISOString()) {
  const tag = normalizeTag(raw?.tag)
  if (!tag) throw new Error(`invalid release tag: ${String(raw?.tag)}`)
  return {
    tag,
    version: tag.slice(1),
    name: raw.name || `fcode ${tag}`,
    publishedAt: raw.publishedAt || '',
    htmlUrl: raw.htmlUrl || `https://github.com/${REPO}/releases/tag/${tag}`,
    assetsCount: Number.isInteger(raw.assetsCount) ? raw.assetsCount : 0,
    checksumsUrl:
      raw.checksumsUrl || `https://github.com/${REPO}/releases/download/${tag}/SHA256SUMS.txt`,
    source,
    fetchedAt,
  }
}

export function fromApi(raw, fetchedAt = new Date().toISOString()) {
  if (!raw || typeof raw !== 'object') throw new Error('empty GitHub API response')
  if (raw.draft || raw.prerelease) throw new Error('latest release is a draft or prerelease')
  const tag = normalizeTag(raw.tag_name)
  if (!tag) throw new Error(`invalid tag_name: ${String(raw.tag_name)}`)
  return normalizeRelease(
    {
      tag,
      name: raw.name || `fcode ${tag}`,
      publishedAt: raw.published_at || '',
      htmlUrl: raw.html_url || `https://github.com/${REPO}/releases/tag/${tag}`,
      assetsCount: Array.isArray(raw.assets) ? raw.assets.length : 0,
    },
    'github-api',
    fetchedAt,
  )
}

export async function fetchLiveRelease({
  fetchImpl = fetch,
  token = process.env.GITHUB_TOKEN,
  timeoutMs = 8000,
  now = new Date().toISOString(),
} = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ftooling.dev-release-sync',
      'X-GitHub-Api-Version': '2022-11-28',
    }
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetchImpl(API_URL, { headers, signal: controller.signal })
    if (!response.ok) throw new Error(`GitHub API returned ${response.status}`)
    return fromApi(await response.json(), now)
  } finally {
    clearTimeout(timer)
  }
}

export function readFallback(file = FALLBACK) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  return normalizeRelease(raw, 'fallback-cache', raw.savedAt || new Date().toISOString())
}

export function fromEnv(env, fallback) {
  const tag = normalizeTag(env.FCODE_RELEASE_TAG)
  if (!tag) {
    if (env.FCODE_RELEASE_TAG) throw new Error(`invalid FCODE_RELEASE_TAG: ${env.FCODE_RELEASE_TAG}`)
    return null
  }
  const sameAsFallback = fallback && fallback.tag === tag
  return normalizeRelease(
    {
      tag,
      name: env.FCODE_RELEASE_NAME || `fcode ${tag}`,
      publishedAt:
        env.FCODE_RELEASE_PUBLISHED_AT || (sameAsFallback ? fallback.publishedAt : ''),
      htmlUrl: `https://github.com/${REPO}/releases/tag/${tag}`,
      assetsCount: sameAsFallback ? fallback.assetsCount : 0,
    },
    'env',
  )
}

export async function resolveRelease({
  env = process.env,
  fallbackFile = FALLBACK,
  log = console,
  ...fetchOptions
} = {}) {
  let fallback = null
  try {
    fallback = readFallback(fallbackFile)
  } catch (error) {
    log.warn(`[release] fallback cache unreadable: ${error.message}`)
  }

  try {
    return await fetchLiveRelease({ ...fetchOptions, token: fetchOptions.token ?? env.GITHUB_TOKEN })
  } catch (error) {
    log.warn(`[release] live GitHub fetch failed (${error.message}); trying fallbacks`)
  }

  try {
    const envRelease = fromEnv(env, fallback)
    if (envRelease) return envRelease
  } catch (error) {
    log.warn(`[release] ${error.message}`)
  }

  if (fallback) return fallback
  throw new Error('no release metadata: live API failed, FCODE_RELEASE_TAG unset, fallback missing')
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

async function main() {
  const args = new Set(process.argv.slice(2))

  if (args.has('--update-fallback')) {
    const live = await fetchLiveRelease()
    writeJson(FALLBACK, {
      tag: live.tag,
      name: live.name,
      publishedAt: live.publishedAt,
      htmlUrl: live.htmlUrl,
      assetsCount: live.assetsCount,
      checksumsUrl: live.checksumsUrl,
      savedAt: live.fetchedAt,
    })
    console.log(`[release] fallback cache updated to ${live.tag}`)
    return
  }

  const release = await resolveRelease()
  writeJson(GENERATED, release)
  console.log(`[release] ${release.tag} published ${release.publishedAt || 'unknown'} (${release.source})`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`[release] ${error.message}`)
    process.exit(1)
  })
}
