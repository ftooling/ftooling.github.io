// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import test from 'node:test'
import { handleRequest } from '../src/index.mjs'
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

test('BlindRelayRoom routes E2EE frames, rejects plaintext, and closes immediately on revoke', async () => {
  await withMockWebSocketPair(async () => {
    const env = { ...TEST_ENV_BASE, RELAY_ROOM: makeRoomNamespace() }

    // Authenticate first to mint a WS token.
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
    const wsTokRes = await handleRequest(
      new Request('https://auth.ftooling.dev/auth/ws-token', {
        method: 'POST',
        headers: { cookie: sessionCookie },
      }),
      env,
    )
    const { token } = await wsTokRes.json()

    const roomId = 'a'.repeat(64)
    const hostRes = await handleRequest(
      new Request(`https://relay.ftooling.dev/v1/rooms/${roomId}?role=host&token=${token}`, {
        headers: { upgrade: 'websocket' },
      }),
      env,
    )
    assert.equal(hostRes.status, 101)
    const hostWs = hostRes.webSocket

    const clientRes = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-1&token=${token}`,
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
    await new Promise((r) => setTimeout(r, 10))
    assert.ok(hostWs.peer.sent.some((msg) => msg === encrypted))

    // Unencrypted prompt payload is rejected by the relay room.
    const badClientRes = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-bad&token=${token}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    const badWs = badClientRes.webSocket
    badWs.send(JSON.stringify({ v: 1, kind: 'e2ee', prompt: 'plaintext leak attempt' }))
    await new Promise((r) => setTimeout(r, 10))
    assert.equal(badWs.closed?.code, 1008)

    // Host sends signed revocation control frame -> client WS closes immediately (4003).
    hostWs.send(
      JSON.stringify({
        v: 1,
        kind: 'control',
        action: 'revoke_device',
        device_id: 'dev-1',
        room_id: roomId,
        ts_ms: Date.now(),
        sig: 'signed-hmac-tag',
      }),
    )
    await new Promise((r) => setTimeout(r, 10))
    assert.equal(clientWs.closed?.code, 4003)
    assert.equal(clientWs.closed?.reason, 'device_revoked')

    // Reconnecting as the revoked device fails closed with 403.
    const blocked = await handleRequest(
      new Request(
        `https://relay.ftooling.dev/v1/rooms/${roomId}?role=client&device_id=dev-1&token=${token}`,
        { headers: { upgrade: 'websocket' } },
      ),
      env,
    )
    assert.equal(blocked.status, 403)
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
      body: JSON.stringify({ nonce: 'bm9uY2U=', ciphertext: 'ZW5jcnlwdGVkLW1hbmlmZXN0' }),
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
  assert.equal(blob.nonce, 'bm9uY2U=')
  assert.equal(blob.ciphertext, 'ZW5jcnlwdGVkLW1hbmlmZXN0')
})
