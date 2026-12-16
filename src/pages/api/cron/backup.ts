/** /api/cron/backup — sauvegarde quotidienne chiffrée à l'heure locale réglée (H9). Tâche d'exploitation. */
import { Effect } from "effect";
import { json } from "@/lib/effect/http";
import { cronRoute } from "@/core/scheduling/server/run";
import { runBackup } from "@/core/ops/server/backup";
import { notifyPlatformAdmins } from "@/core/ops/server/alerts";

export const prerender = false;
export const POST = cronRoute("backup", () =>
  Effect.gen(function* () {
    const result = yield* runBackup().pipe(
      Effect.tapError((error) => {
        const day = new Date().toISOString().slice(0, 10);
        const reason = "_tag" in error && error._tag === "BackupError" ? `${error.step}` : "error";
        return notifyPlatformAdmins({ type: "BACKUP_FAILED", resourceType: "backup", resourceId: day, data: { reason }, dedupeKey: `ops:backup-failed:${day}` });
      }),
    );
    return json({ ok: true, ...result }, { headers: { "cache-control": "no-store" } });
  }),
);
export const GET = POST;
