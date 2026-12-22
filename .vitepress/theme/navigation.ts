// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Home-link navigation: full page loads when leaving the locale, smooth scroll
// to top with a clean URL when the reader is already on the active home page.

function normalizePath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

export function handleHomeClick(event: MouseEvent, href: string): void {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (typeof window === 'undefined') return
  const target = new URL(href, window.location.href)
  if (target.origin !== window.location.origin) return
  if (normalizePath(target.pathname) !== normalizePath(window.location.pathname)) return
  event.preventDefault()
  if (window.location.hash) {
    window.history.replaceState(window.history.state, '', `${target.pathname}${target.search}`)
  }
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
}
