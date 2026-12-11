/**
 * Sondes de santé (H7) :
 * - liveness : le processus répond (aucune E/S) — cible du HEALTHCHECK Docker ;
 * - readiness : Postgres joignable, migrations à jour, extensions de recherche, stockage, pas en
 *   maintenance ; SMTP absent = « dégradé » signalé sans faire échouer (sauf réglage `smtpRequired`).
 * Autorisation commune : `HEALTH_TOKEN` (Bearer, temps constant), sinon accès direct non proxifié.
 */
import { timingSafeEqual } from 'node:crypto';
import { access, constants } from 'node:fs/promises';
import { Effect } from 'effect';
import { sql } from 'drizzle-orm';
import { checkConnection, getDrizzle, getPoolStats } from '@database/drizzle';
import { getCacheStats } from '@database/cache';
import { pendingMigrations } from '@database/migration-status';
import { checkSmtpConfig } from '@/smtp/env';
import { Storage } from '@/lib/storage';
import { SearchIndex } from '@/lib/search';
import { getOpsSettings, isFlagEnabled } from '@/core/ops/server/settings';
import { latencySummary } from './latency';

const startedAt = Date.now();
export const NO_STORE = { 'Cache-Control': 'no-store' };
export const releaseVersion = () => process.env.POLYWEB_RELEASE?.trim() || process.env.npm_package_version || 'dev';
export const uptimeSeconds = () => Math.floor((Date.now() - startedAt) / 1000);

export function isHealthAuthorized(request: Request, token = process.env.HEALTH_TOKEN): boolean {
  // Sans jeton : seulement les sondes directes (conteneur), pas les requêtes proxifiées.
  if (!token) return !request.headers.get('x-forwarded-for');
  const bearer = request.headers.get('authorization');
  const given = bearer?.startsWith('Bearer ') ? bearer.slice(7) : '';
  if (given.length !== token.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(token));
}

/** Extensions requises par la recherche (migration 0059) : absence = recherche dégradée. */
const REQUIRED_EXTENSIONS = ['unaccent', 'pg_trgm'] as const;
const checkExtensions = () =>
  getDrizzle()
    .execute(sql`select extname from pg_extension where extname in ('unaccent', 'pg_trgm')`)
    .then((r) => {
      const rows = (Array.isArray(r) ? r : ((r as { rows?: unknown[] }).rows ?? [])) as { extname: string }[];
      const present = new Set(rows.map((x) => x.extname));
      return { ok: REQUIRED_EXTENSIONS.every((e) => present.has(e)), missing: REQUIRED_EXTENSIONS.filter((e) => !present.has(e)) as string[] };
    }, () => ({ ok: false, missing: [...REQUIRED_EXTENSIONS] as string[] }));

const withTimeout = <A>(f: () => Promise<A>, fallback: A) => Effect.promise(f).pipe(Effect.timeoutOrElse({ duration: '5 seconds', orElse: () => Effect.succeed(fallback) }));

export interface Readiness {
  readonly ready: boolean;
  readonly status: 'ok' | 'degraded' | 'unavailable';
  readonly body: Record<string, unknown>;
}

export const readiness = Effect.gen(function* () {
  const storage = yield* Storage;
  const search = yield* SearchIndex;
  const [db, uploadsOk] = yield* Effect.all(
    [
      withTimeout(() => checkConnection(), { ok: false, latency: -1 }),
      storage.driver === 'local' ? Effect.promise(() => access('public/uploads', constants.W_OK).then(() => true, () => false)) : Effect.succeed(true),
    ],
    { concurrency: 2 },
  );
  const extensions = db.ok ? yield* withTimeout(checkExtensions, { ok: false, missing: [...REQUIRED_EXTENSIONS] as string[] }) : { ok: false, missing: [...REQUIRED_EXTENSIONS] as string[] };
  const pending = db.ok ? yield* withTimeout(() => pendingMigrations(getDrizzle()).catch(() => null), null) : null;
  const maintenance = db.ok ? yield* isFlagEnabled('maintenance') : false;
  const settings = yield* getOpsSettings(null);
  const smtp = checkSmtpConfig();
  const smtpBlocking = settings.health.smtpRequired && !smtp.ok;
  const ready = db.ok && pending !== null && pending.length === 0 && extensions.ok && uploadsOk && !maintenance && !smtpBlocking;
  const status: Readiness['status'] = !ready ? 'unavailable' : smtp.ok ? 'ok' : 'degraded';
  const cache = getCacheStats();
  return {
    ready,
    status,
    body: {
      status,
      version: releaseVersion(),
      uptime: uptimeSeconds(),
      timestamp: new Date().toISOString(),
      db: { ok: db.ok, latencyMs: db.latency },
      migrations: { ok: pending !== null && pending.length === 0, pending: pending?.length ?? null, next: pending?.slice(0, 5) ?? [] },
      pool: getPoolStats(),
      smtp: { ok: smtp.ok, provider: smtp.provider, required: settings.health.smtpRequired },
      disk: { uploadsWritable: uploadsOk },
      storage: { driver: storage.driver },
      search: { driver: search.driver, extensions: { ok: extensions.ok, missing: extensions.missing } },
      maintenance,
      cache: { size: cache.size, hits: cache.hits, misses: cache.misses, backend: cache.backend },
      latency: latencySummary(),
    },
  } satisfies Readiness;
});
