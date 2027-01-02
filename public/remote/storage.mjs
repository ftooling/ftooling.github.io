// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Browser IndexedDB store for paired computer manifests and non-extractable
// WebCrypto Ed25519 device keys. Falls back to in-memory storage in non-DOM tests.

const DB_NAME = 'fcode-remote-v1'
const DB_VERSION = 1
const STORE_DEVICES = 'devices'
const STORE_PREFS = 'prefs'

const memoryDevices = new Map()
const memoryPrefs = new Map()

function openDatabase() {
  if (typeof globalThis.indexedDB === 'undefined') {
    return Promise.resolve(null)
  }
  return new Promise((resolve, reject) => {
    const req = globalThis.indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_DEVICES)) {
        db.createObjectStore(STORE_DEVICES, { keyPath: 'deviceId' })
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS, { keyPath: 'key' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('indexedDB open failed'))
  })
}

async function withStore(storeName, mode, fn) {
  const db = await openDatabase()
  if (!db) return fn(null)
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode)
    const store = tx.objectStore(storeName)
    let result
    const req = fn(store)
    if (req && typeof req === 'object' && 'onsuccess' in req) {
      req.onsuccess = () => {
        result = req.result
      }
      req.onerror = () => reject(req.error || new Error('indexedDB request failed'))
    }
    tx.oncomplete = () => {
      db.close()
      resolve(result)
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error || new Error('indexedDB transaction failed'))
    }
  })
}

export async function listPairedComputers() {
  const db = await openDatabase()
  if (!db) {
    return Array.from(memoryDevices.values()).sort((a, b) => (b.pairedAtMs || 0) - (a.pairedAtMs || 0))
  }
  const items = await withStore(STORE_DEVICES, 'readonly', (store) => store.getAll())
  return (items || []).sort((a, b) => (b.pairedAtMs || 0) - (a.pairedAtMs || 0))
}

export async function getPairedComputer(deviceId) {
  const db = await openDatabase()
  if (!db) return memoryDevices.get(deviceId) || null
  return (await withStore(STORE_DEVICES, 'readonly', (store) => store.get(deviceId))) || null
}

export async function savePairedComputer(record) {
  const db = await openDatabase()
  if (!db) {
    memoryDevices.set(record.deviceId, record)
    return record
  }
  await withStore(STORE_DEVICES, 'readwrite', (store) => store.put(record))
  return record
}

export async function deletePairedComputer(deviceId) {
  const db = await openDatabase()
  if (!db) {
    memoryDevices.delete(deviceId)
    return
  }
  await withStore(STORE_DEVICES, 'readwrite', (store) => store.delete(deviceId))
}

export async function markComputerRevoked(deviceId) {
  const existing = await getPairedComputer(deviceId)
  if (!existing) return null
  const updated = { ...existing, revoked: true, revokedAtMs: Date.now() }
  await savePairedComputer(updated)
  return updated
}

export async function getPref(key, fallback = null) {
  const db = await openDatabase()
  if (!db) return memoryPrefs.has(key) ? memoryPrefs.get(key) : fallback
  const item = await withStore(STORE_PREFS, 'readonly', (store) => store.get(key))
  return item ? item.value : fallback
}

export async function setPref(key, value) {
  const db = await openDatabase()
  if (!db) {
    memoryPrefs.set(key, value)
    return
  }
  await withStore(STORE_PREFS, 'readwrite', (store) => store.put({ key, value }))
}

export async function exportDiscoveryManifest() {
  const devices = await listPairedComputers()
  return {
    v: 1,
    exportedAtMs: Date.now(),
    devices: devices.map((d) => ({
      deviceId: d.deviceId,
      label: d.label,
      hostName: d.hostName || d.label,
      relayUrl: d.relayUrl,
      blindRoomId: d.blindRoomId,
      scope: d.scope,
      pairedAtMs: d.pairedAtMs,
      revoked: Boolean(d.revoked),
    })),
  }
}
