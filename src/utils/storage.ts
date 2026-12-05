import type { CreationProject } from '../types/studio';

const DB_NAME = 'fusioncanvas_studio_v1';
const STORE_NAME = 'projects';
const KEY_ALL = 'all_projects';
const LS_FALLBACK_KEY = 'fusioncanvas_projects_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadSavedProjects(): Promise<CreationProject[] | null> {
  try {
    const db = await openDb();
    return await new Promise<CreationProject[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(KEY_ALL);
      req.onsuccess = () => {
        const val = req.result;
        resolve(Array.isArray(val) ? (val as CreationProject[]) : null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CreationProject[]) : null;
    } catch {
      return null;
    }
  }
}

export async function saveProjects(projects: CreationProject[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(projects, KEY_ALL);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      // Compact fallback if IndexedDB is blocked in private browsing
      const trimmed = projects.slice(0, 8);
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota error cleanly
    }
  }
}
