import { pgTable, text, varchar, timestamp, jsonb, integer, index, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const EVENT_OUTBOX_STATUSES = ["pending", "dispatched", "dead"] as const;
export type EventOutboxStatus = (typeof EVENT_OUTBOX_STATUSES)[number];

/**
 * Outbox transactionnelle des événements métier (`core/events/outbox`).
 * Une ligne est écrite dans la MÊME transaction que le changement d'état : l'événement
 * n'existe que si l'écriture est validée (pas de webhook fantôme sur ROLLBACK). Elle est
 * diffusée après commit puis, en cas d'échec ou de redémarrage, par le cron des webhooks.
 * `id` = identifiant de l'événement : la mise en file des livraisons est idempotente
 * (unicité `webhook_id` + `event_id`), donc chaque webhook reçoit l'événement une seule fois.
 * Depuis 0060 (H12) : `status` (pending → dispatched | dead), backoff persistant `next_attempt_at`,
 * file morte après N essais (réglable, défaut 8) avec relance / abandon depuis l'admin.
 */
export const eventOutbox = pgTable(
  "event_outbox",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    name: varchar("name", { length: 80 }).notNull(),
    /** Tenant ERP (`null` = plateforme). */
    organizationId: text("organization_id"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    dispatchedAt: timestamp("dispatched_at", { withTimezone: true }),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    attempts: integer("attempts").default(0).notNull(),
    lastError: varchar("last_error", { length: 500 }),
    status: varchar("status", { length: 12 }).$type<EventOutboxStatus>().default("pending").notNull(),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
    deadAt: timestamp("dead_at", { withTimezone: true }),
  },
  (t) => [
    index("event_outbox_pending_idx").on(t.dispatchedAt, t.occurredAt),
    index("event_outbox_status_next_idx").on(t.status, t.nextAttemptAt),
    check("event_outbox_status_check", sql`${t.status} in ('pending', 'dispatched', 'dead')`),
  ],
);
