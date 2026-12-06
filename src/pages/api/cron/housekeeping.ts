/** /api/cron/housekeeping — ménage horaire et rétention (H2, H10, H18). Tâche d'exploitation. */
import { Effect } from "effect";
import { json } from "@/lib/effect/http";
import { cronRoute } from "@/core/scheduling/server/run";
import { runHousekeeping } from "@/core/ops/server/housekeeping";

export const prerender = false;
export const POST = cronRoute("housekeeping", () =>
  Effect.gen(function* () {
    const result = yield* runHousekeeping;
    return json({ ok: true, ...result }, { headers: { "cache-control": "no-store" } });
  }),
);
export const GET = POST;
