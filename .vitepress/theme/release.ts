// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Live release metadata is generated at build time by scripts/fetch-release.mjs.
// Fresh github-api builds make no request to the GitHub API. Fallback/env builds
// and metadata older than the freshness window retry the GitHub API once on mount.

import generated from '../generated/release.json'

export interface ReleaseInfo {
  tag: string
  version: string
  name: string
  publishedAt: string
  htmlUrl: string
  assetsCount: number
  checksumsUrl: string
  source: string
  fetchedAt: string
}

export const TAG_PATTERN = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

const API_URL = 'https://api.github.com/repos/ftooling/fcode/releases/latest'

// Exact client freshness window for build-embedded github-api metadata.
// Deploys refresh hourly; after six hours the page self-heals once.
export const RELEASE_MAX_AGE_MS = 6 * 60 * 60 * 1000

export const initialRelease = generated as ReleaseInfo

export function isReleaseStale(release: ReleaseInfo, now = Date.now()): boolean {
  if (release.source !== 'github-api') return true
  const fetchedAt = Date.parse(release.fetchedAt)
  if (!Number.isFinite(fetchedAt)) return true
  return now - fetchedAt > RELEASE_MAX_AGE_MS
}

export function isReleaseInfo(value: unknown): value is ReleaseInfo {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.tag === 'string' &&
    TAG_PATTERN.test(item.tag) &&
    item.version === item.tag.slice(1) &&
    typeof item.htmlUrl === 'string' &&
    item.htmlUrl.startsWith('https://github.com/ftooling/fcode/releases/')
  )
}

export function formatReleaseDate(iso: string, locale: 'en' | 'tr'): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
      day: 'numeric',
      month: locale === 'tr' ? 'long' : 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date)
  } catch {
    return iso.slice(0, 10)
  }
}

export async function refreshReleaseIfFallback(
  onLive: (release: ReleaseInfo) => void,
  now = Date.now(),
): Promise<void> {
  if (!isReleaseStale(initialRelease, now)) return
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const response = await fetch(API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (!response.ok) return
    const data = (await response.json()) as Record<string, unknown>
    if (data.draft || data.prerelease) return
    const tag = typeof data.tag_name === 'string' ? data.tag_name : ''
    if (!TAG_PATTERN.test(tag)) return
    const candidate: ReleaseInfo = {
      tag,
      version: tag.slice(1),
      name: typeof data.name === 'string' && data.name ? data.name : `fcode ${tag}`,
      publishedAt: typeof data.published_at === 'string' ? data.published_at : '',
      htmlUrl:
        typeof data.html_url === 'string' && data.html_url
          ? data.html_url
          : `https://github.com/ftooling/fcode/releases/tag/${tag}`,
      assetsCount: Array.isArray(data.assets) ? data.assets.length : 0,
      checksumsUrl: `https://github.com/ftooling/fcode/releases/download/${tag}/SHA256SUMS.txt`,
      source: 'github-api',
      fetchedAt: new Date().toISOString(),
    }
    if (isReleaseInfo(candidate)) onLive(candidate)
  } catch {
    // Keep the build-time release when the optional refresh fails.
  }
}
