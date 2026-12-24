<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed } from 'vue'
import SurfaceCard from './SurfaceCard.vue'
import { COPY, type Locale } from './copy'

const props = defineProps<{ locale: Locale }>()
const copy = computed(() => COPY[props.locale])
</script>

<template>
  <div class="surface-wrap" data-surfaces :data-locale="locale">
    <div class="surface-grid">
      <SurfaceCard
        v-for="card in copy.surfaces.cards"
        :key="card.id"
        :card="card"
        :locale="locale"
        :preview-aria="copy.ui.surfacePreviewAria"
      />
    </div>
    <p class="surface-hint mono-label">{{ copy.surfaces.hint }}</p>
  </div>
</template>
