<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import Icon from './Icon.vue'
import postsByLocale from '../data/blog-posts.json'
import type { Locale } from './copy'

interface BlogPostSummary {
  slug: string
  path: string
  title: string
  description: string
  date: string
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
  },
  tr: {
    kicker: 'MÜHENDİSLİK BLOGU',
    title: 'Yerel Rust araçlarından mühendislik notları.',
    lead: 'fcode ve ftooling dikeylerinden mimari tercihler, hata biçimleri ve ölçümler. Sürüm abartısı yok: her sayı, onu üreten dosyaya ya da CI koşusuna işaret eder.',
    rss: 'RSS akışı',
    rssHref: '/tr/blog/rss.xml',
    minRead: 'dk okuma',
    postsLabel: 'Yazılar',
  },
} as const

const copy = computed(() => COPY[locale.value])
const ordered = computed(() => {
  const posts = (postsByLocale as Record<Locale, BlogPostSummary[]>)[locale.value] ?? []
  return [...posts].sort((left, right) => right.date.localeCompare(left.date))
})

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
      <p class="kicker">{{ copy.kicker }}</p>
      <h1 id="blog-title" class="section-title blog-title">{{ copy.title }}</h1>
      <p class="section-lead">{{ copy.lead }}</p>
      <a class="text-link rss-link" :href="copy.rssHref">
        {{ copy.rss }}
        <Icon name="arrow-up-right" />
      </a>
    </section>

    <section class="blog-list container" :aria-label="copy.postsLabel">
      <article v-for="post in ordered" :key="post.slug" class="blog-row" :data-post="post.slug">
        <div class="blog-row-meta mono-label">
          <time :datetime="post.date">{{ formatDate(post.date) }}</time>
          <span>{{ post.readingMinutes }} {{ copy.minRead }}</span>
        </div>
        <div class="blog-row-main">
          <h2><a :href="post.path">{{ post.title }}</a></h2>
          <p>{{ post.description }}</p>
          <div class="blog-tags">
            <span v-for="tag in post.tags" :key="tag" class="mono-label">{{ tag }}</span>
          </div>
        </div>
      </article>
    </section>
  </div>
</template>
