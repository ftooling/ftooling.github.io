// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// WebCrypto AES-256-GCM E2EE tunnel cipher, chunking, blind room derivation,
// Ed25519 device request signatures, and client-side manifest encryption.

import { bytesToHex, hexToBytes } from './spake2.mjs'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export const MAX_CHUNK_PLAINTEXT_BYTES = 256 * 1024
export const MAX_FRAME_PLAINTEXT_BYTES = 512 * 1024
export const MAX_REASSEMBLED_MESSAGE_BYTES = 16 * 1024 * 1024
export const TUNNEL_DIR_HOST_TO_CLIENT = 1
export const TUNNEL_DIR_CLIENT_TO_HOST = 2

export function b64Encode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let bin = ''
  for (let i = 0; i < arr.length; i += 1) {
    bin += String.fromCharCode(arr[i])
  }
  return btoa(bin)
}

export function b64Decode(str) {
  const bin = atob(String(str).trim())
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

function concatBytes(...chunks) {
  const total = chunks.reduce((acc, c) => acc + c.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}

function u64BeBytes(num) {
  const out = new Uint8Array(8)
  let v = BigInt(num)
  for (let i = 7; i >= 0; i -= 1) {
    out[i] = Number(v & 0xffn)
    v >>= 8n
  }
  return out
}

async function hmacSha256(keyBytes, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, message))
}

async function hkdfSha256(salt, ikm, info, length) {
  const baseKey = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    baseKey,
    length * 8,
  )
  return new Uint8Array(bits)
}

export async function derivePrePairingRoomId(pairingId) {
  const tag = await hmacSha256(
    encoder.encode('fcode-prepair-room-v1'),
    encoder.encode(String(pairingId).trim()),
  )
  return bytesToHex(tag)
}

export async function deriveBlindRoomId(pairingRoot) {
  if (!(pairingRoot instanceof Uint8Array) || pairingRoot.length !== 32) {
    throw new Error('pairingRoot must be 32 bytes')
  }
  const tag = await hmacSha256(pairingRoot, encoder.encode('room'))
  return bytesToHex(tag)
}

export async function deriveSessionAeadKey(pairingRoot, deviceId, epoch = 1) {
  if (!(pairingRoot instanceof Uint8Array) || pairingRoot.length !== 32) {
    throw new Error('pairingRoot must be 32 bytes')
  }
  return hkdfSha256(
    encoder.encode('fcode-tunnel-aead-v1'),
    pairingRoot,
    concatBytes(encoder.encode('aead'), encoder.encode(deviceId), u64BeBytes(epoch)),
    32,
  )
}

export function buildNonce(direction, seq) {
  const nonce = new Uint8Array(12)
  nonce[0] = direction & 0xff
  nonce.set(u64BeBytes(seq), 4)
  return nonce
}

export function buildAad(deviceId, seq) {
  return encoder.encode(`fcode-e2ee-v1|${deviceId}|${seq}`)
}

export class TunnelCipher {
  constructor(deviceId, cryptoKey, txDirection = TUNNEL_DIR_CLIENT_TO_HOST, initialTxSeq = 0) {
    this.deviceId = deviceId
    this.cryptoKey = cryptoKey
    this.txDirection = txDirection
    this.rxDirection =
      txDirection === TUNNEL_DIR_CLIENT_TO_HOST
        ? TUNNEL_DIR_HOST_TO_CLIENT
        : TUNNEL_DIR_CLIENT_TO_HOST
    this.txSeq =
      Number.isSafeInteger(initialTxSeq) && initialTxSeq >= 0 ? initialTxSeq : 0
    this.lastRxSeq = 0
  }

  static async fromPairingRoot(
    pairingRoot,
    deviceId,
    epoch = 1,
    txDirection = TUNNEL_DIR_CLIENT_TO_HOST,
    initialTxSeq = 0,
  ) {
    const rawKey = await deriveSessionAeadKey(pairingRoot, deviceId, epoch)
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      rawKey,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt'],
    )
    return new TunnelCipher(deviceId, cryptoKey, txDirection, initialTxSeq)
  }

  async encryptFrame(kind, plaintextBytes) {
    if (plaintextBytes.length > MAX_FRAME_PLAINTEXT_BYTES) {
      throw new Error('frame_too_large')
    }
    this.txSeq += 1
    const seq = this.txSeq
    const nonce = buildNonce(this.txDirection, seq)
    const aad = buildAad(this.deviceId, seq)
    const sealed = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: nonce, additionalData: aad, tagLength: 128 },
        this.cryptoKey,
        plaintextBytes,
      ),
    )
    const ct = sealed.slice(0, sealed.length - 16)
    const tag = sealed.slice(sealed.length - 16)
    return {
      v: 1,
      kind,
      device_id: this.deviceId,
      seq,
      nonce: b64Encode(nonce),
      ciphertext: b64Encode(ct),
      tag: b64Encode(tag),
    }
  }

  async decryptFrame(frame) {
    if (!frame || frame.v !== 1 || frame.device_id !== this.deviceId) {
      throw new Error('frame_device_mismatch')
    }
    if (typeof frame.seq !== 'number' || frame.seq <= 0 || frame.seq <= this.lastRxSeq) {
      throw new Error(`replay_detected:${frame.seq}`)
    }
    const expectedNonce = buildNonce(this.rxDirection, frame.seq)
    const providedNonce = b64Decode(frame.nonce)
    if (
      providedNonce.length !== 12 ||
      !providedNonce.every((b, idx) => b === expectedNonce[idx])
    ) {
      throw new Error('nonce_mismatch')
    }
    const ct = b64Decode(frame.ciphertext)
    const tag = b64Decode(frame.tag)
    if (tag.length !== 16) {
      throw new Error('invalid_tag_length')
    }
    const combined = concatBytes(ct, tag)
    const aad = buildAad(frame.device_id, frame.seq)
    const plaintext = new Uint8Array(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: expectedNonce, additionalData: aad, tagLength: 128 },
        this.cryptoKey,
        combined,
      ),
    )
    this.lastRxSeq = frame.seq
    return plaintext
  }
}

export async function encryptPayloadChunked(cipher, msgId, payloadBytes) {
  if (payloadBytes.length > MAX_REASSEMBLED_MESSAGE_BYTES) {
    throw new Error('frame_too_large')
  }
  if (payloadBytes.length <= MAX_CHUNK_PLAINTEXT_BYTES) {
    return [await cipher.encryptFrame('e2ee', payloadBytes)]
  }
  const totalChunks = Math.ceil(payloadBytes.length / MAX_CHUNK_PLAINTEXT_BYTES)
  const frames = []
  for (let i = 0; i < totalChunks; i += 1) {
    const slice = payloadBytes.slice(
      i * MAX_CHUNK_PLAINTEXT_BYTES,
      (i + 1) * MAX_CHUNK_PLAINTEXT_BYTES,
    )
    const env = JSON.stringify({
      msg_id: msgId,
      chunk_index: i,
      total_chunks: totalChunks,
      data_b64: b64Encode(slice),
    })
    frames.push(await cipher.encryptFrame('chunk', encoder.encode(env)))
  }
  return frames
}

export class ChunkAssembler {
  constructor() {
    this.inFlight = new Map()
  }

  push(kind, plaintextBytes) {
    if (kind !== 'chunk') {
      return plaintextBytes
    }
    const env = JSON.parse(decoder.decode(plaintextBytes))
    if (
      typeof env.total_chunks !== 'number' ||
      env.total_chunks <= 0 ||
      typeof env.chunk_index !== 'number' ||
      env.chunk_index < 0 ||
      env.chunk_index >= env.total_chunks
    ) {
      throw new Error('invalid_chunk_envelope')
    }
    const chunkBytes = b64Decode(env.data_b64)
    if (!this.inFlight.has(env.msg_id) && this.inFlight.size >= 16) {
      throw new Error('too_many_inflight_chunks')
    }
    let entry = this.inFlight.get(env.msg_id)
    if (!entry) {
      entry = { totalChunks: env.total_chunks, receivedBytes: 0, parts: new Map() }
      this.inFlight.set(env.msg_id, entry)
    }
    if (entry.totalChunks !== env.total_chunks || entry.parts.has(env.chunk_index)) {
      this.inFlight.delete(env.msg_id)
      throw new Error('corrupt_chunk_sequence')
    }
    const nextSize = entry.receivedBytes + chunkBytes.length
    if (nextSize > MAX_REASSEMBLED_MESSAGE_BYTES) {
      this.inFlight.delete(env.msg_id)
      throw new Error('frame_too_large')
    }
    entry.receivedBytes = nextSize
    entry.parts.set(env.chunk_index, chunkBytes)
    if (entry.parts.size === entry.totalChunks) {
      this.inFlight.delete(env.msg_id)
      const out = new Uint8Array(entry.receivedBytes)
      let offset = 0
      for (let i = 0; i < entry.totalChunks; i += 1) {
        const part = entry.parts.get(i)
        out.set(part, offset)
        offset += part.length
      }
      return out
    }
    return null
  }
}

// Generate a non-extractable Ed25519 keypair in WebCrypto so the private key
// never leaves browser IndexedDB / WebCrypto storage.
export async function generateDeviceEd25519Keypair() {
  const keyPair = await crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify'])
  const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey))
  return {
    privateKey: keyPair.privateKey,
    publicKey: keyPair.publicKey,
    publicKeyHex: bytesToHex(rawPub),
  }
}

export async function sha256HexBytes(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return bytesToHex(new Uint8Array(digest))
}

export function buildDeviceRequestTranscript(
  method,
  pathAndQuery,
  bodySha256Hex,
  timestampMs,
  nonce,
) {
  const fields = [
    encoder.encode(String(method).toUpperCase()),
    encoder.encode(String(pathAndQuery)),
    encoder.encode(String(bodySha256Hex)),
    encoder.encode(String(timestampMs)),
    encoder.encode(String(nonce)),
  ]
  const chunks = [encoder.encode('fcode-remote-http-request-v2')]
  for (const field of fields) {
    chunks.push(u64BeBytes(field.length), field)
  }
  return concatBytes(...chunks)
}

export async function signDeviceRequestHeaders(
  privateKey,
  deviceId,
  method,
  pathAndQuery,
  bodyBytes,
  timestampMs = Date.now(),
  nonce = bytesToHex(crypto.getRandomValues(new Uint8Array(12))),
) {
  const bodyDigest = await sha256HexBytes(bodyBytes || new Uint8Array(0))
  const transcript = buildDeviceRequestTranscript(
    method,
    pathAndQuery,
    bodyDigest,
    timestampMs,
    nonce,
  )
  const sigBytes = new Uint8Array(await crypto.subtle.sign('Ed25519', privateKey, transcript))
  return {
    'x-fcode-device-id': deviceId,
    'x-fcode-device-timestamp': String(timestampMs),
    'x-fcode-device-nonce': nonce,
    'x-fcode-device-signature': bytesToHex(sigBytes),
  }
}

// Client-side encrypted multi-computer manifest backup/sync (zero plaintext on relay).
export async function deriveSyncManifestKey(subHash, recoverySecret) {
  const raw = await hkdfSha256(
    encoder.encode('fcode-manifest-sync-v1'),
    encoder.encode(`${subHash}:${recoverySecret}`),
    encoder.encode('manifest-aead'),
    32,
  )
  const key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ])
  const lookupKey = bytesToHex(
    await hmacSha256(encoder.encode(recoverySecret), encoder.encode(`sync:${subHash}`)),
  )
  return { key, lookupKey }
}

export async function encryptManifestBlob(aesKey, manifestObj) {
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const pt = encoder.encode(JSON.stringify(manifestObj))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, pt))
  return {
    v: 1,
    nonce: b64Encode(nonce),
    ciphertext: b64Encode(ct),
  }
}

export async function decryptManifestBlob(aesKey, blob) {
  const nonce = b64Decode(blob.nonce)
  const ct = b64Decode(blob.ciphertext)
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, aesKey, ct))
  return JSON.parse(decoder.decode(pt))
}

export { hexToBytes, bytesToHex }
