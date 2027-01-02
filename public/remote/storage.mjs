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

async function withStore(db, storeName, mode, fn) {
  return new Promise((resolve, reject) => {
    let tx
    try {
      tx = db.transaction(storeName, mode)
    } catch (err) {
      db.close()
      reject(err)
      return
    }
    const store = tx.objectStore(storeName)
    let result
    let settled = false
    const fail = (err) => {
      if (settled) return
      settled = true
      db.close()
      reject(err)
    }
    try {
      const req = fn(store)
      if (req && typeof req === 'object' && 'onsuccess' in req) {
        req.onsuccess = () => {
          result = req.result
        }
        req.onerror = () => fail(req.error || new Error('indexedDB request failed'))
      }
    } catch (err) {
      fail(err)
      return
    }
    tx.oncomplete = () => {
      if (settled) return
      settled = true
      db.close()
      resolve(result)
    }
    tx.onerror = () => fail(tx.error || new Error('indexedDB transaction failed'))
    tx.onabort = () => fail(tx.error || new Error('indexedDB transaction aborted'))
  })
}

export async function listPairedComputers() {
  const db = await openDatabase()
  if (!db) {
    return Array.from(memoryDevices.values()).sort((a, b) => (b.pairedAtMs || 0) - (a.pairedAtMs || 0))
  }
  const items = await withStore(db, STORE_DEVICES, 'readonly', (store) => store.getAll())
  return (items || []).sort((a, b) => (b.pairedAtMs || 0) - (a.pairedAtMs || 0))
}

export async function getPairedComputer(deviceId) {
  const db = await openDatabase()
  if (!db) return memoryDevices.get(deviceId) || null
  return (
    (await withStore(db, STORE_DEVICES, 'readonly', (store) => store.get(deviceId))) || null
  )
}

export async function savePairedComputer(record) {
  const db = await openDatabase()
  if (!db) {
    memoryDevices.set(record.deviceId, record)
    return record
  }
  await withStore(db, STORE_DEVICES, 'readwrite', (store) => store.put(record))
  return record
}

export async function deletePairedComputer(deviceId) {
  const db = await openDatabase()
  if (!db) {
    memoryDevices.delete(deviceId)
    return
  }
  await withStore(db, STORE_DEVICES, 'readwrite', (store) => store.delete(deviceId))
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
  const item = await withStore(db, STORE_PREFS, 'readonly', (store) => store.get(key))
  return item ? item.value : fallback
}

export async function setPref(key, value) {
  const db = await openDatabase()
  if (!db) {
    memoryPrefs.set(key, value)
    return
  }
  await withStore(db, STORE_PREFS, 'readwrite', (store) => store.put({ key, value }))
}

export async function reserveTxSeqBlock(key, usedSeq, blockSize = 10_000) {
  const db = await openDatabase()
  if (!db) {
    const raw = memoryPrefs.get(key)
    const stored = Number.isSafeInteger(raw) && raw > 0 ? raw : 0
    const start = Math.max(stored, usedSeq + 1)
    const limit = start + blockSize - 1
    memoryPrefs.set(key, limit + 1)
    return { start, limit }
  }
  return new Promise((resolve, reject) => {
    let result = null
    let settled = false
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      try {
        db.close()
      } catch {
        // Ignore close error.
      }
      fn(value)
    }
    const tx = db.transaction(STORE_PREFS, 'readwrite')
    const store = tx.objectStore(STORE_PREFS)
    const getReq = store.get(key)
    getReq.onsuccess = () => {
      const raw = getReq.result ? getReq.result.value : 0
      const stored = Number.isSafeInteger(raw) && raw > 0 ? raw : 0
      const start = Math.max(stored, usedSeq + 1)
      const limit = start + blockSize - 1
      result = { start, limit }
      store.put({ key, value: limit + 1 })
    }
    getReq.onerror = () => finish(reject, getReq.error || new Error('idb_get_failed'))
    tx.oncomplete = () => finish(resolve, result)
    tx.onerror = () => finish(reject, tx.error || new Error('idb_tx_failed'))
    tx.onabort = () => finish(reject, tx.error || new Error('idb_tx_aborted'))
  })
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
