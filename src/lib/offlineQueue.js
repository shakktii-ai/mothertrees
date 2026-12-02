import { openDB } from 'idb';

const DB_NAME = 'mts_offline_db';
const DB_VERSION = 1;
const QUEUE_STORE = 'sync_queue';
const CACHE_STORE = 'reference_cache';

async function getDb() {
  if (typeof window === 'undefined') return null;
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        const store = db.createObjectStore(QUEUE_STORE, { keyPath: 'localId' });
        store.createIndex('status', 'status');
      }
      if (!db.objectStoreNames.contains(CACHE_STORE)) {
        db.createObjectStore(CACHE_STORE, { keyPath: 'key' });
      }
    },
  });
}

export async function cacheReferenceData(key, value) {
  const db = await getDb();
  if (!db) return;
  await db.put(CACHE_STORE, { key, value, updatedAt: new Date().toISOString() });
}

export async function getCachedReferenceData(key) {
  const db = await getDb();
  if (!db) return null;
  const row = await db.get(CACHE_STORE, key);
  return row?.value || null;
}

export async function enqueueOfflineRecord(type, payload) {
  const db = await getDb();
  if (!db) throw new Error('IndexedDB is unavailable');
  const localId = `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const item = {
    localId,
    type, // 'TREE' | 'SEED_LOT' | 'SAPLING'
    payload: { ...payload, clientTempId: payload.clientTempId || localId },
    status: 'PENDING', // 'PENDING' | 'SYNCED' | 'ERROR'
    errorMessage: '',
    createdAt: new Date().toISOString(),
    syncedAt: null,
  };
  await db.put(QUEUE_STORE, item);
  return item;
}

export async function getOfflineQueue() {
  const db = await getDb();
  if (!db) return [];
  const all = await db.getAll(QUEUE_STORE);
  return all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function updateOfflineQueueItem(localId, patch) {
  const db = await getDb();
  if (!db) return;
  const current = await db.get(QUEUE_STORE, localId);
  if (!current) return;
  await db.put(QUEUE_STORE, { ...current, ...patch });
}

export async function removeOfflineQueueItem(localId) {
  const db = await getDb();
  if (!db) return;
  await db.delete(QUEUE_STORE, localId);
}

/**
 * Flush all PENDING/ERROR items in IndexedDB to the server APIs.
 */
export async function syncOfflineQueue() {
  const items = await getOfflineQueue();
  const pending = items.filter((i) => i.status === 'PENDING' || i.status === 'ERROR');
  let syncedCount = 0;
  let errorCount = 0;

  for (const item of pending) {
    try {
      let endpoint = '/api/trees';
      if (item.type === 'SEED_LOT') endpoint = '/api/seeds/lots';
      if (item.type === 'SAPLING') endpoint = '/api/saplings';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Sync failed');
      }
      await updateOfflineQueueItem(item.localId, {
        status: 'SYNCED',
        errorMessage: '',
        syncedAt: new Date().toISOString(),
        serverCode: data.tree?.treeCode || data.lot?.lotCode || data.report?._id || '',
      });
      syncedCount++;
    } catch (err) {
      await updateOfflineQueueItem(item.localId, {
        status: 'ERROR',
        errorMessage: err.message,
      });
      errorCount++;
    }
  }

  return { syncedCount, errorCount };
}
