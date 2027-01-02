// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import test from 'node:test'
import { handleRequest } from '../src/index.mjs'
import {
  buildRegisterHostKeyPayload,
  buildRevokeSignaturePayload,
  signJwt,
} from '../src/jwt.mjs'
import { BlindRelayRoom } from '../src/relay-room.mjs'

const TEST_ENV_BASE = {
  JWT_SIGNING_KEY: 'super-secret-test-signing-key-32-bytes-min',
  ALLOWED_ORIGINS: 'https://ftooling.dev',
  AUTH_BASE_URL: 'https://auth.ftooling.dev',
  RELAY_BASE_URL: 'wss://relay.ftooling.dev',
  GOOGLE_CLIENT_ID: 'google-client-id',
  GOOGLE_CLIENT_SECRET: 'google-client-secret',
  GITHUB_CLIENT_ID: 'github-client-id',
  GITHUB_CLIENT_SECRET: 'github-client-secret',
  OIDC_CLIENT_ID: 'oidc-client-id',
  OIDC_CLIENT_SECRET: 'oidc-client-secret',
  OIDC_DISPLAY_NAME: 'Fast OIDC',
  OIDC_AUTHORIZE_URL: 'https://oidc.example.test/authorize',
  OIDC_TOKEN_URL: 'https://oidc.example.test/token',
  OIDC_USERINFO_URL: 'https://oidc.example.test/userinfo',
}

class MemoryStorage {
  constructor() {
    this.map = new Map()
  }
  async get(key) {
    return this.map.get(key)
  }
  async put(key, value) {
    this.map.set(key, value)
  }
}

function makeRoomNamespace() {
  const rooms = new Map()
  return {
    idFromName(name) {
      return name
    },
    get(id) {
      if (!rooms.has(id)) {
        rooms.set(id, new BlindRelayRoom({ storage: new MemoryStorage() }, {}))
      }
      return rooms.get(id)
    },
  }
}

class MockSocket {
  constructor() {
    this.peer = null
    this.listeners = new Map()
    this.sent = []
    this.closed = null
    this.accepted = false
  }
  accept() {
    this.accepted = true
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, [])
    this.listeners.get(type).push(fn)
  }
  emit(type, event) {
    for (const fn of this.listeners.get(type) || []) fn(event)
  }
  send(data) {
    if (this.closed) throw new Error('socket closed')
    this.sent.push(data)
    if (this.peer && !this.peer.closed) {
      this.peer.emit('message', { data })
    }
  }
  close(code = 1000, reason = '') {
    if (this.closed) return
    this.closed = { code, reason }
    this.emit('close', { code, reason })
    if (this.peer && !this.peer.closed) {
      this.peer.closed = { code, reason }
      this.peer.emit('close', { code, reason })
    }
  }
}

function withMockWebSocketPair(fn) {
  const prevPair = globalThis.WebSocketPair
  const prevResponse = globalThis.Response
  globalThis.WebSocketPair = function WebSocketPair() {
    const a = new MockSocket()
    const b = new MockSocket()
    a.peer = b
    b.peer = a
    return [a, b]
  }
  // Node's native Response rejects status 101; shim status 101 for DO unit tests.
  globalThis.Response = class ShimResponse extends prevResponse {
    constructor(body, init) {
      if (init && init.status === 101) {
        super(null, { status: 200, headers: init.headers })
        this._status101 = 101
        this.webSocket = init.webSocket
      } else {
        super(body, init)
      }
    }
    get status() {
      return this._status101 ?? super.status
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.WebSocketPair = prevPair
      globalThis.Response = prevResponse
    })
}

test('healthz and provider discovery list Google, GitHub, and fast OIDC', async () => {
  const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
  const res = await handleRequest(new Request('https://auth.ftooling.dev/auth/providers'), env)
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(
    body.providers.map((p) => p.id),
    ['google', 'github', 'oidc'],
  )
})

test('PKCE OAuth web flow issues HttpOnly Secure SameSite=Lax cookie and ws-token', async () => {
  const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }

  // Reject unsafe redirect targets.
  const badRedirect = await handleRequest(
    new Request('https://auth.ftooling.dev/auth/login/google?redirect_to=https://evil.example/'),
    env,
  )
  assert.equal(badRedirect.status, 400)

  const loginRes = await handleRequest(
    new Request(
      'https://auth.ftooling.dev/auth/login/google?redirect_to=https://ftooling.dev/remote/',
    ),
    env,
  )
  assert.equal(loginRes.status, 302)
  const authorizeLoc = new URL(loginRes.headers.get('location'))
  assert.equal(authorizeLoc.searchParams.get('code_challenge_method'), 'S256')
  const state = authorizeLoc.searchParams.get('state')
  const stateCookie = loginRes.headers.get('set-cookie').split(';')[0]

  const mockFetch = async (url) => {
    if (String(url).includes('oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'google-access-tok' }), { status: 200 })
    }
    if (String(url).includes('userinfo')) {
      return new Response(JSON.stringify({ sub: 'g-123', email: 'Furkan@Example.COM' }), {
        status: 200,
      })
    }
    throw new Error(`unexpected fetch ${url}`)
  }

  const cbRes = await handleRequest(
    new Request(`https://auth.ftooling.dev/auth/callback/google?code=auth-code-1&state=${state}`, {
      headers: { cookie: stateCookie },
    }),
    env,
    { fetchImpl: mockFetch },
  )
  assert.equal(cbRes.status, 302)
  assert.equal(cbRes.headers.get('location'), 'https://ftooling.dev/remote/')
  const setCookieHeader = cbRes.headers.get('set-cookie')
  assert.match(setCookieHeader, /ft_remote_session=/)
  assert.match(setCookieHeader, /HttpOnly/)
  assert.match(setCookieHeader, /Secure/)
  assert.match(setCookieHeader, /SameSite=Lax/)

  const sessionCookie = setCookieHeader
    .split(',')
    .map((part) => part.trim())
    .find((part) => part.startsWith('ft_remote_session='))
    .split(';')[0]

  const meRes = await handleRequest(
    new Request('https://auth.ftooling.dev/auth/me', {
      headers: { cookie: sessionCookie, origin: 'https://ftooling.dev' },
    }),
    env,
  )
  assert.equal(meRes.status, 200)
  const me = await meRes.json()
  assert.equal(me.authenticated, true)
  assert.equal(me.provider, 'google')
  assert.equal(me.sub.length, 64)
  assert.equal(me.email_hash.length, 64)

  const wsTokRes = await handleRequest(
    new Request('https://auth.ftooling.dev/auth/ws-token', {
      method: 'POST',
      headers: { cookie: sessionCookie, origin: 'https://ftooling.dev' },
    }),
    env,
  )
  assert.equal(wsTokRes.status, 200)
  const wsTok = await wsTokRes.json()
  assert.ok(wsTok.token)
  assert.equal(wsTok.relay_url, 'wss://relay.ftooling.dev')
})

test('ws-token endpoint requires a session credential and rejects ws-kind tokens', async () => {
  const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
  const wsKindToken = await mintRelayToken(env, '9'.repeat(64), 'ws')
  const rejected = await handleRequest(
    new Request('https://auth.ftooling.dev/auth/ws-token', {
      method: 'POST',
      headers: { authorization: `Bearer ${wsKindToken}`, origin: 'https://ftooling.dev' },
    }),
    env,
  )
  assert.equal(rejected.status, 403)
  assert.equal((await rejected.json()).error, 'session_credential_required')

  const sessionToken = await mintRelayToken(env, '9'.repeat(64), 'session')
  const minted = await handleRequest(
    new Request('https://auth.ftooling.dev/auth/ws-token', {
      method: 'POST',
      headers: { authorization: `Bearer ${sessionToken}`, origin: 'https://ftooling.dev' },
    }),
    env,
  )
  assert.equal(minted.status, 200)
  assert.ok((await minted.json()).token)
})

test('CLI loopback PKCE callback delivers stateless session token without storing secrets', async () => {
  const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
  const loginRes = await handleRequest(
    new Request(
      'https://auth.ftooling.dev/auth/login/github?redirect_to=http://127.0.0.1:43210/callback',
    ),
    env,
  )
  assert.equal(loginRes.status, 302)
  const state = new URL(loginRes.headers.get('location')).searchParams.get('state')
  const stateCookie = loginRes.headers.get('set-cookie').split(';')[0]

  const mockFetch = async (url) => {
    if (String(url).includes('access_token')) {
      return new Response(JSON.stringify({ access_token: 'gh-tok' }), { status: 200 })
    }
    if (String(url).endsWith('/user')) {
      return new Response(JSON.stringify({ id: 991122 }), { status: 200 })
    }
    if (String(url).endsWith('/user/emails')) {
      return new Response(
        JSON.stringify([{ email: 'owner@ftooling.dev', primary: true, verified: true }]),
        { status: 200 },
      )
    }
    throw new Error(`unexpected fetch ${url}`)
  }

  const cbRes = await handleRequest(
    new Request(`https://auth.ftooling.dev/auth/callback/github?code=gh-code&state=${state}`, {
      headers: { cookie: stateCookie },
    }),
    env,
    { fetchImpl: mockFetch },
  )
  assert.equal(cbRes.status, 302)
  const redirect = new URL(cbRes.headers.get('location'))
  assert.equal(redirect.origin, 'http://127.0.0.1:43210')
  assert.equal(redirect.searchParams.get('provider'), 'github')
  assert.ok(redirect.searchParams.get('token'))
  assert.equal(redirect.searchParams.get('sub_hash').length, 64)
})

function waitForTimers(ms = 10) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function mintRelayToken(env, sub, kind) {
  return signJwt(
    {
      sub,
      provider: 'google',
      email_hash: '',
      kind,
    },
    env.JWT_SIGNING_KEY,
    300,
  )
}

async function makeHostSigningKey() {
  const keyPair = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])
  const publicKeyBytes = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey))
  const publicKeyHex = Array.from(publicKeyBytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return {
    publicKeyHex,
    async sign(messageBytes) {
      const sig = new Uint8Array(await crypto.subtle.sign('Ed25519', keyPair.privateKey, messageBytes))
      return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
    },
  }
}

test('BlindRelayRoom routes E2EE frames, rejects plaintext, and verifies revoke signatures', async () => {
  await withMockWebSocketPair(async () => {
    const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
    const account = 'a'.repeat(64)
    const hostSessionToken = await mintRelayToken(env, account, 'session')
    const clientWsToken = await mintRelayToken(env, account, 'ws')
    const hostKey = await makeHostSigningKey()

    const roomId = 'a'.repeat(64)
    const hostRes = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?token=${hostSessionToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(hostRes.status, 101)
    const hostWs = hostRes.webSocket
    const hostRegTs = Date.now()
    const hostRegSig = await hostKey.sign(
      buildRegisterHostKeyPayload({
        roomId,
        hostPublicKeyHex: hostKey.publicKeyHex,
        tsMs: hostRegTs,
      }),
    )
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'register_host_key',
        room_id: roomId,
        public_key_hex: hostKey.publicKeyHex,
        ts_ms: hostRegTs,
        sig: hostRegSig,
      }),
    )
    await waitForTimers()
    assert.equal(hostWs.closed, null)

    const clientRes = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-1&token=${clientWsToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(clientRes.status, 101)
    const clientWs = clientRes.webSocket

    const encrypted = JSON.stringify({
      v: 1,
      kind: 'e2ee',
      device_id: 'dev-1',
      seq: 1,
      nonce: 'AgAAAAAAAAAAAAAB',
      ciphertext: 'Y2lwaGVydGV4dA==',
      tag: 'dGFnMTZieXRlc2hlcmU=',
    })
    clientWs.send(encrypted)
    await waitForTimers()
    assert.ok(hostWs.peer.sent.some((msg) => msg === encrypted))

    // Unencrypted prompt payload is rejected by the relay room.
    const badClientRes = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-bad&token=${clientWsToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    const badWs = badClientRes.webSocket
    badWs.send(JSON.stringify({ v: 1, kind: 'e2ee', prompt: 'plaintext leak attempt' }))
    await waitForTimers()
    assert.equal(badWs.closed?.code, 1008)

    // A bare sig field with invalid signature must not revoke the device.
    const badTs = Date.now()
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'revoke_device',
        device_id: 'dev-1',
        room_id: roomId,
        ts_ms: badTs,
        sig: 'signed-hmac-tag',
      }),
    )
    await waitForTimers()
    assert.equal(clientWs.closed, null)
    assert.equal(badWs.closed?.code, 1008)

    // Signature over a different device also fails verification.
    const wrongDeviceTs = Date.now()
    const wrongDeviceSig = await hostKey.sign(
      buildRevokeSignaturePayload({
        roomId,
        deviceId: 'dev-other',
        tsMs: wrongDeviceTs,
      }),
    )
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'revoke_device',
        device_id: 'dev-1',
        room_id: roomId,
        ts_ms: wrongDeviceTs,
        sig: wrongDeviceSig,
      }),
    )
    await waitForTimers()
    assert.equal(clientWs.closed, null)

    // Host sends a correctly signed revocation control frame -> client closes (4003).
    const tsMs = Date.now()
    const sig = await hostKey.sign(
      buildRevokeSignaturePayload({
        roomId,
        deviceId: 'dev-1',
        tsMs,
      }),
    )
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'revoke_device',
        device_id: 'dev-1',
        room_id: roomId,
        ts_ms: tsMs,
        sig,
      }),
    )
    await waitForTimers()
    assert.equal(clientWs.closed?.code, 4003)
    assert.equal(clientWs.closed?.reason, 'device_revoked')

    // Reconnecting as the revoked device fails closed with 403.
    const blocked = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-1&token=${clientWsToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(blocked.status, 403)
  })
})

test('relay requires client device_id, blocks revocation bypass, and isolates device routing', async () => {
  await withMockWebSocketPair(async () => {
    const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
    const account = '5'.repeat(64)
    const roomId = '6'.repeat(64)
    const hostToken = await mintRelayToken(env, account, 'session')
    const clientToken = await mintRelayToken(env, account, 'ws')
    const hostKey = await makeHostSigningKey()

    const hostRes = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?token=${hostToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(hostRes.status, 101)
    const hostWs = hostRes.webSocket
    const regTs = Date.now()
    const regSig = await hostKey.sign(
      buildRegisterHostKeyPayload({
        roomId,
        hostPublicKeyHex: hostKey.publicKeyHex,
        tsMs: regTs,
      }),
    )
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'register_host_key',
        room_id: roomId,
        public_key_hex: hostKey.publicKeyHex,
        ts_ms: regTs,
        sig: regSig,
      }),
    )
    await waitForTimers()

    const missing = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&token=${clientToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(missing.status, 400)
    assert.equal((await missing.json()).error, 'device_id_required')

    const dev1Res = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-1&token=${clientToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(dev1Res.status, 101)
    const dev1Ws = dev1Res.webSocket

    const dev2Res = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-2&token=${clientToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(dev2Res.status, 101)
    const dev2Ws = dev2Res.webSocket

    const hostFrame = JSON.stringify({
      v: 1,
      kind: 'e2ee',
      device_id: 'dev-1',
      seq: 1,
      nonce: 'AgAAAAAAAAAAAAAB',
      ciphertext: 'Y2lwaGVydGV4dA==',
      tag: 'dGFnMTZieXRlc2hlcmU=',
    })
    hostWs.send(hostFrame)
    await waitForTimers()
    assert.ok(dev1Ws.peer.sent.some((msg) => msg === hostFrame))
    assert.equal(dev2Ws.peer.sent.some((msg) => msg === hostFrame), false)

    // A client cannot claim another device identity in its own frames.
    dev2Ws.send(
      JSON.stringify({
        v: 1,
        kind: 'e2ee',
        device_id: 'dev-1',
        seq: 1,
        nonce: 'AgAAAAAAAAAAAAAB',
        ciphertext: 'Y2lwaGVydGV4dA==',
        tag: 'dGFnMTZieXRlc2hlcmU=',
      }),
    )
    await waitForTimers()
    assert.equal(dev2Ws.closed?.code, 4003)
    assert.equal(dev2Ws.closed?.reason, 'device_id_mismatch')

    // Revoke dev-1 and verify omission and identity changes cannot bypass access.
    const revTs = Date.now()
    const revSig = await hostKey.sign(
      buildRevokeSignaturePayload({ roomId, deviceId: 'dev-1', tsMs: revTs }),
    )
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'revoke_device',
        device_id: 'dev-1',
        room_id: roomId,
        ts_ms: revTs,
        sig: revSig,
      }),
    )
    await waitForTimers()
    assert.equal(dev1Ws.closed?.code, 4003)

    const omitted = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&token=${clientToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(omitted.status, 400)
    const revoked = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-1&token=${clientToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(revoked.status, 403)
    assert.equal((await revoked.json()).error, 'device_revoked')

    const aliasRes = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-alias&token=${clientToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(aliasRes.status, 101)
    const aliasWs = aliasRes.webSocket
    hostWs.send(hostFrame)
    await waitForTimers()
    assert.equal(aliasWs.peer.sent.some((msg) => msg === hostFrame), false)
  })
})

test('relay serializes register_host_key and revoke_device control frames', async () => {
  await withMockWebSocketPair(async () => {
    const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
    const account = '7'.repeat(64)
    const roomId = '8'.repeat(64)
    const hostToken = await mintRelayToken(env, account, 'session')
    const clientToken = await mintRelayToken(env, account, 'ws')
    const hostKey = await makeHostSigningKey()

    const hostRes = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?token=${hostToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(hostRes.status, 101)
    const hostWs = hostRes.webSocket

    const clientRes = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-seq&token=${clientToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(clientRes.status, 101)
    const clientWs = clientRes.webSocket

    const regTs = Date.now()
    const regSig = await hostKey.sign(
      buildRegisterHostKeyPayload({
        roomId,
        hostPublicKeyHex: hostKey.publicKeyHex,
        tsMs: regTs,
      }),
    )
    const revTs = Date.now()
    const revSig = await hostKey.sign(
      buildRevokeSignaturePayload({ roomId, deviceId: 'dev-seq', tsMs: revTs }),
    )
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'register_host_key',
        room_id: roomId,
        public_key_hex: hostKey.publicKeyHex,
        ts_ms: regTs,
        sig: regSig,
      }),
    )
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'revoke_device',
        device_id: 'dev-seq',
        room_id: roomId,
        ts_ms: revTs,
        sig: revSig,
      }),
    )
    await waitForTimers(50)
    assert.equal(clientWs.closed?.code, 4003)
    assert.equal(clientWs.closed?.reason, 'device_revoked')
  })
})

test('relay derives roles from credentials and rejects host role spoofing', async () => {
  await withMockWebSocketPair(async () => {
    const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
    const account = 'b'.repeat(64)
    const wsToken = await mintRelayToken(env, account, 'ws')
    const roomId = 'b'.repeat(64)

    // A ws token cannot claim the host role through the query string.
    const querySpoof = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?role=host&token=${wsToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(querySpoof.status, 403)
    assert.equal((await querySpoof.json()).error, 'role_not_permitted')

    // The worker strips client-supplied role headers before forwarding to the DO.
    const headerSpoof = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-spoof&token=${wsToken}`,
        {
          headers: {
            upgrade: 'websocket',
            'x-fcode-relay-role': 'host',
          },
        },
      ),
      env,
    )
    assert.equal(headerSpoof.status, 101)
    const spoofWs = headerSpoof.webSocket
    spoofWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'revoke_device',
        device_id: 'dev-victim',
        room_id: roomId,
        ts_ms: Date.now(),
        sig: 'forged',
      }),
    )
    await waitForTimers()
    assert.equal(spoofWs.closed?.code, 4003)
    assert.equal(spoofWs.closed?.reason, 'host_only_control')
  })
})

test('relay binds each room to one account and rejects cross-account joins', async () => {
  await withMockWebSocketPair(async () => {
    const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
    const owner = 'c'.repeat(64)
    const intruder = 'd'.repeat(64)
    const ownerHostToken = await mintRelayToken(env, owner, 'session')
    const ownerWsToken = await mintRelayToken(env, owner, 'ws')
    const intruderHostToken = await mintRelayToken(env, intruder, 'session')
    const intruderWsToken = await mintRelayToken(env, intruder, 'ws')
    const roomId = 'c'.repeat(64)

    const hostRes = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?token=${ownerHostToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(hostRes.status, 101)

    const clientRes = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-owner&token=${ownerWsToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(clientRes.status, 101)

    const intruderClient = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-intruder&token=${intruderWsToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(intruderClient.status, 403)
    assert.equal((await intruderClient.json()).error, 'room_access_denied')

    const intruderHost = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?token=${intruderHostToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(intruderHost.status, 403)
    assert.equal((await intruderHost.json()).error, 'room_access_denied')
  })
})

test('blind sync stores only opaque encrypted blob', async () => {
  const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
  const loginRes = await handleRequest(
    new Request(
      'https://auth.ftooling.dev/auth/login/google?redirect_to=https://ftooling.dev/remote/',
    ),
    env,
  )
  const state = new URL(loginRes.headers.get('location')).searchParams.get('state')
  const stateCookie = loginRes.headers.get('set-cookie').split(';')[0]
  const cbRes = await handleRequest(
    new Request(`https://auth.ftooling.dev/auth/callback/google?code=c&state=${state}`, {
      headers: { cookie: stateCookie },
    }),
    env,
    {
      fetchImpl: async (u) =>
        String(u).includes('token')
          ? new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 })
          : new Response(JSON.stringify({ sub: 'u1', email: 'u@ftooling.dev' }), { status: 200 }),
    },
  )
  const sessionCookie = cbRes.headers
    .get('set-cookie')
    .split(',')
    .map((s) => s.trim())
    .find((s) => s.startsWith('ft_remote_session='))
    .split(';')[0]

  const key = 'b'.repeat(64)
  const putRes = await handleRequest(
    new Request(`https://relay.ftooling.dev/v1/sync/${key}`, {
      method: 'PUT',
      headers: { cookie: sessionCookie, 'content-type': 'application/json' },
      body: JSON.stringify({ nonce: 'MDEyMzQ1Njc4OWFi', ciphertext: 'ZW5jcnlwdGVkLW1hbmlmZXN0' }),
    }),
    env,
  )
  assert.equal(putRes.status, 200)

  const getRes = await handleRequest(
    new Request(`https://relay.ftooling.dev/v1/sync/${key}`, {
      headers: { cookie: sessionCookie },
    }),
    env,
  )
  assert.equal(getRes.status, 200)
  const blob = await getRes.json()
  assert.equal(blob.nonce, 'MDEyMzQ1Njc4OWFi')
  assert.equal(blob.ciphertext, 'ZW5jcnlwdGVkLW1hbmlmZXN0')
})

test('relay rejects unsigned, stale, or invalid host key registration proofs', async () => {
  await withMockWebSocketPair(async () => {
    const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
    const account = 'e'.repeat(64)
    const roomId = 'e'.repeat(64)
    const hostToken = await mintRelayToken(env, account, 'session')
    const hostKey = await makeHostSigningKey()

    // Legacy unsigned query-parameter registration is not accepted.
    const queryReg = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?token=${hostToken}&host_public_key=${hostKey.publicKeyHex}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(queryReg.status, 400)
    assert.equal((await queryReg.json()).error, 'signed_host_key_registration_required')

    const connectHost = async () => {
      const res = await handleRequest(
        new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?token=${hostToken}`, {
          headers: { upgrade: 'websocket' },
        }),
        env,
      )
      assert.equal(res.status, 101)
      return res.webSocket
    }

    // Missing proof fields is rejected.
    const unsignedWs = await connectHost()
    unsignedWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'register_host_key',
        room_id: roomId,
        public_key_hex: hostKey.publicKeyHex,
        ts_ms: Date.now(),
      }),
    )
    await waitForTimers()
    assert.equal(unsignedWs.closed?.code, 4003)
    assert.equal(unsignedWs.closed?.reason, 'host_key_proof_required')

    // A signature over the wrong payload is rejected.
    const invalidWs = await connectHost()
    const invalidTs = Date.now()
    const wrongSig = await hostKey.sign(
      buildRegisterHostKeyPayload({
        roomId,
        hostPublicKeyHex: hostKey.publicKeyHex,
        tsMs: invalidTs - 1000,
      }),
    )
    invalidWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'register_host_key',
        room_id: roomId,
        public_key_hex: hostKey.publicKeyHex,
        ts_ms: invalidTs,
        sig: wrongSig,
      }),
    )
    await waitForTimers()
    assert.equal(invalidWs.closed?.code, 4003)
    assert.equal(invalidWs.closed?.reason, 'invalid_host_key_proof')

    // A proof outside the freshness window is rejected.
    const staleWs = await connectHost()
    const staleTs = Date.now() - 10 * 60 * 1000
    const staleSig = await hostKey.sign(
      buildRegisterHostKeyPayload({
        roomId,
        hostPublicKeyHex: hostKey.publicKeyHex,
        tsMs: staleTs,
      }),
    )
    staleWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'register_host_key',
        room_id: roomId,
        public_key_hex: hostKey.publicKeyHex,
        ts_ms: staleTs,
        sig: staleSig,
      }),
    )
    await waitForTimers()
    assert.equal(staleWs.closed?.code, 4003)
    assert.equal(staleWs.closed?.reason, 'stale_host_key_proof')
  })
})

test('relay rejects stale, future, and replayed revoke frames', async () => {
  await withMockWebSocketPair(async () => {
    const account = 'f'.repeat(64)
    const roomId = 'f'.repeat(64)
    const storage = new MemoryStorage()
    let writes = 0
    const originalPut = storage.put.bind(storage)
    storage.put = async (key, value) => {
      writes += 1
      return originalPut(key, value)
    }
    const rooms = new Map()
    const env = {
      ...TEST_ENV_BASE,
      RELAY_ROOM: {
        idFromName(name) {
          return name
        },
        get(id) {
          if (!rooms.has(id)) {
            rooms.set(id, new BlindRelayRoom({ storage }, {}))
          }
          return rooms.get(id)
        },
      },
    }
    const hostToken = await mintRelayToken(env, account, 'session')
    const clientToken = await mintRelayToken(env, account, 'ws')
    const hostKey = await makeHostSigningKey()

    const hostRes = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?token=${hostToken}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(hostRes.status, 101)
    const hostWs = hostRes.webSocket
    const regTs = Date.now()
    const regSig = await hostKey.sign(
      buildRegisterHostKeyPayload({
        roomId,
        hostPublicKeyHex: hostKey.publicKeyHex,
        tsMs: regTs,
      }),
    )
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'register_host_key',
        room_id: roomId,
        public_key_hex: hostKey.publicKeyHex,
        ts_ms: regTs,
        sig: regSig,
      }),
    )
    await waitForTimers()
    assert.equal(hostWs.closed, null)

    const clientRes = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-1&token=${clientToken}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(clientRes.status, 101)
    const clientWs = clientRes.webSocket

    const sendRevoke = async (tsMs, sig, waitMs = 50) => {
      hostWs.send(
        JSON.stringify({
          v: 1,
          kind: 'control',
          action: 'revoke_device',
          device_id: 'dev-1',
          room_id: roomId,
          ts_ms: tsMs,
          sig,
        }),
      )
      await waitForTimers(waitMs)
    }

    const staleTs = Date.now() - 10 * 60 * 1000
    const staleSig = await hostKey.sign(
      buildRevokeSignaturePayload({ roomId, deviceId: 'dev-1', tsMs: staleTs }),
    )
    await sendRevoke(staleTs, staleSig)
    assert.equal(clientWs.closed, null)

    const futureTs = Date.now() + 10 * 60 * 1000
    const futureSig = await hostKey.sign(
      buildRevokeSignaturePayload({ roomId, deviceId: 'dev-1', tsMs: futureTs }),
    )
    await sendRevoke(futureTs, futureSig)
    assert.equal(clientWs.closed, null)

    // A fresh valid signature revokes the device.
    const freshTs = Date.now()
    const freshSig = await hostKey.sign(
      buildRevokeSignaturePayload({ roomId, deviceId: 'dev-1', tsMs: freshTs }),
    )
    const writesBeforeFresh = writes
    await sendRevoke(freshTs, freshSig)
    assert.equal(clientWs.closed?.code, 4003)
    assert.ok(writes > writesBeforeFresh)

    // Replaying the same signed frame must be ignored without state writes.
    const writesAfterFresh = writes
    await sendRevoke(freshTs, freshSig)
    assert.equal(writes, writesAfterFresh)
  })
})

test('relay rejects invalid or oversized sync blob nonces', async () => {
  const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }
  const token = await mintRelayToken(env, '1'.repeat(64), 'session')
  const key = 'd'.repeat(64)
  const invalidNonces = [
    '',
    'A'.repeat(68),
    'bm9uY2U=',
    'not*base64!',
    123,
  ]
  for (const nonce of invalidNonces) {
    const res = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/sync/${key}`, {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ nonce, ciphertext: 'ZW5jcnlwdGVk' }),
      }),
      env,
    )
    assert.equal(res.status, 400)
    assert.equal((await res.json()).error, 'invalid_encrypted_blob')
  }

  const validRes = await handleRequest(
    new Request(`https://relay.ftooling.dev/v1/sync/${key}`, {
      method: 'PUT',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ nonce: 'MDEyMzQ1Njc4OWFi', ciphertext: 'ZW5jcnlwdGVk' }),
    }),
    env,
  )
  assert.equal(validRes.status, 200)
})

test('relay persists and enforces the bound room ID', async () => {
  await withMockWebSocketPair(async () => {
    const storage = new MemoryStorage()
    const account = '2'.repeat(64)
    const roomA = '3'.repeat(64)
    const roomB = '4'.repeat(64)
    const room = new BlindRelayRoom({ storage }, {})
    const headers = {
      upgrade: 'websocket',
      'x-fcode-relay-sub': account,
      'x-fcode-relay-credential-kind': 'client',
    }

    const first = await room.fetch(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomA}?device_id=dev-dover`, {
        headers,
      }),
    )
    assert.equal(first.status, 101)

    const mismatch = await room.fetch(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomB}?device_id=dev-dover`, {
        headers,
      }),
    )
    assert.equal(mismatch.status, 403)
    assert.equal((await mismatch.json()).error, 'room_id_mismatch')

    // The binding survives hydration in a new instance sharing storage.
    const restarted = new BlindRelayRoom({ storage }, {})
    const restartedMismatch = await restarted.fetch(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomB}?device_id=dev-dover`, {
        headers,
      }),
    )
    assert.equal(restartedMismatch.status, 403)
    assert.equal((await restartedMismatch.json()).error, 'room_id_mismatch')

    const restartedMatch = await restarted.fetch(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomA}?device_id=dev-dover`, {
        headers,
      }),
    )
    assert.equal(restartedMatch.status, 101)
  })
})
