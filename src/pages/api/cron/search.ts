/**
 * POST /api/cron/search — chaque minute (`CRON_SECRET`) : rattrapage de la projection admin
 * `search_entries` par point de contrôle (complète l'abonné temps réel), balayage horaire des
 * entrées orphelines (minute 27).
 */
import { Effect } from "effect";
import { json } from "@/lib/effect/http";
import { catchUp, sweep } from "@/core/search/server/indexer";
import { ensureSearchRegistered } from "@/modules/search";
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
export const POST = cronRoute("search", () =>
  Effect.gen(function* () {
    ensureSearchRegistered();
    const indexed = yield* catchUp();
    const swept = new Date().getUTCMinutes() === 27 ? yield* sweep() : null;
    return json({ ok: true, ...indexed, swept }, { headers: { "cache-control": "no-store" } });
  }),
);
export const GET = POST;
