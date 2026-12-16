/**
 * POST /api/cron/exports — chaque minute (`CRON_SECRET`) : exports planifiés dus, worker des jobs
 * asynchrones (bail + SKIP LOCKED), imports en attente, purge des fichiers expirés et des
 * métadonnées au-delà de la rétention, rétention de l'analytique de recherche.
 */
import { Effect } from "effect";
import { json } from "@/lib/effect/http";
import { runExportsCron } from "@/core/exports/server/cron";

import { ensureExportsRegistered } from "@/modules/exports";
import { cronRoute } from "@/core/scheduling/server/run";

export const prerender = false;
ensureExportsRegistered();
export const POST = cronRoute("exports", () =>
  Effect.gen(function* () {
    const result = yield* runExportsCron();
    return json({ ok: true, ...result }, { headers: { "cache-control": "no-store" } });
  }),
);
export const GET = POST;
