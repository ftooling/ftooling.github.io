<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import BrandMark from './BrandMark.vue'
import BrandWordmark from './BrandWordmark.vue'
import Icon from './Icon.vue'
import { FOOTER_LINKS, WORDMARKS, fcodeHref, type Locale } from './copy'
import { initialRelease } from './release'
import {
  PRODUCT_PAGES,
  PRODUCT_SLUGS,
  productPagePath,
} from '../data/product-pages.mjs'

const { frontmatter, page } = useData()

const slug = computed(() => String(frontmatter.value.slug ?? ''))
const locale = computed<Locale>(() => {
  const rel = page.value.relativePath
  if (rel.startsWith('tr/') || frontmatter.value.locale === 'tr') return 'tr'
  return 'en'
})
const isTr = computed(() => locale.value === 'tr')
const product = computed(() => PRODUCT_PAGES[slug.value as keyof typeof PRODUCT_PAGES])
const meta = computed(() => product.value[locale.value])

const UI = {
  en: {
    skip: 'Skip to content',
    homeLabel: 'ftooling home',
    primaryNav: 'Primary',
    addons: 'Add-ons',
    blog: 'Blog',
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
    footerNav: 'Footer navigation',
    productsTitle: 'Products',
    orgTitle: 'Organization',
    statusTitle: 'Status',
    fcodeDocs: 'fcode docs',
    brandRepo: 'ftooling/brand',
    githubOrg: 'GitHub org',
    security: 'Security: security@ftooling.dev',
    contact: 'Contact: hello@ftooling.dev',
    fcodeRelease: 'fcode release',
    footerTagline: 'Open source tools for coding agents.',
    copyright: '© 2026 ftooling',
    license: 'AGPL-3.0-or-later',
  },
  tr: {
    skip: 'İçeriğe geç',
    homeLabel: 'ftooling ana sayfa',
    primaryNav: 'Ana menü',
    addons: 'Eklentiler',
    blog: 'Blog',
    docs: 'fcode dokümanları',
    themeToLight: 'Açık temaya geç',
    themeToDark: 'Koyu temaya geç',
    menuOpen: 'Menüyü aç',
    menuClose: 'Menüyü kapat',
    mainNav: 'Ana gezinme',
    external: 'yeni sekmede açılır',
    language: 'Dil',
    switchEn: 'İngilizceye geç',
    switchTr: 'Türkçeye geç',
    footerNav: 'Alt gezinme',
    productsTitle: 'Ürünler',
    orgTitle: 'Kuruluş',
    statusTitle: 'Durum',
    fcodeDocs: 'fcode dokümanları',
    brandRepo: 'ftooling/brand',
    githubOrg: 'GitHub organizasyonu',
    security: 'Güvenlik: security@ftooling.dev',
    contact: 'İletişim: hello@ftooling.dev',
    fcodeRelease: 'fcode sürümü',
    footerTagline: 'Kodlama ajanları için açık kaynak araçlar.',
    copyright: '© 2026 ftooling',
    license: 'AGPL-3.0-or-later',
  },
} as const

const ui = computed(() => UI[locale.value])
const homeHref = computed(() => (isTr.value ? '/tr/' : '/'))
const blogHref = computed(() => (isTr.value ? '/tr/blog/' : '/blog/'))
const docsHref = computed(() => fcodeHref(locale.value))
const release = initialRelease
const pairPaths = computed(() => ({
  en: productPagePath(slug.value, 'en'),
  tr: productPagePath(slug.value, 'tr'),
}))
const otherProducts = computed(() =>
  PRODUCT_SLUGS.filter((item) => item !== slug.value).map((item) => ({
    slug: item,
    href: productPagePath(item, locale.value),
  })),
)

const theme = ref<'dark' | 'light'>('dark')
const menuOpen = ref(false)
const menuButton = ref<HTMLButtonElement | null>(null)
const themeActionLabel = computed(() =>
  theme.value === 'dark' ? ui.value.themeToLight : ui.value.themeToDark,
)

function applyTheme(next: 'dark' | 'light', persist: boolean): void {
  theme.value = next
  const root = document.documentElement
  root.setAttribute('data-theme', next)
  root.classList.toggle('dark', next === 'dark')
  root.style.colorScheme = next
  const metaTag = document.querySelector('meta[name="theme-color"]')
  if (metaTag) metaTag.setAttribute('content', next === 'dark' ? '#090d12' : '#f4f5f7')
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
    // URL remains the source of truth if storage is unavailable.
  }
}

function onLocaleClick(event: MouseEvent, next: Locale): void {
  rememberLocale(next)
  if (next === locale.value) event.preventDefault()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && menuOpen.value) {
    menuButton.value?.focus()
    menuOpen.value = false
  }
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
  <div class="portal product-page" :data-locale="locale" :data-product="slug">
    <a class="skip-link" href="#main-content">{{ ui.skip }}</a>

    <header class="site-header">
      <div class="container header-inner">
        <div class="brand-lockup">
          <a class="brand-mark-link" :href="homeHref" :aria-label="ui.homeLabel">
            <BrandMark slug="ftooling" :size="30" />
          </a>
          <BrandWordmark
            :formal="WORDMARKS.ftooling.formal"
            :playful="WORDMARKS.ftooling.playful"
            :hint="ui.homeLabel"
            :href="homeHref"
          />
        </div>

        <nav class="site-nav" :aria-label="ui.primaryNav">
          <a :href="`${homeHref}#addons`">{{ ui.addons }}</a>
          <a :href="blogHref">{{ ui.blog }}</a>
          <a :href="docsHref" target="_self">
            {{ ui.docs }}
            <Icon name="arrow-right" />
          </a>
        </nav>

        <div class="header-controls">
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
            ref="menuButton"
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
          <a :href="`${homeHref}#addons`" @click="menuOpen = false">{{ ui.addons }}</a>
          <a :href="blogHref" @click="menuOpen = false">{{ ui.blog }}</a>
          <a :href="docsHref" target="_self" @click="menuOpen = false">
            {{ ui.docs }} <Icon name="arrow-right" />
          </a>
          <a :href="FOOTER_LINKS.github" target="_blank" rel="noopener noreferrer" @click="menuOpen = false">
            <Icon name="github" /> GitHub
            <span class="sr-only">({{ ui.external }})</span>
          </a>
          <a :href="pairPaths.en" @click="rememberLocale('en'); menuOpen = false">EN</a>
          <a :href="pairPaths.tr" @click="rememberLocale('tr'); menuOpen = false">TR</a>
        </nav>
      </div>
    </header>

    <main id="main-content" tabindex="-1">
      <article class="product-article">
        <header class="product-hero">
          <div class="container product-hero-inner">
            <div class="product-hero-top">
              <BrandMark :slug="slug" :size="56" />
              <p class="kicker">{{ meta.kicker }}</p>
            </div>
            <h1 class="product-title">{{ slug }}</h1>
            <p class="product-tagline">{{ meta.tagline }}</p>
            <dl class="product-facts">
              <div v-for="fact in meta.facts" :key="fact.label" class="product-fact">
                <dt>{{ fact.label }}</dt>
                <dd>{{ fact.value }}</dd>
              </div>
            </dl>
            <div class="product-actions">
              <a
                class="btn btn-primary"
                :href="product.releaseUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ meta.releaseCta }}
                <span class="sr-only">({{ ui.external }})</span>
                <Icon name="arrow-up-right" />
              </a>
              <a
                class="btn btn-ghost"
                :href="product.repo"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="github" />
                {{ meta.repoCta }}
                <span class="sr-only">({{ ui.external }})</span>
              </a>
            </div>
          </div>
        </header>

        <div class="container product-body-wrap">
          <div class="product-body">
            <Content />
          </div>
        </div>
      </article>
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
                :formal="WORDMARKS.ftooling.formal"
                :playful="WORDMARKS.ftooling.playful"
                :hint="ui.homeLabel"
                :href="homeHref"
              />
            </div>
            <p class="footer-tagline">{{ ui.footerTagline }}</p>
          </div>

          <nav class="footer-cols" :aria-label="ui.footerNav">
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">{{ ui.productsTitle }}</h3>
              <a :href="docsHref" target="_self">{{ ui.fcodeDocs }}</a>
              <a v-for="item in otherProducts" :key="item.slug" :href="item.href">{{ item.slug }}</a>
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
              <a :href="product.repo" target="_blank" rel="noopener noreferrer">{{ slug }}</a>
            </div>
          </nav>
        </div>

        <div class="footer-bottom">
          <span>{{ ui.copyright }}</span>
          <span>{{ ui.license }}</span>
        </div>
      </div>
    </footer>
  </div>
</template>
