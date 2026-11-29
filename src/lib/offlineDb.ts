export interface SyncQueueItem {
  id: string;
  actionType: 'progress' | 'memory' | 'quote' | 'shelf' | 'goal';
  label: string;
  payload: unknown;
  createdAt: number;
  retries: number;
  status: 'queued' | 'failed';
}

const DB_NAME = 'folio-room-db';
const DB_VERSION = 2;
const STORE_STATE = 'state';
const STORE_QUEUE = 'syncQueue';
const STORE_BOOK_TEXTS = 'bookTexts';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE);
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BOOK_TEXTS)) {
        db.createObjectStore(STORE_BOOK_TEXTS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbSaveBookText(bookId: string, content: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BOOK_TEXTS, 'readwrite');
      tx.objectStore(STORE_BOOK_TEXTS).put(content, bookId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB failures in restricted environments
  }
}

export async function idbGetBookText(bookId: string): Promise<string | null> {
  try {
    const db = await openDB();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_BOOK_TEXTS, 'readonly');
      const req = tx.objectStore(STORE_BOOK_TEXTS).get(bookId);
      req.onsuccess = () =>
        resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function idbDeleteBookText(bookId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BOOK_TEXTS, 'readwrite');
      tx.objectStore(STORE_BOOK_TEXTS).delete(bookId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function idbListCachedBookIds(): Promise<string[]> {
  try {
    const db = await openDB();
    return await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction(STORE_BOOK_TEXTS, 'readonly');
      const req = tx.objectStore(STORE_BOOK_TEXTS).getAllKeys();
      req.onsuccess = () =>
        resolve(
          Array.isArray(req.result) ? req.result.map((k) => String(k)) : []
        );
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function idbGetState<T>(key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readonly');
      const req = tx.objectStore(STORE_STATE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function idbSetState<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      tx.objectStore(STORE_STATE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback handled by localStorage
  }
}

export async function idbGetQueue(): Promise<SyncQueueItem[]> {
  try {
    const db = await openDB();
    return await new Promise<SyncQueueItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () =>
        resolve(((req.result as SyncQueueItem[]) || []).sort((a, b) => a.createdAt - b.createdAt));
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function idbEnqueue(item: SyncQueueItem): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore if unavailable
  }
}

export async function idbRemoveQueueItems(ids: string[]): Promise<void> {
  if (!ids.length) return;
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      const store = tx.objectStore(STORE_QUEUE);
      ids.forEach((id) => store.delete(id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function idbUpdateQueueItem(item: SyncQueueItem): Promise<void> {
  await idbEnqueue(item);
}

export async function inspectCacheStatus(): Promise<{
  swActive: boolean;
  cachedAssets: number;
}> {
  const swActive =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker.controller || (await navigator.serviceWorker.getRegistration('/')));

  let cachedAssets = 0;
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      for (const k of keys) {
        const cache = await caches.open(k);
        const entries = await cache.keys();
        cachedAssets += entries.length;
      }
    } catch {
      cachedAssets = 0;
    }
  }
  return { swActive, cachedAssets };
}
