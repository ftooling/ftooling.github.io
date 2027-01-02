// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Static E2EE web remote SPA controller for https://ftooling.dev/remote/.

import {
  decryptManifestBlob,
  deriveSyncManifestKey,
  encryptManifestBlob,
  generateDeviceEd25519Keypair,
} from './crypto.mjs'
import {
  RemoteTunnelClient,
  defaultAuthBaseUrl,
  defaultRelayBaseUrl,
  fetchProviders,
  fetchSession,
  fetchWsToken,
  getBlindManifest,
  logoutSession,
  pairComputerViaRelay,
  putBlindManifest,
} from './relay-client.mjs'
import {
  exportDiscoveryManifest,
  getPairedComputer,
  getPref,
  listPairedComputers,
  markComputerRevoked,
  savePairedComputer,
  setPref,
} from './storage.mjs'

const SLASH_COMMANDS = [
  { cmd: '/plan', desc: 'Switch session permission to plan mode' },
  { cmd: '/auto-edit', desc: 'Switch session permission to auto-edit mode' },
  { cmd: '/ask', desc: 'Switch session permission to ask mode' },
  { cmd: '/swarm', desc: 'Open Swarm Mission Control tab' },
  { cmd: '/verticals', desc: 'Open Vertical Packs tab' },
  { cmd: '/cancel', desc: 'Cancel the currently running turn' },
  { cmd: '/clear', desc: 'Clear local event view' },
]

const state = {
  authBaseUrl: defaultAuthBaseUrl(),
  relayBaseUrl: defaultRelayBaseUrl(),
  user: null,
  computers: [],
  activeDeviceId: null,
  tunnel: null,
  sessions: [],
  activeSessionId: null,
  sessionGeneration: 0,
  events: [],
  deltaByTurn: new Map(),
  pendingApproval: null,
  turnRunning: false,
  streamId: null,
  lastSeq: 0,
  models: [],
  attachments: [],
  slashIndex: 0,
  mentionItems: [],
  mentionIndex: 0,
}

const el = (id) => document.getElementById(id)

function setRelayBadge(text, variant = 'muted') {
  const badge = el('relay-badge')
  badge.textContent = text
  badge.className = `pill pill-${variant}`
}

function parsePairingInput(raw) {
  const trimmed = String(raw || '').trim()
  if (trimmed.startsWith('fcode://')) {
    const parsed = new URL(trimmed.replace('fcode://', 'http://'))
    return parsed.searchParams.get('pairing') || ''
  }
  return trimmed
}

function renderAuthState() {
  const authView = el('auth-view')
  const wsView = el('workspace-view')
  const userBadge = el('auth-user-badge')
  const logoutBtn = el('logout-btn')
  const syncBtn = el('sync-modal-btn')

  if (!state.user) {
    authView.classList.remove('hidden')
    wsView.classList.add('hidden')
    userBadge.classList.add('hidden')
    logoutBtn.classList.add('hidden')
    syncBtn.classList.add('hidden')
    return
  }

  authView.classList.add('hidden')
  wsView.classList.remove('hidden')
  userBadge.classList.remove('hidden')
  logoutBtn.classList.remove('hidden')
  syncBtn.classList.remove('hidden')
  userBadge.textContent = `${state.user.provider}:${String(state.user.sub).slice(0, 10)}`
}

function renderComputers() {
  const list = el('computers-list')
  const empty = el('computers-empty')
  list.innerHTML = ''
  if (!state.computers.length) {
    empty.classList.remove('hidden')
    return
  }
  empty.classList.add('hidden')
  for (const comp of state.computers) {
    const li = document.createElement('li')
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `list-item${comp.deviceId === state.activeDeviceId ? ' active' : ''}`
    btn.dataset.deviceId = comp.deviceId
    const statusLabel = comp.revoked
      ? 'revoked'
      : comp.needsPairing
        ? 'needs pairing'
        : comp.deviceId === state.activeDeviceId && state.tunnel?.ws?.readyState === 1
          ? 'online'
          : 'paired'
    btn.innerHTML = `
      <span class="list-item-row">
        <span>${escapeHtml(comp.label)}</span>
        <span class="pill ${comp.revoked ? 'pill-danger' : 'pill-muted'}">${escapeHtml(statusLabel)}</span>
      </span>
      <span class="list-item-sub">${escapeHtml(comp.scope)} · ${escapeHtml(comp.deviceId.slice(0, 14))}</span>
    `
    btn.addEventListener('click', () => {
      void selectComputer(comp.deviceId)
    })
    li.appendChild(btn)
    list.appendChild(li)
  }
}

function renderSessions() {
  const list = el('sessions-list')
  list.innerHTML = ''
  for (const s of state.sessions) {
    const li = document.createElement('li')
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `list-item${s.id === state.activeSessionId ? ' active' : ''}`
    btn.dataset.sessionId = s.id
    btn.innerHTML = `
      <span class="list-item-row">
        <span>${escapeHtml(s.title || s.id.slice(0, 8))}</span>
        <span class="pill pill-muted">${escapeHtml(s.status || 'idle')}</span>
      </span>
      <span class="list-item-sub">${escapeHtml(s.model || '')}</span>
    `
    btn.addEventListener('click', () => {
      void selectSession(s.id)
    })
    li.appendChild(btn)
    list.appendChild(li)
  }
}

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function renderUnifiedDiffHtml(text) {
  if (!text || (!text.includes('@@') && !text.includes('\n+++ ') && !text.includes('\n--- '))) {
    return ''
  }
  const lines = text.split('\n').slice(0, 200)
  const rows = lines
    .map((line) => {
      let cls = 'diff-line'
      if (line.startsWith('+') && !line.startsWith('+++')) cls += ' diff-add'
      else if (line.startsWith('-') && !line.startsWith('---')) cls += ' diff-del'
      else if (line.startsWith('@@')) cls += ' diff-hunk'
      return `<div class="${cls}">${escapeHtml(line)}</div>`
    })
    .join('')
  return `<div class="diff-view">${rows}</div>`
}

function renderEvents() {
  const feed = el('events-feed')
  feed.innerHTML = ''
  if (!state.events.length && state.deltaByTurn.size === 0) {
    feed.innerHTML = '<div class="empty-state">No events yet in this session.</div>'
    return
  }

  for (const ev of state.events) {
    const kind = ev.kind || {}
    const type = kind.type || 'event'
    const card = document.createElement('article')
    let roleClass = 'event-card'
    let title = type
    let body = ''
    let extraHtml = ''

    if (type === 'user_message') {
      roleClass += ' role-user'
      title = 'You'
      body = kind.text || ''
    } else if (type === 'assistant_message') {
      roleClass += ' role-assistant'
      title = 'Assistant'
      body = kind.text || ''
      extraHtml = renderUnifiedDiffHtml(body)
    } else if (type === 'tool_call_requested') {
      roleClass += ' role-tool'
      title = `Tool Request: ${kind.tool || kind.name || 'tool'}`
      body = JSON.stringify(kind.arguments ?? kind, null, 2)
    } else if (type === 'tool_call_completed') {
      roleClass += ' role-tool'
      title = `Tool Result: ${kind.tool || kind.name || 'tool'}`
      body = typeof kind.output === 'string' ? kind.output : JSON.stringify(kind, null, 2)
      extraHtml = renderUnifiedDiffHtml(body)
    } else if (type === 'approval_requested') {
      roleClass += ' role-tool'
      title = `Approval Requested: ${kind.tool || ''}`
      body = JSON.stringify(kind, null, 2)
    } else if (type === 'error') {
      roleClass += ' role-error'
      title = `Error (${kind.error?.code || 'error'})`
      body = kind.error?.message || JSON.stringify(kind)
    } else {
      body = JSON.stringify(kind, null, 2)
    }

    card.className = roleClass
    card.innerHTML = `
      <div class="event-head">
        <span>${escapeHtml(title)}</span>
        <span>seq ${ev.seq ?? ''}</span>
      </div>
      <pre class="event-body">${escapeHtml(body)}</pre>
      ${extraHtml}
    `
    feed.appendChild(card)
  }

  for (const [turnId, delta] of state.deltaByTurn.entries()) {
    const card = document.createElement('article')
    card.className = 'event-card role-assistant'
    card.innerHTML = `
      <div class="event-head">
        <span>Assistant (streaming)</span>
        <span>${escapeHtml(turnId.slice(0, 8))}</span>
      </div>
      <pre class="event-body">${escapeHtml(delta.text)}</pre>
    `
    feed.appendChild(card)
  }
  el('stream-seq-pill').textContent = `last_seq: ${state.lastSeq}`
  feed.scrollTop = feed.scrollHeight
}

function updateApprovalBanner() {
  const banner = el('approval-banner')
  if (!state.pendingApproval) {
    banner.classList.add('hidden')
    return
  }
  banner.classList.remove('hidden')
  el('approval-title').textContent = `Approval required: ${state.pendingApproval.tool || 'tool'}`
  el('approval-detail').textContent = JSON.stringify(state.pendingApproval, null, 2)
}

function setControlsEnabled(enabled) {
  for (const id of [
    'new-session-btn',
    'model-select',
    'effort-select',
    'permission-select',
    'rename-session-btn',
    'end-session-btn',
    'prompt-input',
    'image-input',
    'send-prompt-btn',
    'swarm-goal-input',
    'swarm-cwd-input',
    'swarm-start-btn',
    'refresh-verticals-btn',
  ]) {
    const node = el(id)
    if (node) node.disabled = !enabled
  }
}

function updateCancelButton() {
  const btn = el('cancel-turn-btn')
  if (!btn) return
  btn.classList.toggle('hidden', !state.turnRunning)
}

async function selectComputer(deviceId) {
  const comp = await getPairedComputer(deviceId)
  if (!comp) return
  if (state.tunnel) {
    state.tunnel.close()
    state.tunnel = null
  }
  state.sessionGeneration += 1
  state.activeDeviceId = deviceId
  state.sessions = []
  state.activeSessionId = null
  state.streamId = null
  state.events = []
  state.deltaByTurn.clear()
  state.pendingApproval = null
  state.turnRunning = false
  renderComputers()
  renderSessions()
  renderEvents()
  updateApprovalBanner()
  updateCancelButton()

  el('active-computer-name').textContent = comp.label
  if (comp.revoked) {
    el('revoked-banner').classList.remove('hidden')
    el('active-computer-detail').textContent = 'Revoked'
    setRelayBadge('Relay: revoked', 'danger')
    setControlsEnabled(false)
    return
  }
  if (comp.needsPairing || !comp.privateKey || !comp.pairingRootB64) {
    el('revoked-banner').classList.add('hidden')
    el('active-computer-detail').textContent =
      'Paired keys are missing. Pair this computer again to connect.'
    setRelayBadge('Relay: idle', 'muted')
    setControlsEnabled(false)
    return
  }
  el('revoked-banner').classList.add('hidden')
  el('active-computer-detail').textContent = `Connecting to ${comp.blindRoomId.slice(0, 12)}...`

  const txSeqKey = `txseq:${comp.deviceId}:${comp.epoch || 1}`
  const reserveTxSeq = async (usedSeq) => {
    const raw = await getPref(txSeqKey, 0)
    const stored = Number.isSafeInteger(raw) && raw > 0 ? raw : 0
    const start = Math.max(stored, usedSeq + 1)
    const limit = start + 10_000 - 1
    await setPref(txSeqKey, limit + 1)
    return { start, limit }
  }

  const tunnel = new RemoteTunnelClient({
    device: comp,
    getWsToken: async () => (await fetchWsToken(state.authBaseUrl)).token,
    reserveTxSeq,
    onPresence: ({ hosts }) => {
      el('active-computer-detail').textContent =
        hosts > 0 ? `Host online · scope=${comp.scope}` : 'Waiting for host daemon...'
    },
    onStatusChange: (status) => {
      setRelayBadge(`Relay: ${status}`, status === 'connected' ? 'ok' : status === 'revoked' ? 'danger' : 'muted')
      renderComputers()
    },
    onRevoked: async () => {
      await markComputerRevoked(comp.deviceId)
      state.computers = await listPairedComputers()
      el('revoked-banner').classList.remove('hidden')
      setControlsEnabled(false)
      renderComputers()
    },
  })
  state.tunnel = tunnel

  try {
    await tunnel.connect()
    setControlsEnabled(true)
    await refreshRemoteState()
  } catch (err) {
    el('active-computer-detail').textContent = `Connection failed: ${err.message}`
  }
}

async function refreshRemoteState() {
  if (!state.tunnel) return
  try {
    const [sessionsRes, modelsRes] = await Promise.all([
      state.tunnel.request('GET', '/api/v1/sessions'),
      state.tunnel.request('GET', '/api/v1/models').catch(() => ({ models: [] })),
    ])
    state.sessions = sessionsRes.sessions || []
    state.models = modelsRes.models || []
    const modelSelect = el('model-select')
    modelSelect.innerHTML = '<option value="">Model...</option>'
    for (const m of state.models) {
      const id = typeof m === 'string' ? m : m.route || m.id
      if (!id) continue
      const opt = document.createElement('option')
      opt.value = id
      opt.textContent = id
      modelSelect.appendChild(opt)
    }
    renderSessions()
    if (state.sessions.length && !state.activeSessionId) {
      await selectSession(state.sessions[0].id)
    }
  } catch (err) {
    el('active-computer-detail').textContent = `Error: ${err.message}`
  }
}

async function selectSession(sessionId) {
  const tunnel = state.tunnel
  if (!tunnel) return
  const generation = ++state.sessionGeneration
  const isCurrent = () => state.tunnel === tunnel && state.sessionGeneration === generation
  if (state.streamId) {
    tunnel.unsubscribeStream(state.streamId)
    state.streamId = null
  }
  state.activeSessionId = sessionId
  state.events = []
  state.deltaByTurn.clear()
  state.pendingApproval = null
  state.turnRunning = false
  state.lastSeq = 0
  renderSessions()
  renderEvents()
  updateApprovalBanner()
  updateCancelButton()

  const snapshot = await tunnel.request('GET', `/api/v1/sessions/${sessionId}`)
  if (!isCurrent()) return
  const summary = snapshot.summary || {}
  state.events = snapshot.events || []
  state.lastSeq = state.events.reduce((max, ev) => Math.max(max, ev.seq || 0), 0)
  if (summary.model) el('model-select').value = summary.model
  if (summary.cwd) el('swarm-cwd-input').value = summary.cwd
  const perm = await tunnel.request('GET', `/api/v1/sessions/${sessionId}/permission`).catch(() => null)
  if (!isCurrent()) return
  if (perm?.mode) el('permission-select').value = perm.mode

  syncPendingApprovalFromEvents()
  renderEvents()
  updateApprovalBanner()

  let subscriptionId = null
  const onEvent = (msg) => {
    if (!isCurrent()) {
      const id = msg.stream_id || subscriptionId
      if (id) tunnel.unsubscribeStream(id)
      return
    }
    if (msg.event_name === 'delta') {
      const payload = typeof msg.data === 'string' ? JSON.parse(msg.data) : msg.data
      const cur = state.deltaByTurn.get(payload.turn_id) || { text: '' }
      cur.text += payload.text || ''
      state.deltaByTurn.set(payload.turn_id, cur)
      state.turnRunning = true
      updateCancelButton()
      renderEvents()
      return
    }
    if (msg.event_name === 'session') {
      const ev = typeof msg.data === 'string' ? JSON.parse(msg.data) : msg.data
      if (ev.seq && ev.seq <= state.lastSeq) return
      state.lastSeq = Math.max(state.lastSeq, ev.seq || 0)
      if (ev.kind?.turn_id && (ev.kind.type === 'assistant_message' || ev.kind.type === 'error')) {
        state.deltaByTurn.delete(ev.kind.turn_id)
        state.turnRunning = false
        updateCancelButton()
      } else if (ev.kind?.type === 'user_message' || ev.kind?.type === 'tool_call_requested') {
        state.turnRunning = true
        updateCancelButton()
      }
      state.events.push(ev)
      syncPendingApprovalFromEvents()
      renderEvents()
      updateApprovalBanner()
    }
  }
  const streamId = await tunnel.subscribeSessionStream(sessionId, state.lastSeq, onEvent)
  if (!isCurrent()) {
    tunnel.unsubscribeStream(streamId)
    return
  }
  subscriptionId = streamId
  state.streamId = streamId
}

function syncPendingApprovalFromEvents() {
  let pending = null
  const resolved = new Set()
  for (const ev of state.events) {
    if (ev.kind?.type === 'approval_resolved' && ev.kind.approval_id) {
      resolved.add(ev.kind.approval_id)
    }
  }
  for (const ev of state.events) {
    if (ev.kind?.type === 'approval_requested' && ev.kind.approval_id && !resolved.has(ev.kind.approval_id)) {
      pending = ev.kind
    }
  }
  state.pendingApproval = pending
}

function renderAttachments() {
  const strip = el('attachment-strip')
  strip.innerHTML = ''
  if (!state.attachments.length) {
    strip.classList.add('hidden')
    return
  }
  strip.classList.remove('hidden')
  state.attachments.forEach((img, idx) => {
    const chip = document.createElement('span')
    chip.className = 'attachment-chip'
    chip.textContent = `${img.name} (${img.mime_type})`
    const rm = document.createElement('button')
    rm.type = 'button'
    rm.className = 'btn btn-ghost btn-sm'
    rm.textContent = 'x'
    rm.addEventListener('click', () => {
      state.attachments.splice(idx, 1)
      renderAttachments()
    })
    chip.appendChild(rm)
    strip.appendChild(chip)
  })
}

function updateSlashMenu() {
  const input = el('prompt-input')
  const menu = el('slash-menu')
  const val = input.value
  if (!val.startsWith('/') || val.includes(' ')) {
    menu.classList.add('hidden')
    return
  }
  const q = val.toLowerCase()
  const matches = SLASH_COMMANDS.filter((item) => item.cmd.startsWith(q))
  if (!matches.length) {
    menu.classList.add('hidden')
    return
  }
  state.slashIndex = Math.min(state.slashIndex, matches.length - 1)
  menu.innerHTML = ''
  matches.forEach((item, idx) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `autocomplete-item${idx === state.slashIndex ? ' selected' : ''}`
    btn.innerHTML = `<strong>${escapeHtml(item.cmd)}</strong><span class="muted">${escapeHtml(item.desc)}</span>`
    btn.addEventListener('click', () => {
      applySlashSelection(item.cmd)
    })
    menu.appendChild(btn)
  })
  menu.classList.remove('hidden')
}

function applySlashSelection(cmd) {
  const input = el('prompt-input')
  el('slash-menu').classList.add('hidden')
  if (cmd === '/swarm') {
    switchTab('swarm')
    input.value = ''
    return
  }
  if (cmd === '/verticals') {
    switchTab('verticals')
    input.value = ''
    return
  }
  if (cmd === '/clear') {
    state.events = []
    renderEvents()
    input.value = ''
    return
  }
  if (cmd === '/cancel' && state.activeSessionId && state.tunnel) {
    const tunnel = state.tunnel
    const sessionId = state.activeSessionId
    void tunnel
      .request('POST', `/api/v1/sessions/${sessionId}/cancel`, {})
      .then(() => {
        if (state.tunnel === tunnel && state.activeSessionId === sessionId) {
          state.turnRunning = false
          updateCancelButton()
        }
      })
      .catch(() => {})
    input.value = ''
    return
  }
  if ((cmd === '/plan' || cmd === '/auto-edit' || cmd === '/ask') && state.activeSessionId && state.tunnel) {
    const mode = cmd.slice(1)
    void state.tunnel.request('POST', `/api/v1/sessions/${state.activeSessionId}/permission`, { mode }).then(() => {
      el('permission-select').value = mode
    })
    input.value = ''
    return
  }
  input.value = `${cmd} `
  input.focus()
}

async function updateMentionMenu() {
  const input = el('prompt-input')
  const menu = el('mention-menu')
  const match = input.value.match(/@([^\s@]*)$/)
  if (!match || !state.tunnel || !state.activeSessionId) {
    menu.classList.add('hidden')
    return
  }
  const active = state.sessions.find((s) => s.id === state.activeSessionId)
  const cwd = active?.cwd || ''
  const q = encodeURIComponent(match[1])
  const res = await state.tunnel
    .request('GET', `/api/v1/files?cwd=${encodeURIComponent(cwd)}&q=${q}&limit=8`)
    .catch(() => null)
  const files = res?.files || []
  state.mentionItems = files
  if (!files.length) {
    menu.classList.add('hidden')
    return
  }
  menu.innerHTML = ''
  files.forEach((f, idx) => {
    const rel = typeof f === 'string' ? f : f.path || f.relative_path
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `autocomplete-item${idx === state.mentionIndex ? ' selected' : ''}`
    btn.textContent = `@${rel}`
    btn.addEventListener('click', () => {
      input.value = input.value.replace(/@([^\s@]*)$/, `@${rel} `)
      menu.classList.add('hidden')
      input.focus()
    })
    menu.appendChild(btn)
  })
  menu.classList.remove('hidden')
}

function switchTab(tabName) {
  for (const btn of document.querySelectorAll('.tab-btn')) {
    btn.classList.toggle('active', btn.dataset.tab === tabName)
  }
  for (const panel of ['chat', 'swarm', 'verticals']) {
    el(`tab-${panel}`).classList.toggle('hidden', panel !== tabName)
  }
  if (tabName === 'swarm') void loadSwarms()
  if (tabName === 'verticals') void loadVerticals()
}

async function loadSwarms() {
  if (!state.tunnel) return
  const data = await state.tunnel.request('GET', '/api/v1/swarms').catch(() => ({ runs: [] }))
  const container = el('swarm-list')
  container.innerHTML = ''
  const runs = Array.isArray(data?.runs) ? data.runs : []
  if (!runs.length) {
    container.innerHTML = '<div class="muted">No active or recent swarms.</div>'
    return
  }
  for (const run of runs) {
    const card = document.createElement('div')
    card.className = 'panel-card'
    card.innerHTML = `
      <div class="panel-header-row">
        <strong>${escapeHtml(run.goal || run.id)}</strong>
        <span class="pill pill-muted">${escapeHtml(run.status || 'running')}</span>
      </div>
      <div class="muted">id=${escapeHtml(run.id)} · events=${escapeHtml(run.event_count ?? 0)}${run.cwd ? ` · ${escapeHtml(run.cwd)}` : ''}</div>
    `
    container.appendChild(card)
  }
}

async function loadVerticals() {
  if (!state.tunnel) return
  const data = await state.tunnel
    .request('GET', '/api/v1/verticals')
    .catch(() => ({ vertical_packs: [] }))
  const container = el('verticals-list')
  container.innerHTML = ''
  const packs = Array.isArray(data?.vertical_packs) ? data.vertical_packs : []
  if (!packs.length) {
    container.innerHTML = '<div class="muted">No vertical packs installed on this host.</div>'
    return
  }
  for (const pack of packs) {
    const card = document.createElement('div')
    card.className = 'panel-card'
    card.innerHTML = `
      <div class="panel-header-row">
        <strong>${escapeHtml(pack.display_name || pack.playful_name || pack.id)}</strong>
        <span class="pill pill-muted">${escapeHtml(pack.scope || pack.plugin || 'pack')}</span>
      </div>
      <div class="muted">${escapeHtml(pack.tagline || pack.id || '')}</div>
    `
    container.appendChild(card)
  }
}

function wireEvents() {
  for (const btn of document.querySelectorAll('[data-provider]')) {
    btn.addEventListener('click', () => {
      const provider = btn.dataset.provider
      const redirectTo = `${window.location.origin}/remote/`
      window.location.assign(
        `${state.authBaseUrl}/auth/login/${provider}?redirect_to=${encodeURIComponent(redirectTo)}`,
      )
    })
  }

  el('logout-btn').addEventListener('click', async () => {
    await logoutSession(state.authBaseUrl).catch(() => {})
    if (state.tunnel) state.tunnel.close()
    state.user = null
    renderAuthState()
  })

  for (const tabBtn of document.querySelectorAll('.tab-btn')) {
    tabBtn.addEventListener('click', () => switchTab(tabBtn.dataset.tab))
  }

  el('open-pair-btn').addEventListener('click', () => {
    el('pair-relay-url').value = state.relayBaseUrl
    el('pair-sas-box').classList.add('hidden')
    el('pair-status').textContent = ''
    el('pair-modal').showModal()
  })
  el('close-pair-modal').addEventListener('click', () => el('pair-modal').close())

  el('pair-form').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const submitBtn = el('pair-submit-btn')
    submitBtn.disabled = true
    try {
      const label = el('pair-label').value.trim()
      const pairingId = parsePairingInput(el('pair-id-input').value)
      const code = el('pair-code-input').value.trim()
      const relayBaseUrl = el('pair-relay-url').value.trim()
      const deviceId = `web-${crypto.randomUUID().slice(0, 12)}`
      const keypair = await generateDeviceEd25519Keypair()
      const wsTok = await fetchWsToken(state.authBaseUrl)

      const paired = await pairComputerViaRelay({
        relayBaseUrl,
        wsToken: wsTok.token,
        pairingId,
        code,
        deviceId,
        label,
        keypair,
        onStatus: (st) => {
          if (st.step === 'spake2_started') {
            el('pair-status').textContent = 'Running SPAKE2 handshake...'
          } else if (st.step === 'sas_ready' || st.step === 'awaiting_host_confirm') {
            el('pair-sas-box').classList.remove('hidden')
            el('pair-sas-value').textContent = st.sas
            el('pair-status').textContent = 'Waiting for host confirmation...'
          }
        },
      })

      await savePairedComputer({
        ...paired,
        relayUrl: relayBaseUrl,
        publicKeyHex: keypair.publicKeyHex,
        privateKey: keypair.privateKey,
        pairedAtMs: Date.now(),
        revoked: false,
      })
      state.computers = await listPairedComputers()
      renderComputers()
      el('pair-modal').close()
      await selectComputer(paired.deviceId)
    } catch (err) {
      el('pair-status').textContent = `Pairing failed: ${err.message}`
    } finally {
      submitBtn.disabled = false
    }
  })

  el('new-session-btn').addEventListener('click', () => el('session-modal').showModal())
  el('close-session-modal').addEventListener('click', () => el('session-modal').close())
  el('new-session-form').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    if (!state.tunnel) return
    const created = await state.tunnel.request('POST', '/api/v1/sessions', {
      cwd: el('new-session-cwd').value.trim(),
      model: el('new-session-model').value.trim(),
      title: el('new-session-title').value.trim() || null,
    })
    el('session-modal').close()
    await refreshRemoteState()
    if (created?.session?.id) await selectSession(created.session.id)
  })

  el('model-select').addEventListener('change', async (ev) => {
    if (!state.tunnel || !state.activeSessionId || !ev.target.value) return
    await state.tunnel.request('POST', `/api/v1/sessions/${state.activeSessionId}/model`, {
      model: ev.target.value,
    })
  })

  el('permission-select').addEventListener('change', async (ev) => {
    if (!state.tunnel || !state.activeSessionId) return
    await state.tunnel.request('POST', `/api/v1/sessions/${state.activeSessionId}/permission`, {
      mode: ev.target.value,
    })
  })

  el('rename-session-btn').addEventListener('click', async () => {
    if (!state.tunnel || !state.activeSessionId) return
    const title = window.prompt('New session title:')
    if (!title) return
    await state.tunnel.request('POST', `/api/v1/sessions/${state.activeSessionId}/rename`, { title })
    await refreshRemoteState()
  })

  el('end-session-btn').addEventListener('click', async () => {
    if (!state.tunnel || !state.activeSessionId) return
    await state.tunnel.request('POST', `/api/v1/sessions/${state.activeSessionId}/end`, {
      reason: 'completed',
    })
    await refreshRemoteState()
  })

  for (const btn of document.querySelectorAll('[data-decision]')) {
    btn.addEventListener('click', async () => {
      const tunnel = state.tunnel
      const sessionId = state.activeSessionId
      const approvalId = state.pendingApproval?.approval_id
      if (!tunnel || !sessionId || !approvalId) return
      await tunnel.request('POST', `/api/v1/sessions/${sessionId}/approvals`, {
        approval_id: approvalId,
        decision: btn.dataset.decision,
      })
      if (
        state.tunnel === tunnel &&
        state.activeSessionId === sessionId &&
        state.pendingApproval?.approval_id === approvalId
      ) {
        state.pendingApproval = null
        updateApprovalBanner()
      }
    })
  }

  el('image-input').addEventListener('change', async (ev) => {
    const files = Array.from(ev.target.files || [])
    for (const file of files) {
      const dataUrl = await new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.readAsDataURL(file)
      })
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl
      state.attachments.push({
        name: file.name,
        mime_type: file.type || 'image/png',
        data_base64: base64,
      })
    }
    ev.target.value = ''
    renderAttachments()
  })

  el('prompt-input').addEventListener('input', () => {
    updateSlashMenu()
    void updateMentionMenu()
  })

  el('prompt-input').addEventListener('keydown', (ev) => {
    const slashMenu = el('slash-menu')
    if (!slashMenu.classList.contains('hidden')) {
      const items = Array.from(slashMenu.querySelectorAll('.autocomplete-item'))
      if (ev.key === 'ArrowDown') {
        ev.preventDefault()
        state.slashIndex = (state.slashIndex + 1) % items.length
        updateSlashMenu()
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault()
        state.slashIndex = (state.slashIndex - 1 + items.length) % items.length
        updateSlashMenu()
      } else if (ev.key === 'Enter' || ev.key === 'Tab') {
        ev.preventDefault()
        items[state.slashIndex]?.click()
      } else if (ev.key === 'Escape') {
        slashMenu.classList.add('hidden')
      }
    }
  })

  let promptInFlight = false
  el('composer-form').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    if (promptInFlight) return
    const tunnel = state.tunnel
    const sessionId = state.activeSessionId
    if (!tunnel || !sessionId) return
    const input = el('prompt-input')
    const rawText = input.value
    const text = rawText.trim()
    if (!text && state.attachments.length === 0) return
    if (text.startsWith('/')) {
      applySlashSelection(text.split(' ')[0])
      return
    }
    const effort = el('effort-select').value
    const baseModel = el('model-select').value
    const modelOverride = effort && baseModel ? `${baseModel.split('#')[0]}#effort=${effort}` : undefined
    const submittedAttachments = state.attachments.slice()
    const payload = {
      text,
      images: submittedAttachments,
      async: true,
      enqueue: el('enqueue-toggle').checked || undefined,
      model: modelOverride,
    }
    promptInFlight = true
    try {
      await tunnel.request('POST', `/api/v1/sessions/${sessionId}/prompt`, payload)
      if (state.tunnel === tunnel && state.activeSessionId === sessionId) {
        state.turnRunning = true
        updateCancelButton()
      }
      if (input.value === rawText) input.value = ''
      state.attachments = state.attachments.filter((img) => !submittedAttachments.includes(img))
      renderAttachments()
    } finally {
      promptInFlight = false
    }
  })

  el('cancel-turn-btn').addEventListener('click', async () => {
    const tunnel = state.tunnel
    const sessionId = state.activeSessionId
    if (!tunnel || !sessionId) return
    await tunnel.request('POST', `/api/v1/sessions/${sessionId}/cancel`, {})
    if (state.tunnel === tunnel && state.activeSessionId === sessionId) {
      state.turnRunning = false
      updateCancelButton()
    }
  })

  el('swarm-form').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    if (!state.tunnel) return
    const goal = el('swarm-goal-input').value.trim()
    const cwd = el('swarm-cwd-input').value.trim()
    if (!goal || !cwd) return
    await state.tunnel.request('POST', '/api/v1/swarms', { goal, cwd })
    el('swarm-goal-input').value = ''
    await loadSwarms()
  })

  el('refresh-verticals-btn').addEventListener('click', () => void loadVerticals())

  el('sync-modal-btn').addEventListener('click', () => el('sync-modal').showModal())
  el('close-sync-modal').addEventListener('click', () => el('sync-modal').close())

  el('sync-upload-btn').addEventListener('click', async () => {
    if (!state.user) return
    const pass = el('sync-passphrase').value
    if (pass.length < 8) return
    const { key, lookupKey } = await deriveSyncManifestKey(state.user.sub, pass)
    const manifest = await exportDiscoveryManifest()
    const blob = await encryptManifestBlob(key, manifest)
    await putBlindManifest(state.authBaseUrl, lookupKey, blob)
    el('sync-status').textContent = `Uploaded ${manifest.devices.length} encrypted device record(s).`
  })

  el('sync-download-btn').addEventListener('click', async () => {
    if (!state.user) return
    const pass = el('sync-passphrase').value
    if (pass.length < 8) return
    const { key, lookupKey } = await deriveSyncManifestKey(state.user.sub, pass)
    const blob = await getBlindManifest(state.authBaseUrl, lookupKey)
    if (!blob) {
      el('sync-status').textContent = 'No synced manifest found for this passphrase.'
      return
    }
    const manifest = await decryptManifestBlob(key, blob)
    const records = Array.isArray(manifest?.devices) ? manifest.devices : []
    let restored = 0
    let needsPairing = 0
    for (const rec of records) {
      if (!rec || typeof rec !== 'object') continue
      const deviceId = typeof rec.deviceId === 'string' ? rec.deviceId.trim() : ''
      const blindRoomId = typeof rec.blindRoomId === 'string' ? rec.blindRoomId.trim() : ''
      if (!deviceId || !blindRoomId) continue
      const existing = await getPairedComputer(deviceId)
      if (existing && existing.privateKey && existing.pairingRootB64) {
        await savePairedComputer({
          ...existing,
          label: typeof rec.label === 'string' && rec.label ? rec.label : existing.label,
          hostName:
            typeof rec.hostName === 'string' && rec.hostName ? rec.hostName : existing.hostName,
          relayUrl:
            typeof rec.relayUrl === 'string' && rec.relayUrl ? rec.relayUrl : existing.relayUrl,
          blindRoomId,
          scope: typeof rec.scope === 'string' && rec.scope ? rec.scope : existing.scope,
          pairedAtMs: Number.isFinite(rec.pairedAtMs) ? rec.pairedAtMs : existing.pairedAtMs,
          revoked: Boolean(rec.revoked || existing.revoked),
        })
        restored += 1
      } else {
        await savePairedComputer({
          deviceId,
          label: typeof rec.label === 'string' && rec.label ? rec.label : deviceId.slice(0, 14),
          hostName: typeof rec.hostName === 'string' ? rec.hostName : '',
          relayUrl: typeof rec.relayUrl === 'string' ? rec.relayUrl : state.relayBaseUrl,
          blindRoomId,
          scope: typeof rec.scope === 'string' && rec.scope ? rec.scope : 'read',
          pairedAtMs: Number.isFinite(rec.pairedAtMs) ? rec.pairedAtMs : Date.now(),
          revoked: Boolean(rec.revoked),
          needsPairing: true,
        })
        needsPairing += 1
      }
    }
    state.computers = await listPairedComputers()
    renderComputers()
    el('sync-status').textContent = `Restored ${restored} computer(s); ${needsPairing} record(s) need pairing keys.`
  })

  el('export-json-btn').addEventListener('click', async () => {
    const manifest = await exportDiscoveryManifest()
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'fcode-remote-computers.json'
    a.click()
    URL.revokeObjectURL(url)
  })
}

async function boot() {
  wireEvents()
  try {
    const providers = await fetchProviders(state.authBaseUrl)
    const hasOidc = providers.some((p) => p.id === 'oidc')
    if (hasOidc) el('oidc-login-btn').classList.remove('hidden')
  } catch {
    // Allow static UI render even if auth origin is offline in tests.
  }

  try {
    state.user = await fetchSession(state.authBaseUrl)
  } catch {
    state.user = null
  }
  renderAuthState()
  if (state.user) {
    state.computers = await listPairedComputers()
    renderComputers()
    if (state.computers.length) {
      await selectComputer(state.computers[0].deviceId)
    }
  }
}

void boot()
