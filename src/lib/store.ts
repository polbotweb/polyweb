/**
 * Stores partagés des limites de débit et du cache (H2, décision D1 : PostgreSQL, sans Redis).
 *
 * - Limites de débit : `RateLimitStore.hit` incrémente atomiquement un compteur de fenêtre fixe.
 *   `PostgresRateLimitStore` = une ligne par clé dans `rate_limit_buckets`, mise à jour par un seul
 *   UPSERT (aucune course entre instances, aucun verrou applicatif) ; `MemoryRateLimitStore` = repli
 *   local (tests, base indisponible) avec plafond de 10 000 clés et refus si saturé (fail-closed).
 * - Cache : les valeurs restent dans un L1 mémoire par instance (objets riches : `Date`, `Map`…) ;
 *   ce qui est partagé, c'est l'**invalidation** : `CacheInvalidationBus` écrit un préfixe dans
 *   `cache_invalidations` et chaque instance rejoue les nouvelles lignes (scrutation bornée).
 *
 * Sélection : `STORE_BACKEND=postgres|memory` ; défaut `postgres`, sauf sous Vitest (`memory`).
 */
import { randomUUID } from 'node:crypto';

// ─── Sélection du backend ─────────────────────────────────────────────────────

export type StoreBackend = 'postgres' | 'memory';

export function storeBackendFrom(env: Readonly<Record<string, string | undefined>>): StoreBackend {
  const raw = (env.STORE_BACKEND ?? '').trim().toLowerCase();
  if (raw === 'memory' || raw === 'postgres') return raw;
  return env.VITEST ? 'memory' : 'postgres';
}

/** Identifiant de l'instance (ignore ses propres invalidations déjà appliquées localement). */
export const INSTANCE_ID: string = randomUUID();

// ─── Rate-Limit Store ──────────────────────────────────────────────────────────

export interface RateLimitHit {
  /** Nombre de requêtes comptées dans la fenêtre courante (celle-ci incluse) ; `Infinity` = refus (saturé). */
  readonly count: number;
  readonly resetAt: number;
}

export interface RateLimitStore {
  readonly kind: StoreBackend;
  /** Compte une requête pour `key` (fenêtre fixe `windowMs`) et renvoie le compteur. */
  hit(key: string, windowMs: number, now?: number): Promise<RateLimitHit>;
  /** Supprime les fenêtres expirées ; renvoie le nombre de clés purgées. */
  purgeExpired(now?: number): Promise<number>;
  clear(): Promise<void>;
}

export const MEMORY_MAX_ENTRIES = 10_000;
/** Longueur maximale stockée d'une clé (au-delà : préfixe + empreinte). */
export const MAX_KEY_LENGTH = 300;

export class MemoryRateLimitStore implements RateLimitStore {
  readonly kind = 'memory' as const;
  private store = new Map<string, { count: number; resetAt: number }>();
  constructor(private readonly maxEntries = MEMORY_MAX_ENTRIES) {}

  async hit(key: string, windowMs: number, now = Date.now()): Promise<RateLimitHit> {
    const entry = this.store.get(key);
    if (!entry || now >= entry.resetAt) {
      if (!entry && this.store.size >= this.maxEntries) {
        await this.purgeExpired(now);
        // Toujours saturé : refus (anti-inondation du store).
        if (this.store.size >= this.maxEntries) return { count: Number.POSITIVE_INFINITY, resetAt: now + windowMs };
      }
      const fresh = { count: 1, resetAt: now + windowMs };
      this.store.set(key, fresh);
      return { ...fresh };
    }
    entry.count++;
    return { ...entry };
  }

  async purgeExpired(now = Date.now()): Promise<number> {
    let purged = 0;
    for (const [k, v] of this.store) if (now >= v.resetAt) { this.store.delete(k); purged++; }
    return purged;
  }

  async clear() { this.store.clear(); }
  get size() { return this.store.size; }
}

type Executor = { execute: (query: unknown) => Promise<unknown> };
const rowsOf = (r: unknown) => (Array.isArray(r) ? r : ((r as { rows?: unknown[] }).rows ?? [])) as Record<string, unknown>[];

/** Store PostgreSQL : un UPSERT atomique par requête (compteur remis à 1 quand la fenêtre est échue). */
export class PostgresRateLimitStore implements RateLimitStore {
  readonly kind = 'postgres' as const;
  constructor(private readonly db: () => Promise<Executor>) {}

  async hit(key: string, windowMs: number, now = Date.now()): Promise<RateLimitHit> {
    const { sql } = await import('drizzle-orm');
    const db = await this.db();
    const resetAt = new Date(now + windowMs).toISOString();
    const at = new Date(now).toISOString();
    const r = await db.execute(sql`
      insert into rate_limit_buckets as b (key, count, reset_at) values (${key}, 1, ${resetAt}::timestamptz)
      on conflict (key) do update set
        count = case when b.reset_at <= ${at}::timestamptz then 1 else b.count + 1 end,
        reset_at = case when b.reset_at <= ${at}::timestamptz then excluded.reset_at else b.reset_at end
      returning count, reset_at`);
    const row = rowsOf(r)[0]!;
    return { count: Number(row.count), resetAt: new Date(row.reset_at as string | Date).getTime() };
  }

  async purgeExpired(now = Date.now()): Promise<number> {
    const { sql } = await import('drizzle-orm');
    const db = await this.db();
    const r = await db.execute(sql`with d as (delete from rate_limit_buckets where reset_at <= ${new Date(now).toISOString()}::timestamptz returning 1) select count(*)::int as n from d`);
    return Number(rowsOf(r)[0]?.n ?? 0);
  }

  async clear() {
    const { sql } = await import('drizzle-orm');
    await (await this.db()).execute(sql`delete from rate_limit_buckets`);
  }
}

// ─── Cache Store (L1 par instance) ─────────────────────────────────────────────

export interface CacheEntry {
  data: unknown;
  expiresAt: number;
  /** Timestamp when the entry was first cached (for absolute max-age). */
  createdAt: number;
}

export interface CacheStore {
  get(key: string): CacheEntry | undefined;
  set(key: string, entry: CacheEntry): void;
  delete(key: string): void;
  keys(): IterableIterator<string>;
  get size(): number;
  clear(): void;
  /** Move key to end (for LRU). Implementations that don't support ordering can no-op. */
  touch(key: string, entry: CacheEntry): void;
  /** Get the first (oldest) key, for FIFO eviction. */
  firstKey(): string | undefined;
}

export class MemoryCacheStore implements CacheStore {
  private store = new Map<string, CacheEntry>();

  get(key: string) { return this.store.get(key); }
  set(key: string, entry: CacheEntry) { this.store.set(key, entry); }
  delete(key: string) { this.store.delete(key); }
  keys() { return this.store.keys(); }
  get size() { return this.store.size; }
  clear() { this.store.clear(); }
  touch(key: string, entry: CacheEntry) {
    this.store.delete(key);
    this.store.set(key, entry);
  }
  firstKey() { return this.store.keys().next().value; }
}

// ─── Bus d'invalidation partagé ────────────────────────────────────────────────

export interface CacheInvalidationBus {
  readonly kind: StoreBackend;
  /** Diffuse une invalidation (préfixe vide = tout) aux autres instances. */
  publish(prefix: string): Promise<void>;
  /** Renvoie les préfixes invalidés par d'autres instances depuis le dernier appel. */
  poll(): Promise<string[]>;
  /** Purge le journal plus ancien que `olderThanMs`. */
  purge(olderThanMs: number, now?: number): Promise<number>;
}

export class NoopInvalidationBus implements CacheInvalidationBus {
  readonly kind = 'memory' as const;
  async publish() {}
  async poll() { return []; }
  async purge() { return 0; }
}

export class PostgresInvalidationBus implements CacheInvalidationBus {
  readonly kind = 'postgres' as const;
  private lastSeq: number | null = null;
  constructor(private readonly db: () => Promise<Executor>, private readonly origin = INSTANCE_ID) {}

  async publish(prefix: string) {
    const { sql } = await import('drizzle-orm');
    await (await this.db()).execute(sql`insert into cache_invalidations (prefix, origin) values (${prefix.slice(0, MAX_KEY_LENGTH)}, ${this.origin})`);
  }

  async poll(): Promise<string[]> {
    const { sql } = await import('drizzle-orm');
    const db = await this.db();
    if (this.lastSeq === null) {
      // Première scrutation : point de départ = dernière ligne (le L1 d'une instance neuve est vide).
      this.lastSeq = Number(rowsOf(await db.execute(sql`select coalesce(max(seq), 0)::bigint as s from cache_invalidations`))[0]?.s ?? 0);
      return [];
    }
    const rows = rowsOf(await db.execute(sql`select seq, prefix, origin from cache_invalidations where seq > ${this.lastSeq} order by seq limit 1000`));
    if (rows.length === 0) return [];
    this.lastSeq = Number(rows[rows.length - 1]!.seq);
    return rows.filter((r) => r.origin !== this.origin).map((r) => String(r.prefix));
  }

  async purge(olderThanMs: number, now = Date.now()) {
    const { sql } = await import('drizzle-orm');
    const r = await (await this.db()).execute(sql`with d as (delete from cache_invalidations where created_at < ${new Date(now - olderThanMs).toISOString()}::timestamptz returning 1) select count(*)::int as n from d`);
    return Number(rowsOf(r)[0]?.n ?? 0);
  }
}

// ─── Fournisseur ───────────────────────────────────────────────────────────────

const lazyDb = async (): Promise<Executor> => (await import('@database/drizzle')).getDrizzle() as unknown as Executor;

let rateLimitStore: RateLimitStore | null = null;
let fallbackRateLimitStore: MemoryRateLimitStore | null = null;
let cacheStore: CacheStore | null = null;
let invalidationBus: CacheInvalidationBus | null = null;

/** Store des limites de débit (singleton ; backend selon `STORE_BACKEND`). */
export function getRateLimitStore(): RateLimitStore {
  if (!rateLimitStore) rateLimitStore = storeBackendFrom(process.env) === 'postgres' ? new PostgresRateLimitStore(lazyDb) : new MemoryRateLimitStore();
  return rateLimitStore;
}

/** Repli local quand le store partagé est injoignable (même plafond fail-closed). */
export function getFallbackRateLimitStore(): MemoryRateLimitStore {
  if (!fallbackRateLimitStore) fallbackRateLimitStore = new MemoryRateLimitStore();
  return fallbackRateLimitStore;
}

/** Cache L1 (singleton, par instance). */
export function getCacheStore(): CacheStore {
  if (!cacheStore) cacheStore = new MemoryCacheStore();
  return cacheStore;
}

/** Bus d'invalidation (Postgres en production, no-op en mémoire). */
export function getInvalidationBus(): CacheInvalidationBus {
  if (!invalidationBus) invalidationBus = storeBackendFrom(process.env) === 'postgres' ? new PostgresInvalidationBus(lazyDb) : new NoopInvalidationBus();
  return invalidationBus;
}

/** Remplace les stores (tests ou backend personnalisé). */
export function setStores(opts: { rateLimit?: RateLimitStore; cache?: CacheStore; invalidation?: CacheInvalidationBus }) {
  if (opts.rateLimit) rateLimitStore = opts.rateLimit;
  if (opts.cache) cacheStore = opts.cache;
  if (opts.invalidation) invalidationBus = opts.invalidation;
}
