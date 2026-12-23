<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import Icon from './Icon.vue'
import posts from '../data/blog-posts.json'

const ordered = [...posts].sort((left, right) => right.date.localeCompare(left.date))

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`)
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}
</script>

<template>
  <div class="blog-index-page">
    <section class="blog-hero container" aria-labelledby="blog-title">
      <p class="kicker">ENGINEERING BLOG</p>
      <h1 id="blog-title" class="section-title blog-title">Notes from a small Rust shop.</h1>
      <p class="section-lead">
        Architecture trade-offs, failure modes, and measurements from fcode and the ftooling
        verticals. No release hype: every number points at the file or CI run that produced it.
      </p>
      <a class="text-link rss-link" href="/blog/rss.xml">
        RSS feed
        <Icon name="arrow-up-right" />
      </a>
    </section>

    <section class="blog-list container" aria-label="Posts">
      <article v-for="post in ordered" :key="post.slug" class="blog-row" :data-post="post.slug">
        <div class="blog-row-meta mono-label">
          <time :datetime="post.date">{{ formatDate(post.date) }}</time>
          <span>{{ post.readingMinutes }} min read</span>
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
