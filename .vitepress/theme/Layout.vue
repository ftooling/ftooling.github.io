<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import BlogLayout from './BlogLayout.vue'
import PortalPage from './PortalPage.vue'

const { frontmatter } = useData()
const isPortal = computed(() => frontmatter.value.layout === 'portal')
const isBlog = computed(
  () => frontmatter.value.layout === 'blog' || frontmatter.value.layout === 'post',
)
const locale = computed<'en' | 'tr'>(() => (frontmatter.value.locale === 'tr' ? 'tr' : 'en'))
</script>

<template>
  <PortalPage v-if="isPortal" :locale="locale" />
  <BlogLayout v-else-if="isBlog" />
  <div v-else class="fallback-page">
    <Content />
  </div>
</template>
