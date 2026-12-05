/**
 * POST /api/cron/search — chaque minute (`CRON_SECRET`) : rattrapage de la projection admin
 * `search_entries` par point de contrôle (complète l'abonné temps réel), balayage horaire des
 * entrées orphelines (minute 27).
 */
import { Effect } from "effect";
import { apiRoute, json } from "@/lib/effect/http";
import { requireCron } from "@/lib/effect/cron";
import { catchUp, sweep } from "@/core/search/server/indexer";
import { ensureSearchRegistered } from "@/modules/search";

export const prerender = false;
export const POST = apiRoute(({ request }) =>
  Effect.gen(function* () {
    yield* requireCron(request);
    ensureSearchRegistered();
    const indexed = yield* catchUp();
    const swept = new Date().getUTCMinutes() === 27 ? yield* sweep() : null;
    return json({ ok: true, ...indexed, swept }, { headers: { "cache-control": "no-store" } });
  }),
);
