/**
 * Cache TTL des loaders DB (H2, D1).
 *
 * Valeurs : L1 mémoire par instance (coalescence des requêtes, LRU, âge absolu 30 min).
 * Invalidation : partagée entre instances via `cache_invalidations` (PostgreSQL) — une instance
 * qui invalide applique localement tout de suite et publie le préfixe ; les autres rejouent le
 * journal au plus tard `CACHE_SYNC_MS` (défaut 2 s) après, avant de servir une entrée en cache.
 * Voir src/lib/store.ts.
 */

import { getCacheStore, getInvalidationBus } from '@/lib/store';

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_AGE_MS = 30 * 60 * 1000;   // 30 minutes absolute max (prevents infinite sliding)
const MAX_ENTRIES = 500;

const inflight = new Map<string, Promise<unknown>>();

/** Délai maximal de propagation d'une invalidation entre instances (ms). */
const SYNC_MS = (() => {
  const n = Number(process.env.CACHE_SYNC_MS);
  return Number.isInteger(n) && n >= 100 && n <= 60_000 ? n : 2_000;
})();
let lastSync = 0;
let syncing: Promise<void> | null = null;
let lastSyncErrorLog = 0;

function invalidateLocal(prefix?: string): void {
  const store = getCacheStore();
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

/** Rejoue les invalidations des autres instances (au plus une scrutation par `SYNC_MS`). */
export function syncInvalidations(force = false): Promise<void> {
  const bus = getInvalidationBus();
  if (bus.kind === 'memory') return Promise.resolve();
  if (!force && Date.now() - lastSync < SYNC_MS) return Promise.resolve();
  if (syncing) return syncing;
  lastSync = Date.now();
  syncing = bus
    .poll()
    .then((prefixes) => {
      for (const prefix of prefixes) invalidateLocal(prefix);
    })
    .catch((error) => {
      // Base indisponible : on garde le L1 (âge absolu borné) et on réessaie au prochain délai.
      if (Date.now() - lastSyncErrorLog > 60_000) {
        lastSyncErrorLog = Date.now();
        console.warn('[cache] synchronisation des invalidations impossible', error instanceof Error ? error.message : error);
      }
    })
    .finally(() => {
      syncing = null;
    });
  return syncing;
}

// ─── Cache statistics (debug / monitoring) ────────────────────────────────────
let hits = 0;
let misses = 0;

/** Return cache hit/miss statistics. */
export function getCacheStats() {
  const store = getCacheStore();
  return { hits, misses, size: store.size, inflight: inflight.size, backend: getInvalidationBus().kind };
}

// Cleanup expired entries every 2 minutes
let cleanupInterval: ReturnType<typeof setInterval> | null = setInterval(() => {
  const now = Date.now();
  const store = getCacheStore();
  for (const key of store.keys()) {
    const entry = store.get(key);
    if (entry && now >= entry.expiresAt) store.delete(key);
  }
}, 2 * 60 * 1000);
cleanupInterval.unref();

/** Stop the cache cleanup interval. Call during graceful shutdown. */
export function shutdownCache(): void {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
  getCacheStore().clear();
  inflight.clear();
}

/**
 * Wrap an async function with a TTL cache.
 *
 * - Coalesces concurrent calls to the same key (single DB query).
 * - Evicts oldest entries when MAX_ENTRIES is exceeded (FIFO).
 *
 * @param keyFn  Builds the cache key from the original arguments
 * @param fn     The original async function to cache
 * @param ttlMs  Time-to-live in milliseconds (default 5 min)
 */
export function cached<Args extends unknown[], R>(
  keyFn: (...args: Args) => string,
  fn: (...args: Args) => Promise<R>,
  ttlMs = DEFAULT_TTL_MS,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    await syncInvalidations();
    const key = keyFn(...args);
    const store = getCacheStore();
    const entry = store.get(key);

    if (entry && Date.now() < entry.expiresAt) {
      // Enforce absolute max-age — stale entries cannot live forever via sliding TTL
      if (entry.createdAt && Date.now() - entry.createdAt >= MAX_AGE_MS) {
        store.delete(key);
      } else {
        hits++;
        entry.expiresAt = Date.now() + ttlMs; // Sliding TTL — refresh on hit
        store.touch(key, entry); // Move to end → LRU
        return entry.data as R;
      }
    }

    // Return existing in-flight promise if one exists (coalescing)
    const pending = inflight.get(key);
    if (pending) return pending as Promise<R>;

    misses++;
    const promise = fn(...args).then((data) => {
      const s = getCacheStore();
      // Evict oldest entries if over limit
      if (s.size >= MAX_ENTRIES) {
        const firstKey = s.firstKey();
        if (firstKey !== undefined) s.delete(firstKey);
      }
      s.set(key, { data, expiresAt: Date.now() + ttlMs, createdAt: Date.now() });
      inflight.delete(key);
      return data;
    }).catch((err) => {
      inflight.delete(key);
      throw err;
    });

    inflight.set(key, promise);
    return promise;
  };
}

/**
 * Invalidate cache entries.
 *
 * - No argument → clears everything
 * - With `prefix` → removes keys starting with that prefix
 */
export function invalidateCache(prefix?: string): void {
  invalidateLocal(prefix);
  const bus = getInvalidationBus();
  if (bus.kind === 'memory') return;
  // Diffusion aux autres instances (asynchrone : l'appelant n'attend pas la base).
  void bus.publish(prefix ?? '').catch((error) => {
    console.warn('[cache] diffusion de l\'invalidation impossible', error instanceof Error ? error.message : error);
  });
}
