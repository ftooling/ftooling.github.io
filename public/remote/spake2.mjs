// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Pure BigInt + WebCrypto implementation of Rust `spake2 = "0.4"` Ed25519Group
// and fcode-remote pairing material / confirmation / enrollment tags.

const encoder = new TextEncoder()

// Curve25519 prime P = 2^255 - 19 and subgroup order L.
const P = (1n << 255n) - 19n
const L = (1n << 252n) + 27742317777372353535851937790883648493n

function mod(a, m = P) {
  const r = a % m
  return r >= 0n ? r : r + m
}

function modPow(base, exp, m = P) {
  let result = 1n
  let b = mod(base, m)
  let e = exp
  while (e > 0n) {
    if (e & 1n) result = (result * b) % m
    b = (b * b) % m
    e >>= 1n
  }
  return result
}

function modInv(a, m = P) {
  return modPow(a, m - 2n, m)
}

const D = mod(-121665n * modInv(121666n, P), P)
const SQRT_M1 = modPow(2n, (P - 1n) / 4n, P)

const B_Y = mod(4n * modInv(5n, P), P)
const B_X = 15112221349535400772501151409588531511454012693041857206046113283949847762202n

export function hexToBytes(hex) {
  const clean = String(hex).trim()
  if (clean.length % 2 !== 0) throw new Error('invalid hex length')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i += 1) {
    const byte = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
    if (Number.isNaN(byte)) throw new Error('invalid hex char')
    out[i] = byte
  }
  return out
}

export function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function bytesLeToBigInt(bytes) {
  let acc = 0n
  for (let i = bytes.length - 1; i >= 0; i -= 1) {
    acc = (acc << 8n) | BigInt(bytes[i])
  }
  return acc
}

function bytesBeToBigInt(bytes) {
  let acc = 0n
  for (let i = 0; i < bytes.length; i += 1) {
    acc = (acc << 8n) | BigInt(bytes[i])
  }
  return acc
}

function bigIntToBytesLe(value, len = 32) {
  const out = new Uint8Array(len)
  let v = value
  for (let i = 0; i < len; i += 1) {
    out[i] = Number(v & 0xffn)
    v >>= 8n
  }
  return out
}

function toExtended(x, y) {
  return { x, y, z: 1n, t: mod(x * y) }
}

const IDENTITY = { x: 0n, y: 1n, z: 1n, t: 0n }
const BASEPOINT = toExtended(B_X, B_Y)

function pointAdd(p, q) {
  const a = mod((p.y - p.x) * (q.y - q.x))
  const b = mod((p.y + p.x) * (q.y + q.x))
  const c = mod(p.t * 2n * D * q.t)
  const d = mod(p.z * 2n * q.z)
  const e = mod(b - a)
  const f = mod(d - c)
  const g = mod(d + c)
  const h = mod(b + a)
  return {
    x: mod(e * f),
    y: mod(g * h),
    z: mod(f * g),
    t: mod(e * h),
  }
}

function pointDouble(p) {
  const a = mod(p.x * p.x)
  const b = mod(p.y * p.y)
  const c = mod(2n * p.z * p.z)
  const d = mod(-a)
  const e = mod(mod((p.x + p.y) * (p.x + p.y)) - a - b)
  const g = mod(d + b)
  const f = mod(g - c)
  const h = mod(d - b)
  return {
    x: mod(e * f),
    y: mod(g * h),
    z: mod(f * g),
    t: mod(e * h),
  }
}

export function scalarMult(point, scalar) {
  let s = mod(scalar, L)
  let acc = IDENTITY
  let cur = point
  while (s > 0n) {
    if (s & 1n) acc = pointAdd(acc, cur)
    cur = pointDouble(cur)
    s >>= 1n
  }
  return acc
}

export function compressPoint(p) {
  const zInv = modInv(p.z)
  const x = mod(p.x * zInv)
  const y = mod(p.y * zInv)
  const bytes = bigIntToBytesLe(y, 32)
  if ((x & 1n) === 1n) bytes[31] |= 0x80
  return bytes
}

export function decompressPoint(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 32) return null
  const copy = new Uint8Array(bytes)
  const sign = (copy[31] & 0x80) !== 0 ? 1n : 0n
  copy[31] &= 0x7f
  const y = bytesLeToBigInt(copy)
  if (y >= P) return null

  const y2 = mod(y * y)
  const u = mod(y2 - 1n)
  const v = mod(D * y2 + 1n)
  // Compute x = sqrt(u / v) using RFC 8032 candidate u * v^3 * (u * v^7)^((P-5)/8).
  const v3 = mod(v * v * v)
  const v7 = mod(v3 * v3 * v)
  let x = mod(u * v3 * modPow(mod(u * v7), (P - 5n) / 8n))
  const vx2 = mod(v * x * x)
  if (vx2 === mod(-u)) {
    x = mod(x * SQRT_M1)
  } else if (vx2 !== u) {
    return null
  }
  if (x === 0n && sign === 1n) return null
  if ((x & 1n) !== sign) x = mod(P - x)
  return toExtended(x, y)
}

// Constants from spake2-0.4.0/src/ed25519.rs
const CONST_M = decompressPoint(
  hexToBytes('15cfd18e385952982b6a8f8c7854963b58e34388c8e6dae891db756481a02312'),
)
const CONST_N = decompressPoint(
  hexToBytes('f04f2e7eb734b2a8f8b472eaf9c3c632576ac64aea650b496a8a20ff00e583c3'),
)

async function sha256(bytes) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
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

export async function hashPasswordToScalar(passwordBytes) {
  const okm = await hkdfSha256(new Uint8Array(0), passwordBytes, encoder.encode('SPAKE2 pw'), 48)
  return mod(bytesBeToBigInt(okm), L)
}

function randomScalar() {
  const raw = new Uint8Array(64)
  crypto.getRandomValues(raw)
  return mod(bytesLeToBigInt(raw), L)
}

export function spake2Identities(pairingId) {
  return {
    idA: encoder.encode(`fcode-remote/device/${pairingId}`),
    idB: encoder.encode(`fcode-remote/host/${pairingId}`),
  }
}

export async function startSpake2Client(pairingId, code, overrideScalarLeBytes = null) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(pairingId)) {
    throw new Error('invalid pairing id')
  }
  if (!/^\d{8}$/.test(code)) {
    throw new Error('pairing code must be 8 digits')
  }
  const passwordBytes = encoder.encode(code)
  const pwScalar = await hashPasswordToScalar(passwordBytes)
  const xScalar = overrideScalarLeBytes ? mod(bytesLeToBigInt(overrideScalarLeBytes), L) : randomScalar()

  // X = B*x + M*pw
  const xPoint = pointAdd(scalarMult(BASEPOINT, xScalar), scalarMult(CONST_M, pwScalar))
  const msg1 = compressPoint(xPoint)
  const outbound = concatBytes(new Uint8Array([0x41]), msg1)
  const { idA, idB } = spake2Identities(pairingId)

  return {
    pairingId,
    outbound,
    async finish(hostMessage) {
      if (!(hostMessage instanceof Uint8Array) || hostMessage.length !== 33 || hostMessage[0] !== 0x42) {
        throw new Error('invalid host SPAKE2 message')
      }
      const msg2 = hostMessage.slice(1)
      const yPoint = decompressPoint(msg2)
      if (!yPoint) {
        throw new Error('corrupt host SPAKE2 curve element')
      }
      // K = (Y + N*(-pw)) * x
      const negPw = mod(-pwScalar, L)
      const unblind = pointAdd(yPoint, scalarMult(CONST_N, negPw))
      const keyElement = scalarMult(unblind, xScalar)
      const keyBytes = compressPoint(keyElement)

      const transcript = concatBytes(
        await sha256(passwordBytes),
        await sha256(idA),
        await sha256(idB),
        msg1,
        msg2,
        keyBytes,
      )
      const spakeKey = await sha256(transcript)
      const { pairingKey, sas } = await derivePairingMaterial(pairingId, spakeKey, outbound, hostMessage)
      const confirmTag = await computeConfirmTag(pairingKey, pairingId, outbound, hostMessage)
      return {
        pairingId,
        sas,
        pairingKey,
        confirmTag,
      }
    },
  }
}

export async function startSpake2Host(pairingId, code, overrideScalarLeBytes = null) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(pairingId)) {
    throw new Error('invalid pairing id')
  }
  if (!/^\d{8}$/.test(code)) {
    throw new Error('pairing code must be 8 digits')
  }
  const passwordBytes = encoder.encode(code)
  const pwScalar = await hashPasswordToScalar(passwordBytes)
  const yScalar = overrideScalarLeBytes ? mod(bytesLeToBigInt(overrideScalarLeBytes), L) : randomScalar()

  // Y = B*y + N*pw
  const yPoint = pointAdd(scalarMult(BASEPOINT, yScalar), scalarMult(CONST_N, pwScalar))
  const msg2 = compressPoint(yPoint)
  const outbound = concatBytes(new Uint8Array([0x42]), msg2)
  const { idA, idB } = spake2Identities(pairingId)

  return {
    pairingId,
    outbound,
    async finish(remoteMessage, confirmTagBytes) {
      if (!(remoteMessage instanceof Uint8Array) || remoteMessage.length !== 33 || remoteMessage[0] !== 0x41) {
        throw new Error('invalid remote SPAKE2 message')
      }
      const msg1 = remoteMessage.slice(1)
      const xPoint = decompressPoint(msg1)
      if (!xPoint) {
        throw new Error('corrupt remote SPAKE2 curve element')
      }
      // K = (X + M*(-pw)) * y
      const negPw = mod(-pwScalar, L)
      const unblind = pointAdd(xPoint, scalarMult(CONST_M, negPw))
      const keyElement = scalarMult(unblind, yScalar)
      const keyBytes = compressPoint(keyElement)

      const transcript = concatBytes(
        await sha256(passwordBytes),
        await sha256(idA),
        await sha256(idB),
        msg1,
        msg2,
        keyBytes,
      )
      const spakeKey = await sha256(transcript)
      const { pairingKey, sas } = await derivePairingMaterial(pairingId, spakeKey, remoteMessage, outbound)
      if (confirmTagBytes) {
        const expectedTag = await computeConfirmTag(pairingKey, pairingId, remoteMessage, outbound)
        if (expectedTag.length !== confirmTagBytes.length || !expectedTag.every((b, i) => b === confirmTagBytes[i])) {
          throw new Error('pairing confirmation tag mismatch')
        }
      }
      return {
        pairingId,
        sas,
        pairingKey,
      }
    },
  }
}

export async function derivePairingMaterial(pairingId, spakeKey, remoteMessage, hostMessage) {
  const salt = encoder.encode('fcode-remote-pairing-v1')
  const pidBytes = encoder.encode(pairingId)
  const pairingKey = await hkdfSha256(
    salt,
    spakeKey,
    concatBytes(encoder.encode('key'), pidBytes, remoteMessage, hostMessage),
    32,
  )
  const sasBytes = await hkdfSha256(
    salt,
    spakeKey,
    concatBytes(encoder.encode('sas'), pidBytes, remoteMessage, hostMessage),
    32,
  )
  const sasVal =
    ((sasBytes[0] << 24) | (sasBytes[1] << 16) | (sasBytes[2] << 8) | sasBytes[3]) >>> 0
  const sas = String(sasVal % 1_000_000).padStart(6, '0')
  return { pairingKey, sas }
}

export async function computeConfirmTag(pairingKey, pairingId, remoteMessage, hostMessage) {
  const transcript = concatBytes(
    encoder.encode('fcode-remote-confirm-v1'),
    new Uint8Array([0]),
    encoder.encode(pairingId),
    new Uint8Array([0]),
    remoteMessage,
    hostMessage,
  )
  return hmacSha256(pairingKey, transcript)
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

function appendLenPrefixed(chunks, bytes) {
  chunks.push(u64BeBytes(bytes.length), bytes)
}

export async function signDeviceEnrollment(pairingKey, pairingId, deviceId, label, publicKeyHex) {
  const normId = String(deviceId).trim()
  const normLabel = String(label).trim()
  const normPub = String(publicKeyHex).trim().toLowerCase()
  const chunks = [encoder.encode('fcode-remote-enrollment-v1')]
  appendLenPrefixed(chunks, encoder.encode(pairingId))
  appendLenPrefixed(chunks, encoder.encode(normId))
  appendLenPrefixed(chunks, encoder.encode(normLabel))
  appendLenPrefixed(chunks, encoder.encode(normPub))
  const tag = await hmacSha256(pairingKey, concatBytes(...chunks))
  return {
    device_id: normId,
    label: normLabel,
    public_key_hex: normPub,
    enrollment_tag: Array.from(tag),
  }
}
