// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// BlindRelayRoom Durable Object: routes opaque SPAKE2 and AES-256-GCM frames
// between authenticated host and client peers without ever reading or storing
// user prompts, tool outputs, diffs, or approvals.

const MAX_FRAME_BYTES = 960 * 1024
const ALLOWED_ENVELOPE_KINDS = new Set(['pake', 'e2ee', 'chunk', 'control'])

export class BlindRelayRoom {
  constructor(state, env) {
    this.state = state
    this.env = env
    this.peers = new Map()
    this.revokedDevices = new Set()
    this.hydrated = false
  }

  async ensureHydrated() {
    if (this.hydrated) return
    const saved = await this.state.storage?.get('revoked_devices')
    if (Array.isArray(saved)) {
      for (const id of saved) this.revokedDevices.add(String(id))
    }
    this.hydrated = true
  }

  async fetch(request) {
    await this.ensureHydrated()
    const url = new URL(request.url)

    // Blind encrypted manifest sync route (optional client-encrypted blob only).
    if (url.pathname.startsWith('/internal/sync/')) {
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
        if (!body || typeof body.nonce !== 'string' || typeof body.ciphertext !== 'string') {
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

    const role = request.headers.get('x-fcode-relay-role') || url.searchParams.get('role') || 'client'
    const deviceId =
      request.headers.get('x-fcode-relay-device-id') || url.searchParams.get('device_id') || ''
    const subHash = request.headers.get('x-fcode-relay-sub') || ''

    if (role !== 'host' && role !== 'client') {
      return new Response(JSON.stringify({ error: 'invalid_role' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      })
    }

    if (role === 'client' && deviceId && this.revokedDevices.has(deviceId)) {
      return new Response(JSON.stringify({ error: 'device_revoked' }), {
        status: 403,
        headers: { 'content-type': 'application/json' },
      })
    }

    const pair = new WebSocketPair()
    const clientSocket = pair[0]
    const serverSocket = pair[1]
    this.attachSocket(serverSocket, { role, deviceId, subHash })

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
    this.peers.set(peerId, { ws, ...meta })

    // Notify connected peer about current presence (count only, zero plaintext).
    this.broadcastPresence()

    ws.addEventListener('message', (event) => {
      void this.handleMessage(peerId, event.data)
    })
    ws.addEventListener('close', () => {
      this.peers.delete(peerId)
      this.broadcastPresence()
    })
    ws.addEventListener('error', () => {
      this.peers.delete(peerId)
      this.broadcastPresence()
    })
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

  async handleMessage(senderId, rawData) {
    const sender = this.peers.get(senderId)
    if (!sender) return

    if (typeof rawData !== 'string') {
      sender.ws.close(1003, 'json_envelope_required')
      this.peers.delete(senderId)
      return
    }
    if (rawData.length > MAX_FRAME_BYTES) {
      sender.ws.close(1009, 'frame_too_large')
      this.peers.delete(senderId)
      return
    }

    let envelope
    try {
      envelope = JSON.parse(rawData)
    } catch {
      sender.ws.close(1007, 'invalid_json')
      this.peers.delete(senderId)
      return
    }

    if (!envelope || envelope.v !== 1 || !ALLOWED_ENVELOPE_KINDS.has(envelope.kind)) {
      sender.ws.close(1008, 'invalid_envelope')
      this.peers.delete(senderId)
      return
    }

    // Immediate revocation control frame from the daemon host: closes every
    // active WebSocket for that device_id and prevents future joins.
    if (envelope.kind === 'control' && envelope.action === 'revoke_device') {
      if (sender.role !== 'host') {
        sender.ws.close(4003, 'host_only_control')
        this.peers.delete(senderId)
        return
      }
      const targetDevice = String(envelope.device_id || '').trim()
      if (!targetDevice || !envelope.sig || typeof envelope.ts_ms !== 'number') {
        return
      }
      this.revokedDevices.add(targetDevice)
      await this.state.storage?.put('revoked_devices', Array.from(this.revokedDevices))
      for (const [id, peer] of Array.from(this.peers.entries())) {
        if (peer.role === 'client' && (peer.deviceId === targetDevice || !peer.deviceId)) {
          try {
            peer.ws.send(rawData)
          } catch {
            // Ignore write errors before force-closing.
          }
          try {
            peer.ws.close(4003, 'device_revoked')
          } catch {
            // Ignore already-closed sockets.
          }
          this.peers.delete(id)
        }
      }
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
        sender.ws.close(1008, 'plaintext_rejected')
        this.peers.delete(senderId)
        return
      }
    }

    // Route strictly between host <-> client(s) without storing any payload.
    for (const [id, peer] of this.peers.entries()) {
      if (id === senderId) continue
      if (peer.role === sender.role) continue
      if (
        sender.role === 'host' &&
        envelope.device_id &&
        peer.deviceId &&
        peer.deviceId !== envelope.device_id
      ) {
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
