// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Stateless WebCrypto JWT (HS256 / EdDSA), encrypted PKCE state tokens, and
// canonical email/subject hashing for the ftooling remote relay.

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export function b64urlEncode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let binary = ''
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function b64urlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

export function hexEncode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function hexDecode(hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0) return null
  if (!/^[0-9a-fA-F]*$/.test(hex)) return null
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

export function randomToken(byteLen = 32) {
  const bytes = new Uint8Array(byteLen)
  crypto.getRandomValues(bytes)
  return b64urlEncode(bytes)
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text))
  return hexEncode(new Uint8Array(digest))
}

export async function hashEmail(email) {
  if (!email) return ''
  return sha256Hex(`fcode-email-v1:${String(email).trim().toLowerCase()}`)
}

export async function hashSubject(provider, sub) {
  return sha256Hex(`fcode-remote-subject-v1:${String(provider).trim().toLowerCase()}:${String(sub).trim()}`)
}

async function importHmacKey(secret) {
  if (!secret || String(secret).length < 16) {
    throw new Error('JWT_SIGNING_KEY missing or too short')
  }
  const raw = encoder.encode(String(secret))
  const keyDigest = await crypto.subtle.digest('SHA-256', raw)
  return crypto.subtle.importKey(
    'raw',
    keyDigest,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

async function importAesKey(secret) {
  if (!secret || String(secret).length < 16) {
    throw new Error('JWT_SIGNING_KEY missing or too short')
  }
  const raw = encoder.encode(`fcode-pkce-state-v1:${String(secret)}`)
  const keyDigest = await crypto.subtle.digest('SHA-256', raw)
  return crypto.subtle.importKey('raw', keyDigest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

export async function signJwt(payload, secret, ttlSeconds = 3600) {
  const nowSec = Math.floor(Date.now() / 1000)
  const claims = {
    ...payload,
    iat: payload.iat ?? nowSec,
    exp: payload.exp ?? nowSec + ttlSeconds,
  }
  const headerB64 = b64urlEncode(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })))
  const payloadB64 = b64urlEncode(encoder.encode(JSON.stringify(claims)))
  const signingInput = `${headerB64}.${payloadB64}`
  const key = await importHmacKey(secret)
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput))
  return `${signingInput}.${b64urlEncode(new Uint8Array(sig))}`
}

export async function verifyJwt(token, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [headerB64, payloadB64, sigB64] = parts
  try {
    const header = JSON.parse(decoder.decode(b64urlDecode(headerB64)))
    if (header.alg !== 'HS256') return null
    const key = await importHmacKey(secret)
    const sigBytes = b64urlDecode(sigB64)
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      encoder.encode(`${headerB64}.${payloadB64}`),
    )
    if (!valid) return null
    const claims = JSON.parse(decoder.decode(b64urlDecode(payloadB64)))
    if (typeof claims.exp === 'number' && nowSec >= claims.exp) return null
    return claims
  } catch {
    return null
  }
}

export async function sealStatePayload(obj, secret) {
  const key = await importAesKey(secret)
  const iv = new Uint8Array(12)
  crypto.getRandomValues(iv)
  const plaintext = encoder.encode(JSON.stringify(obj))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)
  return `${b64urlEncode(iv)}.${b64urlEncode(new Uint8Array(ciphertext))}`
}

export async function openStatePayload(sealed, secret) {
  if (!sealed || typeof sealed !== 'string') return null
  const parts = sealed.split('.')
  if (parts.length !== 2) return null
  try {
    const key = await importAesKey(secret)
    const iv = b64urlDecode(parts[0])
    const ciphertext = b64urlDecode(parts[1])
    if (iv.length !== 12) return null
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext)
    const obj = JSON.parse(decoder.decode(plaintext))
    if (typeof obj.exp === 'number' && Date.now() >= obj.exp) return null
    return obj
  } catch {
    return null
  }
}

export async function pkceChallengeS256(verifier) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(verifier))
  return b64urlEncode(new Uint8Array(digest))
}

export function parseCookies(cookieHeader) {
  const out = Object.create(null)
  if (!cookieHeader) return out
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx <= 0) continue
    const name = part.slice(0, idx).trim()
    const value = part.slice(idx + 1).trim()
    if (name) out[name] = value
  }
  return out
}

export function buildRevokeSignaturePayload({ roomId, deviceId, tsMs }) {
  return encoder.encode(
    `fcode-relay-revoke-v1|${String(roomId)}|${String(deviceId)}|${Number(tsMs)}`,
  )
}

export function buildRegisterHostKeyPayload({ roomId, hostPublicKeyHex, tsMs }) {
  return encoder.encode(
    `fcode-relay-register-host-key-v1|${String(roomId)}|${String(hostPublicKeyHex)}|${Number(tsMs)}`,
  )
}

function decodeSignatureBytes(value) {
  if (value instanceof Uint8Array) return value.length === 64 ? value : null
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (/^[0-9a-fA-F]{128}$/.test(trimmed)) return hexDecode(trimmed)
  try {
    const decoded = b64urlDecode(trimmed)
    return decoded.length === 64 ? decoded : null
  } catch {
    return null
  }
}

export function canonicalSignatureHex(value) {
  const bytes = decodeSignatureBytes(value)
  return bytes ? hexEncode(bytes) : ''
}

export async function verifyEd25519Signature(publicKeyHex, signature, messageBytes) {
  const publicKeyBytes = hexDecode(String(publicKeyHex || '').trim())
  if (!publicKeyBytes || publicKeyBytes.length !== 32) return false
  const signatureBytes = decodeSignatureBytes(signature)
  if (!signatureBytes) return false
  if (!(messageBytes instanceof Uint8Array)) return false
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      publicKeyBytes,
      { name: 'Ed25519' },
      false,
      ['verify'],
    )
    return await crypto.subtle.verify('Ed25519', key, signatureBytes, messageBytes)
  } catch {
    return false
  }
}

export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}
