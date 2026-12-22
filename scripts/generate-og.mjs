#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Renders public/og-image.png (1200x630) from inline brand marks and the
// self-hosted fonts. Run with: pnpm og:generate

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'public', 'og-image.png')

const font = (name) =>
  fs.readFileSync(path.join(ROOT, 'public', 'fonts', name)).toString('base64')
const archivo = font('archivo-latin-wght-normal.woff2')
const mono = font('ibm-plex-mono-latin-500-normal.woff2')

const mark = (slug, size) => {
  const raw = fs.readFileSync(path.join(ROOT, 'public', 'marks', `${slug}-mark-on-dark.svg`), 'utf8')
  return raw.replace('width="512" height="512"', `width="${size}" height="${size}"`)
}

const products = [
  { slug: 'ftooling', name: 'ftooling', accent: '#F4F5F7', status: 'Parent org' },
  { slug: 'fcode', name: 'fcode', accent: '#E5484D', status: 'Shipped' },
  { slug: 'fmath', name: 'fmath', accent: '#3B82F6', status: 'Blueprint' },
  { slug: 'fsecurity', name: 'fsecurity', accent: '#F59E0B', status: 'Blueprint' },
]

const productCells = products
  .map(
    (item) => `
      <div class="product">
        ${mark(item.slug, 44)}
        <div class="product-copy">
          <span class="product-name">${item.name}</span>
          <span class="product-status"><i style="background:${item.accent}"></i>${item.status}</span>
        </div>
      </div>`,
  )
  .join('')

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @font-face {
    font-family: 'Archivo';
    src: url(data:font/woff2;base64,${archivo}) format('woff2');
    font-weight: 100 900;
    font-display: block;
  }
  @font-face {
    font-family: 'IBM Plex Mono';
    src: url(data:font/woff2;base64,${mono}) format('woff2');
    font-weight: 500;
    font-display: block;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body {
    background: #090D12;
    color: #F4F5F7;
    font-family: 'Archivo', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .card {
    position: relative;
    width: 1200px;
    height: 630px;
    padding: 52px 64px 46px;
    display: flex;
    flex-direction: column;
    background-image:
      linear-gradient(to right, rgba(244,245,247,0.055) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(244,245,247,0.055) 1px, transparent 1px);
    background-size: 64px 64px;
    background-position: -1px -1px;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .brand-name {
    font-size: 44px;
    font-weight: 800;
    letter-spacing: -0.04em;
    line-height: 1;
  }
  .top-note {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 13px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #A3B0BE;
  }
  .mid {
    margin-top: 58px;
    max-width: 980px;
  }
  h1 {
    font-size: 82px;
    font-weight: 800;
    line-height: 0.98;
    letter-spacing: -0.04em;
    text-wrap: balance;
  }
  h1 span {
    display: block;
    color: #FF6B70;
  }
  .sub {
    margin-top: 22px;
    font-size: 22px;
    line-height: 1.4;
    color: #A3B0BE;
    max-width: 760px;
  }
  .bottom {
    margin-top: auto;
    padding-top: 22px;
    border-top: 1px solid #1E2935;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
  }
  .products {
    display: flex;
    align-items: center;
    gap: 34px;
  }
  .product {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .product-copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .product-name {
    font-size: 21px;
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1;
  }
  .product-status {
    display: flex;
    align-items: center;
    gap: 6px;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #A3B0BE;
  }
  .product-status i {
    display: block;
    width: 8px;
    height: 8px;
    border-radius: 2px;
  }
  .url {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 15px;
    letter-spacing: 0.04em;
    color: #FF6B70;
  }
  .play {
    margin-top: 14px;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 13px;
    letter-spacing: 0.02em;
    color: #7C8A99;
  }
</style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div class="brand">
        ${mark('ftooling', 56)}
        <span class="brand-name">ftooling</span>
      </div>
      <span class="top-note">Local-first Rust tooling</span>
    </div>
    <div class="mid">
      <h1>Agent workbenches for the <span>hard verticals.</span></h1>
      <p class="sub">fcode is shipped. fmath and fsecurity are next on the same native substrate.</p>
    </div>
    <div class="bottom">
      <div class="products">${productCells}</div>
      <div>
        <span class="url">ftooling.dev</span>
      </div>
    </div>
  </div>
</body>
</html>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.setContent(html, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: OUT, type: 'png' })
await browser.close()
console.log(`[og] wrote ${path.relative(ROOT, OUT)}`)
