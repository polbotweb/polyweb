/** Cron exports (chaque minute) : planifications dues, worker, imports, purge, rétention de l'analytique. */
import { Effect } from "effect";
import { processExportJobs, purgeExports } from "./jobs";
import { schedulesService } from "./templates";
import { processImportJobs } from "@/core/imports/server/service";
import { purgeSearchAnalytics } from "@/core/search/server/analytics";

const safe = <A>(label: string, effect: Effect.Effect<A, unknown>, fallback: A) =>
  effect.pipe(Effect.catchCause((cause) => Effect.logError(`[exports-cron] ${label}`, cause).pipe(Effect.as(fallback))));

export const runExportsCron = (now = new Date()) =>
  Effect.gen(function* () {
    const schedules = yield* safe("schedules", schedulesService.runDue(now), { due: 0, started: 0, failed: 0 });
    const jobs = yield* safe("jobs", processExportJobs(), { claimed: 0, completed: 0, failed: 0, deferred: 0 });
    const imports = yield* safe("imports", processImportJobs(), { processed: 0 });
    // Purge horaire (minute 7) — idempotente.
    const purge = now.getUTCMinutes() === 7 ? yield* safe("purge", purgeExports(now), { purgedFiles: 0, removedJobs: 0 }) : null;
    const analytics = now.getUTCMinutes() === 17 ? yield* safe("search-analytics", purgeSearchAnalytics(now), { removed: 0 }) : null;
    return { schedules, jobs, imports, purge, analytics };
  });
