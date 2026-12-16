/**
 * Files en échec (H12) — e-mails `failed` (par portée : plateforme = toutes, organisation = les siennes)
 * et événements morts (plateforme). Relance ou abandon ; adresses masquées à l'affichage.
 */
import { and, desc, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { emailOutbox } from "@database/schemas/notifications.schema";
import { dbTry } from "@/lib/effect/run";

/** `jean.dupont@example.org` → `j•••@example.org`. */
export const maskEmail = (email: string) => {
  const at = email.lastIndexOf("@");
  return at <= 0 ? "•••" : `${email[0]}•••${email.slice(at)}`;
};

const scope = (organizationId: string | null) => (organizationId ? eq(emailOutbox.organizationId, organizationId) : undefined);

export const listFailedEmails = (organizationId: string | null, limit = 50) =>
  dbTry("ops.queues.emails", () =>
    getDrizzle()
      .select({ id: emailOutbox.id, toEmail: emailOutbox.toEmail, template: emailOutbox.template, attempts: emailOutbox.attempts, lastError: emailOutbox.lastError, createdAt: emailOutbox.createdAt })
      .from(emailOutbox)
      .where(and(eq(emailOutbox.status, "failed"), scope(organizationId)))
      .orderBy(desc(emailOutbox.createdAt))
      .limit(limit),
  ).pipe(Effect.map((rows) => rows.map(({ toEmail, ...r }) => ({ ...r, to: maskEmail(toEmail) }))));

export const countEmailBacklog = (organizationId: string | null) =>
  dbTry("ops.queues.emails.count", () =>
    getDrizzle()
      .select({ pending: sql<number>`count(*) filter (where ${emailOutbox.status} = 'pending')::int`, failed: sql<number>`count(*) filter (where ${emailOutbox.status} = 'failed')::int` })
      .from(emailOutbox)
      .where(scope(organizationId)),
  ).pipe(Effect.map((rows) => rows[0] ?? { pending: 0, failed: 0 }));

/** Relance : remet l'e-mail en file, compteur à zéro, envoi au prochain tick. */
export const retryFailedEmail = (organizationId: string | null, id: string) =>
  dbTry("ops.queues.emails.retry", () =>
    getDrizzle().update(emailOutbox).set({ status: "pending", attempts: 0, nextAttemptAt: new Date(), lockedUntil: null, lastError: null }).where(and(eq(emailOutbox.id, id), eq(emailOutbox.status, "failed"), scope(organizationId))).returning({ id: emailOutbox.id }),
  ).pipe(Effect.map((rows) => rows.length > 0));

/** Abandon : statut `cancelled` (conservé pour l'historique jusqu'à la rétention). */
export const abandonFailedEmail = (organizationId: string | null, id: string) =>
  dbTry("ops.queues.emails.abandon", () =>
    getDrizzle().update(emailOutbox).set({ status: "cancelled", lockedUntil: null }).where(and(eq(emailOutbox.id, id), eq(emailOutbox.status, "failed"), scope(organizationId))).returning({ id: emailOutbox.id }),
  ).pipe(Effect.map((rows) => rows.length > 0));
