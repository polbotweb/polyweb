import { Effect } from "effect";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { defineAction } from "astro:actions";
import { z } from "astro/zod";
import { getDrizzle } from "@database/drizzle";
import { notifications, serviceComments, serviceReviews, services } from "@database/schemas";
import { notificationRow } from "@/core/notifications";
import type { Locale } from "@i18n/config";
import { getServiceNotificationTranslations } from "@/modules/services/i18n/notifications";
import { resolveServiceTenant, serviceOrganizationIdSchema } from "./_helpers";
import { actionTry, effectHandler } from "@/lib/effect/action";
import { requireServicePermission } from "@/modules/services/permissions";

export type ServiceNotificationType = "NEW_COMMENT" | "REPLY_TO_COMMENT" | "NEW_REVIEW" | "REVIEW_APPROVED" | "REVIEW_REJECTED" | "SERVICE_PUBLISHED" | "SERVICE_MENTION";

export async function createServiceNotification(input: { recipientId: string | null; serviceId: string; actorId?: string | null; type: ServiceNotificationType; title?: string; message?: string; commentId?: string | null; reviewId?: string | null; locale?: Locale }) {
  const db = getDrizzle();
  const [service] = await db.select({ id: services.id, organizationId: services.organizationId, providerId: services.providerId }).from(services).where(eq(services.id, input.serviceId)).limit(1);
  // Prestataire anonymisé (compte supprimé, D2) : aucun destinataire.
  if (!service || !input.recipientId || (input.actorId && input.actorId === input.recipientId)) return null;
  let expectedRecipientId: string | null = null;
  switch (input.type) {
    case "NEW_COMMENT": {
      if (!input.commentId || input.reviewId) return null;
      const [comment] = await db.select({ serviceId: serviceComments.serviceId }).from(serviceComments).where(eq(serviceComments.id, input.commentId)).limit(1);
      if (!comment || comment.serviceId !== input.serviceId) return null;
      expectedRecipientId = service.providerId;
      break;
    }
    case "REPLY_TO_COMMENT": {
      if (!input.commentId || input.reviewId) return null;
      const [comment] = await db.select({ serviceId: serviceComments.serviceId, authorId: serviceComments.authorId }).from(serviceComments).where(eq(serviceComments.id, input.commentId)).limit(1);
      if (!comment || comment.serviceId !== input.serviceId || !comment.authorId) return null;
      expectedRecipientId = comment.authorId;
      break;
    }
    case "NEW_REVIEW": {
      if (!input.reviewId || input.commentId) return null;
      const [review] = await db.select({ serviceId: serviceReviews.serviceId }).from(serviceReviews).where(eq(serviceReviews.id, input.reviewId)).limit(1);
      if (!review || review.serviceId !== input.serviceId) return null;
      expectedRecipientId = service.providerId;
      break;
    }
    case "REVIEW_APPROVED":
    case "REVIEW_REJECTED": {
      if (!input.reviewId || input.commentId) return null;
      const [review] = await db.select({ serviceId: serviceReviews.serviceId, authorId: serviceReviews.authorId }).from(serviceReviews).where(eq(serviceReviews.id, input.reviewId)).limit(1);
      if (!review || review.serviceId !== input.serviceId || !review.authorId) return null;
      expectedRecipientId = review.authorId;
      break;
    }
    case "SERVICE_PUBLISHED":
    case "SERVICE_MENTION":
      if (input.commentId || input.reviewId) return null;
      expectedRecipientId = service.providerId;
      break;
  }
  if (!expectedRecipientId || expectedRecipientId !== input.recipientId) return null;
  const t = getServiceNotificationTranslations(input.locale ?? "fr");
  const defaults = input.type === "SERVICE_PUBLISHED" ? { title: t.publishedTitle, message: t.publishedMessage }
    : input.type === "NEW_REVIEW" ? { title: t.reviewTitle, message: t.reviewMessage }
    : input.type === "NEW_COMMENT" ? { title: t.commentTitle, message: t.contributionPending }
    : input.type === "REPLY_TO_COMMENT" ? { title: t.commentReplyTitle, message: t.contributionPending }
    : input.type === "REVIEW_APPROVED" ? { title: t.reviewApprovedTitle, message: t.reviewApprovedMessage }
    : input.type === "REVIEW_REJECTED" ? { title: t.reviewRejectedTitle, message: t.reviewRejectedMessage }
    : { title: t.contributionPending, message: t.contributionPending };
  const [notification] = await db.insert(notifications).values(notificationRow({ userId: input.recipientId, organizationId: service.organizationId, module: "services", type: input.type, actorId: input.actorId ?? null, resourceType: "service", resourceId: input.serviceId, data: { commentId: input.commentId, reviewId: input.reviewId }, title: input.title ?? defaults.title, message: input.message ?? defaults.message })).returning({ id: notifications.id });
  return notification ?? null;
}

function tenantScope(organizationId: string | null) { return organizationId === null ? isNull(services.organizationId) : eq(services.organizationId, organizationId); }
const notificationInput = z.object({ organizationId: serviceOrganizationIdSchema });
export const listServiceNotifications = defineAction({ input: notificationInput.extend({ limit: z.coerce.number().int().min(1).max(100).default(50) }), handler: effectHandler((input, context) => Effect.gen(function* () { const tenant = resolveServiceTenant(input); const user = yield* requireServicePermission(context, tenant, { service: ["read"] }); return yield* actionTry("services/notification.listServiceNotifications", async () => { return getDrizzle().select({ notification: notifications }).from(notifications).innerJoin(services, and(eq(notifications.module, "services"), eq(notifications.resourceType, "service"), eq(notifications.resourceId, services.id))).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt), tenantScope(tenant.organizationId))).orderBy(desc(notifications.createdAt)).limit(input.limit); }); })) });
export const markServiceNotificationRead = defineAction({ input: z.object({ id: z.uuid(), organizationId: serviceOrganizationIdSchema }), handler: effectHandler((input, context) => Effect.gen(function* () { const tenant = resolveServiceTenant(input); const user = yield* requireServicePermission(context, tenant, { service: ["read"] }); return yield* actionTry("services/notification.markServiceNotificationRead", async () => { const db = getDrizzle(); const [notification] = await db.select({ id: notifications.id }).from(notifications).innerJoin(services, and(eq(notifications.module, "services"), eq(notifications.resourceType, "service"), eq(notifications.resourceId, services.id))).where(and(eq(notifications.id, input.id), eq(notifications.userId, user.id), tenantScope(tenant.organizationId))).limit(1); if (!notification) return { success: false }; await db.update(notifications).set({ readAt: new Date() }).where(eq(notifications.id, notification.id)); return { success: true }; }); })) });
export const markAllServiceNotificationsRead = defineAction({ input: notificationInput, handler: effectHandler((input, context) => Effect.gen(function* () { const tenant = resolveServiceTenant(input); const user = yield* requireServicePermission(context, tenant, { service: ["read"] }); return yield* actionTry("services/notification.markAllServiceNotificationsRead", async () => { const db = getDrizzle(); const rows = await db.select({ id: notifications.id }).from(notifications).innerJoin(services, and(eq(notifications.module, "services"), eq(notifications.resourceType, "service"), eq(notifications.resourceId, services.id))).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt), tenantScope(tenant.organizationId))); if (rows.length) await db.update(notifications).set({ readAt: new Date() }).where(inArray(notifications.id, rows.map((row) => row.id))); return { success: true }; }); })) });