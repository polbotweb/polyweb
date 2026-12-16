/**
 * POST /api/cron/notifications — envoie les e-mails de notifications dus (`email_outbox`,
 * retries avec backoff persistant). À appeler chaque minute (Bearer `CRON_SECRET`).
 */
import { Effect } from 'effect';
import { json } from '@/lib/effect/http';
import { processEmailOutbox } from '@/core/notifications/email-outbox';
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("notifications", () =>
  Effect.gen(function* () {
    const emails = yield* processEmailOutbox({ limit: 50 });
    return json({ ok: true, emails }, { headers: { 'cache-control': 'no-store' } });
  }),
);
export const GET = POST;
