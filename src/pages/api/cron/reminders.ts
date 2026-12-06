/**
 * POST /api/cron/reminders — exécute les sources de relances des modules (N6-A ; d'abord les
 * relances de factures échues). Idempotent : à appeler une fois par jour (Bearer `CRON_SECRET`).
 * Les e-mails produits passent par `email_outbox`, envoyée par `/api/cron/notifications`.
 */
import { Effect } from 'effect';
import { json } from '@/lib/effect/http';
import { runReminders } from '@/core/notifications/reminders';
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("reminders", () =>
  Effect.gen(function* () {
    const reminders = yield* runReminders();
    return json({ ok: true, reminders }, { headers: { 'cache-control': 'no-store' } });
  }),
);
export const GET = POST;
