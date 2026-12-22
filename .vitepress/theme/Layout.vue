<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import PortalPage from './PortalPage.vue'

const { frontmatter } = useData()
const isPortal = computed(() => frontmatter.value.layout === 'portal')
const locale = computed<'en' | 'tr'>(() => (frontmatter.value.locale === 'tr' ? 'tr' : 'en'))
</script>

<template>
  <PortalPage v-if="isPortal" :locale="locale" />
  <div v-else class="fallback-page">
    <Content />
  </div>
</template>
