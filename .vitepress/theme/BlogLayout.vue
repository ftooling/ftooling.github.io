<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import BrandMark from './BrandMark.vue'
import BrandWordmark from './BrandWordmark.vue'
import Icon from './Icon.vue'
import { FOOTER_LINKS } from './copy'
import { initialRelease } from './release'

const { frontmatter } = useData()
const isPost = computed(() => frontmatter.value.layout === 'post')
const release = initialRelease

const title = computed(() => String(frontmatter.value.title ?? 'Engineering blog'))
const description = computed(() => String(frontmatter.value.description ?? ''))
const date = computed(() => String(frontmatter.value.date ?? ''))
const readingMinutes = computed(() => String(frontmatter.value.readingMinutes ?? ''))
const tags = computed(() => {
  const value = frontmatter.value.tags
  return Array.isArray(value) ? value.map((tag) => String(tag)) : []
})

function formatDate(value: string): string {
  if (!value) return ''
  const source = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value
  const parsed = new Date(source)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed)
}

const theme = ref<'dark' | 'light'>('dark')
const menuOpen = ref(false)
const themeActionLabel = computed(() =>
  theme.value === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
)

function applyTheme(next: 'dark' | 'light', persist: boolean): void {
  theme.value = next
  const root = document.documentElement
  root.setAttribute('data-theme', next)
  root.classList.toggle('dark', next === 'dark')
  root.style.colorScheme = next
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', next === 'dark' ? '#090d12' : '#f4f5f7')
  if (persist) {
    try {
      localStorage.setItem('ft-theme', next)
    } catch {
      // Storage can be unavailable in private modes; the toggle still works.
    }
  }
}

function toggleTheme(): void {
  applyTheme(theme.value === 'dark' ? 'light' : 'dark', true)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && menuOpen.value) menuOpen.value = false
}

watch(menuOpen, (open) => {
  if (typeof document !== 'undefined') document.body.classList.toggle('menu-open', open)
})

onMounted(() => {
  let stored: string | null = null
  try {
    stored = localStorage.getItem('ft-theme')
  } catch {
    stored = null
  }
  applyTheme(stored === 'light' ? 'light' : 'dark', false)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (typeof document !== 'undefined') document.body.classList.remove('menu-open')
})
</script>

<template>
  <div class="portal blog-portal" data-locale="en">
    <a class="skip-link" href="#main-content">Skip to content</a>

    <header class="site-header">
      <div class="container header-inner">
        <div class="brand-lockup">
          <a class="brand-mark-link" href="/" aria-label="ftooling home">
            <BrandMark slug="ftooling" :size="30" />
          </a>
          <BrandWordmark formal="ftooling" playful="f*cktooling" hint="ftooling home" href="/" />
        </div>

        <nav class="site-nav" aria-label="Primary">
          <a href="/#verticals">Products</a>
          <a href="/#substrate">Architecture</a>
          <a href="/blog/" class="is-current" aria-current="page">Blog</a>
          <a href="/#brand">Brand</a>
          <a :href="FOOTER_LINKS.docs" target="_blank" rel="noopener noreferrer">
            fcode docs
            <Icon name="arrow-up-right" />
            <span class="sr-only">(opens in a new tab)</span>
          </a>
        </nav>

        <div class="header-controls">
          <a class="blog-home-link mono-label" href="/">ftooling.dev</a>
          <button
            type="button"
            class="icon-btn theme-toggle"
            :aria-label="themeActionLabel"
            :title="themeActionLabel"
            @click="toggleTheme"
          >
            <Icon :name="theme === 'dark' ? 'sun' : 'moon'" />
          </button>
          <a
            class="icon-btn github-link"
            :href="FOOTER_LINKS.org"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub (opens in a new tab)"
            title="GitHub"
          >
            <Icon name="github" />
          </a>
          <button
            type="button"
            class="icon-btn menu-toggle"
            :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
            :aria-expanded="menuOpen ? 'true' : 'false'"
            aria-controls="mobile-menu"
            @click="menuOpen = !menuOpen"
          >
            <Icon :name="menuOpen ? 'x' : 'menu'" />
          </button>
        </div>
      </div>

      <div v-show="menuOpen" id="mobile-menu" class="mobile-panel">
        <nav class="container mobile-nav" aria-label="Main navigation">
          <a href="/#verticals" @click="menuOpen = false">Products</a>
          <a href="/#substrate" @click="menuOpen = false">Architecture</a>
          <a href="/blog/" @click="menuOpen = false">Blog</a>
          <a href="/#brand" @click="menuOpen = false">Brand</a>
          <a :href="FOOTER_LINKS.docs" target="_blank" rel="noopener noreferrer" @click="menuOpen = false">
            fcode docs <Icon name="arrow-up-right" />
            <span class="sr-only">(opens in a new tab)</span>
          </a>
          <a :href="FOOTER_LINKS.github" target="_blank" rel="noopener noreferrer" @click="menuOpen = false">
            <Icon name="github" /> GitHub
            <span class="sr-only">(opens in a new tab)</span>
          </a>
        </nav>
      </div>
    </header>

    <main id="main-content" tabindex="-1">
      <article v-if="isPost" class="blog-post">
        <header class="post-head container">
          <p class="kicker">ENGINEERING BLOG / {{ formatDate(date) }}</p>
          <h1 class="post-title">{{ title }}</h1>
          <p class="post-dek">{{ description }}</p>
          <div class="post-meta mono-label">
            <span>Furkan Köykıran</span>
            <span>{{ formatDate(date) }}</span>
            <span v-if="readingMinutes">{{ readingMinutes }} min read</span>
            <span v-for="tag in tags" :key="tag" class="post-tag">{{ tag }}</span>
          </div>
        </header>
        <div class="post-body container">
          <Content />
        </div>
        <footer class="post-foot container">
          <a class="text-link" href="/blog/">
            <Icon name="arrow-right" />
            All engineering posts
          </a>
          <a class="text-link" href="/blog/rss.xml">
            RSS feed
            <Icon name="arrow-up-right" />
          </a>
        </footer>
      </article>

      <div v-else class="blog-shell">
        <Content />
      </div>
    </main>

    <footer class="site-footer">
      <div class="container">
        <div class="footer-top">
          <div class="footer-brand">
            <div class="footer-lockup">
              <a class="brand-mark-link" href="/" aria-label="ftooling home">
                <BrandMark slug="ftooling" :size="40" />
              </a>
              <BrandWordmark formal="ftooling" playful="f*cktooling" hint="ftooling home" href="/" />
            </div>
            <p class="footer-tagline">Local-first Rust tools for autonomous agents.</p>
          </div>

          <nav class="footer-cols" aria-label="Footer navigation">
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">Products</h3>
              <a :href="FOOTER_LINKS.docs" target="_self">fcode docs</a>
              <a :href="FOOTER_LINKS.github" target="_blank" rel="noopener noreferrer">fcode on GitHub</a>
              <a :href="FOOTER_LINKS.releases" target="_blank" rel="noopener noreferrer">Releases</a>
              <a :href="FOOTER_LINKS.benchmarks" target="_blank" rel="noopener noreferrer">Benchmarks</a>
              <a href="/blog/">Engineering blog</a>
            </div>
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">Organization</h3>
              <a :href="FOOTER_LINKS.brandRepo" target="_blank" rel="noopener noreferrer">ftooling/brand</a>
              <a :href="FOOTER_LINKS.org" target="_blank" rel="noopener noreferrer">GitHub org</a>
              <a :href="FOOTER_LINKS.security">Security: security@ftooling.dev</a>
              <a :href="FOOTER_LINKS.contact">Contact: hello@ftooling.dev</a>
            </div>
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">Status</h3>
              <a :href="release.htmlUrl" target="_blank" rel="noopener noreferrer">
                fcode release <span class="release-tag">{{ release.tag }}</span>
              </a>
              <a :href="FOOTER_LINKS.fsecurity" target="_blank" rel="noopener noreferrer">fsecurity · v0.1.0 preview</a>
              <a :href="FOOTER_LINKS.fmath" target="_blank" rel="noopener noreferrer">fmath · v0.1.0 preview</a>
              <a :href="FOOTER_LINKS.verticalTemplate" target="_blank" rel="noopener noreferrer">vertical-template · v0.1.0 source release</a>
              <a :href="FOOTER_LINKS.freverse" target="_blank" rel="noopener noreferrer">freverse · v0.1.0 preview</a>
            </div>
          </nav>
        </div>

        <div class="footer-bottom">
          <span>Copyright (C) 2026 Furkan Köykıran</span>
          <span>AGPL-3.0-or-later</span>
          <span>No trackers. No third-party scripts.</span>
        </div>
      </div>
    </footer>
  </div>
</template>
