/**
 * POST /api/cron/audit-retention — purge le journal d'audit au-delà de la rétention
 * (`AUDIT_RETENTION_DAYS`, 1 an par défaut). Quotidien, ex. 03:30 Europe/Paris ; idempotent.
 */
import { Effect } from 'effect';
import { json } from '@/lib/effect/http';
import { AppConfig } from '@/lib/effect/config';
import { auditRetentionDays, purgeAuditLog } from '@/core/audit/retention';
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("audit-retention", () =>
  Effect.gen(function* () {
    const days = yield* AppConfig.use((config) => Effect.succeed(auditRetentionDays(config.env)));
    const result = yield* purgeAuditLog(days);
    return json({ ok: true, ...result }, { headers: { 'cache-control': 'no-store' } });
  }),
);
export const GET = POST;
