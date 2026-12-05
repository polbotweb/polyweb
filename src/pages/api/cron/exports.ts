/**
 * POST /api/cron/exports — chaque minute (`CRON_SECRET`) : exports planifiés dus, worker des jobs
 * asynchrones (bail + SKIP LOCKED), imports en attente, purge des fichiers expirés et des
 * métadonnées au-delà de la rétention, rétention de l'analytique de recherche.
 */
import { Effect } from "effect";
import { apiRoute, json } from "@/lib/effect/http";
import { requireCron } from "@/lib/effect/cron";
import { runExportsCron } from "@/core/exports/server/cron";

import { ensureExportsRegistered } from "@/modules/exports";

export const prerender = false;
ensureExportsRegistered();
export const POST = apiRoute(({ request }) =>
  Effect.gen(function* () {
    yield* requireCron(request);
    const result = yield* runExportsCron();
    return json({ ok: true, ...result }, { headers: { "cache-control": "no-store" } });
  }),
);
