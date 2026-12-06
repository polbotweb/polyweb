/**
 * Validation unique de l'environnement au démarrage (H3, H8).
 *
 * Mode production = `NODE_ENV=production` **ou** `DB_ENV=PROD` (les deux variables sont indépendantes ;
 * l'une sans l'autre est elle-même une erreur). Exception : un serveur de recette local
 * (`SITE_URL` sur la boucle locale, ex. `astro preview` en CI) n'est pas un déploiement.
 *
 * En production, échec immédiat et lisible (liste complète) si un réglage critique manque ou est
 * invalide ; avertissements non bloquants pour l'observabilité et le proxy. En dev/test : inchangé.
 * Appelée depuis le middleware au premier chargement (`assertBootEnv`) et par `pnpm env:check`.
 */
import { Data, Effect } from 'effect';

export interface EnvIssue {
  readonly key: string;
  readonly message: string;
}
export interface EnvReport {
  readonly production: boolean;
  readonly errors: readonly EnvIssue[];
  readonly warnings: readonly EnvIssue[];
}

export class BootConfigError extends Data.TaggedError('BootConfigError')<{ readonly errors: readonly EnvIssue[] }> {
  override get message() {
    return `Configuration de production invalide :\n${this.errors.map((e) => `  - ${e.key} : ${e.message}`).join('\n')}`;
  }
}

type Env = Readonly<Record<string, string | undefined>>;

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const parseUrl = (raw: string | undefined) => {
  try {
    return raw ? new URL(raw) : null;
  } catch {
    return null;
  }
};
const isLoopbackUrl = (raw: string | undefined) => {
  const u = parseUrl(raw);
  return !!u && LOOPBACK.has(u.hostname);
};

/** Le processus tourne-t-il en mode production (hors recette locale) ? */
export function isProductionEnv(env: Env): boolean {
  const prod = env.NODE_ENV === 'production' || (env.DB_ENV ?? '').trim().toUpperCase() === 'PROD';
  if (!prod) return false;
  const site = env.SITE_URL || env.BETTER_AUTH_URL;
  return !(site && isLoopbackUrl(site) && (env.DB_ENV ?? '').trim().toUpperCase() !== 'PROD');
}

/** Entropie minimale d'un secret : longueur et variété (refuse « changeme… » répété). */
const weakSecret = (value: string | undefined, min = 32) => !value || value.length < min || new Set(value).size < 10;

export function validateEnv(env: Env): EnvReport {
  const production = isProductionEnv(env);
  const errors: EnvIssue[] = [];
  const warnings: EnvIssue[] = [];
  const err = (key: string, message: string) => errors.push({ key, message });
  const warn = (key: string, message: string) => warnings.push({ key, message });
  const dbEnv = (env.DB_ENV ?? '').trim().toUpperCase();

  if (!production) {
    if (env.NODE_ENV === 'production' && !dbEnv) warn('DB_ENV', 'absent : la base LOCAL est utilisée (recette locale)');
    return { production, errors, warnings };
  }

  if (weakSecret(env.BETTER_AUTH_SECRET)) err('BETTER_AUTH_SECRET', 'obligatoire, au moins 32 caractères aléatoires (openssl rand -base64 48)');
  for (const key of ['BETTER_AUTH_URL', 'SITE_URL'] as const) {
    const u = parseUrl(env[key]);
    if (!u) err(key, 'obligatoire (URL absolue)');
    else if (u.protocol !== 'https:') err(key, 'doit être en HTTPS en production');
  }
  if (weakSecret(env.CRON_SECRET)) err('CRON_SECRET', 'obligatoire, au moins 32 caractères aléatoires (crons refusés sinon)');
  if (env.POLYWEB_SIGNING_SECRET && weakSecret(env.POLYWEB_SIGNING_SECRET)) err('POLYWEB_SIGNING_SECRET', 'trop court : au moins 32 caractères aléatoires');
  if (!env.POLYWEB_SIGNING_SECRET) warn('POLYWEB_SIGNING_SECRET', 'absent : BETTER_AUTH_SECRET signe aussi les liens (secret distinct recommandé)');
  else if (env.POLYWEB_SIGNING_SECRET === env.BETTER_AUTH_SECRET) warn('POLYWEB_SIGNING_SECRET', 'identique à BETTER_AUTH_SECRET (secret distinct recommandé)');
  if (dbEnv !== 'PROD') err('DB_ENV', `doit valoir PROD en production (actuel : ${dbEnv || 'absent'})`);
  if (env.NODE_ENV !== 'production') err('NODE_ENV', `doit valoir production quand DB_ENV=PROD (actuel : ${env.NODE_ENV ?? 'absent'})`);
  const db = env.DATABASE_URL_PROD;
  if (!db) err('DATABASE_URL_PROD', 'obligatoire');
  else if (!/[?&]sslmode=(require|verify-ca|verify-full)\b/.test(db)) err('DATABASE_URL_PROD', 'TLS obligatoire : ajouter ?sslmode=require (et DATABASE_CA_CERT si l’autorité n’est pas publique)');

  if (!env.SENTRY_DSN) warn('SENTRY_DSN', 'absent : les erreurs serveur ne sont pas remontées');
  if (!env.OTEL_EXPORTER_OTLP_ENDPOINT) warn('OTEL_EXPORTER_OTLP_ENDPOINT', 'absent : pas de traces distribuées');
  if (!env.HEALTH_TOKEN) warn('HEALTH_TOKEN', 'absent : /api/health/ready n’est accessible qu’en direct (sans proxy)');
  if (env.TRUST_PROXY === undefined) warn('TRUST_PROXY', 'non défini : derrière Caddy/Vercel, X-Forwarded-For est ignoré (IP des limites de débit = proxy)');
  if (!env.ALLOWED_HOSTS) warn('ALLOWED_HOSTS', 'vide : seuls SITE_URL et les sites en base sont acceptés (multi-site : lister les hôtes)');
  if (!env.BACKUP_OFFSITE_CMD) warn('BACKUP_OFFSITE_CMD', 'absent : les sauvegardes planifiées restent sur la machine');
  if (!env.BACKUP_AGE_RECIPIENT && !env.BACKUP_GPG_RECIPIENT) warn('BACKUP_AGE_RECIPIENT', 'absent (ni BACKUP_GPG_RECIPIENT) : sauvegardes non chiffrées refusées en production');
  return { production, errors, warnings };
}

/** Programme Effect : échoue avec `BootConfigError` si la configuration de production est invalide. */
export const checkBootEnv = (env: Env = process.env): Effect.Effect<EnvReport, BootConfigError> =>
  Effect.gen(function* () {
    const report = validateEnv(env);
    if (report.errors.length > 0) return yield* new BootConfigError({ errors: report.errors });
    for (const w of report.warnings) yield* Effect.logWarning(`[boot] ${w.key} : ${w.message}`);
    return report;
  });

let verified = false;
/**
 * Garde du premier chargement (middleware) : lève une erreur lisible au lieu de servir une
 * production mal configurée. Mémorisée : ne coûte rien ensuite.
 */
export function assertBootEnv(env: Env = process.env): void {
  if (verified) return;
  const report = validateEnv(env);
  if (report.errors.length > 0) throw new BootConfigError({ errors: report.errors });
  if (report.production) for (const w of report.warnings) console.warn(`[boot] ${w.key} : ${w.message}`);
  verified = true;
}
