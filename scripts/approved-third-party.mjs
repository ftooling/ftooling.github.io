#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Approved third-party request allowlist for live QA and E2E checks.
// Microsoft Clarity (project zyxkvr3xge) was intentionally added in PR #11.
// Only the exact hosts/paths required by that project are allowed; everything
// else remains a failure. Keep this list narrow and anchored (never substring).
export const CLARITY_PROJECT_ID = 'zyxkvr3xge'

const APPROVED_THIRD_PARTY_RULES = [
  {
    name: 'Microsoft Clarity tag loader',
    host: 'www.clarity.ms',
    path: /^\/tag\/zyxkvr3xge$/,
  },
  {
    name: 'Microsoft Clarity script',
    host: 'scripts.clarity.ms',
    path: /^\/[A-Za-z0-9._/-]+$/,
  },
  {
    name: 'Microsoft Clarity beacon',
    hostPattern: /^[a-z]\.clarity\.ms$/,
    path: /^\/(?:collect|c\.gif)(?:$|[/?])/,
  },
  {
    name: 'Microsoft Clarity/Bing pixel',
    host: 'c.bing.com',
    path: /^\/c\.gif(?:$|[/?])/,
  },
]

export function isApprovedThirdPartyRequest(urlString) {
  let url
  try {
    url = new URL(urlString)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  return APPROVED_THIRD_PARTY_RULES.some((rule) => {
    const hostOk = rule.host ? url.hostname === rule.host : rule.hostPattern.test(url.hostname)
    return hostOk && rule.path.test(`${url.pathname}${url.search}`)
  })
}

export function partitionThirdPartyRequests(urls, origin) {
  const unexpected = []
  const approved = []
  for (const urlString of urls) {
    if (!urlString || urlString.startsWith('data:') || urlString.startsWith('blob:')) continue
    let url
    try {
      url = new URL(urlString)
    } catch {
      unexpected.push(urlString)
      continue
    }
    if (url.origin === origin) continue
    if (isApprovedThirdPartyRequest(urlString)) approved.push(urlString)
    else unexpected.push(urlString)
  }
  return { approved: [...new Set(approved)], unexpected: [...new Set(unexpected)] }
}
