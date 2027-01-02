// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// BlindRelayRoom Durable Object: routes opaque SPAKE2 and AES-256-GCM frames
// between authenticated host and client peers without ever reading or storing
// user prompts, tool outputs, diffs, or approvals.

import {
  buildRegisterHostKeyPayload,
  buildRevokeSignaturePayload,
  canonicalSignatureHex,
  sha256Hex,
  verifyEd25519Signature,
} from './jwt.mjs'

const MAX_FRAME_BYTES = 960 * 1024
const ALLOWED_ENVELOPE_KINDS = new Set(['pake', 'e2ee', 'chunk', 'control'])
const ACCOUNT_STORAGE_KEY = 'account_id'
const HOST_KEY_STORAGE_KEY = 'host_public_key'
const ROOM_ID_STORAGE_KEY = 'room_id'
const REVOKE_REPLAY_STORAGE_KEY = 'revoke_replay_keys'
const MAX_REVOKE_REPLAY_KEYS = 512
const HOST_KEY_PROOF_WINDOW_MS = 5 * 60 * 1000
const REVOKE_SIGNATURE_WINDOW_MS = 5 * 60 * 1000
const SYNC_NONCE_MAX_CHARS = 64
const BASE64_SYNC_NONCE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/
const HEX_PUBLIC_KEY = /^[0-9a-f]{64}$/

function isValidSyncNonce(value) {
  if (typeof value !== 'string') return false
  if (value.length === 0 || value.length > SYNC_NONCE_MAX_CHARS) return false
  if (!BASE64_SYNC_NONCE.test(value)) return false
  try {
    return atob(value).length === 12
  } catch {
    return false
  }
}

function jsonError(status, error) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function normalizePublicKeyHex(value) {
  const key = String(value || '').trim().toLowerCase()
  return HEX_PUBLIC_KEY.test(key) ? key : ''
}

export class BlindRelayRoom {
  constructor(state, env) {
    this.state = state
    this.env = env
    this.peers = new Map()
    this.revokedDevices = new Set()
    this.revokeReplayKeys = new Set()
    this.accountId = null
    this.hostPublicKey = null
    this.roomId = ''
    this.hydrated = false
  }

  async ensureHydrated() {
    if (this.hydrated) return
    const [saved, savedReplays, accountId, hostKey, roomId] = await Promise.all([
      this.state.storage?.get('revoked_devices'),
      this.state.storage?.get(REVOKE_REPLAY_STORAGE_KEY),
      this.state.storage?.get(ACCOUNT_STORAGE_KEY),
      this.state.storage?.get(HOST_KEY_STORAGE_KEY),
      this.state.storage?.get(ROOM_ID_STORAGE_KEY),
    ])
    if (Array.isArray(saved)) {
      for (const id of saved) this.revokedDevices.add(String(id))
    }
    if (Array.isArray(savedReplays)) {
      for (const key of savedReplays.slice(-MAX_REVOKE_REPLAY_KEYS)) {
        this.revokeReplayKeys.add(String(key))
      }
    }
    if (typeof accountId === 'string' && accountId) this.accountId = accountId
    if (typeof hostKey === 'string' && HEX_PUBLIC_KEY.test(hostKey)) this.hostPublicKey = hostKey
    if (typeof roomId === 'string' && roomId) this.roomId = roomId
    this.hydrated = true
  }

  async bindAccount(sub) {
    if (!sub) return false
    if (this.accountId) return this.accountId === sub
    this.accountId = sub
    await this.state.storage?.put(ACCOUNT_STORAGE_KEY, sub)
    return true
  }

  async bindRoomId(roomId) {
    if (!roomId) return false
    if (this.roomId) return this.roomId === roomId
    this.roomId = roomId
    await this.state.storage?.put(ROOM_ID_STORAGE_KEY, roomId)
    return true
  }

  async registerHostKey(value, proof = {}) {
    const key = normalizePublicKeyHex(value)
    if (!key) return { ok: false, error: 'invalid_host_key', status: 400 }
    const tsMs = proof?.tsMs
    const signature = proof?.sig
    if (
      typeof tsMs !== 'number' ||
      !Number.isFinite(tsMs) ||
      tsMs <= 0 ||
      typeof signature !== 'string' ||
      !signature.trim()
    ) {
      return { ok: false, error: 'host_key_proof_required', status: 400 }
    }
    if (!this.roomId || proof?.roomId !== this.roomId) {
      return { ok: false, error: 'room_id_mismatch', status: 403 }
    }
    if (Math.abs(Date.now() - tsMs) > HOST_KEY_PROOF_WINDOW_MS) {
      return { ok: false, error: 'stale_host_key_proof', status: 403 }
    }
    const signedPayload = buildRegisterHostKeyPayload({
      roomId: this.roomId,
      hostPublicKeyHex: key,
      tsMs,
    })
    const valid = await verifyEd25519Signature(key, signature, signedPayload)
    if (!valid) {
      return { ok: false, error: 'invalid_host_key_proof', status: 403 }
    }
    if (this.hostPublicKey && this.hostPublicKey !== key) {
      return { ok: false, error: 'host_key_mismatch', status: 403 }
    }
    if (!this.hostPublicKey) {
      this.hostPublicKey = key
      await this.state.storage?.put(HOST_KEY_STORAGE_KEY, key)
    }
    return { ok: true, key }
  }

  async fetch(request) {
    await this.ensureHydrated()
    const url = new URL(request.url)
    const pathRoomId = url.pathname.startsWith('/v1/rooms/')
      ? url.pathname.slice('/v1/rooms/'.length).trim()
      : ''

    const sub = (request.headers.get('x-fcode-relay-sub') || '').trim()
    if (!sub) {
      return jsonError(403, 'relay_auth_required')
    }

    if (url.pathname.startsWith('/v1/rooms/')) {
      if (!pathRoomId) return jsonError(400, 'invalid_room_id')
      if (!(await this.bindRoomId(pathRoomId))) {
        return jsonError(403, 'room_id_mismatch')
      }
    }

    // Blind encrypted manifest sync route (optional client-encrypted blob only).
    if (url.pathname.startsWith('/internal/sync/')) {
      if (!(await this.bindAccount(sub))) {
        return jsonError(403, 'room_access_denied')
      }
      if (request.method === 'GET') {
        const blob = await this.state.storage.get('encrypted_manifest')
        if (!blob) {
          return new Response(JSON.stringify({ found: false }), {
            status: 404,
            headers: { 'content-type': 'application/json' },
          })
        }
        return new Response(JSON.stringify(blob), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (request.method === 'PUT') {
        const body = await request.json()
        if (
          !body ||
          !isValidSyncNonce(body.nonce) ||
          typeof body.ciphertext !== 'string'
        ) {
          return new Response(JSON.stringify({ error: 'invalid_encrypted_blob' }), {
            status: 400,
            headers: { 'content-type': 'application/json' },
          })
        }
        if (body.ciphertext.length > 96 * 1024) {
          return new Response(JSON.stringify({ error: 'blob_too_large' }), {
            status: 413,
            headers: { 'content-type': 'application/json' },
          })
        }
        await this.state.storage.put('encrypted_manifest', {
          v: 1,
          nonce: body.nonce,
          ciphertext: body.ciphertext,
          updated_at_ms: Date.now(),
        })
        return new Response(JSON.stringify({ stored: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response('Method Not Allowed', { status: 405 })
    }

    const upgrade = request.headers.get('upgrade')
    if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
      return new Response(JSON.stringify({ error: 'websocket_required' }), {
        status: 426,
        headers: { 'content-type': 'application/json' },
      })
    }

    const credentialKind = (request.headers.get('x-fcode-relay-credential-kind') || 'ws').trim()
    const role = credentialKind === 'session' ? 'host' : 'client'
    const requestedRole = (
      request.headers.get('x-fcode-relay-role') ||
      url.searchParams.get('role') ||
      ''
    ).trim()
    if (requestedRole && requestedRole !== 'host' && requestedRole !== 'client') {
      return jsonError(400, 'invalid_role')
    }
    if (requestedRole && requestedRole !== role) {
      return jsonError(403, 'role_not_permitted')
    }

    const deviceId = (
      request.headers.get('x-fcode-relay-device-id') ||
      url.searchParams.get('device_id') ||
      ''
    ).trim()

    if (!(await this.bindAccount(sub))) {
      return jsonError(403, 'room_access_denied')
    }

    if (role === 'client' && !deviceId) {
      return jsonError(400, 'device_id_required')
    }

    if (role === 'client' && this.revokedDevices.has(deviceId)) {
      return jsonError(403, 'device_revoked')
    }

    if (role === 'host') {
      const unsignedHostKey =
        url.searchParams.get('host_public_key') || request.headers.get('x-fcode-relay-host-key')
      if (unsignedHostKey) {
        return jsonError(400, 'signed_host_key_registration_required')
      }
    }

    const pair = new WebSocketPair()
    const clientSocket = pair[0]
    const serverSocket = pair[1]
    this.attachSocket(serverSocket, { role, deviceId, sub })

    const headers = {}
    const proto = request.headers.get('sec-websocket-protocol')
    if (proto) {
      const firstProto = proto.split(',')[0].trim()
      if (firstProto) headers['sec-websocket-protocol'] = firstProto
    }
    return new Response(null, { status: 101, webSocket: clientSocket, headers })
  }

  attachSocket(ws, meta) {
    ws.accept()
    const peerId = `${meta.role}:${meta.deviceId || 'anon'}:${crypto.randomUUID()}`
    const peerMeta = { ws, ...meta, closed: false }
    this.peers.set(peerId, peerMeta)

    // Notify connected peer about current presence (count only, zero plaintext).
    this.broadcastPresence()

    let messageChain = Promise.resolve()
    ws.addEventListener('message', (event) => {
      const data = event.data
      messageChain = messageChain
        .then(() => this.handleMessage(peerId, data, peerMeta))
        .catch(() => {})
    })
    const markClosed = () => {
      peerMeta.closed = true
      this.peers.delete(peerId)
      this.broadcastPresence()
    }
    ws.addEventListener('close', markClosed)
    ws.addEventListener('error', markClosed)
  }

  broadcastPresence() {
    let hosts = 0
    let clients = 0
    for (const peer of this.peers.values()) {
      if (peer.role === 'host') hosts += 1
      else clients += 1
    }
    const notice = JSON.stringify({
      v: 1,
      kind: 'relay_presence',
      hosts,
      clients,
    })
    for (const peer of this.peers.values()) {
      try {
        peer.ws.send(notice)
      } catch {
        // Ignore closed peer during broadcast.
      }
    }
  }

  async handleMessage(senderId, rawData, fallbackMeta = null) {
    const sender = this.peers.get(senderId) || fallbackMeta
    if (!sender || sender.policyViolated) return

    if (typeof rawData !== 'string') {
      sender.policyViolated = true
      sender.ws.close(1003, 'json_envelope_required')
      this.peers.delete(senderId)
      return
    }
    if (rawData.length > MAX_FRAME_BYTES) {
      sender.policyViolated = true
      sender.ws.close(1009, 'frame_too_large')
      this.peers.delete(senderId)
      return
    }

    let envelope
    try {
      envelope = JSON.parse(rawData)
    } catch {
      sender.policyViolated = true
      sender.ws.close(1007, 'invalid_json')
      this.peers.delete(senderId)
      return
    }

    if (!envelope || envelope.v !== 1 || !ALLOWED_ENVELOPE_KINDS.has(envelope.kind)) {
      sender.policyViolated = true
      sender.ws.close(1008, 'invalid_envelope')
      this.peers.delete(senderId)
      return
    }

    if (envelope.kind === 'control' && envelope.action === 'register_host_key') {
      if (sender.role !== 'host') {
        sender.policyViolated = true
        sender.ws.close(4003, 'host_only_control')
        this.peers.delete(senderId)
        return
      }
      const registered = await this.registerHostKey(envelope.public_key_hex, {
        tsMs: envelope.ts_ms,
        sig: envelope.sig,
        roomId: envelope.room_id,
      })
      if (!registered.ok) {
        sender.policyViolated = true
        sender.ws.close(4003, registered.error)
        this.peers.delete(senderId)
      }
      return
    }

    // Immediate revocation control frame from the daemon host: closes every
    // active WebSocket for that device_id and prevents future joins.
    if (envelope.kind === 'control' && envelope.action === 'revoke_device') {
      if (sender.role !== 'host') {
        sender.policyViolated = true
        sender.ws.close(4003, 'host_only_control')
        this.peers.delete(senderId)
        return
      }
      const targetDevice = String(envelope.device_id || '').trim()
      const tsMs = envelope.ts_ms
      const signature = envelope.sig
      if (
        !targetDevice ||
        typeof signature !== 'string' ||
        !signature ||
        typeof tsMs !== 'number' ||
        !Number.isFinite(tsMs) ||
        tsMs <= 0
      ) {
        return
      }
      if (envelope.room_id !== this.roomId) {
        return
      }
      if (!this.hostPublicKey) {
        return
      }
      if (Math.abs(Date.now() - tsMs) > REVOKE_SIGNATURE_WINDOW_MS) {
        return
      }
      const signedPayload = buildRevokeSignaturePayload({
        roomId: this.roomId,
        deviceId: targetDevice,
        tsMs,
      })
      const valid = await verifyEd25519Signature(this.hostPublicKey, signature, signedPayload)
      if (!valid) {
        return
      }
      const canonicalSig = canonicalSignatureHex(signature)
      if (!canonicalSig) return
      const replayKey = await sha256Hex(
        `fcode-relay-revoke-replay-v1|${targetDevice}|${tsMs}|${canonicalSig}`,
      )
      if (this.revokeReplayKeys.has(replayKey)) {
        return
      }
      this.revokeReplayKeys.add(replayKey)
      while (this.revokeReplayKeys.size > MAX_REVOKE_REPLAY_KEYS) {
        const oldest = this.revokeReplayKeys.values().next().value
        this.revokeReplayKeys.delete(oldest)
      }
      this.revokedDevices.add(targetDevice)
      await Promise.all([
        this.state.storage?.put('revoked_devices', Array.from(this.revokedDevices)),
        this.state.storage?.put(REVOKE_REPLAY_STORAGE_KEY, Array.from(this.revokeReplayKeys)),
      ])
      for (const [id, peer] of Array.from(this.peers.entries())) {
        if (peer.role === 'client' && (peer.deviceId === targetDevice || !peer.deviceId)) {
          try {
            peer.ws.send(rawData)
          } catch {
            // Ignore write errors before force-closing.
          }
          try {
            peer.policyViolated = true
            peer.ws.close(4003, 'device_revoked')
          } catch {
            // Ignore already-closed sockets.
          }
          this.peers.delete(id)
        }
      }
      return
    }

    if (
      sender.role === 'client' &&
      typeof envelope.device_id === 'string' &&
      envelope.device_id !== sender.deviceId
    ) {
      sender.policyViolated = true
      sender.ws.close(4003, 'device_id_mismatch')
      this.peers.delete(senderId)
      return
    }

    // Enforce encrypted/SPAKE2 shapes so plaintext prompts can never transit.
    if (envelope.kind === 'e2ee' || envelope.kind === 'chunk') {
      if (
        typeof envelope.device_id !== 'string' ||
        typeof envelope.seq !== 'number' ||
        typeof envelope.nonce !== 'string' ||
        typeof envelope.ciphertext !== 'string' ||
        typeof envelope.tag !== 'string'
      ) {
        sender.policyViolated = true
        sender.ws.close(1008, 'plaintext_rejected')
        this.peers.delete(senderId)
        return
      }
    }

    // Route strictly between host <-> client(s) without storing any payload.
    for (const [id, peer] of this.peers.entries()) {
      if (id === senderId) continue
      if (peer.role === sender.role) continue
      if (sender.role === 'host' && envelope.device_id && peer.deviceId !== envelope.device_id) {
        continue
      }
      try {
        peer.ws.send(rawData)
      } catch {
        // Ignore dead socket; close listener cleans up.
      }
    }
  }
}
