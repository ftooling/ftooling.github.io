<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BrandMark from './BrandMark.vue'
import BrandWordmark from './BrandWordmark.vue'
import EcosystemStrip from './EcosystemStrip.vue'
import Icon from './Icon.vue'
import ProductShowcase from './ProductShowcase.vue'
import SurfaceCards from './SurfaceCards.vue'
import { handleHomeClick } from './navigation'
import {
  COPY,
  FOOTER_LINKS,
  INSTALL_COMMANDS,
  WORDMARKS,
  fcodeHref,
  type Locale,
  type ProductSlug,
} from './copy'
import {
  formatReleaseDate,
  initialRelease,
  refreshReleaseIfFallback,
  type ReleaseInfo,
} from './release'

const props = defineProps<{ locale: Locale }>()

const copy = computed(() => COPY[props.locale])
const homeHref = computed(() => (props.locale === 'tr' ? '/tr/' : '/'))
const docsHref = computed(() => fcodeHref(props.locale))
const benchmarksHref = computed(() => fcodeHref(props.locale, 'benchmarks'))
const standardsHref = computed(() => fcodeHref(props.locale, 'standards'))
const securityHref = computed(() => fcodeHref(props.locale, 'security'))
const blogHref = computed(() => (props.locale === 'tr' ? '/tr/blog/' : '/blog/'))
const release = ref<ReleaseInfo>(initialRelease)
const releaseTag = computed(() => release.value.tag)
const releaseDate = computed(() => formatReleaseDate(release.value.publishedAt, props.locale))

function displayFact(text: string): string {
  return text.replaceAll('{{version}}', releaseTag.value)
}

const factsDefinition = computed(() => displayFact(copy.value.facts.definition))
const factsRows = computed(() =>
  copy.value.facts.rows.map((row) => ({
    ...row,
    status: displayFact(row.status),
  })),
)

const evidenceStats = computed(() =>
  copy.value.evidence.stats.map((stat) => {
    if (stat.id !== 'release') return stat
    return {
      ...stat,
      value: releaseTag.value,
      note: releaseDate.value
        ? `${copy.value.evidence.publishedPrefix} ${releaseDate.value}`
        : stat.note,
    }
  }),
)

const familyTiles = computed<
  Array<{
    slug: ProductSlug
    accentName: string
    accentHex: string
    role: string
    status: string
  }>
>(() => [
  {
    slug: 'ftooling',
    accentName: 'Signal Red',
    accentHex: '#E5484D',
    ...copy.value.brand.tiles.ftooling,
  },
  {
    slug: 'fcode',
    accentName: 'Signal Red',
    accentHex: '#E5484D',
    ...copy.value.brand.tiles.fcode,
  },
  {
    slug: 'fsecurity',
    accentName: 'Signal Amber',
    accentHex: '#F59E0B',
    ...copy.value.brand.tiles.fsecurity,
  },
  {
    slug: 'fmath',
    accentName: 'Proof Cobalt',
    accentHex: '#3B82F6',
    ...copy.value.brand.tiles.fmath,
  },
  {
    slug: 'vertical-template',
    accentName: 'Steel Slate',
    accentHex: '#64748B',
    ...copy.value.brand.tiles['vertical-template'],
  },
  {
    slug: 'freverse',
    accentName: 'Acid Lime',
    accentHex: '#84CC16',
    ...copy.value.brand.tiles.freverse,
  },
])

const wordmarkLinks = computed<Record<ProductSlug, string>>(() => ({
  ftooling: homeHref.value,
  fcode: docsHref.value,
  fsecurity: FOOTER_LINKS.fsecurity,
  fmath: FOOTER_LINKS.fmath,
  'vertical-template': FOOTER_LINKS.verticalTemplate,
  freverse: FOOTER_LINKS.freverse,
}))

function wordmarkHint(slug: ProductSlug): string {
  if (slug === 'ftooling') return copy.value.ui.homeLabel
  if (slug === 'fcode') return copy.value.verticals.fcode.docs
  return WORDMARKS[slug].formal
}

const heroInstallKind = ref<'unix' | 'windows'>('unix')
const heroInstall = computed(
  () =>
    INSTALL_COMMANDS.find((item) => item.id === (heroInstallKind.value === 'unix' ? 'unix' : 'windows')) ??
    INSTALL_COMMANDS[0],
)

const theme = ref<'dark' | 'light'>('dark')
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
          <a href="#verticals">{{ copy.nav.verticals }}</a>
          <a href="#substrate">{{ copy.nav.substrate }}</a>
          <a :href="blogHref">{{ copy.nav.blog }}</a>
          <a href="#brand">{{ copy.nav.brand }}</a>
          <a href="#faq">{{ copy.nav.faq }}</a>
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
            :href="FOOTER_LINKS.org"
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
          <a href="#verticals" @click="closeMenu">{{ copy.nav.verticals }}</a>
          <a href="#substrate" @click="closeMenu">{{ copy.nav.substrate }}</a>
          <a href="#principles" @click="closeMenu">{{ copy.nav.principles }}</a>
          <a :href="blogHref" @click="closeMenu">{{ copy.nav.blog }}</a>
          <a href="#brand" @click="closeMenu">{{ copy.nav.brand }}</a>
          <a href="#faq" @click="closeMenu">{{ copy.nav.faq }}</a>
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
      <!-- Hero -->
      <section class="hero" aria-labelledby="hero-title">
        <div class="container hero-inner">
          <p class="kicker">{{ copy.hero.kicker }}</p>
          <h1 id="hero-title" class="hero-title">
            {{ copy.hero.titleLead }}
            <span class="hero-title-accent">{{ copy.hero.titleTail }}</span>
          </h1>
          <p class="hero-lead">{{ copy.hero.lead }}</p>
          <div class="hero-actions">
            <a class="btn btn-primary" :href="docsHref" target="_self">
              {{ copy.hero.primary }}
              <Icon name="arrow-right" />
            </a>
            <a class="btn btn-ghost" href="#substrate">
              {{ copy.hero.secondary }}
              <Icon name="arrow-down" />
            </a>
          </div>

          <div class="hero-install" data-hero-install>
            <div class="hero-install-tabs" role="tablist" :aria-label="copy.hero.installLabel">
              <button
                type="button"
                role="tab"
                class="hero-install-tab"
                :class="{ 'is-active': heroInstallKind === 'unix' }"
                :aria-selected="heroInstallKind === 'unix' ? 'true' : 'false'"
                data-install-os="unix"
                @click="heroInstallKind = 'unix'"
              >
                {{ copy.hero.osUnix }}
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
                {{ copy.hero.osWindows }}
              </button>
            </div>
            <div class="hero-install-row">
              <code class="hero-install-cmd"><span class="term-prompt" aria-hidden="true">$</span> {{ heroInstall.command }}</code>
              <button
                type="button"
                class="hero-copy-btn"
                :class="{ 'is-copied': copiedId === `hero-${heroInstall.id}` }"
                :aria-label="`${copy.ui.copyAria}: ${heroInstall.label}`"
                data-hero-copy
                @click="copyCommand(`hero-${heroInstall.id}`, heroInstall.command)"
              >
                <Icon :name="copiedId === `hero-${heroInstall.id}` ? 'check' : 'copy'" />
                <span>{{ copiedId === `hero-${heroInstall.id}` ? copy.ui.copied : copy.ui.copy }}</span>
              </button>
            </div>
          </div>

          <div class="hero-release-row">
            <a
              class="hero-release-meta"
              :href="release.htmlUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span class="status-pill is-stable">{{ copy.hero.releaseLabel }}</span>
              <span class="mono-tag release-tag">{{ release.tag }}</span>
              <span v-if="releaseDate" class="hero-release-date">
                {{ copy.hero.publishedPrefix }} {{ releaseDate }}
              </span>
              <span class="sr-only">({{ copy.ui.externalLabel }})</span>
            </a>
            <a
              v-if="copy.hero.prereleaseTag && !copy.hero.prereleaseTag.startsWith(release.tag + '-')"
              class="hero-release-meta hero-release-pre"
              :href="copy.hero.prereleaseHref"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span class="status-pill">{{ copy.hero.prereleaseLabel }}</span>
              <span class="mono-tag">{{ copy.hero.prereleaseTag }}</span>
              <span class="sr-only">({{ copy.ui.externalLabel }})</span>
            </a>
            <a
              class="hero-release-link"
              :href="release.htmlUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ copy.hero.releaseNotes }}
              <Icon name="arrow-up-right" />
              <span class="sr-only">({{ copy.ui.externalLabel }})</span>
            </a>
          </div>
        </div>
      </section>

      <!-- Real product surfaces: hover to preview -->
      <section id="surfaces" class="section surfaces-section" aria-labelledby="surfaces-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.surfaces.kicker }}</p>
            <h2 id="surfaces-title" class="section-title">{{ copy.surfaces.title }}</h2>
            <p class="section-lead">{{ copy.surfaces.lead }}</p>
          </header>

          <SurfaceCards :locale="locale" />
        </div>
      </section>

      <!-- Dedicated tabbed command explorer -->
      <section id="explorer" class="section explorer-section" aria-labelledby="explorer-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.showcase.kicker }}</p>
            <h2 id="explorer-title" class="section-title">{{ copy.showcase.title }}</h2>
            <p class="section-lead">{{ copy.showcase.lead }}</p>
          </header>
          <ProductShowcase :locale="locale" :version="release.version" />
        </div>
      </section>

      <!-- Monochrome ecosystem strip -->
      <section id="ecosystem-section" class="section ecosystem-section" aria-labelledby="ecosystem-title">
        <div class="container">
          <EcosystemStrip :locale="locale" />
        </div>
      </section>

      <!-- Substrate -->
      <section id="substrate" class="section" aria-labelledby="substrate-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.substrate.kicker }}</p>
            <h2 id="substrate-title" class="section-title">{{ copy.substrate.title }}</h2>
            <p class="section-lead">{{ copy.substrate.lead }}</p>
          </header>

          <ol class="ledger">
            <li v-for="item in copy.substrate.items" :key="item.num" class="ledger-row">
              <span class="ledger-num mono-label">{{ item.num }}</span>
              <h3 class="ledger-title">{{ item.title }}</h3>
              <p class="ledger-body">{{ item.body }}</p>
            </li>
          </ol>

          <p class="section-note">
            {{ copy.substrate.footnote }}
            <a class="text-link" :href="standardsHref" target="_self">
              {{ copy.substrate.standards }}
              <Icon name="arrow-right" />
            </a>
            <span class="note-sep" aria-hidden="true">/</span>
            <a class="text-link" :href="benchmarksHref" target="_self">
              {{ copy.substrate.benchmarks }}
              <Icon name="arrow-right" />
            </a>
          </p>
        </div>
      </section>

      <!-- Verticals -->
      <section id="verticals" class="section" aria-labelledby="verticals-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.verticals.kicker }}</p>
            <h2 id="verticals-title" class="section-title">{{ copy.verticals.title }}</h2>
            <p class="section-lead">{{ copy.verticals.lead }}</p>
          </header>

          <article class="docket docket-featured" data-product="fcode">
            <div class="docket-main">
              <div class="docket-head">
                <BrandMark slug="fcode" :size="72" />
                <div class="docket-id">
                  <BrandWordmark
                    :formal="WORDMARKS.fcode.formal"
                    :playful="WORDMARKS.fcode.playful"
                    :hint="copy.verticals.fcode.docs"
                    :href="wordmarkLinks.fcode"
                    target="_self"
                  />
                  <p class="docket-role">{{ copy.verticals.fcode.role }}</p>
                </div>
                <span class="status-stamp status-shipped">{{ copy.verticals.statusShipped }}</span>
              </div>
              <p class="docket-blurb">{{ copy.verticals.fcode.blurb }}</p>
              <div class="release-highlights">
                <p class="mono-label">{{ copy.verticals.highlightsLabel }}</p>
                <ul class="highlight-list">
                  <li v-for="highlight in copy.verticals.fcode.highlights" :key="highlight">
                    {{ highlight }}
                  </li>
                </ul>
              </div>
              <p class="docket-platforms mono-label">{{ copy.verticals.fcode.platforms }}</p>
              <div class="docket-actions">
                <a class="text-link text-link-strong" :href="docsHref" target="_self">
                  {{ copy.verticals.fcode.docs }}
                  <Icon name="arrow-right" />
                </a>
                <a class="text-link" :href="FOOTER_LINKS.github" target="_blank" rel="noopener noreferrer">
                  {{ copy.verticals.fcode.github }}
                  <Icon name="arrow-up-right" />
                  <span class="sr-only">({{ copy.ui.externalLabel }})</span>
                </a>
                <a class="text-link" :href="release.htmlUrl" target="_blank" rel="noopener noreferrer">
                  {{ copy.verticals.fcode.release }}
                  <Icon name="arrow-up-right" />
                  <span class="sr-only">({{ copy.ui.externalLabel }})</span>
                </a>
              </div>
            </div>
            <aside class="docket-aside">
              <div class="docket-release">
                <span class="mono-label">{{ copy.hero.releaseLabel }}</span>
                <a
                  class="docket-release-tag release-tag"
                  :href="release.htmlUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {{ release.tag }}
                </a>
                <span v-if="releaseDate" class="docket-release-date">
                  {{ copy.hero.publishedPrefix }} {{ releaseDate }}
                </span>
              </div>
              <dl class="docket-spec">
                <div>
                  <dt class="mono-label">{{ copy.verticals.accentLabel }}</dt>
                  <dd>
                    <span class="swatch" style="background: #e5484d" aria-hidden="true"></span>
                    Signal Red <code>#E5484D</code>
                  </dd>
                </div>
                <div>
                  <dt class="mono-label">{{ copy.verticals.licenseLabel }}</dt>
                  <dd>AGPL-3.0-or-later</dd>
                </div>
              </dl>
            </aside>
          </article>

          <div class="vertical-grid">
            <article
              v-for="card in copy.verticals.cards"
              :key="card.slug"
              class="docket product-card"
              :data-product="card.slug"
            >
              <div class="docket-head">
                <BrandMark :slug="card.slug" :size="48" />
                <div class="docket-id">
                  <BrandWordmark
                    :formal="WORDMARKS[card.slug].formal"
                    :playful="WORDMARKS[card.slug].playful"
                    :hint="wordmarkHint(card.slug)"
                    :href="wordmarkLinks[card.slug] || undefined"
                  />
                  <p class="docket-role">{{ card.role }}</p>
                </div>
                <span class="status-stamp status-shipped">
                  {{ card.status }}
                </span>
              </div>
              <p class="docket-blurb">{{ card.blurb }}</p>
              <div class="cap-block">
                <p class="mono-label">{{ copy.verticals.capabilitiesLabel }}</p>
                <ul class="cap-list">
                  <li v-for="capability in card.capabilities" :key="capability">
                    {{ capability }}
                  </li>
                </ul>
              </div>
              <p class="boundary-note">
                <span class="mono-label">{{ copy.verticals.boundaryLabel }}</span>
                {{ card.boundary }}
              </p>
              <div v-if="card.links.length" class="docket-links">
                <a
                  v-for="link in card.links"
                  :key="link.href"
                  class="text-link"
                  :href="link.href"
                  :target="link.external ? '_blank' : undefined"
                  :rel="link.external ? 'noopener noreferrer' : undefined"
                >
                  {{ link.label }}
                  <Icon :name="link.external ? 'arrow-up-right' : 'arrow-right'" />
                  <span v-if="link.external" class="sr-only">({{ copy.ui.externalLabel }})</span>
                </a>
              </div>
              <div class="docket-foot mono-label">
                <span class="product-accent">
                  <span class="swatch" :style="{ background: card.accentHex }" aria-hidden="true"></span>
                  {{ card.accentName }} <code>{{ card.accentHex }}</code>
                </span>
                <span class="product-version">{{ card.version }}</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- Principles -->
      <section id="principles" class="section" aria-labelledby="principles-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.principles.kicker }}</p>
            <h2 id="principles-title" class="section-title">{{ copy.principles.title }}</h2>
          </header>

          <div class="principles-grid">
            <div class="principles-main">
              <p class="lead">{{ copy.principles.lead }}</p>
              <ol class="rules">
                <li v-for="item in copy.principles.items" :key="item.num" class="rule-row">
                  <span class="rule-num mono-label">{{ item.num }}</span>
                  <div class="rule-copy">
                    <h3>{{ item.title }}</h3>
                    <p>{{ item.body }}</p>
                  </div>
                </li>
              </ol>
            </div>
            <aside class="pull-quote">
              <span class="mono-label">{{ copy.principles.quoteLabel }}</span>
              <p class="pull-quote-text">{{ copy.principles.quote }}</p>
            </aside>
          </div>
        </div>
      </section>

      <!-- Evidence and install -->
      <section id="evidence" class="section" aria-labelledby="evidence-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.evidence.kicker }}</p>
            <h2 id="evidence-title" class="section-title">{{ copy.evidence.title }}</h2>
            <p class="section-lead">{{ copy.evidence.lead }}</p>
          </header>

          <div class="stats">
            <div v-for="stat in evidenceStats" :key="stat.id" class="stat">
              <span class="stat-value" :class="{ 'release-tag': stat.id === 'release' }">
                {{ stat.value }}
              </span>
              <span class="stat-label">{{ stat.label }}</span>
              <span class="stat-note mono-label">{{ stat.note }}</span>
            </div>
          </div>

          <div class="evidence-links">
            <a class="text-link" :href="release.htmlUrl" target="_blank" rel="noopener noreferrer">
              {{ copy.evidence.releaseNotes }}
              <Icon name="arrow-up-right" />
              <span class="sr-only">({{ copy.ui.externalLabel }})</span>
            </a>
            <a class="text-link" :href="benchmarksHref" target="_self">
              {{ copy.evidence.benchmarks }}
              <Icon name="arrow-right" />
            </a>
            <a class="text-link" :href="standardsHref" target="_self">
              {{ copy.evidence.standards }}
              <Icon name="arrow-right" />
            </a>
            <a class="text-link" :href="FOOTER_LINKS.releases" target="_blank" rel="noopener noreferrer">
              {{ copy.evidence.allReleases }}
              <Icon name="arrow-up-right" />
              <span class="sr-only">({{ copy.ui.externalLabel }})</span>
            </a>
          </div>

          <div class="install">
            <div class="install-head">
              <h3>{{ copy.evidence.installTitle }}</h3>
              <p>{{ copy.evidence.installLead }}</p>
            </div>
            <ul class="install-list">
              <li v-for="item in INSTALL_COMMANDS" :key="item.id" class="install-row">
                <span class="install-label mono-label">{{ item.label }}</span>
                <code class="install-cmd">{{ item.command }}</code>
                <button
                  type="button"
                  class="copy-btn"
                  :class="{ 'is-copied': copiedId === item.id }"
                  :aria-label="`${copy.ui.copyAria}: ${item.label}`"
                  @click="copyCommand(item.id, item.command)"
                >
                  <Icon :name="copiedId === item.id ? 'check' : 'copy'" />
                  <span>{{ copiedId === item.id ? copy.ui.copied : copy.ui.copy }}</span>
                </button>
              </li>
            </ul>
            <span class="sr-only" role="status" aria-live="polite">
              {{ copiedId ? copy.ui.copied : '' }}
            </span>
          </div>
        </div>
      </section>

      <!-- Brand family -->
      <section id="brand" class="section" aria-labelledby="brand-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.brand.kicker }}</p>
            <h2 id="brand-title" class="section-title">{{ copy.brand.title }}</h2>
          </header>

          <div class="brand-grid">
            <div class="brand-prose">
              <p>{{ copy.brand.p1 }}</p>
              <p>{{ copy.brand.p2 }}</p>
              <div class="brand-links">
                <a class="text-link" :href="FOOTER_LINKS.brandRepo" target="_blank" rel="noopener noreferrer">
                  <Icon name="github" />
                  {{ copy.brand.repoLink }}
                  <Icon name="arrow-up-right" />
                  <span class="sr-only">({{ copy.ui.externalLabel }})</span>
                </a>
                <a class="text-link" :href="FOOTER_LINKS.tokens" target="_blank" rel="noopener noreferrer">
                  {{ copy.brand.tokensLink }}
                  <Icon name="arrow-up-right" />
                  <span class="sr-only">({{ copy.ui.externalLabel }})</span>
                </a>
                <a class="text-link" :href="FOOTER_LINKS.webSystem" target="_blank" rel="noopener noreferrer">
                  {{ copy.brand.webSystemLink }}
                  <Icon name="arrow-up-right" />
                  <span class="sr-only">({{ copy.ui.externalLabel }})</span>
                </a>
              </div>
            </div>
            <div class="brand-family">
              <h3>{{ copy.brand.familyTitle }}</h3>
              <p>{{ copy.brand.familyNote }}</p>
            </div>
          </div>

          <div class="family-grid">
            <article
              v-for="tile in familyTiles"
              :key="tile.slug"
              class="family-tile"
              :data-product="tile.slug"
            >
              <div class="family-tile-top">
                <BrandMark :slug="tile.slug" :size="48" />
                <span class="family-status mono-label">{{ tile.status }}</span>
              </div>
              <BrandWordmark
                :formal="WORDMARKS[tile.slug].formal"
                :playful="WORDMARKS[tile.slug].playful"
                :hint="wordmarkHint(tile.slug)"
                :href="wordmarkLinks[tile.slug] || undefined"
                :target="tile.slug === 'fcode' ? '_self' : undefined"
              />
              <p class="family-role">{{ tile.role }}</p>
              <div class="family-accent">
                <span class="swatch" :style="{ background: tile.accentHex }" aria-hidden="true"></span>
                <span class="mono-label">{{ tile.accentName }} {{ tile.accentHex }}</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- AIO / GEO fact table -->
      <section id="facts" class="section facts-section" aria-labelledby="facts-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.facts.kicker }}</p>
            <h2 id="facts-title" class="section-title">{{ copy.facts.title }}</h2>
            <p class="section-lead">{{ copy.facts.lead }}</p>
          </header>

          <div class="facts-definition">
            <p class="facts-definition-text">{{ factsDefinition }}</p>
            <div class="facts-sources">
              <span class="mono-label">{{ copy.facts.sourcesLabel }}</span>
              <a class="text-link" :href="docsHref" target="_self">
                {{ copy.facts.sourceLabels.docs }}
                <Icon name="arrow-right" />
              </a>
              <a class="text-link" :href="benchmarksHref" target="_self">
                {{ copy.facts.sourceLabels.benchmarks }}
                <Icon name="arrow-right" />
              </a>
              <a class="text-link" :href="securityHref" target="_self">
                {{ copy.facts.sourceLabels.security }}
                <Icon name="arrow-right" />
              </a>
              <a class="text-link" href="/llms-full.txt" target="_self">
                {{ copy.facts.sourceLabels.llms }}
                <Icon name="arrow-right" />
              </a>
            </div>
          </div>

          <div class="facts-table-wrap">
            <table class="facts-table">
              <caption class="sr-only">{{ copy.facts.title }}</caption>
              <thead>
                <tr>
                  <th v-for="column in copy.facts.columns" :key="column" scope="col">{{ column }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in factsRows" :key="row.product" :data-fact-product="row.product">
                  <th scope="row">{{ row.product }}</th>
                  <td>{{ row.status }}</td>
                  <td>{{ row.interfaces }}</td>
                  <td>{{ row.boundary }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- FAQ -->
      <section id="faq" class="section" aria-labelledby="faq-title">
        <div class="container">
          <header class="section-head">
            <p class="kicker">{{ copy.faq.kicker }}</p>
            <h2 id="faq-title" class="section-title">{{ copy.faq.title }}</h2>
            <p class="section-lead">{{ copy.faq.lead }}</p>
          </header>

          <ol class="faq-ledger">
            <li v-for="item in copy.faq.items" :key="item.q" class="faq-row">
              <h3 class="faq-q">{{ item.q }}</h3>
              <p class="faq-a">{{ item.a }}</p>
            </li>
          </ol>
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

          <nav class="footer-cols" :aria-label="copy.ui.footerNavLabel">
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">{{ copy.footer.productsTitle }}</h3>
              <a :href="docsHref" target="_self">{{ copy.footer.docs }}</a>
              <a :href="FOOTER_LINKS.github" target="_blank" rel="noopener noreferrer">{{ copy.footer.github }}</a>
              <a :href="FOOTER_LINKS.releases" target="_blank" rel="noopener noreferrer">{{ copy.footer.releases }}</a>
              <a :href="benchmarksHref" target="_self">{{ copy.footer.benchmarks }}</a>
              <a :href="blogHref">{{ copy.footer.blog }}</a>
            </div>
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">{{ copy.footer.orgTitle }}</h3>
              <a :href="FOOTER_LINKS.brandRepo" target="_blank" rel="noopener noreferrer">{{ copy.footer.brandRepo }}</a>
              <a :href="FOOTER_LINKS.org" target="_blank" rel="noopener noreferrer">{{ copy.footer.githubOrg }}</a>
              <a :href="FOOTER_LINKS.security">{{ copy.footer.security }}</a>
              <a :href="FOOTER_LINKS.contact">{{ copy.footer.contact }}</a>
            </div>
            <div class="footer-col">
              <h3 class="mono-label footer-col-title">{{ copy.footer.statusTitle }}</h3>
              <a :href="release.htmlUrl" target="_blank" rel="noopener noreferrer">
                {{ copy.footer.fcodeLive }} <span class="release-tag">{{ release.tag }}</span>
              </a>
              <a :href="FOOTER_LINKS.fsecurity" target="_blank" rel="noopener noreferrer">{{ copy.footer.fsecurityStatus }}</a>
              <a :href="FOOTER_LINKS.fmath" target="_blank" rel="noopener noreferrer">{{ copy.footer.fmathStatus }}</a>
              <a :href="FOOTER_LINKS.verticalTemplate" target="_blank" rel="noopener noreferrer">{{ copy.footer.templateStatus }}</a>
              <a :href="FOOTER_LINKS.freverse" target="_blank" rel="noopener noreferrer">{{ copy.footer.freverseStatus }}</a>
            </div>
          </nav>
        </div>

        <div class="footer-bottom">
          <span>{{ copy.footer.copyright }}</span>
          <span>{{ copy.footer.license }}</span>
          <span>{{ copy.footer.privacyNote }}</span>
        </div>
      </div>
    </footer>
  </div>
</template>
