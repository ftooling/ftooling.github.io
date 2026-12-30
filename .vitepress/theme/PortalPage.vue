<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BrandMark from './BrandMark.vue'
import BrandWordmark from './BrandWordmark.vue'
import Icon from './Icon.vue'
import { handleHomeClick } from './navigation'
import {
  COPY,
  FOOTER_LINKS,
  INSTALL_COMMANDS,
  WORDMARKS,
  fcodeHref,
  type Locale,
} from './copy'
import {
  formatReleaseDate,
  initialRelease,
  refreshReleaseIfFallback,
  type ReleaseInfo,
} from './release'
import postsByLocale from '../data/blog-posts.json'
import { PRODUCT_SLUGS, productPagePath } from '../data/product-pages.mjs'
import { blogCoverAlt, blogCoverPath } from '../../scripts/blog-assets.mjs'

interface BlogPostSummary {
  slug: string
  path: string
  title: string
  description: string
  date: string
  updated?: string
  readingMinutes: number
  tags: string[]
}

const props = defineProps<{ locale: Locale }>()

const copy = computed(() => COPY[props.locale])
const homeHref = computed(() => (props.locale === 'tr' ? '/tr/' : '/'))
const docsHref = computed(() => fcodeHref(props.locale))
const benchmarksHref = computed(() => fcodeHref(props.locale, 'benchmarks'))
const standardsHref = computed(() => fcodeHref(props.locale, 'standards'))
const securityHref = computed(() => fcodeHref(props.locale, 'security'))
const blogHref = computed(() => (props.locale === 'tr' ? '/tr/blog/' : '/blog/'))
const release = ref<ReleaseInfo>(initialRelease)
const releaseDate = computed(() => formatReleaseDate(release.value.publishedAt, props.locale))

const homePosts = computed(() => {
  const posts = (postsByLocale as Record<Locale, BlogPostSummary[]>)[props.locale] ?? []
  return [...posts].sort((left, right) => right.date.localeCompare(left.date)).slice(0, 3)
})

function coverUrl(post: BlogPostSummary): string {
  return blogCoverPath(props.locale, post.slug)
}

function coverAlt(post: BlogPostSummary): string {
  return blogCoverAlt(props.locale, post.slug)
}

function inlineParts(text: string): Array<{ text: string; code: boolean }> {
  return text.split('`').map((part, index) => ({ text: part, code: index % 2 === 1 }))
}

const footerLinks = computed<
  Array<{ label: string; href: string; target?: string; rel?: string }>
>(() => [
  { label: copy.value.footer.docs, href: docsHref.value, target: '_self' },
  { label: copy.value.footer.github, href: FOOTER_LINKS.github, target: '_blank', rel: 'noopener noreferrer' },
  { label: copy.value.footer.blog, href: blogHref.value },
  { label: copy.value.footer.benchmarks, href: benchmarksHref.value, target: '_self' },
  { label: copy.value.footer.standards, href: standardsHref.value, target: '_self' },
  { label: copy.value.footer.security, href: securityHref.value, target: '_self' },
  { label: copy.value.footer.brand, href: FOOTER_LINKS.brandRepo, target: '_blank', rel: 'noopener noreferrer' },
  { label: copy.value.footer.contact, href: FOOTER_LINKS.contact },
])

const heroInstallKind = ref<'unix' | 'windows'>('unix')
const heroInstall = computed(
  () =>
    INSTALL_COMMANDS.find((item) => item.id === heroInstallKind.value) ??
    INSTALL_COMMANDS[0],
)

const theme = ref<'dark' | 'light'>('dark')
const heroImage = computed(() =>
  theme.value === 'light' ? copy.value.hero.imageLight : copy.value.hero.imageDark,
)
const heroAlt = computed(() =>
  theme.value === 'light' ? copy.value.hero.imageAltLight : copy.value.hero.imageAltDark,
)
const menuOpen = ref(false)
const copiedId = ref('')
let copyTimer: ReturnType<typeof setTimeout> | undefined

const themeActionLabel = computed(() =>
  theme.value === 'dark' ? copy.value.ui.themeToLight : copy.value.ui.themeToDark,
)
const menuToggleLabel = computed(() =>
  menuOpen.value ? copy.value.ui.menuClose : copy.value.ui.menuOpen,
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
    // URL remains the source of truth if storage is unavailable.
  }
}

function onHomeClick(event: MouseEvent): void {
  handleHomeClick(event, homeHref.value)
}

function onLocaleClick(event: MouseEvent, next: Locale): void {
  rememberLocale(next)
  event.preventDefault()
  if (next === props.locale) return
  const hash = typeof window !== 'undefined' ? window.location.hash : ''
  window.location.assign(`${next === 'tr' ? '/tr/' : '/'}${hash}`)
}

function closeMenu(): void {
  menuOpen.value = false
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && menuOpen.value) closeMenu()
}

async function copyCommand(id: string, command: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(command)
    copiedId.value = id
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copiedId.value = ''
    }, 2000)
  } catch {
    copiedId.value = ''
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
  const platform = `${navigator.platform || ''} ${navigator.userAgent || ''}`
  if (/win/i.test(platform)) heroInstallKind.value = 'windows'
  window.addEventListener('keydown', onKeydown)
  void refreshReleaseIfFallback((live) => {
    release.value = live
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (copyTimer) clearTimeout(copyTimer)
  if (typeof document !== 'undefined') document.body.classList.remove('menu-open')
})
</script>

<template>
  <div class="portal" :data-locale="locale">
    <a class="skip-link" href="#main-content">{{ copy.ui.skip }}</a>

    <header class="site-header">
      <div class="container header-inner">
        <div class="brand-lockup">
          <a class="brand-mark-link" :href="homeHref" :aria-label="copy.ui.homeLabel" @click="onHomeClick">
            <BrandMark slug="ftooling" :size="30" />
          </a>
          <BrandWordmark
            :formal="WORDMARKS.ftooling.formal"
            :playful="WORDMARKS.ftooling.playful"
            :hint="copy.ui.homeLabel"
            :href="homeHref"
          />
        </div>

        <nav class="site-nav" :aria-label="copy.ui.primaryNavLabel">
          <a href="#addons">{{ copy.nav.addons }}</a>
          <a :href="blogHref">{{ copy.nav.blog }}</a>
          <a :href="docsHref" target="_self">
            {{ copy.nav.docs }}
            <Icon name="arrow-right" />
          </a>
        </nav>

        <div class="header-controls">
          <div class="lang-switch" role="group" :aria-label="copy.ui.languageLabel">
            <a
              href="/"
              :class="{ 'is-active': locale === 'en' }"
              :aria-current="locale === 'en' ? 'page' : undefined"
              :aria-label="copy.ui.switchToEnglish"
              @click="onLocaleClick($event, 'en')"
            >
              EN
            </a>
            <span class="lang-sep" aria-hidden="true">/</span>
            <a
              href="/tr/"
              :class="{ 'is-active': locale === 'tr' }"
              :aria-current="locale === 'tr' ? 'page' : undefined"
              :aria-label="copy.ui.switchToTurkish"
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
            :href="FOOTER_LINKS.github"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`${copy.nav.github} (${copy.ui.externalLabel})`"
            :title="copy.nav.github"
          >
            <Icon name="github" />
          </a>

          <button
            type="button"
            class="icon-btn menu-toggle"
            :aria-label="menuToggleLabel"
            :aria-expanded="menuOpen ? 'true' : 'false'"
            aria-controls="mobile-menu"
            @click="menuOpen = !menuOpen"
          >
            <Icon :name="menuOpen ? 'x' : 'menu'" />
          </button>
        </div>
      </div>

      <div v-show="menuOpen" id="mobile-menu" class="mobile-panel">
        <nav class="container mobile-nav" :aria-label="copy.ui.menuLabel">
          <a href="#addons" @click="closeMenu">{{ copy.nav.addons }}</a>
          <a :href="blogHref" @click="closeMenu">{{ copy.nav.blog }}</a>
          <a :href="docsHref" target="_self" @click="closeMenu">
            {{ copy.nav.docs }} <Icon name="arrow-right" />
          </a>
          <a :href="FOOTER_LINKS.github" target="_blank" rel="noopener noreferrer" @click="closeMenu">
            <Icon name="github" /> {{ copy.nav.github }}
            <span class="sr-only">({{ copy.ui.externalLabel }})</span>
          </a>
        </nav>
      </div>
    </header>

    <main id="main-content" tabindex="-1">
      <section class="hero" aria-labelledby="hero-title">
        <div class="container hero-inner">
          <p class="kicker hero-kicker">{{ copy.hero.kicker }}</p>
          <h1 id="hero-title" class="hero-title">
            {{ copy.hero.titleLead }} <span class="hero-title-accent">{{ copy.hero.titleTail }}</span>
          </h1>

          <div class="hero-actions">
            <a class="btn btn-primary" :href="docsHref" target="_self">
              {{ copy.hero.docsCta }}
              <Icon name="arrow-right" />
            </a>
            <a
              class="btn btn-ghost"
              :href="FOOTER_LINKS.github"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="github" />
              {{ copy.hero.githubCta }}
              <span class="sr-only">({{ copy.ui.externalLabel }})</span>
            </a>
          </div>

          <div class="hero-install" data-hero-install>
            <div class="hero-install-row install-quick-row">
              <span class="install-quick-label">{{ copy.install.quickLabel }}</span>
              <code class="hero-install-cmd" data-install-command="npx"><span class="term-prompt" aria-hidden="true">$</span> {{ copy.install.quickCommand }}</code>
              <button
                type="button"
                class="hero-copy-btn"
                :class="{ 'is-copied': copiedId === 'hero-npx' }"
                :aria-label="`${copy.ui.copyAria}: ${copy.install.quickCommand}`"
                data-hero-copy
                data-copy="npx"
                @click="copyCommand('hero-npx', copy.install.quickCommand)"
              >
                <Icon :name="copiedId === 'hero-npx' ? 'check' : 'copy'" />
                <span>{{ copiedId === 'hero-npx' ? copy.ui.copied : copy.ui.copy }}</span>
              </button>
            </div>
            <div class="hero-install-tabs" role="tablist" :aria-label="copy.install.installLabel">
              <button
                type="button"
                role="tab"
                class="hero-install-tab"
                :class="{ 'is-active': heroInstallKind === 'unix' }"
                :aria-selected="heroInstallKind === 'unix' ? 'true' : 'false'"
                data-install-os="unix"
                @click="heroInstallKind = 'unix'"
              >
                {{ copy.install.osUnix }}
              </button>
              <button
                type="button"
                role="tab"
                class="hero-install-tab"
                :class="{ 'is-active': heroInstallKind === 'windows' }"
                :aria-selected="heroInstallKind === 'windows' ? 'true' : 'false'"
                data-install-os="windows"
                @click="heroInstallKind = 'windows'"
              >
                {{ copy.install.osWindows }}
              </button>
            </div>
            <div class="hero-install-row">
              <code class="hero-install-cmd" data-install-command="one-line"><span class="term-prompt" aria-hidden="true">$</span> {{ heroInstall.command }}</code>
              <button
                type="button"
                class="hero-copy-btn"
                :class="{ 'is-copied': copiedId === `hero-${heroInstall.id}` }"
                :aria-label="`${copy.ui.copyAria}: ${heroInstall.label}`"
                data-hero-copy
                data-copy="one-line"
                @click="copyCommand(`hero-${heroInstall.id}`, heroInstall.command)"
              >
                <Icon :name="copiedId === `hero-${heroInstall.id}` ? 'check' : 'copy'" />
                <span>{{ copiedId === `hero-${heroInstall.id}` ? copy.ui.copied : copy.ui.copy }}</span>
              </button>
            </div>
            <div class="install-meta">
              <span class="install-managers">{{ copy.install.managers }}</span>
              <a class="text-link install-guide" :href="copy.install.guideHref" target="_self">
                {{ copy.install.guideLink }}
                <Icon name="arrow-right" />
              </a>
            </div>
            <span class="sr-only" role="status" aria-live="polite">
              {{ copiedId ? copy.ui.copied : '' }}
            </span>
          </div>

          <div class="hero-release-row">
            <a
              class="hero-release-meta"
              :href="release.htmlUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span class="status-pill is-stable">{{ copy.hero.releaseLabel }}</span>
              <span class="mono-tag hero-release-version">{{ release.tag }}</span>
              <span v-if="releaseDate" class="hero-release-date">
                {{ copy.hero.publishedPrefix }} {{ releaseDate }}
              </span>
              <span class="sr-only">({{ copy.ui.externalLabel }})</span>
            </a>
          </div>
        </div>
      </section>

      <figure class="hero-shot container">
        <img
          :src="heroImage"
          :alt="heroAlt"
          :width="copy.hero.imageWidth"
          :height="copy.hero.imageHeight"
          loading="eager"
          fetchpriority="high"
          decoding="async"
        >
      </figure>

      <section class="home-features" aria-labelledby="feature-speed">
        <div class="container feature-list">
          <article
            v-for="(feature, index) in copy.features"
            :key="feature.heading"
            class="feature"
            data-product="fcode"
          >
            <div class="feature-copy">
              <h2 :id="index === 0 ? 'feature-speed' : undefined">{{ feature.heading }}</h2>
              <p>
                <template v-for="(part, partIndex) in inlineParts(feature.body)" :key="partIndex">
                  <code v-if="part.code">{{ part.text }}</code>
                  <template v-else>{{ part.text }}</template>
                </template>
              </p>
              <a
                v-if="feature.source"
                class="text-link feature-source"
                :href="feature.source.href"
                target="_self"
              >
                {{ feature.source.label }}
                <Icon name="arrow-right" />
              </a>
            </div>
            <figure
              v-if="feature.diagram"
              class="feature-media speed-diagram"
              data-speed-diagram
              :aria-label="feature.diagram.label"
            >
              <figcaption class="speed-diagram-title">{{ feature.diagram.title }}</figcaption>
              <ul class="speed-diagram-list">
                <li
                  v-for="item in feature.diagram.items"
                  :key="item.label"
                  class="speed-metric"
                >
                  <span class="speed-value">{{ item.value }}</span>
                  <span class="speed-label">{{ item.label }}</span>
                </li>
              </ul>
            </figure>
            <figure
              v-else-if="feature.image"
              class="feature-media"
              :class="{ 'feature-media--portrait': feature.image.portrait }"
            >
              <img
                :src="feature.image.src"
                :alt="feature.image.alt"
                :width="feature.image.width"
                :height="feature.image.height"
                loading="lazy"
                decoding="async"
              >
            </figure>
          </article>
        </div>
      </section>

      <section id="addons" class="home-addons" aria-labelledby="addons-title">
        <div class="container">
          <header class="section-head">
            <h2 id="addons-title" class="section-title">{{ copy.addons.title }}</h2>
          </header>
          <div class="addon-grid">
            <a
              v-for="addon in copy.addons.items"
              :key="addon.slug"
              class="addon-card"
              :href="FOOTER_LINKS[addon.slug]"
              target="_blank"
              rel="noopener noreferrer"
              :data-product="addon.slug"
            >
              <div class="addon-head">
                <span class="addon-id">
                  <BrandMark :slug="addon.slug" :size="32" />
                  <h3>{{ addon.name }}</h3>
                </span>
                <Icon name="arrow-up-right" />
                <span class="sr-only">({{ copy.ui.externalLabel }})</span>
              </div>
              <p>{{ addon.sentence }}</p>
            </a>
          </div>
          <nav class="addon-pages" :aria-label="copy.addons.pagesLabel">
            <a
              v-for="slug in PRODUCT_SLUGS"
              :key="slug"
              class="addon-page-link"
              :href="productPagePath(slug, locale)"
              :data-product-page="slug"
            >
              {{ slug }}
            </a>
          </nav>
        </div>
      </section>

      <section id="blog" class="home-blog" aria-labelledby="blog-title">
        <div class="container">
          <header class="section-head">
            <h2 id="blog-title" class="section-title">{{ copy.blog.title }}</h2>
          </header>
          <div class="home-blog-grid">
            <a
              v-for="post in homePosts"
              :key="post.slug"
              class="home-post-card"
              :href="post.path"
            >
              <figure class="home-post-cover">
                <img
                  :src="coverUrl(post)"
                  :alt="coverAlt(post)"
                  width="1600"
                  height="900"
                  loading="lazy"
                  decoding="async"
                >
              </figure>
              <h3>{{ post.title }}</h3>
            </a>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container">
        <div class="footer-top">
          <div class="footer-brand">
            <div class="footer-lockup">
              <a class="brand-mark-link" :href="homeHref" :aria-label="copy.ui.homeLabel" @click="onHomeClick">
                <BrandMark slug="ftooling" :size="40" />
              </a>
              <BrandWordmark
                :formal="WORDMARKS.ftooling.formal"
                :playful="WORDMARKS.ftooling.playful"
                :hint="copy.ui.homeLabel"
                :href="homeHref"
              />
            </div>
            <p class="footer-tagline">{{ copy.footer.tagline }}</p>
          </div>

          <nav class="footer-links" :aria-label="copy.ui.footerNavLabel">
            <a
              v-for="link in footerLinks"
              :key="link.href"
              :href="link.href"
              :target="link.target"
              :rel="link.rel"
            >
              {{ link.label }}
              <span v-if="link.target === '_blank'" class="sr-only">({{ copy.ui.externalLabel }})</span>
            </a>
          </nav>
        </div>

        <div class="footer-bottom">
          <span>{{ copy.footer.copyright }}</span>
          <span>{{ copy.footer.license }}</span>
        </div>
      </div>
    </footer>
  </div>
</template>
