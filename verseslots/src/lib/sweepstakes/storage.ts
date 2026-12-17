import type { SessionSnapshot } from '@sweep';

const KEY = 'homoverse.sweep.demo.v1';
const DB = 'homoverse-sweep-demo';

export type Envelope = { rev: number; snap: SessionSnapshot };

export function loadLocal(): Envelope | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Envelope;
    if (!parsed?.snap || parsed.snap.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocal(envelope: Envelope) {
  localStorage.setItem(KEY, JSON.stringify(envelope));
}

export function clearLocal() {
  localStorage.removeItem(KEY);
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('state')) request.result.createObjectStore('state');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadIdb(): Promise<Envelope | null> {
  try {
    const db = await openDb();
    const value = await new Promise<Envelope | null>((resolve, reject) => {
      const tx = db.transaction('state', 'readonly');
      const request = tx.objectStore('state').get('current');
      request.onsuccess = () => resolve((request.result as Envelope | undefined) ?? null);
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (!value?.snap || value.snap.version !== 1) return null;
    return value;
  } catch {
    return null;
  }
}

export async function saveIdb(envelope: Envelope) {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('state', 'readwrite');
      tx.objectStore('state').put(envelope, 'current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* localStorage still holds the journal */
  }
}

export async function clearIdb() {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('state', 'readwrite');
      tx.objectStore('state').delete('current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* ignore */
  }
}

export async function loadBest(): Promise<Envelope | null> {
  const local = loadLocal();
  const idb = await loadIdb();
  if (!local) return idb;
  if (!idb) return local;
  return idb.rev > local.rev ? idb : local;
}

export async function persist(envelope: Envelope) {
  saveLocal(envelope);
  await saveIdb(envelope);
}
