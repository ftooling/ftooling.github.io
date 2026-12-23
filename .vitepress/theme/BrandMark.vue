<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
withDefaults(
  defineProps<{
    slug: 'ftooling' | 'fcode' | 'fmath' | 'fsecurity' | 'vertical-template' | 'freverse'
    size?: number
  }>(),
  { size: 48 },
)
</script>

<template>
  <span class="brand-mark" :style="{ '--mark-size': `${size}px` }">
    <img
      class="mark-on-dark"
      :src="`/marks/${slug}-mark-on-dark.svg`"
      alt=""
      :width="size"
      :height="size"
      decoding="async"
    />
    <img
      class="mark-on-light"
      :src="`/marks/${slug}-mark-on-light.svg`"
      alt=""
      :width="size"
      :height="size"
      decoding="async"
    />
  </span>
</template>
