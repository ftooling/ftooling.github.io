<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import Icon from './Icon.vue'
import postsByLocale from '../data/blog-posts.json'
import { blogCoverAlt, blogCoverPath } from '../../scripts/blog-assets.mjs'
import type { Locale } from './copy'

interface BlogPostSummary {
  slug: string
  path: string
  title: string
  description: string
  tldr: string
  date: string
  updated?: string
  readingMinutes: number
  tags: string[]
}

const { page, frontmatter } = useData()
const locale = computed<Locale>(() =>
  page.value.relativePath.startsWith('tr/') || frontmatter.value.locale === 'tr' ? 'tr' : 'en',
)

const COPY = {
  en: {
    kicker: 'ENGINEERING BLOG',
    title: 'Notes from a small Rust shop.',
    lead: 'Architecture trade-offs, failure modes, and measurements from fcode and the ftooling verticals. No release hype: every number points at the file or CI run that produced it.',
    rss: 'RSS feed',
    rssHref: '/blog/rss.xml',
    minRead: 'min read',
    postsLabel: 'Posts',
    featuredLabel: 'Featured post',
    tldrLabel: 'TL;DR',
    readPost: 'Read post',
    moreLabel: 'More engineering posts',
  },
  tr: {
    kicker: 'MÜHENDİSLİK BLOGU',
    title: 'Yerel Rust araçlarından mühendislik notları.',
    lead: 'fcode ve ftooling dikeylerinden mimari tercihler, hata biçimleri ve ölçümler. Sürüm abartısı yok: her sayı, onu üreten dosyaya ya da CI koşusuna işaret eder.',
    rss: 'RSS akışı',
    rssHref: '/tr/blog/rss.xml',
    minRead: 'dk okuma',
    postsLabel: 'Yazılar',
    featuredLabel: 'Öne çıkan yazı',
    tldrLabel: 'Kısa özet',
    readPost: 'Yazıyı oku',
    moreLabel: 'Diğer mühendislik yazıları',
  },
} as const

const copy = computed(() => COPY[locale.value])
const ordered = computed(() => {
  const posts = (postsByLocale as Record<Locale, BlogPostSummary[]>)[locale.value] ?? []
  return [...posts].sort((left, right) => right.date.localeCompare(left.date))
})
const featured = computed(() => ordered.value[0] ?? null)
const remaining = computed(() => ordered.value.slice(1))

function coverUrl(post: BlogPostSummary): string {
  return (post as BlogPostSummary & { cover?: string }).cover ?? blogCoverPath(locale.value, post.slug)
}

function coverAlt(post: BlogPostSummary): string {
  return blogCoverAlt(locale.value, post.title)
}

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`)
  return new Intl.DateTimeFormat(locale.value === 'tr' ? 'tr-TR' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}
</script>

<template>
  <div class="blog-index-page" :data-locale="locale">
    <section class="blog-hero container" aria-labelledby="blog-title">
      <div class="blog-hero-top">
        <div>
          <p class="kicker">{{ copy.kicker }}</p>
          <h1 id="blog-title" class="section-title blog-title">{{ copy.title }}</h1>
        </div>
      </div>
      <p class="section-lead">{{ copy.lead }}</p>
    </section>

    <div class="blog-content container">
      <article v-if="featured" class="blog-featured" :data-post="featured.slug">
        <div class="blog-featured-top">
          <div class="blog-featured-meta mono-label">
            <span class="blog-featured-label">{{ copy.featuredLabel }}</span>
            <time :datetime="featured.date">{{ formatDate(featured.date) }}</time>
            <span>{{ featured.readingMinutes }} {{ copy.minRead }}</span>
          </div>
          <a class="text-link rss-link rss-pill" :href="copy.rssHref">
            {{ copy.rss }}
            <Icon name="arrow-up-right" />
          </a>
        </div>
        <div class="blog-cover blog-featured-cover">
          <img
            :src="coverUrl(featured)"
            :alt="coverAlt(featured)"
            width="1600"
            height="900"
            loading="eager"
            decoding="async"
          >
        </div>
        <div class="blog-featured-body">
          <div class="blog-featured-main">
            <div class="blog-tags">
              <span v-for="tag in featured.tags" :key="tag" class="blog-tag">{{ tag }}</span>
            </div>
            <h2 class="blog-featured-title">
              <a :href="featured.path">{{ featured.title }}</a>
            </h2>
            <p class="blog-featured-dek">{{ featured.description }}</p>
          </div>
          <aside class="blog-featured-tldr">
            <p class="blog-tldr-label">{{ copy.tldrLabel }}</p>
            <p>{{ featured.tldr }}</p>
            <a class="text-link blog-read-link" :href="featured.path">
              {{ copy.readPost }}
              <Icon name="arrow-right" />
            </a>
          </aside>
        </div>
      </article>

      <section class="blog-grid" :aria-label="copy.moreLabel">
        <article
          v-for="post in remaining"
          :key="post.slug"
          class="blog-card"
          :data-post="post.slug"
        >
          <div class="blog-cover blog-card-cover">
            <img
              :src="coverUrl(post)"
              :alt="coverAlt(post)"
              width="1600"
              height="900"
              loading="lazy"
              decoding="async"
            >
          </div>
          <div class="blog-card-meta mono-label">
            <time :datetime="post.date">{{ formatDate(post.date) }}</time>
            <span>{{ post.readingMinutes }} {{ copy.minRead }}</span>
          </div>
          <div class="blog-tags">
            <span v-for="tag in post.tags" :key="tag" class="blog-tag">{{ tag }}</span>
          </div>
          <h2 class="blog-card-title"><a :href="post.path">{{ post.title }}</a></h2>
          <p class="blog-card-dek">{{ post.description }}</p>
          <p class="blog-card-tldr">
            <span class="blog-tldr-label">{{ copy.tldrLabel }}</span>
            {{ post.tldr }}
          </p>
          <a class="text-link blog-read-link" :href="post.path">
            {{ copy.readPost }}
            <Icon name="arrow-right" />
          </a>
        </article>
      </section>
    </div>
  </div>
</template>
