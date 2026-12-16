/**
 * POST /api/cron/banking — tâche banking horaire (chaque tenant s'exécute à son heure réglée,
 * Europe/Paris) : flux et versements (si activés), rapprochement automatique, ancienneté, résumé,
 * purge des fichiers bruts au-delà de la conservation. Idempotent par jour.
 */
import { json } from '@/lib/effect/http';
import { Effect } from 'effect';
import { runBankingCron } from '@/modules/banking/services/cron.service';
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("banking", () =>
  Effect.gen(function* () {
    const result = yield* runBankingCron();
    return json({ ok: true, ...result }, { headers: { 'cache-control': 'no-store' } });
  }),
);
export const GET = POST;
