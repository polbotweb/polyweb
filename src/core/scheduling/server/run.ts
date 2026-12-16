/**
 * Exécution d'une tâche planifiée (H10) :
 * 1. authentification `CRON_SECRET` (`requireCron`) ;
 * 2. pause pendant la maintenance, sauf tâches d'exploitation (`ops`) ;
 * 3. verrou consultatif Postgres de session (`pg_try_advisory_lock`) : deux ticks ou deux réplicas
 *    ne lancent jamais le même travail en parallèle (le second est journalisé `skipped`) ;
 * 4. journal `cron_runs` (début, fin, durée, issue, requestId, résumé borné, erreur sans PII).
 * Les routes exposent GET (Vercel Cron) et POST (crontab / systemd), même secret.
 */
import { desc, eq, sql } from "drizzle-orm";
import { Cause, Effect } from "effect";
import type { APIContext, APIRoute } from "astro";
import { getDrizzle, getPgClient } from "@database/drizzle";
import { apiRoute, json } from "@/lib/effect/http";
import type { AppServices } from "@/lib/effect/runtime";
import { requireCron } from "@/lib/effect/cron";
import { dbTry } from "@/lib/effect/run";
import { isFlagEnabled } from "@/core/ops/server/settings";
import { cronRuns, type CronRunStatus } from "@/core/ops/schema";
import { CRON_LOCK_CLASS, cronLockKey, getCronJob, listCronJobs } from "../registry";
import "../jobs";

const RESULT_MAX = 4_000;

const summarize = async (response: Response): Promise<Record<string, unknown>> => {
  const out: Record<string, unknown> = { status: response.status };
  try {
    const text = await response.clone().text();
    if (text && text.length <= RESULT_MAX) {
      const parsed = JSON.parse(text) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) Object.assign(out, parsed);
    }
  } catch { /* corps non JSON : statut seul */ }
  return out;
};

const errorLabel = (cause: unknown) => {
  const e = cause as { _tag?: string; code?: string; name?: string } | null;
  return String(e?._tag ?? e?.code ?? e?.name ?? "Error").slice(0, 120);
};

const startRun = (job: string, requestId: string | null, status: CronRunStatus = "running") =>
  dbTry("cron.run.start", () => getDrizzle().insert(cronRuns).values({ job, status, requestId }).returning({ id: cronRuns.id })).pipe(
    Effect.map((rows) => rows[0]?.id ?? null),
    Effect.orElseSucceed(() => null),
  );

const finishRun = (id: string | null, started: number, status: CronRunStatus, result: Record<string, unknown>, error: string | null) =>
  id
    ? dbTry("cron.run.finish", () => getDrizzle().update(cronRuns).set({ status, finishedAt: new Date(), durationMs: Math.round(performance.now() - started), result, error }).where(eq(cronRuns.id, id))).pipe(
        Effect.asVoid,
        Effect.orElseSucceed(() => undefined),
      )
    : Effect.void;

/** Verrou de session tenu sur une connexion dédiée du pool, libéré quoi qu'il arrive. */
const withJobLock = <A, E, R>(key: string, body: Effect.Effect<A, E, R>) =>
  Effect.acquireUseRelease(
    Effect.tryPromise(async () => {
      const client = await getPgClient();
      try {
        const res = await client.query<{ ok: boolean }>("SELECT pg_try_advisory_lock($1, $2) AS ok", [CRON_LOCK_CLASS, cronLockKey(key)]);
        return { client, locked: res.rows[0]?.ok === true };
      } catch (err) {
        client.release();
        throw err;
      }
    }),
    ({ locked }): Effect.Effect<{ readonly locked: true; readonly value: A } | { readonly locked: false }, E, R> =>
      locked ? Effect.map(body, (value) => ({ locked: true as const, value })) : Effect.succeed({ locked: false as const }),
    ({ client, locked }) =>
      Effect.promise(async () => {
        if (locked) await client.query("SELECT pg_advisory_unlock($1, $2)", [CRON_LOCK_CLASS, cronLockKey(key)]).catch(() => undefined);
        client.release();
      }),
  );

/** Exécute `program` sous le contrôle de la planification (sans l'authentification HTTP). */
export const runScheduledJob = <E>(key: string, requestId: string | null, program: Effect.Effect<Response, E, AppServices>) =>
  Effect.gen(function* () {
    const def = getCronJob(key);
    if (!def) return yield* Effect.die(new Error(`[scheduling] tâche non déclarée : ${key}`));
    if (!def.ops && (yield* isFlagEnabled("maintenance"))) {
      const id = yield* startRun(key, requestId, "skipped");
      yield* finishRun(id, performance.now(), "skipped", { reason: "maintenance" }, null);
      return json({ ok: true, skipped: "maintenance" }, { headers: { "cache-control": "no-store" } });
    }
    const started = performance.now();
    const outcome = yield* withJobLock(
      key,
      Effect.gen(function* () {
        const id = yield* startRun(key, requestId);
        const exit = yield* Effect.exit(program);
        if (exit._tag === "Success") {
          const response = exit.value;
          const result = yield* Effect.promise(() => summarize(response));
          yield* finishRun(id, started, response.status >= 500 ? "failed" : "succeeded", result, response.status >= 500 ? `HTTP ${response.status}` : null);
          return response;
        }
        const failure = Cause.findErrorOption(exit.cause);
        yield* finishRun(id, started, "failed", {}, failure._tag === "Some" ? errorLabel(failure.value) : "Defect");
        return yield* Effect.failCause(exit.cause);
      }),
    );
    if (!outcome.locked) {
      const id = yield* startRun(key, requestId, "skipped");
      yield* finishRun(id, started, "skipped", { reason: "locked" }, null);
      return json({ ok: true, skipped: "locked" }, { headers: { "cache-control": "no-store" } });
    }
    return outcome.value;
  });

/** Route cron complète : GET et POST, authentifiés, verrouillés, journalisés. */
export function cronRoute<E>(key: string, handler: (context: APIContext) => Effect.Effect<Response, E, AppServices>): APIRoute {
  return apiRoute((context) =>
    Effect.gen(function* () {
      yield* requireCron(context.request);
      return yield* runScheduledJob(key, (context.locals as { requestId?: string }).requestId ?? null, handler(context));
    }),
  );
}

/** Dernière exécution de chaque tâche (écran d'exploitation). */
export const lastCronRuns = Effect.gen(function* () {
  const rows = yield* dbTry("cron.runs.last", () =>
    getDrizzle()
      .selectDistinctOn([cronRuns.job])
      .from(cronRuns)
      .orderBy(cronRuns.job, desc(cronRuns.startedAt)),
  ).pipe(Effect.orElseSucceed(() => [] as (typeof cronRuns.$inferSelect)[]));
  const failures = yield* dbTry("cron.runs.failures", () =>
    getDrizzle()
      .select({ job: cronRuns.job, n: sql<number>`count(*)::int` })
      .from(cronRuns)
      .where(sql`${cronRuns.status} = 'failed' and ${cronRuns.startedAt} > now() - interval '24 hours'`)
      .groupBy(cronRuns.job),
  ).pipe(Effect.orElseSucceed(() => [] as { job: string; n: number }[]));
  const byJob = new Map(rows.map((r) => [r.job, r]));
  const failed = new Map(failures.map((f) => [f.job, f.n]));
  return listCronJobs().map((def) => ({ def, last: byJob.get(def.key) ?? null, failures24h: failed.get(def.key) ?? 0 }));
});
