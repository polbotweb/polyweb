/**
 * Registre des tâches planifiées (H10) — source unique de l'inventaire : route, fréquence (cron UTC),
 * module, pause en maintenance. `pnpm cron:generate` en dérive `docs/cron.md`, `vercel.json` et les
 * exemples crontab / systemd ; un test vérifie que chaque route `src/pages/api/cron/*` est déclarée.
 */
import { createHash } from "node:crypto";

export interface CronJobDefinition {
  /** Identifiant stable (= nom du fichier de route). */
  readonly key: string;
  /** Expression cron à 5 champs, en UTC (convention Vercel / systemd OnCalendar converti). */
  readonly schedule: string;
  readonly module: string;
  readonly description: { readonly fr: string; readonly en: string };
  /** Tâche d'exploitation : continue pendant la maintenance (sauvegarde, ménage, sondes). */
  readonly ops?: boolean;
  /** Durée maximale indicative (journal, alerte « bloquée ») ; défaut 5 min. */
  readonly maxDurationSeconds?: number;
}

const registry = new Map<string, CronJobDefinition>();
const CRON_FIELD = /^(\*|\d+(-\d+)?)(\/\d+)?(,(\*|\d+(-\d+)?)(\/\d+)?)*$/;

export function isCronExpression(expr: string): boolean {
  const parts = expr.trim().split(/\s+/);
  return parts.length === 5 && parts.every((p) => CRON_FIELD.test(p));
}

export function registerCronJob(definition: CronJobDefinition): void {
  if (!/^[a-z0-9-]{2,60}$/.test(definition.key)) throw new Error(`[scheduling] clé invalide : ${definition.key}`);
  if (!isCronExpression(definition.schedule)) throw new Error(`[scheduling] fréquence invalide pour ${definition.key} : ${definition.schedule}`);
  const existing = registry.get(definition.key);
  if (existing && existing !== definition) throw new Error(`[scheduling] tâche déjà déclarée : ${definition.key}`);
  registry.set(definition.key, definition);
}

export const listCronJobs = (): CronJobDefinition[] => [...registry.values()].sort((a, b) => a.key.localeCompare(b.key));
export const getCronJob = (key: string) => registry.get(key);
export const cronPath = (key: string) => `/api/cron/${key}`;

/** Clé du verrou consultatif Postgres (espace 7261, entier signé 32 bits dérivé de la clé). */
export const CRON_LOCK_CLASS = 7261;
export function cronLockKey(key: string): number {
  return createHash("sha256").update(`cron:${key}`).digest().readInt32BE(0);
}
