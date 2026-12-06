/**
 * Limiteur de débit à fenêtre fixe sur store partagé (H2, D1 : PostgreSQL).
 *
 * - Même sémantique qu'avant : `max` requêtes par `window` secondes et par clé, `Retry-After`
 *   calculé sur `resetAt`, gigue ±2 s sur un refus (pas de rafale synchronisée à la remise à zéro).
 * - Store : `getRateLimitStore()` (Postgres par défaut, mémoire sous Vitest). Si le store partagé
 *   est injoignable, repli sur le store mémoire local (plafond 10 000 clés, refus si saturé) et
 *   journalisation : on ne bloque pas tout le site parce qu'une table manque.
 * - Plafonds réglables : la politique (`setRateLimitPolicy`, branchée par `core/ops`) peut
 *   remplacer `{ window, max }` par périmètre (préfixe de clé avant `:`), au niveau plateforme et,
 *   quand l'appelant fournit l'organisation, au niveau de l'organisation.
 */
import { createHash } from 'node:crypto';
import { Effect } from 'effect';
import { MAX_KEY_LENGTH, getFallbackRateLimitStore, getRateLimitStore } from './store';

export interface RateLimitOptions {
  /** Time window in seconds */
  window: number;
  /** Max requests allowed in the window */
  max: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimitContext {
  /** Organisation concernée (active les plafonds propres à l'organisation). */
  readonly organizationId?: string | null;
}

/** Politique de plafonds : renvoie un remplacement pour le périmètre, ou `null` (défaut de l'appelant). */
export type RateLimitPolicy = (scope: string, organizationId: string | null) => Promise<RateLimitOptions | null>;

let policy: RateLimitPolicy | null = null;
export function setRateLimitPolicy(next: RateLimitPolicy | null): void {
  policy = next;
}

/** Périmètre d'une clé : segment avant le premier `:` (`search:public:ip` → `search`). */
export const rateLimitScope = (key: string) => key.split(':')[0] ?? key;

/** Clé bornée : au-delà de 300 caractères, préfixe + empreinte SHA-256 (pas d'inondation par clé géante). */
export const boundedKey = (key: string) =>
  key.length <= MAX_KEY_LENGTH ? key : `${key.slice(0, 200)}#${createHash('sha256').update(key).digest('hex')}`;

let lastFallbackLog = 0;

const resolveOptions = (key: string, opts: RateLimitOptions, ctx?: RateLimitContext) =>
  policy
    ? Effect.tryPromise(() => policy!(rateLimitScope(key), ctx?.organizationId ?? null)).pipe(
        Effect.map((o) => o ?? opts),
        Effect.orElseSucceed(() => opts),
      )
    : Effect.succeed(opts);

/** Programme Effect : compte la requête et décide (ne lève jamais). */
export const checkRateLimitEffect = (key: string, opts: RateLimitOptions, ctx?: RateLimitContext): Effect.Effect<RateLimitResult> =>
  Effect.gen(function* () {
    const effective = yield* resolveOptions(key, opts, ctx);
    const windowMs = effective.window * 1000;
    const k = boundedKey(key);
    const hit = yield* Effect.tryPromise(() => getRateLimitStore().hit(k, windowMs)).pipe(
      Effect.catch((error) =>
        Effect.gen(function* () {
          if (Date.now() - lastFallbackLog > 60_000) {
            lastFallbackLog = Date.now();
            yield* Effect.logWarning('[rate-limit] store partagé injoignable, repli mémoire locale', error);
          }
          return yield* Effect.promise(() => getFallbackRateLimitStore().hit(k, windowMs));
        }),
      ),
    );
    if (hit.count <= effective.max) return { allowed: true, remaining: effective.max - hit.count, resetAt: hit.resetAt };
    // Gigue (±2 s) : empêche de caler les requêtes exactement sur la remise à zéro.
    const jitter = Math.floor(Math.random() * 4000) - 2000;
    return { allowed: false, remaining: 0, resetAt: Math.max(Date.now() + 1000, hit.resetAt + jitter) };
  }).pipe(Effect.withSpan('rate_limit.check', { attributes: { 'rate_limit.scope': rateLimitScope(key) } }));

/** Adaptateur Promise (appelants historiques). */
export function checkRateLimit(key: string, opts: RateLimitOptions, ctx?: RateLimitContext): Promise<RateLimitResult> {
  return Effect.runPromise(checkRateLimitEffect(key, opts, ctx));
}

/** Purge des fenêtres expirées (cron `housekeeping`). */
export const purgeRateLimits = Effect.tryPromise(() => getRateLimitStore().purgeExpired()).pipe(Effect.orElseSucceed(() => 0));

/** Vide toutes les fenêtres — tests uniquement. */
export async function resetRateLimiter(): Promise<void> {
  await getRateLimitStore().clear();
  await getFallbackRateLimitStore().clear();
}
