<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { ref } from 'vue'

withDefaults(
  defineProps<{
    formal: string
    playful: string
    hint?: string
  }>(),
  { hint: '' },
)

const revealed = ref(false)

function toggle(): void {
  revealed.value = !revealed.value
}
</script>

<template>
  <button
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
