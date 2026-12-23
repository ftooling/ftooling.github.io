<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Furkan Köykıran -->

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import BrandMark from './BrandMark.vue'
import Icon from './Icon.vue'
import { COPY, type Locale, type ShowcaseTab } from './copy'

const props = defineProps<{
  locale: Locale
  version: string
}>()

const copy = computed(() => COPY[props.locale])
const tabs = computed(() => copy.value.showcase.tabs)
const activeId = ref<ShowcaseTab['id']>('fcode')
const activeTab = computed(() => tabs.value.find((tab) => tab.id === activeId.value) ?? tabs.value[0])
const visibleCount = ref(activeTab.value.steps.length)
const replaying = ref(false)
const copiedKey = ref('')
const tabButtons = ref<HTMLButtonElement[]>([])

let replayTimer: ReturnType<typeof setInterval> | undefined
let copyTimer: ReturnType<typeof setTimeout> | undefined

function setTabRef(el: unknown, index: number): void {
  if (el instanceof HTMLButtonElement) tabButtons.value[index] = el
}

function display(text: string): string {
  return text.replaceAll('{{version}}', props.version)
}

function stopReplay(): void {
  if (replayTimer) {
    clearInterval(replayTimer)
    replayTimer = undefined
  }
  replaying.value = false
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  )
}

function selectTab(id: ShowcaseTab['id'], focus = false): void {
  if (activeId.value === id) {
    if (focus) tabButtons.value[tabs.value.findIndex((tab) => tab.id === id)]?.focus()
    return
  }
  stopReplay()
  activeId.value = id
  visibleCount.value = activeTab.value.steps.length
  copiedKey.value = ''
  if (focus) {
    void nextTick(() => {
      const index = tabs.value.findIndex((tab) => tab.id === id)
      tabButtons.value[index]?.focus()
    })
  }
}

function onTabKeydown(event: KeyboardEvent, index: number): void {
  const count = tabs.value.length
  let next = index
  if (event.key === 'ArrowRight') next = (index + 1) % count
  else if (event.key === 'ArrowLeft') next = (index - 1 + count) % count
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = count - 1
  else return
  event.preventDefault()
  selectTab(tabs.value[next].id, true)
}

function replay(): void {
  stopReplay()
  const total = activeTab.value.steps.length
  if (prefersReducedMotion() || total <= 1) {
    visibleCount.value = total
    return
  }
  visibleCount.value = 1
  replaying.value = true
  replayTimer = setInterval(() => {
    if (visibleCount.value >= total) {
      stopReplay()
      return
    }
    visibleCount.value += 1
    if (visibleCount.value >= total) stopReplay()
  }, 900)
}

async function copyText(key: string, text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    copiedKey.value = key
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copiedKey.value = ''
    }, 2000)
  } catch {
    copiedKey.value = ''
  }
}

function copyActiveCommands(): void {
  void copyText('all', activeTab.value.steps.map((step) => step.command).join('\n'))
}

function copyStep(index: number, command: string): void {
  void copyText(`step-${index}`, command)
}

watch(
  () => props.locale,
  () => {
    stopReplay()
    visibleCount.value = activeTab.value.steps.length
    copiedKey.value = ''
  },
)

onBeforeUnmount(() => {
  stopReplay()
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<template>
  <figure
    class="showcase"
    data-showcase
    :data-product="activeTab.id"
    :aria-label="copy.ui.showcaseLabel"
  >
    <div class="showcase-head">
      <div class="showcase-tabs" role="tablist" :aria-label="copy.ui.showcaseTabsLabel">
        <button
          v-for="(tab, index) in tabs"
          :id="`showcase-tab-${tab.id}`"
          :key="tab.id"
          :ref="(el) => setTabRef(el, index)"
          type="button"
          role="tab"
          class="showcase-tab"
          :class="{ 'is-active': tab.id === activeTab.id }"
          :aria-selected="tab.id === activeTab.id ? 'true' : 'false'"
          :aria-controls="`showcase-panel-${tab.id}`"
          :tabindex="tab.id === activeTab.id ? 0 : -1"
          :data-showcase-tab="tab.id"
          @click="selectTab(tab.id)"
          @keydown="onTabKeydown($event, index)"
        >
          <span class="showcase-tab-dot" aria-hidden="true"></span>
          <span>{{ tab.label }}</span>
        </button>
      </div>
      <div class="showcase-controls">
        <button
          type="button"
          class="showcase-action showcase-replay"
          :aria-label="copy.ui.showcaseReplayAria"
          :aria-busy="replaying ? 'true' : 'false'"
          @click="replay"
        >
          <Icon name="rotate-cw" />
          <span>{{ replaying ? copy.ui.showcaseReplaying : copy.ui.showcaseReplay }}</span>
        </button>
        <button
          type="button"
          class="showcase-action showcase-copy"
          :class="{ 'is-copied': copiedKey === 'all' }"
          :aria-label="`${copy.ui.showcaseCopyAria}: ${activeTab.label}`"
          @click="copyActiveCommands"
        >
          <Icon :name="copiedKey === 'all' ? 'check' : 'copy'" />
          <span>{{ copiedKey === 'all' ? copy.ui.showcaseCopied : copy.ui.showcaseCopy }}</span>
        </button>
      </div>
    </div>

    <div
      :id="`showcase-panel-${activeTab.id}`"
      class="showcase-panel"
      role="tabpanel"
      :aria-labelledby="`showcase-tab-${activeTab.id}`"
      :data-showcase-panel="activeTab.id"
      tabindex="0"
    >
      <div class="showcase-meta">
        <div class="showcase-id">
          <BrandMark :slug="activeTab.id" :size="28" />
          <strong class="showcase-name">{{ activeTab.label }}</strong>
          <span class="showcase-role">{{ activeTab.role }}</span>
        </div>
        <span class="showcase-status mono-label">{{ display(activeTab.status) }}</span>
      </div>
      <p class="showcase-summary">{{ activeTab.summary }}</p>

      <div class="showcase-terminal">
        <div class="showcase-term-bar">
          <span class="terminal-title">{{ activeTab.title }}</span>
          <span class="terminal-meta">{{ activeTab.meta }}</span>
        </div>
        <div class="showcase-term-body" :data-visible-steps="visibleCount">
          <div
            v-for="(step, index) in activeTab.steps"
            v-show="index < visibleCount"
            :key="`${activeTab.id}-${index}`"
            class="showcase-step"
            :class="{ 'is-latest': index === Math.min(visibleCount, activeTab.steps.length) - 1 }"
            :data-step-index="index"
          >
            <div class="showcase-cmd-row">
              <code class="showcase-cmd"><span class="term-prompt" aria-hidden="true">$</span> {{ step.command }}</code>
              <button
                type="button"
                class="showcase-step-copy"
                :class="{ 'is-copied': copiedKey === `step-${index}` }"
                :aria-label="`${copy.ui.showcaseCopyAria}: ${display(step.command)}`"
                @click="copyStep(index, step.command)"
              >
                <Icon :name="copiedKey === `step-${index}` ? 'check' : 'copy'" />
              </button>
            </div>
            <pre class="showcase-output"><code><span v-for="(line, lineIndex) in step.output" :key="lineIndex" class="term-line term-out">{{ display(line) }}</span></code></pre>
            <p class="showcase-note">{{ step.note }}</p>
          </div>
        </div>
        <div class="showcase-term-foot">
          <span>{{ copy.ui.showcaseStepLabel }} {{ Math.min(visibleCount, activeTab.steps.length) }} / {{ activeTab.steps.length }}</span>
          <span>{{ activeTab.accentName }} <code>{{ activeTab.accentHex }}</code></span>
        </div>
      </div>

      <div v-if="activeTab.shots.length" class="showcase-shots">
        <p class="mono-label">{{ activeTab.shotsLabel }}</p>
        <div class="showcase-shot-grid">
          <figure v-for="shot in activeTab.shots" :key="shot.src" class="showcase-shot">
            <img
              :src="shot.src"
              :alt="shot.alt"
              width="1440"
              height="900"
              decoding="async"
            />
            <figcaption>{{ shot.caption }}</figcaption>
          </figure>
        </div>
      </div>

      <div class="showcase-foot">
        <p class="showcase-source">{{ copy.ui.showcaseSourceNote }}</p>
        <div class="showcase-links">
          <a
            v-for="link in activeTab.links"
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
      </div>
    </div>

    <span class="sr-only" role="status" aria-live="polite">
      {{ copiedKey ? copy.ui.showcaseCopied : replaying ? copy.ui.showcaseReplaying : '' }}
    </span>
  </figure>
</template>
