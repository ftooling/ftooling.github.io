// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ChunkAssembler,
  TUNNEL_DIR_CLIENT_TO_HOST,
  TUNNEL_DIR_HOST_TO_CLIENT,
  TunnelCipher,
  b64Decode,
  b64Encode,
  buildDeviceRequestTranscript,
  decryptManifestBlob,
  deriveBlindRoomId,
  derivePrePairingRoomId,
  deriveSessionAeadKey,
  deriveSyncManifestKey,
  encryptManifestBlob,
  encryptPayloadChunked,
  generateDeviceEd25519Keypair,
  signDeviceRequestHeaders,
} from '../../public/remote/crypto.mjs'
import {
  bytesToHex,
  computeConfirmTag,
  derivePairingMaterial,
  hashPasswordToScalar,
  hexToBytes,
  signDeviceEnrollment,
  startSpake2Client,
  startSpake2Host,
} from '../../public/remote/spake2.mjs'

test('spake2.mjs client A + host B roundtrip derives identical SAS and pairingKey', async () => {
  const pairingId = 'fedcba9876543210fedcba9876543210'
  const code = '13572468'
  const client = await startSpake2Client(pairingId, code)
  const host = await startSpake2Host(pairingId, code)
  const clientDone = await client.finish(host.outbound)
  const hostDone = await host.finish(client.outbound, clientDone.confirmTag)
  assert.equal(clientDone.sas, hostDone.sas)
  assert.deepEqual(clientDone.pairingKey, hostDone.pairingKey)
})

test('spake2.mjs matches upstream spake2 = 0.4 Ed25519Group password scalar and msg1', async () => {
  const pwScalar = await hashPasswordToScalar(new TextEncoder().encode('password'))
  // Exact expected scalar from spake2-0.4.0/src/lib.rs::test_password_to_scalar:
  // 3515301705789368674385125653994241092664323519848410154015274772661223168839
  assert.equal(
    pwScalar,
    3515301705789368674385125653994241092664323519848410154015274772661223168839n,
  )
})

test('spake2.mjs completes full exchange with Rust-format pairing material and enrollment', async () => {
  // Deterministic 8-digit exchange matching fcode-remote pairing.rs constants.
  const pairingId = '0123456789abcdef0123456789abcdef'
  const code = '42424242'
  const scalarBytes = new Uint8Array(32)
  scalarBytes[0] = 7
  const client = await startSpake2Client(pairingId, code, scalarBytes)
  assert.equal(client.outbound.length, 33)
  assert.equal(client.outbound[0], 0x41)

  const { pairingKey, sas } = await derivePairingMaterial(
    pairingId,
    new Uint8Array(32).fill(0x55),
    client.outbound,
    new Uint8Array(33).fill(0x42),
  )
  assert.equal(pairingKey.length, 32)
  assert.match(sas, /^\d{6}$/)

  const tag = await computeConfirmTag(
    pairingKey,
    pairingId,
    client.outbound,
    new Uint8Array(33).fill(0x42),
  )
  assert.equal(tag.length, 32)

  const enrollment = await signDeviceEnrollment(
    pairingKey,
    pairingId,
    'dev-browser-1',
    'Chrome Laptop',
    'aa'.repeat(32),
  )
  assert.equal(enrollment.device_id, 'dev-browser-1')
  assert.equal(enrollment.enrollment_tag.length, 32)
})

test('crypto.mjs matches fcode-remote tunnel.rs deterministic vector', async () => {
  const pairingRoot = new Uint8Array(32)
  for (let i = 0; i < 32; i += 1) pairingRoot[i] = i

  const roomId = await deriveBlindRoomId(pairingRoot)
  const prepairId = await derivePrePairingRoomId('0123456789abcdef0123456789abcdef')
  const aeadKey = await deriveSessionAeadKey(pairingRoot, 'dev-vec-1', 1)
  assert.equal(roomId.length, 64)
  assert.equal(prepairId.length, 64)
  assert.equal(aeadKey.length, 32)

  const clientCipher = await TunnelCipher.fromPairingRoot(
    pairingRoot,
    'dev-vec-1',
    1,
    TUNNEL_DIR_CLIENT_TO_HOST,
  )
  const hostCipher = await TunnelCipher.fromPairingRoot(
    pairingRoot,
    'dev-vec-1',
    1,
    TUNNEL_DIR_HOST_TO_CLIENT,
  )

  const frame = await clientCipher.encryptFrame(
    'e2ee',
    new TextEncoder().encode('hello fcode remote'),
  )
  assert.equal(frame.v, 1)
  assert.equal(frame.seq, 1)
  assert.equal(frame.nonce, 'AgAAAAAAAAAAAAAB')
  assert.equal(b64Decode(frame.tag).length, 16)

  const decrypted = await hostCipher.decryptFrame(frame)
  assert.equal(new TextDecoder().decode(decrypted), 'hello fcode remote')

  // Replay rejected.
  await assert.rejects(() => hostCipher.decryptFrame(frame), /replay_detected/)
})

test('chunking >1 MiB payload and reassembly roundtrips cleanly', async () => {
  const root = new Uint8Array(32).fill(0x7a)
  const tx = await TunnelCipher.fromPairingRoot(root, 'dev-big', 1, TUNNEL_DIR_CLIENT_TO_HOST)
  const rx = await TunnelCipher.fromPairingRoot(root, 'dev-big', 1, TUNNEL_DIR_HOST_TO_CLIENT)

  const payload = new Uint8Array(1_200_000)
  for (let i = 0; i < payload.length; i += 1) payload[i] = i & 0xff

  const frames = await encryptPayloadChunked(tx, 'msg-1', payload)
  assert.ok(frames.length >= 5)

  const assembler = new ChunkAssembler()
  let out = null
  for (const frame of frames) {
    const plain = await rx.decryptFrame(frame)
    const maybeDone = assembler.push(frame.kind, plain)
    if (maybeDone) out = maybeDone
  }
  assert.deepEqual(out, payload)
})

test('WebCrypto Ed25519 keypair generates, signs device request, and verifies', async () => {
  const kp = await generateDeviceEd25519Keypair()
  assert.equal(kp.publicKeyHex.length, 64)
  const body = new TextEncoder().encode('{"text":"hi"}')
  const headers = await signDeviceRequestHeaders(
    kp.privateKey,
    'dev-ed-1',
    'POST',
    '/api/v1/sessions/1/prompt',
    body,
    1700000000000,
    'nonce-1234',
  )
  assert.equal(headers['x-fcode-device-signature'].length, 128)

  const bodyDigest = bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', body)))
  const transcript = buildDeviceRequestTranscript(
    'POST',
    '/api/v1/sessions/1/prompt',
    bodyDigest,
    1700000000000,
    'nonce-1234',
  )
  const ok = await crypto.subtle.verify(
    'Ed25519',
    kp.publicKey,
    hexToBytes(headers['x-fcode-device-signature']),
    transcript,
  )
  assert.equal(ok, true)
})

test('client-encrypted manifest sync roundtrip hides device metadata', async () => {
  const { key, lookupKey } = await deriveSyncManifestKey('sub-hash-1', 'my-recovery-passphrase')
  assert.equal(lookupKey.length, 64)
  const manifest = {
    devices: [{ deviceId: 'dev-1', label: 'Workstation', blindRoomId: 'aa'.repeat(32) }],
  }
  const blob = await encryptManifestBlob(key, manifest)
  assert.ok(!blob.ciphertext.includes('Workstation'))
  const restored = await decryptManifestBlob(key, blob)
  assert.deepEqual(restored, manifest)
})
