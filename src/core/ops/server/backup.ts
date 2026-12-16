/**
 * Sauvegarde planifiée (H9) : le cron `backup` (toutes les 15 min) déclenche une sauvegarde par jour
 * dès l'heure locale réglée passée (défaut 02:30 Europe/Paris) : `pg_dump` + manifest (+ médias si
 * `BACKUP_MEDIA=true`), chiffrement age/gpg (obligatoire en production), copie externe
 * (`BACKUP_OFFSITE_CMD`), rotation (`keep`), audit `ops.backup.create`. Lancement manuel possible
 * depuis l'écran d'exploitation (`force`).
 */
import { basename } from "node:path";
import { stat } from "node:fs/promises";
import { and, desc, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { getDbUrl } from "@database/env";
import { dbTry } from "@/lib/effect/run";
import { logAuditEventEffect } from "@/lib/audit";
import { isProductionEnv } from "@/lib/effect/boot";
import { BackupError, createBackup } from "@/lib/backup/backup";
import { copyOffsite, encryptArchive, resolveEncryption } from "@/lib/backup/encrypt";
import { cronRuns } from "../schema";
import { getOpsSettings } from "./settings";

/** Date et heure locales (YYYY-MM-DD, HH:MM) dans un fuseau IANA. */
export function localClock(now: Date, timeZone: string): { date: string; time: string } {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Une sauvegarde est due si l'heure locale réglée est passée et qu'aucune n'a réussi ce jour local. */
export const isBackupDue = (clock: { date: string; time: string }, configured: string, lastLocalDate: string | null) => clock.time >= configured && lastLocalDate !== clock.date;

const lastBackupDate = dbTry("ops.backup.last", () =>
  getDrizzle().select({ result: cronRuns.result }).from(cronRuns).where(and(eq(cronRuns.job, "backup"), eq(cronRuns.status, "succeeded"), sql`${cronRuns.result}->>'performed' = 'true'`)).orderBy(desc(cronRuns.startedAt)).limit(1),
).pipe(Effect.map((rows) => (rows[0]?.result?.localDate as string | undefined) ?? null), Effect.orElseSucceed(() => null));

export const runBackup = (options: { readonly force?: boolean; readonly actorId?: string | null; readonly now?: Date } = {}) =>
  Effect.gen(function* () {
    const settings = (yield* getOpsSettings(null)).backup;
    const clock = localClock(options.now ?? new Date(), settings.timeZone);
    if (!options.force) {
      if (!settings.enabled) return { performed: false, reason: "disabled", localDate: clock.date };
      if (!isBackupDue(clock, settings.time, yield* lastBackupDate)) return { performed: false, reason: "not-due", localDate: clock.date };
    }
    const encryption = resolveEncryption(settings.encryption, process.env);
    if (encryption === "off" && isProductionEnv(process.env) && process.env.BACKUP_ALLOW_PLAINTEXT !== "oui") {
      return yield* new BackupError({ step: "encrypt", reason: "sauvegarde non chiffrée refusée en production (BACKUP_AGE_RECIPIENT ou BACKUP_GPG_RECIPIENT)" });
    }
    const created = yield* createBackup({
      databaseUrl: getDbUrl(),
      outDir: process.env.BACKUP_DIR ?? "backups",
      includeMedia: process.env.BACKUP_MEDIA === "true",
      keep: settings.keep,
      release: process.env.POLYWEB_RELEASE ?? null,
    });
    const file = yield* encryptArchive(created.archive, encryption);
    const offsite = yield* copyOffsite(file);
    const bytes = yield* Effect.promise(() => stat(file).then((s) => s.size, () => 0));
    yield* logAuditEventEffect({ userId: options.actorId ?? null, action: "ops.backup.create", resource: "backup", resourceId: basename(file), metadata: { bytes, encryption, offsite, migrations: created.manifest.database.migrations.length, media: created.manifest.media.count, removed: created.removed.length, manual: !!options.force } });
    return { performed: true, localDate: clock.date, file: basename(file), bytes, encryption, offsite, removed: created.removed.length };
  });

/** Dernières sauvegardes (écran d'exploitation). */
export const recentBackups = dbTry("ops.backup.recent", () =>
  getDrizzle().select().from(cronRuns).where(and(eq(cronRuns.job, "backup"), sql`(${cronRuns.result}->>'performed' = 'true' or ${cronRuns.status} = 'failed')`)).orderBy(desc(cronRuns.startedAt)).limit(10),
).pipe(Effect.orElseSucceed(() => [] as (typeof cronRuns.$inferSelect)[]));
