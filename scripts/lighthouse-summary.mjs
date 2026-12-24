#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Prints median Lighthouse category scores from the JSON reports written by
// `pnpm dlx @lhci/cli@0.18.0 autorun --config=./lighthouserc.json`.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(ROOT, 'test-results', 'lighthouse')

if (!fs.existsSync(dir)) {
  console.log('[lighthouse] no report directory found')
  process.exit(0)
}

const files = fs.readdirSync(dir).filter((name) => name.endsWith('.report.json'))
const groups = new Map()
for (const file of files) {
  let data
  try {
    data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
  } catch {
    continue
  }
  if (!data || typeof data !== 'object' || !data.categories) continue
  const url = data.finalDisplayedUrl || data.finalUrl || data.requestedUrl || file
  if (!groups.has(url)) groups.set(url, [])
  groups.get(url).push(data)
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

for (const [url, runs] of [...groups.entries()].sort(([left], [right]) => left.localeCompare(right))) {
  const parts = []
  for (const key of ['performance', 'accessibility', 'best-practices', 'seo']) {
    const scores = runs
      .map((run) => run.categories?.[key]?.score)
      .filter((score) => typeof score === 'number')
    if (!scores.length) continue
    parts.push(`${key}=${Math.round(median(scores) * 100)}`)
  }
  console.log(`[lighthouse] ${url} (${runs.length} runs) ${parts.join(' ')}`)
}
