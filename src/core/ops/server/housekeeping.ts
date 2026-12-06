/**
 * Ménage horaire (H2, H10, H18) — tâche d'exploitation, continue pendant la maintenance :
 * - limites de débit expirées et journal d'invalidation du cache (> 1 h) ;
 * - rétention généralisée : outbox e-mail (envoyés / échoués / annulés), livraisons de webhooks
 *   terminées, soumissions de formulaires (par formulaire, sinon par organisation, sinon plateforme ;
 *   0 = illimitée), exécutions de crons, rapports CSP, preuves de consentement ;
 * - exports RGPD expirés (fichier privé supprimé, statut `expired`).
 * Les réglages d'organisation priment (lus en SQL dans `ops_settings`) ; suppressions par lots bornés.
 */
import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import { purgeRateLimits } from "@/lib/rate-limit";
import { getInvalidationBus } from "@/lib/store";
import { getOpsSettings } from "./settings";
import { expirePersonalDataExports } from "./privacy";

const BATCH = 5_000;

const affected = (r: unknown): number => {
  const x = r as { rowCount?: number | null; length?: number };
  return typeof x?.rowCount === "number" ? x.rowCount : Array.isArray(r) ? r.length : 0;
};

const orgDays = (key: string, fallback: number) =>
  sql`coalesce((select (s.config->'retention'->>${key})::int from ops_settings s where s.organization_id = o.org), ${fallback})`;

export const runHousekeeping = Effect.gen(function* () {
  const settings = yield* getOpsSettings(null);
  const r = settings.retention;
  const db = getDrizzle();
  const run = (label: string, query: ReturnType<typeof sql>) =>
    dbTry(`ops.housekeeping.${label}`, () => db.execute(query)).pipe(
      Effect.map(affected),
      Effect.catch((error) => Effect.logError(`[housekeeping] ${label} failed`, error).pipe(Effect.as(-1))),
    );

  const rateLimits = yield* purgeRateLimits;
  const invalidations = yield* Effect.tryPromise(() => getInvalidationBus().purge(60 * 60_000)).pipe(Effect.orElseSucceed(() => -1));

  const emailOutbox = yield* run("email_outbox", sql`
    delete from email_outbox where id in (
      select e.id from email_outbox e cross join lateral (select e.organization_id as org) o
      where e.status in ('sent', 'failed', 'cancelled')
        and e.created_at < now() - make_interval(days => ${orgDays("emailOutboxDays", r.emailOutboxDays)})
      limit ${BATCH})`);

  const webhookDeliveries = yield* run("webhook_deliveries", sql`
    delete from webhook_deliveries where id in (
      select d.id from webhook_deliveries d
        join webhooks w on w.id = d.webhook_id
        left join sites st on st.id = w.site_id
        cross join lateral (select st.organization_id as org) o
      where d.status in ('success', 'dead')
        and d.created_at < now() - make_interval(days => ${orgDays("webhookDeliveriesDays", r.webhookDeliveriesDays)})
      limit ${BATCH})`);

  const formSubmissions = yield* run("form_submissions", sql`
    delete from form_submissions where id in (
      select fs.id from form_submissions fs
        join forms f on f.id = fs.form_id
        left join sites st on st.id = f.site_id
        cross join lateral (select st.organization_id as org) o
        cross join lateral (select coalesce(nullif(f.settings->>'retentionDays', '')::int, ${orgDays("formSubmissionsDays", r.formSubmissionsDays)}) as days) k
      where k.days > 0 and fs.created_at < now() - make_interval(days => k.days)
      limit ${BATCH})`);

  const cronRuns = yield* run("cron_runs", sql`delete from cron_runs where id in (select id from cron_runs where started_at < now() - make_interval(days => ${r.cronRunsDays}) limit ${BATCH})`);
  const cspReports = yield* run("csp_reports", sql`delete from csp_reports where last_seen_at < now() - make_interval(days => ${r.cspReportsDays})`);
  const consents = yield* run("cookie_consents", sql`delete from cookie_consents where id in (select id from cookie_consents where created_at < now() - make_interval(days => ${r.consentProofDays}) limit ${BATCH})`);
  const exportsExpired = yield* expirePersonalDataExports.pipe(Effect.orElseSucceed(() => -1));

  return { rateLimits, invalidations, emailOutbox, webhookDeliveries, formSubmissions, cronRuns, cspReports, consents, exportsExpired };
});
