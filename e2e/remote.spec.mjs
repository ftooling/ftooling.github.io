// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import http from 'node:http'
import { expect, test } from 'playwright/test'
import {
  ChunkAssembler,
  TUNNEL_DIR_HOST_TO_CLIENT,
  TunnelCipher,
  b64Decode,
  b64Encode,
  buildDeviceRequestTranscript,
  deriveBlindRoomId,
  derivePrePairingRoomId,
  encryptPayloadChunked,
} from '../public/remote/crypto.mjs'
import { hexToBytes, startSpake2Host } from '../public/remote/spake2.mjs'
import { handleRequest } from '../workers/ftooling-remote-relay/src/index.mjs'

const WORKER_ENV = {
  JWT_SIGNING_KEY: 'e2e-test-signing-key-at-least-32-bytes-long',
  ALLOWED_ORIGINS: 'http://127.0.0.1:4175',
  ALLOW_DEV_ORIGINS: '1',
  ALLOW_INSECURE_LOCAL_COOKIE: '1',
  AUTH_BASE_URL: 'http://127.0.0.1:4175/_remote_auth',
  RELAY_BASE_URL: 'ws://127.0.0.1:0',
  GOOGLE_CLIENT_ID: 'e2e-google-id',
  GOOGLE_CLIENT_SECRET: 'e2e-google-secret',
  GITHUB_CLIENT_ID: 'e2e-github-id',
  GITHUB_CLIENT_SECRET: 'e2e-github-secret',
}

function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8')
  const len = payload.length
  let header
  if (len < 126) {
    header = Buffer.from([0x81, len])
  } else if (len <= 65535) {
    header = Buffer.alloc(4)
    header[0] = 0x81
    header[1] = 126
    header.writeUInt16BE(len, 2)
  } else {
    header = Buffer.alloc(10)
    header[0] = 0x81
    header[1] = 127
    header.writeBigUInt64BE(BigInt(len), 2)
  }
  return Buffer.concat([header, payload])
}

function encodeWsCloseFrame(code, reason) {
  const r = Buffer.from(reason, 'utf8')
  const payload = Buffer.alloc(2 + r.length)
  payload.writeUInt16BE(code, 0)
  r.copy(payload, 2)
  return Buffer.concat([Buffer.from([0x88, payload.length]), payload])
}

function startWsRelayServer(onPeerConnected) {
  const rooms = new Map()
  const observedFrames = []
  const sockets = new Set()
  const server = http.createServer((req, res) => {
    res.writeHead(426)
    res.end('Upgrade Required')
  })

  server.on('upgrade', (req, socket) => {
    sockets.add(socket)
    const key = req.headers['sec-websocket-key']
    const accept = crypto
      .createHash('sha1')
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64')
    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '',
        '',
      ].join('\r\n'),
    )
    const url = new URL(req.url, 'http://127.0.0.1')
    const roomId = url.pathname.replace(/^\/v1\/rooms\//, '')
    const role = url.searchParams.get('role') || 'client'
    const deviceId = url.searchParams.get('device_id') || ''
    if (!rooms.has(roomId)) rooms.set(roomId, new Set())
    const peer = {
      roomId,
      role,
      deviceId,
      socket,
      send(text) {
        if (!socket.destroyed) {
          observedFrames.push(text)
          socket.write(encodeWsTextFrame(text))
        }
      },
      close(code, reason) {
        if (!socket.destroyed) {
          socket.write(encodeWsCloseFrame(code, reason))
          socket.end()
        }
      },
    }
    rooms.get(roomId).add(peer)

    let buf = Buffer.alloc(0)
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk])
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f
        const masked = (buf[1] & 0x80) !== 0
        let len = buf[1] & 0x7f
        let offset = 2
        if (len === 126) {
          if (buf.length < 4) return
          len = buf.readUInt16BE(2)
          offset = 4
        } else if (len === 127) {
          if (buf.length < 10) return
          len = Number(buf.readBigUInt64BE(2))
          offset = 10
        }
        const maskLen = masked ? 4 : 0
        if (buf.length < offset + maskLen + len) return
        const mask = masked ? buf.subarray(offset, offset + 4) : null
        offset += maskLen
        const payload = Buffer.from(buf.subarray(offset, offset + len))
        buf = buf.subarray(offset + len)
        if (mask) {
          for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i % 4]
        }
        if (opcode === 0x8) {
          socket.end()
          return
        }
        if (opcode === 0x1) {
          const text = payload.toString('utf8')
          observedFrames.push(text)
          void onPeerConnected.onMessage?.(peer, text, rooms)
        }
      }
    })
    socket.on('close', () => {
      sockets.delete(socket)
      rooms.get(roomId)?.delete(peer)
    })
    void onPeerConnected.onJoin?.(peer, rooms)
  })

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({
        url: `ws://127.0.0.1:${port}`,
        observedFrames,
        rooms,
        close: () =>
          new Promise((r) => {
            for (const socket of sockets) socket.destroy()
            sockets.clear()
            server.close(() => r())
          }),
      })
    })
  })
}

test('full /remote/ OAuth -> SPAKE2 pair -> E2EE prompt/diff/approval/swarm -> revoke flow', async ({
  page,
}) => {
  const pairingId = '0123456789abcdef0123456789abcdef'
  const pairingCode = '87654321'
  const preRoom = await derivePrePairingRoomId(pairingId)
  const hostSpake = await startSpake2Host(pairingId, pairingCode)

  let hostSession = null
  let pairedPubHex = null
  let pairedDeviceId = null
  let blindRoom = null
  let hostTxCipher = null
  let hostRxCipher = null
  let hostAssembler = new ChunkAssembler()
  let activeStreamId = null
  let clientPeerRef = null
  let approvalResolved = null
  const secretPromptText = 'secret-browser-e2ee-prompt-never-visible-to-relay'

  const relay = await startWsRelayServer({
    onJoin(peer) {
      if (peer.roomId === preRoom && peer.role === 'client') {
        peer.send(JSON.stringify({ v: 1, kind: 'relay_presence', hosts: 1, clients: 1 }))
      }
      if (peer.roomId === blindRoom && peer.role === 'client') {
        clientPeerRef = peer
        peer.send(JSON.stringify({ v: 1, kind: 'relay_presence', hosts: 1, clients: 1 }))
      }
    },
    async onMessage(peer, text) {
      const msg = JSON.parse(text)
      if (peer.roomId === preRoom && msg.kind === 'pake') {
        if (msg.step === 'start_remote') {
          peer._remoteMsg = b64Decode(msg.remote_message)
          peer.send(
            JSON.stringify({
              v: 1,
              kind: 'pake',
              step: 'host_message',
              pairing_id: pairingId,
              host_message: b64Encode(hostSpake.outbound),
            }),
          )
        } else if (msg.step === 'confirm_remote') {
          const confirmTag = b64Decode(msg.confirm_tag)
          const done = await hostSpake.finish(peer._remoteMsg, confirmTag)
          pairedDeviceId = msg.enrollment.device_id
          pairedPubHex = msg.enrollment.public_key_hex
          blindRoom = await deriveBlindRoomId(done.pairingKey)
          hostTxCipher = await TunnelCipher.fromPairingRoot(
            done.pairingKey,
            pairedDeviceId,
            1,
            TUNNEL_DIR_HOST_TO_CLIENT,
          )
          hostRxCipher = await TunnelCipher.fromPairingRoot(
            done.pairingKey,
            pairedDeviceId,
            1,
            TUNNEL_DIR_HOST_TO_CLIENT,
          )
          hostSession = { done, pairingKey: done.pairingKey }
          peer.send(
            JSON.stringify({
              v: 1,
              kind: 'pake',
              step: 'paired',
              pairing_id: pairingId,
              blind_room_id: blindRoom,
              epoch: 1,
              record: {
                device_id: pairedDeviceId,
                label: msg.enrollment.label,
                scope: 'approval',
              },
            }),
          )
        }
        return
      }

      if (peer.roomId === blindRoom && (msg.kind === 'e2ee' || msg.kind === 'chunk')) {
        const plain = await hostRxCipher.decryptFrame(msg)
        const full = hostAssembler.push(msg.kind, plain)
        if (!full) return
        const inner = JSON.parse(new TextDecoder().decode(full))

        if (inner.type === 'http_request') {
          // Verify Ed25519 signature from WebCrypto browser device key.
          const hdrs = inner.headers || {}
          assert.equal(hdrs['x-fcode-device-id'], pairedDeviceId)
          const bodyDigest = crypto
            .createHash('sha256')
            .update(Buffer.from(inner.body || '', 'utf8'))
            .digest('hex')
          const transcript = buildDeviceRequestTranscript(
            inner.method,
            inner.path,
            bodyDigest,
            hdrs['x-fcode-device-timestamp'],
            hdrs['x-fcode-device-nonce'],
          )
          const spki = Buffer.concat([
            Buffer.from('302a300506032b6570032100', 'hex'),
            Buffer.from(hexToBytes(pairedPubHex)),
          ])
          const pubKey = crypto.createPublicKey({ key: spki, format: 'der', type: 'spki' })
          const sigValid = crypto.verify(
            null,
            Buffer.from(transcript),
            pubKey,
            Buffer.from(hexToBytes(hdrs['x-fcode-device-signature'])),
          )
          assert.equal(sigValid, true, 'browser Ed25519 signature must verify')

          let respBody = {}
          if (inner.method === 'GET' && inner.path === '/api/v1/sessions') {
            respBody = {
              sessions: [
                {
                  id: 'sess-e2ee-1',
                  title: 'E2EE Test Session',
                  model: 'vultr/qwen',
                  cwd: '/home/user/repo',
                  status: 'idle',
                },
              ],
            }
          } else if (inner.method === 'GET' && inner.path === '/api/v1/models') {
            respBody = { models: [{ route: 'vultr/qwen' }, { route: 'arcehub/sonnet' }] }
          } else if (inner.method === 'GET' && inner.path === '/api/v1/sessions/sess-e2ee-1') {
            respBody = {
              summary: { id: 'sess-e2ee-1', model: 'vultr/qwen', cwd: '/home/user/repo' },
              events: [],
            }
          } else if (inner.method === 'GET' && inner.path === '/api/v1/sessions/sess-e2ee-1/permission') {
            respBody = { mode: 'auto-edit' }
          } else if (inner.method === 'POST' && inner.path === '/api/v1/sessions/sess-e2ee-1/prompt') {
            const promptBody = JSON.parse(inner.body || '{}')
            assert.equal(promptBody.text, secretPromptText)
            respBody = { turnId: 'turn-1', accepted: true }
            const sendStreamEv = async (eventName, seq, dataObj) => {
              const evPayload = new TextEncoder().encode(
                JSON.stringify({
                  type: 'stream_event',
                  stream_id: activeStreamId,
                  event_name: eventName,
                  seq,
                  data: JSON.stringify(dataObj),
                }),
              )
              const frames = await encryptPayloadChunked(hostTxCipher, `ev-${seq}`, evPayload)
              for (const f of frames) peer.send(JSON.stringify(f))
            }
            setTimeout(async () => {
              await sendStreamEv('session', 1, {
                seq: 1,
                kind: { type: 'user_message', text: promptBody.text },
              })
              await sendStreamEv('session', 2, {
                seq: 2,
                kind: {
                  type: 'tool_call_completed',
                  tool: 'edit_file',
                  output: '--- a/main.rs\n+++ b/main.rs\n@@ -1 +1 @@\n-old\n+new',
                },
              })
              await sendStreamEv('session', 3, {
                seq: 3,
                kind: {
                  type: 'approval_requested',
                  approval_id: 'appr-e2ee-1',
                  tool: 'run_command',
                  command: 'cargo test',
                },
              })
            }, 30)
          } else if (inner.method === 'POST' && inner.path === '/api/v1/sessions/sess-e2ee-1/approvals') {
            approvalResolved = JSON.parse(inner.body)
            respBody = { resolved: true, ...approvalResolved }
          } else if (inner.method === 'GET' && inner.path === '/api/v1/swarms') {
            respBody = {
              runs: [
                {
                  id: 'sw-1',
                  goal: 'Audit auth module',
                  cwd: '/home/user/repo',
                  status: 'running',
                  started_at: '2027-01-02T10:00:00Z',
                  event_count: 3,
                },
              ],
            }
          } else if (inner.method === 'GET' && inner.path === '/api/v1/verticals') {
            respBody = {
              schema_version: 1,
              vertical_packs: [
                {
                  plugin: 'fsecurity',
                  scope: 'builtin',
                  id: 'fsecurity',
                  display_name: 'fsecurity',
                  playful_name: null,
                  tagline: 'Static security workbench',
                  accent_hex: '#22c55e',
                  accent_ink_dark: null,
                  accent_ink_light: null,
                  default_mode: 'audit',
                  system_prompt: 'Review changes for security issues.',
                  capabilities: [],
                  modes: [],
                  panels: [],
                  status_pills: [],
                  settings: [],
                  mcp_bridges: [],
                },
              ],
              modes: [],
              panels: [],
            }
          }

          const outBytes = new TextEncoder().encode(
            JSON.stringify({
              type: 'http_response',
              id: inner.id,
              status: 200,
              body: JSON.stringify(respBody),
            }),
          )
          const frames = await encryptPayloadChunked(hostTxCipher, inner.id, outBytes)
          for (const f of frames) peer.send(JSON.stringify(f))
        } else if (inner.type === 'stream_subscribe') {
          activeStreamId = inner.id
        }
      }
    },
  })

  // Route /_remote_auth/* through the real Cloudflare Worker handler with mocked Google OAuth endpoints.
  let storedCookie = ''
  const workerCtx = {
    fetchImpl: async (url) => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'mock-google-access' }), { status: 200 })
      }
      if (String(url).includes('userinfo')) {
        return new Response(JSON.stringify({ sub: 'google-e2e-user', email: 'owner@ftooling.dev' }), {
          status: 200,
        })
      }
      throw new Error(`unexpected worker fetch: ${url}`)
    },
  }

  await page.route('**/_remote_auth/**', async (route) => {
    const req = route.request()
    const rawUrl = new URL(req.url())
    const workerUrl = `http://127.0.0.1:4175${rawUrl.pathname.replace(/^\/_remote_auth/, '')}${rawUrl.search}`
    const headers = new Headers(req.headers())
    if (storedCookie && !headers.has('cookie')) {
      headers.set('cookie', storedCookie)
    }
    const init = {
      method: req.method(),
      headers,
      body: req.postDataBuffer() ?? undefined,
    }
    const res = await handleRequest(new Request(workerUrl, init), WORKER_ENV, workerCtx)
    const setCookie = res.headers.get('set-cookie')
    if (setCookie) {
      const m = setCookie.match(/ft_remote_session=([^;]+)/)
      if (m) storedCookie = `ft_remote_session=${m[1]}`
      if (setCookie.includes('ft_remote_oauth_state=')) {
        const sm = setCookie.match(/ft_remote_oauth_state=([^;]+)/)
        if (sm) storedCookie = `ft_remote_oauth_state=${sm[1]}`
      }
    }
    if (res.status === 302) {
      const location = res.headers.get('location')
      if (location.startsWith('https://accounts.google.com/')) {
        // Simulate Google consent redirect straight back to worker callback.
        const authLoc = new URL(location)
        const state = authLoc.searchParams.get('state')
        const cbUrl = `http://127.0.0.1:4175/auth/callback/google?code=mock-code&state=${state}`
        const cbRes = await handleRequest(
          new Request(cbUrl, { headers: { cookie: storedCookie } }),
          WORKER_ENV,
          workerCtx,
        )
        assert.equal(cbRes.status, 302, `callback failed with ${cbRes.status}`)
        const cbCookie = cbRes.headers.get('set-cookie') || ''
        const sessMatch = cbCookie.match(/ft_remote_session=([^;]+)/)
        assert.ok(sessMatch, `missing ft_remote_session cookie in ${cbCookie}`)
        storedCookie = `ft_remote_session=${sessMatch[1]}`
        await route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: '<!doctype html><script>location.replace("/remote/")</script>',
        })
        return
      }
      await route.fulfill({ status: 302, headers: { location } })
      return
    }
    const body = Buffer.from(await res.arrayBuffer())
    const respHeaders = {}
    res.headers.forEach((v, k) => {
      if (k !== 'set-cookie') respHeaders[k] = v
    })
    await route.fulfill({ status: res.status, headers: respHeaders, body })
  })

  try {
    await page.goto('/remote/')
    await expect(page.locator('#auth-view')).toBeVisible()
    await page.click('[data-provider="google"]')

    // Logged in! Workspace visible.
    await expect(page.locator('#workspace-view')).toBeVisible()
    await expect(page.locator('#auth-user-badge')).toContainText('google:')

    // Open SPAKE2 Pair modal and pair computer.
    await page.click('#open-pair-btn')
    await page.fill('#pair-label', 'Workstation Linux')
    await page.fill('#pair-id-input', `fcode://127.0.0.1:8899?pairing=${pairingId}`)
    await page.fill('#pair-code-input', pairingCode)
    await page.fill('#pair-relay-url', relay.url)
    await page.click('#pair-submit-btn')

    await expect(page.locator('#active-computer-name')).toHaveText('Workstation Linux')
    await expect(page.locator('#sessions-list')).toContainText('E2EE Test Session')

    // Verify slash menu works & submit E2EE prompt.
    await page.fill('#prompt-input', '/sw')
    await expect(page.locator('#slash-menu')).toBeVisible()
    await page.fill('#prompt-input', secretPromptText)
    await page.click('#send-prompt-btn')

    // Receive live E2EE SSE events, unified diff, and approval banner.
    await expect(page.locator('#events-feed')).toContainText(secretPromptText)
    await expect(page.locator('#events-feed .diff-view')).toContainText('+new')
    await expect(page.locator('#approval-banner')).toBeVisible()
    await page.click('[data-decision="approve"]')
    await expect(page.locator('#approval-banner')).toBeHidden()
    assert.equal(approvalResolved?.decision, 'approve')
    assert.equal(approvalResolved?.approval_id, 'appr-e2ee-1')

    // Check Swarm Mission Control and Vertical Packs tabs.
    await page.click('[data-tab="swarm"]')
    await expect(page.locator('#swarm-list')).toContainText('Audit auth module')
    await expect(page.locator('#swarm-list')).toContainText('events=3')
    await page.click('[data-tab="verticals"]')
    await expect(page.locator('#verticals-list')).toContainText('fsecurity')
    await expect(page.locator('#verticals-list')).toContainText('Static security workbench')

    // Host revokes device -> immediate close (4003) and UI locked.
    clientPeerRef.close(4003, 'device_revoked')
    await expect(page.locator('#revoked-banner')).toBeVisible()
    await expect(page.locator('#send-prompt-btn')).toBeDisabled()

    // Zero-plaintext assertion across all frames observed by the relay.
    assert.ok(relay.observedFrames.length > 0)
    for (const raw of relay.observedFrames) {
      assert.equal(raw.includes(secretPromptText), false, 'relay frame leaked plaintext prompt')
      assert.equal(raw.includes('cargo test'), false, 'relay frame leaked plaintext approval')
    }
    assert.ok(hostSession)
  } finally {
    await relay.close()
  }
})
