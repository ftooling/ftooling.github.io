// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Auth broker HTTP client and blind E2EE WebSocket relay client for the
// /remote/ web SPA. Handles SPAKE2 pre-pairing, AES-256-GCM framing, >1 MiB
// chunking, SSE last_seq resume, and immediate revocation termination.

import {
  ChunkAssembler,
  MAX_CHUNK_PLAINTEXT_BYTES,
  TUNNEL_DIR_CLIENT_TO_HOST,
  TunnelCipher,
  b64Decode,
  b64Encode,
  deriveBlindRoomId,
  derivePrePairingRoomId,
  encryptPayloadChunked,
  signDeviceRequestHeaders,
} from './crypto.mjs'
import { signDeviceEnrollment, startSpake2Client } from './spake2.mjs'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export function defaultAuthBaseUrl(loc = globalThis.location) {
  if (loc && (loc.hostname === '127.0.0.1' || loc.hostname === 'localhost')) {
    return `${loc.protocol}//${loc.host}/_remote_auth`
  }
  return 'https://auth.ftooling.dev'
}

export function defaultRelayBaseUrl(loc = globalThis.location) {
  if (loc && (loc.hostname === '127.0.0.1' || loc.hostname === 'localhost')) {
    const wsProto = loc.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${wsProto}//${loc.host}/_remote_relay`
  }
  return 'wss://relay.ftooling.dev'
}

export async function fetchProviders(authBaseUrl) {
  const res = await fetch(`${authBaseUrl}/auth/providers`, { credentials: 'include' })
  if (!res.ok) throw new Error(`providers failed (${res.status})`)
  const data = await res.json()
  return Array.isArray(data.providers) ? data.providers : []
}

export async function fetchSession(authBaseUrl) {
  const res = await fetch(`${authBaseUrl}/auth/me`, { credentials: 'include' })
  if (res.status === 401) return null
  if (!res.ok) throw new Error(`auth check failed (${res.status})`)
  return res.json()
}

export async function fetchWsToken(authBaseUrl) {
  const res = await fetch(`${authBaseUrl}/auth/ws-token`, {
    method: 'POST',
    credentials: 'include',
  })
  if (!res.ok) throw new Error(`ws-token failed (${res.status})`)
  return res.json()
}

export async function logoutSession(authBaseUrl) {
  await fetch(`${authBaseUrl}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  })
}

export async function putBlindManifest(authBaseUrl, manifestKey, blob) {
  const res = await fetch(`${authBaseUrl}/v1/sync/${manifestKey}`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(blob),
  })
  if (!res.ok) throw new Error(`sync put failed (${res.status})`)
  return res.json()
}

export async function getBlindManifest(authBaseUrl, manifestKey) {
  const res = await fetch(`${authBaseUrl}/v1/sync/${manifestKey}`, {
    credentials: 'include',
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`sync get failed (${res.status})`)
  return res.json()
}

function buildRoomWsUrl(relayBaseUrl, roomId, role, deviceId, wsToken) {
  const base = relayBaseUrl.replace(/\/+$/, '')
  const url = new URL(`${base}/v1/rooms/${roomId}`)
  url.searchParams.set('role', role)
  if (deviceId) url.searchParams.set('device_id', deviceId)
  if (wsToken) url.searchParams.set('token', wsToken)
  return url.toString()
}

export async function pairComputerViaRelay({
  relayBaseUrl,
  wsToken,
  pairingId,
  code,
  deviceId,
  label,
  keypair,
  onStatus = () => {},
  WebSocketImpl = globalThis.WebSocket,
}) {
  const preRoomId = await derivePrePairingRoomId(pairingId)
  const wsUrl = buildRoomWsUrl(relayBaseUrl, preRoomId, 'client', deviceId, wsToken)
  const spake = await startSpake2Client(pairingId, code)

  return new Promise((resolve, reject) => {
    let settled = false
    const ws = new WebSocketImpl(wsUrl)
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        try {
          ws.close(1000, 'pairing_timeout')
        } catch {
          // ignore
        }
        reject(new Error('pairing_timeout'))
      }
    }, 60_000)

    const fail = (err) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        ws.close(1000, 'pairing_failed')
      } catch {
        // ignore
      }
      reject(err instanceof Error ? err : new Error(String(err)))
    }

    let hostPromptSent = false
    const sendStart = () => {
      if (hostPromptSent) return
      hostPromptSent = true
      onStatus({ step: 'spake2_started' })
      ws.send(
        JSON.stringify({
          v: 1,
          kind: 'pake',
          step: 'start_remote',
          pairing_id: pairingId,
          device_id: deviceId,
          remote_message: b64Encode(spake.outbound),
        }),
      )
    }

    ws.addEventListener('message', async (event) => {
      try {
        const msg = JSON.parse(String(event.data))
        if (msg.kind === 'relay_presence') {
          if (msg.hosts > 0) sendStart()
          return
        }
        if (msg.kind !== 'pake') return
        if (msg.step === 'error') {
          fail(new Error(msg.message || msg.code || 'pairing_error'))
          return
        }
        if (msg.step === 'host_message') {
          const hostMsgBytes = b64Decode(msg.host_message)
          const done = await spake.finish(hostMsgBytes)
          onStatus({ step: 'sas_ready', sas: done.sas })
          const enrollment = await signDeviceEnrollment(
            done.pairingKey,
            pairingId,
            deviceId,
            label,
            keypair.publicKeyHex,
          )
          ws.send(
            JSON.stringify({
              v: 1,
              kind: 'pake',
              step: 'confirm_remote',
              pairing_id: pairingId,
              confirm_tag: b64Encode(done.confirmTag),
              enrollment,
            }),
          )
          onStatus({ step: 'awaiting_host_confirm', sas: done.sas })
          ws._pairingDone = done
          return
        }
        if (msg.step === 'paired') {
          const done = ws._pairingDone
          if (!done) {
            fail(new Error('unexpected paired state before SPAKE2 finish'))
            return
          }
          const blindRoomId = await deriveBlindRoomId(done.pairingKey)
          if (msg.blind_room_id && msg.blind_room_id !== blindRoomId) {
            fail(new Error('blind_room_id mismatch'))
            return
          }
          settled = true
          clearTimeout(timer)
          try {
            ws.close(1000, 'paired')
          } catch {
            // ignore
          }
          resolve({
            deviceId,
            label: msg.record?.label || label,
            hostName: msg.host_name || 'Local daemon',
            scope: msg.record?.scope || 'read',
            blindRoomId,
            pairingRootB64: b64Encode(done.pairingKey),
            epoch: msg.epoch || 1,
            sas: done.sas,
          })
        }
      } catch (err) {
        fail(err)
      }
    })

    ws.addEventListener('error', () => {
      fail(new Error('relay_websocket_error'))
    })
    ws.addEventListener('close', (ev) => {
      if (!settled) {
        fail(new Error(`pairing_closed:${ev.code}:${ev.reason || ''}`))
      }
    })
  })
}

export class RemoteTunnelClient {
  constructor({
    device,
    getWsToken,
    onPresence = () => {},
    onStatusChange = () => {},
    onRevoked = () => {},
    reserveTxSeq = null,
    WebSocketImpl = globalThis.WebSocket,
  }) {
    this.device = device
    this.getWsToken = getWsToken
    this.onPresence = onPresence
    this.onStatusChange = onStatusChange
    this.onRevoked = onRevoked
    this.reserveTxSeq = reserveTxSeq
    this.WebSocketImpl = WebSocketImpl
    this.ws = null
    this.cipher = null
    this.cipherKeyId = null
    this.txSeqLimit = 0
    this.assembler = new ChunkAssembler()
    this.pendingRequests = new Map()
    this.streamListeners = new Map()
    this.sendQueue = Promise.resolve()
    this.connectGeneration = 0
    this.pendingConnectReject = null
    this.closedByUser = false
    this.revoked = Boolean(device.revoked)
    this.reconnectAttempts = 0
    this.reconnectTimer = null
  }

  async connect() {
    if (this.revoked) throw new Error('device_revoked')
    this.closedByUser = false
    const attempt = ++this.connectGeneration
    const isCancelled = () => this.closedByUser || attempt !== this.connectGeneration
    const pairingRoot = b64Decode(this.device.pairingRootB64)
    const keyId = `${this.device.deviceId}|${this.device.epoch || 1}|${this.device.pairingRootB64}`
    if (!this.cipher || this.cipherKeyId !== keyId) {
      const cipher = await TunnelCipher.fromPairingRoot(
        pairingRoot,
        this.device.deviceId,
        this.device.epoch || 1,
        TUNNEL_DIR_CLIENT_TO_HOST,
        0,
      )
      if (isCancelled()) throw new Error('connect_cancelled')
      this.cipher = cipher
      this.cipherKeyId = keyId
      this.txSeqLimit = 0
    } else {
      // A new connection resets the peer receive counter, but the send
      // counter stays monotonic for the lifetime of the session key.
      this.cipher.lastRxSeq = 0
    }
    this.assembler = new ChunkAssembler()
    const wsToken = await this.getWsToken()
    if (isCancelled()) throw new Error('connect_cancelled')
    const wsUrl = buildRoomWsUrl(
      this.device.relayUrl,
      this.device.blindRoomId,
      'client',
      this.device.deviceId,
      wsToken,
    )

    return new Promise((resolve, reject) => {
      if (isCancelled()) {
        reject(new Error('connect_cancelled'))
        return
      }
      let opened = false
      const rejectConnect = (err) => {
        if (this.pendingConnectReject === rejectConnect) this.pendingConnectReject = null
        reject(err)
      }
      this.pendingConnectReject = rejectConnect
      const ws = new this.WebSocketImpl(wsUrl)
      this.ws = ws
      this.onStatusChange('connecting')

      let inboundQueue = Promise.resolve()

      ws.addEventListener('open', () => {
        if (attempt !== this.connectGeneration) {
          try {
            ws.close(1000, 'stale_attempt')
          } catch {
            // ignore
          }
          rejectConnect(new Error('connect_cancelled'))
          return
        }
        opened = true
        this.reconnectAttempts = 0
        if (this.pendingConnectReject === rejectConnect) this.pendingConnectReject = null
        this.onStatusChange('connected')
        this.resubscribeStreams()
        resolve()
      })

      ws.addEventListener('message', (event) => {
        if (attempt !== this.connectGeneration) return
        const data = event.data
        inboundQueue = inboundQueue
          .then(() => {
            if (attempt !== this.connectGeneration) return
            return this.handleMessage(data)
          })
          .catch(() => {})
      })

      ws.addEventListener('close', (ev) => {
        if (this.ws === ws) this.ws = null
        if (attempt !== this.connectGeneration) return
        for (const pending of this.pendingRequests.values()) {
          clearTimeout(pending.timer)
          pending.reject(new Error(`tunnel_closed:${ev.code}`))
        }
        this.pendingRequests.clear()

        if (ev.code === 4003 || ev.reason === 'device_revoked') {
          this.revoked = true
          this.onStatusChange('revoked')
          this.onRevoked(ev.reason || 'device_revoked')
          if (!opened) rejectConnect(new Error('device_revoked'))
          return
        }

        if (!opened) {
          this.onStatusChange('disconnected')
          rejectConnect(new Error(`ws_connect_failed:${ev.code}`))
          return
        }

        this.onStatusChange('reconnecting')
        if (!this.closedByUser) {
          this.scheduleReconnect()
        }
      })

      ws.addEventListener('error', () => {
        if (attempt !== this.connectGeneration) return
        if (!opened) rejectConnect(new Error('ws_error'))
      })
    })
  }

  scheduleReconnect() {
    if (this.closedByUser || this.revoked || this.reconnectTimer) return
    const delayMs = Math.min(1000 * 2 ** this.reconnectAttempts, 30_000)
    this.reconnectAttempts += 1
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      if (!this.closedByUser && !this.revoked) {
        void this.connect().catch(() => {
          this.scheduleReconnect()
        })
      }
    }, delayMs)
  }

  close() {
    this.closedByUser = true
    this.connectGeneration += 1
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.pendingConnectReject) {
      const reject = this.pendingConnectReject
      this.pendingConnectReject = null
      reject(new Error('connect_cancelled'))
    }
    for (const pending of this.pendingRequests.values()) {
      clearTimeout(pending.timer)
      pending.reject(new Error('tunnel_closed:client_disconnect'))
    }
    this.pendingRequests.clear()
    if (this.ws) {
      try {
        this.ws.close(1000, 'client_disconnect')
      } catch {
        // ignore
      }
      this.ws = null
    }
    this.onStatusChange('disconnected')
  }

  async handleMessage(rawData) {
    let frame
    try {
      frame = JSON.parse(String(rawData))
    } catch {
      return
    }
    if (frame.kind === 'relay_presence') {
      this.onPresence({ hosts: frame.hosts || 0, clients: frame.clients || 0 })
      return
    }
    if (frame.kind === 'control' && frame.action === 'revoke_device') {
      if (!frame.device_id || frame.device_id === this.device.deviceId) {
        this.revoked = true
        this.close()
        this.onStatusChange('revoked')
        this.onRevoked('device_revoked')
      }
      return
    }
    if (frame.kind !== 'e2ee' && frame.kind !== 'chunk') return
    if (!this.cipher) return

    let plainBytes
    try {
      plainBytes = await this.cipher.decryptFrame(frame)
    } catch {
      return
    }
    const fullBytes = this.assembler.push(frame.kind, plainBytes)
    if (!fullBytes) return

    let msg
    try {
      msg = JSON.parse(decoder.decode(fullBytes))
    } catch {
      return
    }

    if (msg.type === 'http_response' && msg.id && this.pendingRequests.has(msg.id)) {
      const pending = this.pendingRequests.get(msg.id)
      this.pendingRequests.delete(msg.id)
      clearTimeout(pending.timer)
      pending.resolve(msg)
      return
    }

    if (msg.type === 'stream_event' && msg.stream_id && this.streamListeners.has(msg.stream_id)) {
      const sub = this.streamListeners.get(msg.stream_id)
      if (typeof msg.seq === 'number' && msg.seq > sub.lastSeq) {
        sub.lastSeq = msg.seq
      }
      sub.onEvent(msg)
    }
  }

  async ensureTxSeqBudget(cipher, frameCount) {
    if (typeof this.reserveTxSeq !== 'function') return
    if (this.txSeqLimit > 0 && cipher.txSeq + frameCount <= this.txSeqLimit) return
    const reservation = await this.reserveTxSeq(cipher.txSeq)
    if (
      !reservation ||
      !Number.isSafeInteger(reservation.start) ||
      reservation.start <= cipher.txSeq
    ) {
      throw new Error('invalid_tx_seq_reservation')
    }
    const limit = Number.isSafeInteger(reservation.limit)
      ? reservation.limit
      : reservation.start + 10_000 - 1
    if (limit < reservation.start) throw new Error('invalid_tx_seq_reservation')
    cipher.txSeq = reservation.start - 1
    this.txSeqLimit = limit
  }

  sendEncrypted(obj) {
    const generation = this.connectGeneration
    const task = this.sendQueue.then(() => {
      if (this.connectGeneration !== generation) {
        throw new Error('tunnel_not_connected')
      }
      return this.sendEncryptedNow(obj)
    })
    this.sendQueue = task.catch(() => {})
    return task
  }

  async sendEncryptedNow(obj) {
    const ws = this.ws
    const cipher = this.cipher
    if (!ws || ws.readyState !== 1 || !cipher) {
      throw new Error('tunnel_not_connected')
    }
    const msgId = obj.id || crypto.randomUUID()
    const payload = encoder.encode(JSON.stringify(obj))
    const frameCount =
      payload.length <= MAX_CHUNK_PLAINTEXT_BYTES
        ? 1
        : Math.ceil(payload.length / MAX_CHUNK_PLAINTEXT_BYTES)
    await this.ensureTxSeqBudget(cipher, frameCount)
    if (this.ws !== ws || ws.readyState !== 1 || this.cipher !== cipher) {
      throw new Error('tunnel_not_connected')
    }
    const frames = await encryptPayloadChunked(cipher, msgId, payload)
    if (this.ws !== ws || ws.readyState !== 1 || this.cipher !== cipher) {
      throw new Error('tunnel_not_connected')
    }
    for (const frame of frames) {
      ws.send(JSON.stringify(frame))
    }
  }

  async request(method, pathAndQuery, jsonBody = null) {
    const id = crypto.randomUUID()
    const bodyText = jsonBody === null ? '' : JSON.stringify(jsonBody)
    const bodyBytes = encoder.encode(bodyText)
    const signedHeaders = await signDeviceRequestHeaders(
      this.device.privateKey,
      this.device.deviceId,
      method,
      pathAndQuery,
      bodyBytes,
    )
    const promise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(id)
        reject(new Error(`tunnel_request_timeout:${method}:${pathAndQuery}`))
      }, 30_000)
      this.pendingRequests.set(id, { resolve, reject, timer })
    })
    void promise.catch(() => {})
    try {
      await this.sendEncrypted({
        type: 'http_request',
        id,
        method: method.toUpperCase(),
        path: pathAndQuery,
        headers: {
          ...signedHeaders,
          ...(jsonBody !== null ? { 'content-type': 'application/json' } : {}),
        },
        body: bodyText,
      })
    } catch (err) {
      const pending = this.pendingRequests.get(id)
      if (pending) {
        clearTimeout(pending.timer)
        this.pendingRequests.delete(id)
      }
      throw err
    }
    const resp = await promise
    let parsed = null
    if (resp.body) {
      try {
        parsed = JSON.parse(resp.body)
      } catch {
        parsed = resp.body
      }
    }
    if (resp.status >= 400) {
      const err = new Error(parsed?.message || `HTTP ${resp.status}`)
      err.status = resp.status
      err.code = parsed?.code || 'remote_error'
      err.payload = parsed
      throw err
    }
    return parsed
  }

  async subscribeSessionStream(sessionId, afterSeq, onEvent) {
    const streamId = crypto.randomUUID()
    const entry = { sessionId, lastSeq: afterSeq || 0, onEvent }
    this.streamListeners.set(streamId, entry)
    if (this.ws && this.ws.readyState === 1) {
      await this.sendStreamSubscribe(streamId, entry)
    }
    return streamId
  }

  async sendStreamSubscribe(streamId, entry) {
    const pathAndQuery = `/api/v1/sessions/${entry.sessionId}/stream?after_seq=${entry.lastSeq}`
    const signedHeaders = await signDeviceRequestHeaders(
      this.device.privateKey,
      this.device.deviceId,
      'GET',
      pathAndQuery,
      new Uint8Array(0),
    )
    await this.sendEncrypted({
      type: 'stream_subscribe',
      id: streamId,
      session_id: entry.sessionId,
      after_seq: entry.lastSeq,
      headers: signedHeaders,
    })
  }

  resubscribeStreams() {
    for (const [streamId, entry] of this.streamListeners.entries()) {
      void this.sendStreamSubscribe(streamId, entry).catch(() => {})
    }
  }

  unsubscribeStream(streamId) {
    if (!this.streamListeners.has(streamId)) return
    this.streamListeners.delete(streamId)
    if (this.ws && this.ws.readyState === 1) {
      void this.sendEncrypted({ type: 'stream_unsubscribe', id: streamId }).catch(() => {})
    }
  }
}
