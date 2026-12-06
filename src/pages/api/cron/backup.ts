/** /api/cron/backup — sauvegarde quotidienne chiffrée à l'heure locale réglée (H9). Tâche d'exploitation. */
import { Effect } from "effect";
import { json } from "@/lib/effect/http";
import { cronRoute } from "@/core/scheduling/server/run";
import { runBackup } from "@/core/ops/server/backup";

export const prerender = false;
export const POST = cronRoute("backup", () =>
  Effect.gen(function* () {
    const result = yield* runBackup();
    return json({ ok: true, ...result }, { headers: { "cache-control": "no-store" } });
  }),
);
export const GET = POST;
