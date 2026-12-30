/**
 * POST /api/cron/einvoicing — synchronise les statuts AFNOR XP Z12-012 des transmissions ouvertes
 * et relève les factures entrantes de chaque organisation où la facturation électronique est activée.
 * Authentifié par `CRON_SECRET`.
 */
import { Effect } from "effect";
import { json } from "@/lib/effect/http";
import { cronRoute } from "@/core/scheduling/server/run";
import { einvoiceCronService } from "@/modules/einvoicing/services/cron.service";

export const prerender = false;

export const POST = cronRoute("einvoicing", () =>
  Effect.gen(function* () {
    const result = yield* einvoiceCronService.runScheduledSync();
    return json({ ok: true, ...result }, { headers: { "cache-control": "no-store" } });
  }),
);
export const GET = POST;
