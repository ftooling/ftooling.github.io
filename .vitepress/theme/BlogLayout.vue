<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import BrandMark from './BrandMark.vue'
import BrandWordmark from './BrandWordmark.vue'
import Icon from './Icon.vue'
import { FOOTER_LINKS, fcodeHref, type Locale } from './copy'
import { initialRelease } from './release'
import postsByLocale from '../data/blog-posts.json'
import {
  BLOG_POST_COVER_SIZES,
  blogCoverAlt,
  blogCoverPath,
  blogCoverSmallPath,
} from '../../scripts/blog-assets.mjs'

interface BlogPostSummary {
  slug: string
  path: string
  title: string
  description: string
  date: string
  updated?: string
  related?: string[]
}

interface TocItem {
  id: string
  text: string
  level: 2 | 3
}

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
    rssSubscribe: 'Subscribe via RSS',
    publishedLabel: 'Published',
    updatedLabel: 'Updated',
    authorLabel: 'Written by',
    tocLabel: 'On this page',
    tocAria: 'Table of contents',
    progressAria: 'Reading progress',
    prevPost: 'Previous post',
    nextPost: 'Next post',
    related: 'Related posts',
    builderKicker: 'BUILDER SIGN-OFF',
    builderTitle: 'Install fcode and read the source.',
    builderLead:
      'One native Rust binary, one SQLite WAL daemon, OS-level shell sandboxing. Verify SHA256SUMS.txt before touching PATH.',
    installCommand:
      'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
    copyCommand: 'Copy install command',
    copied: 'Copied',
    copyFailed: 'Copy failed',
    githubRepo: 'fcode on GitHub',
    feedback: 'Report an issue',
    docsLink: 'Read the fcode docs',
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
    privacy: '100% tracker-free local binaries. Docs site uses privacy-configured analytics.',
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
    rssSubscribe: 'RSS ile takip et',
    publishedLabel: 'Yayın tarihi',
    updatedLabel: 'Güncellendi',
    authorLabel: 'Yazar',
    tocLabel: 'Bu yazıda',
    tocAria: 'İçindekiler',
    progressAria: 'Okuma ilerlemesi',
    prevPost: 'Önceki yazı',
    nextPost: 'Sonraki yazı',
    related: 'İlgili yazılar',
    builderKicker: 'BUILDER KAPANIŞI',
    builderTitle: 'fcode’u kurun, kaynağı okuyun.',
    builderLead:
      'Tek yerel Rust ikilisi, tek SQLite WAL daemon’u, işletim sistemi düzeyinde shell sandbox’u. PATH’e dokunmadan önce SHA256SUMS.txt dosyasını doğrulayın.',
    installCommand:
      'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
    copyCommand: 'Kurulum komutunu kopyala',
    copied: 'Kopyalandı',
    copyFailed: 'Kopyalanamadı',
    githubRepo: 'GitHub’da fcode',
    feedback: 'Sorun bildir',
    docsLink: 'fcode dokümanlarını oku',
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
    privacy: 'Yerel ikililer %100 izleyicisizdir. Dokümantasyon sitesi gizlilik odaklı analitik kullanır.',
  },
} as const

const ui = computed(() => UI[locale.value])
const homeHref = computed(() => (isTr.value ? '/tr/' : '/'))
const blogHref = computed(() => (isTr.value ? '/tr/blog/' : '/blog/'))
const docsHref = computed(() => fcodeHref(locale.value))
const benchmarksHref = computed(() => fcodeHref(locale.value, 'benchmarks'))
const rssHref = computed(() => (isTr.value ? '/tr/blog/rss.xml' : '/blog/rss.xml'))
const feedbackHref = 'https://github.com/ftooling/fcode/issues'
const repoHref = 'https://github.com/ftooling/fcode'
const authorHref = 'https://github.com/furkankoykiran'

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

const slug = computed(() => {
  const rel = page.value.relativePath
  const local = rel.startsWith('tr/blog/') ? rel.slice('tr/blog/'.length) : rel.slice('blog/'.length)
  return local.replace(/\.md$/, '')
})
const cover = computed(() => {
  if (!isPost.value || !slug.value || slug.value === 'index') return ''
  return blogCoverPath(locale.value, slug.value)
})
const coverSrcset = computed(() => {
  if (!cover.value) return ''
  return `${blogCoverSmallPath(locale.value, slug.value)} 640w, ${cover.value} 1600w`
})
const title = computed(() => String(frontmatter.value.title ?? ''))
const coverAlt = computed(() => blogCoverAlt(locale.value, slug.value))
const description = computed(() => String(frontmatter.value.description ?? ''))
const date = computed(() => String(frontmatter.value.date ?? ''))
const updated = computed(() => String(frontmatter.value.updated ?? ''))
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

const currentSlug = computed(() => {
  const rel = page.value.relativePath
  return rel.replace(/^(?:tr\/)?blog\//, '').replace(/\.md$/, '')
})

const orderedPosts = computed<BlogPostSummary[]>(() => {
  const all = (postsByLocale as Record<Locale, BlogPostSummary[]>)[locale.value] ?? []
  return [...all].sort((left, right) => left.date.localeCompare(right.date))
})

const currentIndex = computed(() =>
  orderedPosts.value.findIndex((item) => item.slug === currentSlug.value),
)
const prevPost = computed(() =>
  currentIndex.value > 0 ? orderedPosts.value[currentIndex.value - 1] : null,
)
const nextPost = computed(() =>
  currentIndex.value >= 0 && currentIndex.value < orderedPosts.value.length - 1
    ? orderedPosts.value[currentIndex.value + 1]
    : null,
)
const relatedPosts = computed(() => {
  const current = orderedPosts.value.find((item) => item.slug === currentSlug.value)
  if (!current?.related?.length) return []
  return current.related
    .map((relatedSlug) => orderedPosts.value.find((item) => item.slug === relatedSlug))
    .filter((item): item is BlogPostSummary => Boolean(item))
})

const scrollProgress = ref(0)
const tocItems = ref<TocItem[]>([])
const activeHeading = ref('')
const copyState = ref<'idle' | 'copied' | 'failed'>('idle')
let copyTimer: ReturnType<typeof setTimeout> | undefined
let rafPending = false

function cleanHeadingText(node: HTMLElement): string {
  const clone = node.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.header-anchor').forEach((anchor) => anchor.remove())
  return (clone.textContent ?? '').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim()
}

function slugifyHeading(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'section'
}

function refreshToc(): void {
  if (!isPost.value || typeof document === 'undefined') {
    tocItems.value = []
    activeHeading.value = ''
    return
  }
  const root = document.querySelector('.post-body')
  if (!root) {
    tocItems.value = []
    return
  }
  const used = new Map<string, number>()
  const nodes = Array.from(root.querySelectorAll<HTMLElement>('h2, h3'))
  const items: TocItem[] = []
  for (const node of nodes) {
    const text = cleanHeadingText(node)
    if (!text) continue
    let id = node.id
    if (!id) {
      const base = slugifyHeading(text)
      const count = used.get(base) ?? 0
      used.set(base, count + 1)
      id = count === 0 ? base : `${base}-${count + 1}`
      node.id = id
    }
    items.push({ id, text, level: node.tagName === 'H2' ? 2 : 3 })
  }
  tocItems.value = items
  updateActiveHeading()
}

function updateActiveHeading(): void {
  if (!isPost.value || typeof document === 'undefined') return
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>('.post-body h2[id], .post-body h3[id]'),
  )
  if (nodes.length === 0) {
    activeHeading.value = ''
    return
  }
  const header = document.querySelector<HTMLElement>('.site-header')
  const headerBottom = header ? header.getBoundingClientRect().bottom : 64
  const threshold = headerBottom + 32
  let current = nodes[0].id
  for (const node of nodes) {
    if (node.getBoundingClientRect().top <= threshold) current = node.id
    else break
  }
  activeHeading.value = current
}

function updateScrollState(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  if (!isPost.value) {
    scrollProgress.value = 0
    return
  }
  const root = document.documentElement
  const max = root.scrollHeight - window.innerHeight
  const value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
  scrollProgress.value = value
  updateActiveHeading()
}

function onScroll(): void {
  if (rafPending) return
  rafPending = true
  window.requestAnimationFrame(() => {
    rafPending = false
    updateScrollState()
  })
}

async function copyInstallCommand(): Promise<void> {
  if (typeof navigator === 'undefined') return
  try {
    await navigator.clipboard.writeText(ui.value.installCommand)
    copyState.value = 'copied'
  } catch {
    copyState.value = 'failed'
  }
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copyState.value = 'idle'
  }, 1800)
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

watch(
  () => page.value.relativePath,
  async () => {
    copyState.value = 'idle'
    scrollProgress.value = 0
    await nextTick()
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        refreshToc()
        updateScrollState()
      })
    }
  },
)

onMounted(async () => {
  let stored: string | null = null
  try {
    stored = localStorage.getItem('ft-theme')
  } catch {
    stored = null
  }
  applyTheme(stored === 'light' ? 'light' : 'dark', false)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll)
  await nextTick()
  refreshToc()
  updateScrollState()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  if (copyTimer) clearTimeout(copyTimer)
  if (typeof document !== 'undefined') document.body.classList.remove('menu-open')
})
</script>

<template>
  <div class="portal blog-portal" :data-locale="locale">
    <a class="skip-link" href="#main-content">{{ ui.skip }}</a>

    <div
      v-if="isPost"
      class="post-progress"
      role="progressbar"
      :aria-label="ui.progressAria"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(scrollProgress * 100)"
    >
      <span class="post-progress-bar" :style="{ transform: `scaleX(${scrollProgress})` }"></span>
    </div>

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
          <div class="post-head-top">
            <p class="kicker">{{ ui.kicker }}</p>
            <a class="post-rss-pill" :href="rssHref">
              {{ ui.rssSubscribe }}
              <Icon name="arrow-up-right" />
            </a>
          </div>
          <div class="post-tags post-tags-header" :aria-label="ui.kicker">
            <span v-for="tag in tags" :key="tag" class="post-tag">{{ tag }}</span>
          </div>
          <h1 class="post-title">{{ title }}</h1>
          <p class="post-dek">{{ description }}</p>
          <div class="post-meta mono-label">
            <span class="post-author">
              <span class="sr-only">{{ ui.authorLabel }} </span>
              <a
                class="post-author-link"
                :href="authorHref"
                target="_blank"
                rel="noopener noreferrer"
              >
                Furkan Köykıran
              </a>
            </span>
            <span class="post-meta-dot" aria-hidden="true">/</span>
            <span class="post-date">
              <time :datetime="date">{{ formatDate(date) }}</time>
            </span>
            <template v-if="updated">
              <span class="post-meta-dot" aria-hidden="true">/</span>
              <span class="post-updated">
                {{ ui.updatedLabel }}
                <time :datetime="updated">{{ formatDate(updated) }}</time>
              </span>
            </template>
            <span class="post-meta-dot" aria-hidden="true">/</span>
            <span class="post-reading">{{ readingMinutes }} {{ ui.minRead }}</span>
          </div>
          <figure v-if="cover" class="post-cover">
            <img
              :src="cover"
              :srcset="coverSrcset"
              :sizes="BLOG_POST_COVER_SIZES"
              :alt="coverAlt"
              width="1600"
              height="900"
              loading="eager"
              decoding="async"
            >
          </figure>
        </header>

        <div class="post-layout container">
          <div class="post-main">
            <details class="post-toc-mobile">
              <summary>{{ ui.tocLabel }}</summary>
              <nav class="post-toc-nav" :aria-label="ui.tocAria">
                <a
                  v-for="item in tocItems"
                  :key="`m-${item.id}`"
                  class="post-toc-link"
                  :class="[`level-${item.level}`, { 'is-active': activeHeading === item.id }]"
                  :href="`#${item.id}`"
                  :aria-current="activeHeading === item.id ? 'location' : undefined"
                >
                  {{ item.text }}
                </a>
              </nav>
            </details>

            <div class="post-body">
              <Content />
            </div>

            <nav v-if="prevPost || nextPost" class="post-nav" :aria-label="ui.blog">
              <a
                v-if="prevPost"
                class="post-nav-link post-nav-prev"
                :href="prevPost.path"
              >
                <span class="mono-label">{{ ui.prevPost }}</span>
                <span class="post-nav-title">{{ prevPost.title }}</span>
              </a>
              <a
                v-if="nextPost"
                class="post-nav-link post-nav-next"
                :href="nextPost.path"
              >
                <span class="mono-label">{{ ui.nextPost }}</span>
                <span class="post-nav-title">{{ nextPost.title }}</span>
              </a>
            </nav>

            <section class="post-cta" :aria-labelledby="'post-cta-title'">
              <p class="kicker">{{ ui.builderKicker }}</p>
              <h2 id="post-cta-title" class="post-cta-title">{{ ui.builderTitle }}</h2>
              <p class="post-cta-lead">{{ ui.builderLead }}</p>
              <div class="post-cta-command">
                <code>{{ ui.installCommand }}</code>
                <button
                  type="button"
                  class="post-cta-copy"
                  :class="{ 'is-copied': copyState === 'copied', 'is-failed': copyState === 'failed' }"
                  :aria-label="ui.copyCommand"
                  :title="copyState === 'failed' ? ui.copyFailed : ui.copyCommand"
                  aria-live="polite"
                  @click="copyInstallCommand"
                >
                  <Icon :name="copyState === 'copied' ? 'check' : 'copy'" />
                  <span>{{ copyState === 'copied' ? ui.copied : copyState === 'failed' ? ui.copyFailed : '' }}</span>
                </button>
              </div>
              <div class="post-cta-links">
                <a class="text-link" :href="repoHref" target="_blank" rel="noopener noreferrer">
                  {{ ui.githubRepo }}
                  <Icon name="arrow-up-right" />
                </a>
                <a class="text-link" :href="docsHref" target="_self">
                  {{ ui.docsLink }}
                  <Icon name="arrow-right" />
                </a>
                <a class="text-link" :href="feedbackHref" target="_blank" rel="noopener noreferrer">
                  {{ ui.feedback }}
                  <Icon name="arrow-up-right" />
                </a>
              </div>
            </section>

            <footer class="post-foot">
              <a class="text-link" :href="blogHref">
                <Icon name="arrow-right" />
                {{ ui.allPosts }}
              </a>
              <a class="text-link" :href="rssHref">
                {{ ui.rss }}
                <Icon name="arrow-up-right" />
              </a>
            </footer>

            <section v-if="relatedPosts.length" class="post-related" :aria-labelledby="'post-related-title'">
              <h2 id="post-related-title" class="mono-label post-related-title">{{ ui.related }}</h2>
              <div class="post-related-links">
                <a
                  v-for="item in relatedPosts"
                  :key="item.slug"
                  class="post-related-link"
                  :href="item.path"
                >
                  <span class="post-related-link-title">{{ item.title }}</span>
                  <span class="post-related-link-dek">{{ item.description }}</span>
                </a>
              </div>
            </section>
          </div>

          <aside class="post-toc" :aria-label="ui.tocAria">
            <p class="mono-label post-toc-title">{{ ui.tocLabel }}</p>
            <nav class="post-toc-nav">
              <a
                v-for="item in tocItems"
                :key="`d-${item.id}`"
                class="post-toc-link"
                :class="[`level-${item.level}`, { 'is-active': activeHeading === item.id }]"
                :href="`#${item.id}`"
                :aria-current="activeHeading === item.id ? 'location' : undefined"
              >
                {{ item.text }}
              </a>
            </nav>
          </aside>
        </div>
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
