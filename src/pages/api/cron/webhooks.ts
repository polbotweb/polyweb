/**
 * POST /api/cron/webhooks — relance les livraisons de webhooks dues
 * (backoff exponentiel persistant) et reprend l'outbox d'événements non diffusés.
 * À appeler chaque minute.
 */
import { Effect } from 'effect';
import { json } from '@/lib/effect/http';
import { processOutbox } from '@/core/events/outbox';
import { processDueDeliveries } from '@/modules/webhooks/domain/dispatcher';
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("webhooks", () =>
  Effect.gen(function* () {
    const outbox = yield* processOutbox(100);
    const result = yield* processDueDeliveries(100);
    return json({ ok: true, ...outbox, ...result }, { headers: { 'cache-control': 'no-store' } });
  }),
);
export const GET = POST;
