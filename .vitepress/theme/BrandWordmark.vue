<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { ref } from 'vue'
import { handleHomeClick } from './navigation'

const props = withDefaults(
  defineProps<{
    formal: string
    playful: string
    hint?: string
    href?: string
    target?: string
  }>(),
  { hint: '', href: '', target: '' },
)

const revealed = ref(false)

function toggle(): void {
  revealed.value = !revealed.value
}

function onLinkClick(event: MouseEvent): void {
  if (!props.href) return
  handleHomeClick(event, props.href)
}
</script>

<template>
  <a
    v-if="href"
    class="brand-wordmark"
    :href="href"
    :target="target || undefined"
    :aria-label="formal"
    :title="hint || undefined"
    @click="onLinkClick"
  >
    <span class="wordmark-stack" aria-hidden="true">
      <span class="wordmark-face wordmark-formal">{{ formal }}</span>
      <span class="wordmark-face wordmark-playful">{{ playful }}</span>
    </span>
  </a>
  <button
    v-else
    type="button"
    class="brand-wordmark"
    :class="{ 'is-revealed': revealed }"
    :aria-pressed="revealed ? 'true' : 'false'"
    :aria-label="formal"
    :title="hint || undefined"
    @click="toggle"
    @keydown.escape="revealed = false"
  >
    <span class="wordmark-stack" aria-hidden="true">
      <span class="wordmark-face wordmark-formal">{{ formal }}</span>
      <span class="wordmark-face wordmark-playful">{{ playful }}</span>
    </span>
  </button>
</template>
