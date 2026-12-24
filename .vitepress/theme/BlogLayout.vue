<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import BrandMark from './BrandMark.vue'
import BrandWordmark from './BrandWordmark.vue'
import Icon from './Icon.vue'
import { FOOTER_LINKS, fcodeHref, type Locale } from './copy'
import { initialRelease } from './release'

const { frontmatter, page } = useData()
const isPost = computed(() => frontmatter.value.layout === 'post')
const release = initialRelease

const locale = computed<Locale>(() => {
  const rel = page.value.relativePath
  if (rel.startsWith('tr/') || frontmatter.value.locale === 'tr') return 'tr'
  return 'en'
})
const isTr = computed(() => locale.value === 'tr')

const UI = {
  en: {
    skip: 'Skip to content',
    homeLabel: 'ftooling home',
    primaryNav: 'Primary',
    products: 'Products',
    architecture: 'Architecture',
    blog: 'Blog',
    brand: 'Brand',
    docs: 'fcode docs',
    themeToLight: 'Switch to light theme',
    themeToDark: 'Switch to dark theme',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    mainNav: 'Main navigation',
    external: 'opens in a new tab',
    language: 'Language',
    switchEn: 'Switch to English',
    switchTr: 'Switch to Turkish',
    kicker: 'ENGINEERING BLOG',
    minRead: 'min read',
    allPosts: 'All engineering posts',
    rss: 'RSS feed',
    footerNav: 'Footer navigation',
    footerTagline: 'Local-first Rust tools for autonomous agents.',
    productsTitle: 'Products',
    docsFooter: 'fcode docs',
    githubFcode: 'fcode on GitHub',
    releases: 'Releases',
    benchmarks: 'Benchmarks',
    blogFooter: 'Engineering blog',
    orgTitle: 'Organization',
    brandRepo: 'ftooling/brand',
    githubOrg: 'GitHub org',
    security: 'Security: security@ftooling.dev',
    contact: 'Contact: hello@ftooling.dev',
    statusTitle: 'Status',
    fcodeRelease: 'fcode release',
    fsecurity: 'fsecurity · v0.1.0 preview',
    fmath: 'fmath · v0.1.0 preview',
    template: 'vertical-template · v0.1.0 source release',
    freverse: 'freverse · v0.1.0 preview',
    copyright: 'Copyright (C) 2026 Furkan Köykıran',
    privacy: 'No trackers. No third-party scripts.',
  },
  tr: {
    skip: 'İçeriğe geç',
    homeLabel: 'ftooling ana sayfa',
    primaryNav: 'Ana menü',
    products: 'Ürünler',
    architecture: 'Mimari',
    blog: 'Blog',
    brand: 'Marka',
    docs: 'fcode dokümanları',
    themeToLight: 'Açık temaya geç',
    themeToDark: 'Koyu temaya geç',
    menuOpen: 'Menüyü aç',
    menuClose: 'Menüyü kapat',
    mainNav: 'Mobil menü',
    external: 'yeni sekmede açılır',
    language: 'Dil',
    switchEn: 'İngilizceye geç',
    switchTr: 'Türkçeye geç',
    kicker: 'MÜHENDİSLİK BLOGU',
    minRead: 'dk okuma',
    allPosts: 'Tüm mühendislik yazıları',
    rss: 'RSS akışı',
    footerNav: 'Alt menü',
    footerTagline: 'Otonom ajanlar için yerel Rust araçları.',
    productsTitle: 'Ürünler',
    docsFooter: 'fcode dokümanları',
    githubFcode: 'GitHub’da fcode',
    releases: 'Sürümler',
    benchmarks: 'Benchmark sonuçları',
    blogFooter: 'Mühendislik blogu',
    orgTitle: 'Kuruluş',
    brandRepo: 'ftooling/brand',
    githubOrg: 'GitHub organizasyonu',
    security: 'Güvenlik: security@ftooling.dev',
    contact: 'İletişim: hello@ftooling.dev',
    statusTitle: 'Durum',
    fcodeRelease: 'fcode sürümü',
    fsecurity: 'fsecurity · v0.1.0 önizleme',
    fmath: 'fmath · v0.1.0 önizleme',
    template: 'vertical-template · v0.1.0 kaynak sürümü',
    freverse: 'freverse · v0.1.0 önizleme',
    copyright: 'Copyright (C) 2026 Furkan Köykıran',
    privacy: 'İzleyici yok. Üçüncü taraf betiği yok.',
  },
} as const

const ui = computed(() => UI[locale.value])
const homeHref = computed(() => (isTr.value ? '/tr/' : '/'))
const blogHref = computed(() => (isTr.value ? '/tr/blog/' : '/blog/'))
const docsHref = computed(() => fcodeHref(locale.value))
const benchmarksHref = computed(() => fcodeHref(locale.value, 'benchmarks'))
const rssHref = computed(() => (isTr.value ? '/tr/blog/rss.xml' : '/blog/rss.xml'))

// EN / TR switcher keeps the exact page: /blog/ <-> /tr/blog/ and
// /blog/<slug> <-> /tr/blog/<slug>. It also syncs the shared locale key.
const pairPaths = computed(() => {
  const rel = page.value.relativePath
  const local = rel.startsWith('tr/blog/') ? rel.slice('tr/blog/'.length) : rel.slice('blog/'.length)
  const rest = local.replace(/index\.md$/, '').replace(/\.md$/, '')
  return {
    en: rest ? `/blog/${rest}` : '/blog/',
    tr: rest ? `/tr/blog/${rest}` : '/tr/blog/',
  }
})

const title = computed(() => String(frontmatter.value.title ?? ''))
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
  return new Intl.DateTimeFormat(isTr.value ? 'tr-TR' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed)
}

const theme = ref<'dark' | 'light'>('dark')
const menuOpen = ref(false)
const themeActionLabel = computed(() =>
  theme.value === 'dark' ? ui.value.themeToLight : ui.value.themeToDark,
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

function rememberLocale(next: Locale): void {
  try {
    localStorage.setItem('ftooling-locale', next)
  } catch {
    // The URL remains the source of truth if storage is unavailable.
  }
}

function onLocaleClick(event: MouseEvent, next: Locale): void {
  rememberLocale(next)
  if (next === locale.value) {
    event.preventDefault()
  }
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
  <div class="portal blog-portal" :data-locale="locale">
    <a class="skip-link" href="#main-content">{{ ui.skip }}</a>

    <header class="site-header">
      <div class="container header-inner">
        <div class="brand-lockup">
          <a class="brand-mark-link" :href="homeHref" :aria-label="ui.homeLabel">
            <BrandMark slug="ftooling" :size="30" />
          </a>
          <BrandWordmark
            formal="ftooling"
            playful="f*cktooling"
            :hint="ui.homeLabel"
            :href="homeHref"
          />
        </div>

        <nav class="site-nav" :aria-label="ui.primaryNav">
          <a :href="`${homeHref}#verticals`">{{ ui.products }}</a>
          <a :href="`${homeHref}#substrate`">{{ ui.architecture }}</a>
          <a :href="blogHref" class="is-current" aria-current="page">{{ ui.blog }}</a>
          <a :href="`${homeHref}#brand`">{{ ui.brand }}</a>
          <a :href="docsHref" target="_self">
            {{ ui.docs }}
            <Icon name="arrow-right" />
          </a>
        </nav>

        <div class="header-controls">
          <a class="blog-home-link mono-label" :href="homeHref">ftooling.dev</a>
          <div class="lang-switch" role="group" :aria-label="ui.language">
            <a
              :href="pairPaths.en"
              :class="{ 'is-active': locale === 'en' }"
              :aria-current="locale === 'en' ? 'page' : undefined"
              :aria-label="ui.switchEn"
              @click="onLocaleClick($event, 'en')"
            >
              EN
            </a>
            <span class="lang-sep" aria-hidden="true">/</span>
            <a
              :href="pairPaths.tr"
              :class="{ 'is-active': locale === 'tr' }"
              :aria-current="locale === 'tr' ? 'page' : undefined"
              :aria-label="ui.switchTr"
              @click="onLocaleClick($event, 'tr')"
            >
              TR
            </a>
          </div>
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
            :aria-label="`${ui.githubOrg} (${ui.external})`"
            title="GitHub"
          >
            <Icon name="github" />
          </a>
          <button
            type="button"
            class="icon-btn menu-toggle"
            :aria-label="menuOpen ? ui.menuClose : ui.menuOpen"
            :aria-expanded="menuOpen ? 'true' : 'false'"
            aria-controls="mobile-menu"
            @click="menuOpen = !menuOpen"
          >
            <Icon :name="menuOpen ? 'x' : 'menu'" />
          </button>
        </div>
      </div>

      <div v-show="menuOpen" id="mobile-menu" class="mobile-panel">
        <nav class="container mobile-nav" :aria-label="ui.mainNav">
          <a :href="`${homeHref}#verticals`" @click="menuOpen = false">{{ ui.products }}</a>
          <a :href="`${homeHref}#substrate`" @click="menuOpen = false">{{ ui.architecture }}</a>
          <a :href="blogHref" @click="menuOpen = false">{{ ui.blog }}</a>
          <a :href="`${homeHref}#brand`" @click="menuOpen = false">{{ ui.brand }}</a>
          <a :href="docsHref" target="_self" @click="menuOpen = false">
            {{ ui.docs }} <Icon name="arrow-right" />
          </a>
          <a :href="FOOTER_LINKS.github" target="_blank" rel="noopener noreferrer" @click="menuOpen = false">
            <Icon name="github" /> GitHub
            <span class="sr-only">({{ ui.external }})</span>
          </a>
          <a href="/blog/" @click="menuOpen = false">EN</a>
          <a href="/tr/blog/" @click="menuOpen = false">TR</a>
        </nav>
      </div>
    </header>

    <main id="main-content" tabindex="-1">
      <article v-if="isPost" class="blog-post">
        <header class="post-head container">
          <p class="kicker">{{ ui.kicker }} / {{ formatDate(date) }}</p>
          <h1 class="post-title">{{ title }}</h1>
          <p class="post-dek">{{ description }}</p>
          <div class="post-meta mono-label">
            <span>Furkan Köykıran</span>
            <span>{{ formatDate(date) }}</span>
            <span v-if="readingMinutes">{{ readingMinutes }} {{ ui.minRead }}</span>
            <span v-for="tag in tags" :key="tag" class="post-tag">{{ tag }}</span>
          </div>
        </header>
        <div class="post-body container">
          <Content />
        </div>
        <footer class="post-foot container">
          <a class="text-link" :href="blogHref">
            <Icon name="arrow-right" />
            {{ ui.allPosts }}
          </a>
          <a class="text-link" :href="rssHref">
            {{ ui.rss }}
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
              <a class="brand-mark-link" :href="homeHref" :aria-label="ui.homeLabel">
                <BrandMark slug="ftooling" :size="40" />
              </a>
              <BrandWordmark
                formal="ftooling"
                playful="f*cktooling"
                :hint="ui.homeLabel"
                :href="homeHref"
              />
            </div>
            <p class="footer-tagline">{{ ui.footerTagline }}</p>
          </div>

          <nav class="footer-cols" :aria-label="ui.footerNav">
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">{{ ui.productsTitle }}</h3>
              <a :href="docsHref" target="_self">{{ ui.docsFooter }}</a>
              <a :href="FOOTER_LINKS.github" target="_blank" rel="noopener noreferrer">{{ ui.githubFcode }}</a>
              <a :href="FOOTER_LINKS.releases" target="_blank" rel="noopener noreferrer">{{ ui.releases }}</a>
              <a :href="benchmarksHref" target="_self">{{ ui.benchmarks }}</a>
              <a :href="blogHref">{{ ui.blogFooter }}</a>
            </div>
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">{{ ui.orgTitle }}</h3>
              <a :href="FOOTER_LINKS.brandRepo" target="_blank" rel="noopener noreferrer">{{ ui.brandRepo }}</a>
              <a :href="FOOTER_LINKS.org" target="_blank" rel="noopener noreferrer">{{ ui.githubOrg }}</a>
              <a :href="FOOTER_LINKS.security">{{ ui.security }}</a>
              <a :href="FOOTER_LINKS.contact">{{ ui.contact }}</a>
            </div>
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">{{ ui.statusTitle }}</h3>
              <a :href="release.htmlUrl" target="_blank" rel="noopener noreferrer">
                {{ ui.fcodeRelease }} <span class="release-tag">{{ release.tag }}</span>
              </a>
              <a :href="FOOTER_LINKS.fsecurity" target="_blank" rel="noopener noreferrer">{{ ui.fsecurity }}</a>
              <a :href="FOOTER_LINKS.fmath" target="_blank" rel="noopener noreferrer">{{ ui.fmath }}</a>
              <a :href="FOOTER_LINKS.verticalTemplate" target="_blank" rel="noopener noreferrer">{{ ui.template }}</a>
              <a :href="FOOTER_LINKS.freverse" target="_blank" rel="noopener noreferrer">{{ ui.freverse }}</a>
            </div>
          </nav>
        </div>

        <div class="footer-bottom">
          <span>{{ ui.copyright }}</span>
          <span>AGPL-3.0-or-later</span>
          <span>{{ ui.privacy }}</span>
        </div>
      </div>
    </footer>
  </div>
</template>
