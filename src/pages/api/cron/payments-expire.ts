/**
 * POST /api/cron/payments-expire — expire les paiements en ligne échus et prévient les
 * modules propriétaires (ex. réservation en attente d'acompte → EXPIRED), puis relance les
 * remboursements restés sans réponse du fournisseur (core/refunds). Toutes les 5 min.
 */
import { Effect } from 'effect';
import { json } from '@/lib/effect/http';
import { expireDuePayments, isPaymentsEnabled } from '@/core/payments';
import { resumeStaleRefunds } from '@/core/refunds';
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("payments-expire", () =>
  Effect.gen(function* () {
    if (!isPaymentsEnabled()) return json({ ok: true, expired: 0, skipped: 'disabled' }, { headers: { 'cache-control': 'no-store' } });
    const now = new Date();
    const result = yield* expireDuePayments(now, 100);
    const refunds = yield* resumeStaleRefunds(now);
    return json({ ok: true, ...result, refunds }, { headers: { 'cache-control': 'no-store' } });
  }),
);
export const GET = POST;
