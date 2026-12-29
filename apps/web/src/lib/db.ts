/**
 * Persistence.
 *  • Opened from the PC app (hub): the library lives on the PC (/store/…), so Brave, Edge, the TV
 *    browser and phones on the Wi-Fi all share one Morich OTT. IndexedDB keeps a local copy.
 *  • Elsewhere: IndexedDB (memory fallback on very old TVs).
 */
import { createStore, get, set, del } from 'idb-keyval';

let store: ReturnType<typeof createStore> | null = null;
const mem = new Map<string, unknown>();
try {
  store = createStore('janala', 'kv');
} catch {
  store = null;
}

const isLocalOnly = (k: string) => k === 'progress' || k === 'prefs' || k.startsWith('watch') || k.startsWith('fav') || k.startsWith('history');
export const onHub = typeof window !== 'undefined' && (window as unknown as { __BDIX_HUB__?: boolean }).__BDIX_HUB__ === true;
const hubUrl = (key: string) => `/store/${encodeURIComponent(key)}`;

async function local<T>(key: string): Promise<T | undefined> {
  if (!store) return mem.get(key) as T | undefined;
  try {
    return (await get(key, store)) as T | undefined;
  } catch {
    return mem.get(key) as T | undefined;
  }
}

async function saveLocal(key: string, value: unknown) {
  mem.set(key, value);
  if (!store) return;
  try {
    await set(key, value, store);
  } catch {
    /* quota / private mode: keep in memory */
  }
}

// writes to the PC are queued per key so a slow big write can't land after a newer one
const pending = new Map<string, Promise<unknown>>();
function saveHub(key: string, value: unknown) {
  const prev = pending.get(key) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(() => fetch(hubUrl(key), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value ?? null) }))
    .catch(() => {});
  pending.set(key, next);
  return next;
}

export const db = {
  async get<T>(key: string): Promise<T | undefined> {
    const isBig = key.startsWith('items:') || key === 'metas';
    if (onHub && isBig) {
      const cached = await local<T>(key);
      if (cached !== undefined) {
        try {
          const tsKey = 'm_sync_' + key;
          const last = Number(localStorage.getItem(tsKey) || 0);
          if (Date.now() - last > 1800000) {
            localStorage.setItem(tsKey, String(Date.now()));
            fetch(hubUrl(key), { cache: 'default' })
              .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : undefined))
              .then((v) => { if (v !== undefined) saveLocal(key, v); })
              .catch(() => {});
          }
        } catch {}
        return cached;
      }
    }
    if (onHub && !isLocalOnly(key)) {
      try {
        const r = await fetch(hubUrl(key), { cache: isBig ? 'default' : 'no-store' });
        if (r.ok && (r.headers.get('content-type') ?? '').includes('json')) {
          const v = (await r.json()) as T;
          saveLocal(key, v);
          if (isBig) { try { localStorage.setItem('m_sync_' + key, String(Date.now())); } catch {} }
          return v;
        }
        if (r.status === 404) {
          const old = await local<T>(key);
          if (old !== undefined) saveHub(key, old);
          return old;
        }
      } catch {
        /* hub unreachable -> local copy */
      }
    }
    return local<T>(key);
  },
  async set(key: string, value: unknown) {
    await saveLocal(key, value);
    if (onHub && !isLocalOnly(key)) saveHub(key, value);
  },
  async del(key: string) {
    mem.delete(key);
    if (store) await del(key, store).catch(() => {});
    if (onHub && !isLocalOnly(key)) fetch(hubUrl(key), { method: 'DELETE' }).catch(() => {});
  },
};
