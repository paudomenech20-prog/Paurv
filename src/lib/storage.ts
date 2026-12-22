// Emmagatzematge local: IndexedDB com a magatzem principal i una còpia a
// localStorage com a reserva. En llegir, s'agafa la còpia desada més recentment.
import { createStore, get, set, del } from 'idb-keyval';
import type { StateStorage } from 'zustand/middleware';

let idbStore: ReturnType<typeof createStore> | null = null;
const idb = () => {
  if (!idbStore) idbStore = createStore('paurv-db', 'paurv-store');
  return idbStore;
};

const savedAtOf = (raw: string | null | undefined) => {
  if (!raw) return -1;
  try {
    const parsed = JSON.parse(raw);
    return Number(parsed?.state?.savedAt ?? 0);
  } catch {
    return -1;
  }
};

export const storageStatus = { idb: true, local: true, lastError: '' as string };

export const hybridStorage: StateStorage = {
  async getItem(name) {
    let fromIdb: string | null = null;
    let fromLocal: string | null = null;
    try {
      fromIdb = (await get<string>(name, idb())) ?? null;
    } catch (e) {
      storageStatus.idb = false;
      storageStatus.lastError = String(e);
    }
    try {
      fromLocal = localStorage.getItem(name);
    } catch {
      storageStatus.local = false;
    }
    return savedAtOf(fromIdb) >= savedAtOf(fromLocal) ? fromIdb ?? fromLocal : fromLocal;
  },
  async setItem(name, value) {
    let ok = false;
    try {
      localStorage.setItem(name, value);
      ok = true;
    } catch {
      storageStatus.local = false;
    }
    try {
      await set(name, value, idb());
      ok = true;
      storageStatus.idb = true;
    } catch (e) {
      storageStatus.idb = false;
      storageStatus.lastError = String(e);
    }
    if (!ok) throw new Error('No s\u2019han pogut desar les dades');
  },
  async removeItem(name) {
    try {
      localStorage.removeItem(name);
    } catch {
      /* res */
    }
    try {
      await del(name, idb());
    } catch {
      /* res */
    }
  },
};

/** Demana al navegador que no esborri les dades automàticament */
export const requestPersistence = async () => {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* res */
  }
  return false;
};

export const isStandalone = () =>
  (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
