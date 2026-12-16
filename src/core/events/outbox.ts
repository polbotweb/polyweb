/**
 * Outbox transactionnelle des événements métier.
 *
 * `recordEvent(tx, name, payload, { organizationId })` écrit l'événement dans `event_outbox`
 * DANS la transaction du changement d'état : il n'existe que si celle-ci est validée.
 * Après COMMIT, `dispatchOutboxEvent` le diffuse sur le bus (webhooks, plugins) ; la ligne
 * n'est marquée diffusée que si tous les abonnés ont réussi, sinon le cron
 * (`processOutbox`) la rediffuse. La mise en file des webhooks est idempotente (unicité
 * webhook + événement) : une rediffusion ne crée pas de seconde livraison.
 *
 * H12 : backoff persistant (`next_attempt_at`, 30 s × 2^(essais-1), plafonné à 6 h) ; après
 * `EVENT_OUTBOX_MAX_ATTEMPTS` essais (défaut 8) la ligne passe en file morte (`status = dead`) et les
 * administrateurs plateforme sont alertés ; relance ou abandon depuis Administration → Exploitation.
 */
import { and, asc, desc, eq, isNull, lte, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { eventOutbox } from "@database/schemas/event-outbox.schema";
import { dbTry } from "@/lib/effect/run";
import type { DbError } from "@/lib/effect/errors";
import { afterCommit, type DbTransaction } from "@/lib/effect/transaction";
import { publishEventEffect, type PolywebEvent, type PolywebEventName } from "./index";

const LOCK_MS = 60_000;
/** Délai avant reprise par le cron : laisse la diffusion post-commit se faire d'abord. */
const GRACE_MS = 30_000;
const BACKOFF_BASE_MS = 30_000;
const BACKOFF_MAX_MS = 6 * 3_600_000;

/** Nombre d'essais avant file morte (`EVENT_OUTBOX_MAX_ATTEMPTS`, 1–50, défaut 8). */
export function eventOutboxMaxAttempts(env: Readonly<Record<string, string | undefined>> = process.env): number {
  const n = Number(env.EVENT_OUTBOX_MAX_ATTEMPTS);
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : 8;
}
/** Délai avant le prochain essai après `attempts` échecs. */
export const outboxBackoffMs = (attempts: number) => Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, attempts - 1));

export type OutboxDispatch = "dispatched" | "skipped" | "failed";

/** Diffuse une ligne de l'outbox (verrou court ; sans effet si déjà diffusée ou prise). */
export const dispatchOutboxEvent = (id: string): Effect.Effect<OutboxDispatch> =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const now = new Date();
    const [row] = yield* dbTry("events.outbox.claim", () =>
      db
        .update(eventOutbox)
        .set({ lockedUntil: new Date(now.getTime() + LOCK_MS), attempts: sql`${eventOutbox.attempts} + 1` })
        .where(and(eq(eventOutbox.id, id), eq(eventOutbox.status, "pending"), isNull(eventOutbox.dispatchedAt), or(isNull(eventOutbox.lockedUntil), lte(eventOutbox.lockedUntil, now))))
        .returning(),
    );
    if (!row) return "skipped" as const;
    const event: PolywebEvent = { id: row.id, name: row.name as PolywebEventName, occurredAt: row.occurredAt.toISOString(), siteId: null, organizationId: row.organizationId, payload: row.payload };
    const failures = yield* publishEventEffect(event);
    if (failures === 0) {
      yield* dbTry("events.outbox.settle", () => db.update(eventOutbox).set({ status: "dispatched", dispatchedAt: new Date(), lockedUntil: null, nextAttemptAt: null, lastError: null }).where(eq(eventOutbox.id, row.id)));
      return "dispatched" as const;
    }
    const dead = row.attempts >= eventOutboxMaxAttempts();
    const lastError = `${failures} abonné(s) en échec`;
    yield* dbTry("events.outbox.settle", () =>
      db
        .update(eventOutbox)
        .set(dead ? { status: "dead", deadAt: new Date(), lockedUntil: null, nextAttemptAt: null, lastError } : { lockedUntil: null, nextAttemptAt: new Date(Date.now() + outboxBackoffMs(row.attempts)), lastError })
        .where(eq(eventOutbox.id, row.id)),
    );
    if (dead) {
      yield* Effect.logWarning("[events] outbox event dead", { id: row.id, name: row.name, attempts: row.attempts });
      const { notifyPlatformAdmins } = yield* Effect.promise(() => import("@/core/ops/server/alerts"));
      yield* notifyPlatformAdmins({ type: "EVENT_DEAD", resourceType: "event_outbox", resourceId: row.id, data: { name: row.name, attempts: row.attempts }, dedupeKey: `ops:event-dead:${row.id}:${row.attempts}` });
    }
    return "failed" as const;
  }).pipe(
    Effect.catchCause((cause) => Effect.logError("[events] outbox dispatch failed", cause).pipe(Effect.as("failed" as const))),
    Effect.withSpan("events.outbox.dispatch", { attributes: { "event.id": id } }),
  );

/**
 * Enregistre un événement dans la transaction courante ; diffusion programmée après COMMIT.
 * À utiliser pour tout événement métier émis par un changement d'état transactionnel.
 */
export const recordEvent = (
  tx: DbTransaction,
  name: PolywebEventName,
  payload: Record<string, unknown>,
  options: { readonly organizationId: string | null },
): Effect.Effect<string, DbError> =>
  Effect.gen(function* () {
    const [row] = yield* dbTry("events.outbox.record", () =>
      tx.insert(eventOutbox).values({ name, organizationId: options.organizationId, payload }).returning({ id: eventOutbox.id }),
    );
    yield* afterCommit(tx, dispatchOutboxEvent(row.id));
    return row.id;
  });

/** Reprise (cron) des événements validés mais non diffusés : crash, abonné en échec. */
export const processOutbox = (limit = 100) =>
  Effect.gen(function* () {
    const now = new Date();
    const due = yield* dbTry("events.outbox.due", () =>
      getDrizzle()
        .select({ id: eventOutbox.id })
        .from(eventOutbox)
        .where(
          and(
            eq(eventOutbox.status, "pending"),
            isNull(eventOutbox.dispatchedAt),
            lte(eventOutbox.occurredAt, new Date(now.getTime() - GRACE_MS)),
            or(isNull(eventOutbox.nextAttemptAt), lte(eventOutbox.nextAttemptAt, now)),
            or(isNull(eventOutbox.lockedUntil), lte(eventOutbox.lockedUntil, now)),
          ),
        )
        .orderBy(asc(eventOutbox.occurredAt))
        .limit(limit),
    );
    const outcomes = yield* Effect.forEach(due, (d) => dispatchOutboxEvent(d.id), { concurrency: 4 });
    return { outboxProcessed: outcomes.length, outboxFailed: outcomes.filter((o) => o === "failed").length };
  });

/** File morte (écran d'exploitation, plateforme). */
export const listDeadEvents = (limit = 50) =>
  dbTry("events.outbox.dead", () =>
    getDrizzle()
      .select({ id: eventOutbox.id, name: eventOutbox.name, organizationId: eventOutbox.organizationId, occurredAt: eventOutbox.occurredAt, deadAt: eventOutbox.deadAt, attempts: eventOutbox.attempts, lastError: eventOutbox.lastError })
      .from(eventOutbox)
      .where(eq(eventOutbox.status, "dead"))
      .orderBy(desc(eventOutbox.deadAt))
      .limit(limit),
  );

export const countOutboxBacklog = dbTry("events.outbox.backlog", () =>
  getDrizzle()
    .select({ pending: sql<number>`count(*) filter (where ${eventOutbox.status} = 'pending')::int`, dead: sql<number>`count(*) filter (where ${eventOutbox.status} = 'dead')::int` })
    .from(eventOutbox),
).pipe(Effect.map((rows) => rows[0] ?? { pending: 0, dead: 0 }));

/** Relance : remet l'événement en file (compteur à zéro) ; idempotent côté webhooks. */
export const retryDeadEvent = (id: string) =>
  dbTry("events.outbox.retry", () =>
    getDrizzle().update(eventOutbox).set({ status: "pending", attempts: 0, nextAttemptAt: null, deadAt: null, lockedUntil: null, lastError: null }).where(and(eq(eventOutbox.id, id), eq(eventOutbox.status, "dead"))).returning({ id: eventOutbox.id }),
  ).pipe(Effect.map((rows) => rows.length > 0));

/** Abandon : supprime l'événement mort (journalisé par l'appelant). */
export const abandonDeadEvent = (id: string) =>
  dbTry("events.outbox.abandon", () => getDrizzle().delete(eventOutbox).where(and(eq(eventOutbox.id, id), eq(eventOutbox.status, "dead"))).returning({ id: eventOutbox.id })).pipe(Effect.map((rows) => rows.length > 0));
