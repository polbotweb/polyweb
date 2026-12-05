/**
 * Exports forums (E12) — sujets, messages, signalements, réputation, sanctions, catégories.
 * Les sujets privés (`isPrivate`) et leurs messages ne sont jamais exportés (messagerie privée).
 */
import { sql } from "drizzle-orm";
import { moderationReports } from "@database/schemas/moderation.schema";
import { sites } from "@database/schemas/content.schema";
import { L } from "@/core/exports/labels";
import { tableExport, viaParent } from "@/core/exports/table";
import { forumCategories, forumPosts, forums, forumSanctions, forumTopics, forumUserStats } from "@/modules/forums/schema";
import { forumCategoryImport } from "@/modules/forums/imports";

const permission = { namespace: "forums", action: "export" } as const;

export const forumsExports = [
  tableExport({ id: "forums.topics", label: L("Sujets", "Topics", "Temas", "المواضيع"), permission, table: forumTopics, where: () => sql`${forumTopics.isPrivate} = false`, overrides: { body: { default: false } } }),
  tableExport({ id: "forums.posts", label: L("Messages", "Posts", "Mensajes", "المشاركات"), permission, table: forumPosts, where: () => sql`${forumPosts.topicId} in (select id from forum_topics where is_private = false)`, searchColumns: ["body"] }),
  tableExport({ id: "forums.reports", label: L("Signalements", "Reports", "Denuncias", "البلاغات"), permission, table: moderationReports, where: () => sql`${moderationReports.module} = 'forums'`, exclude: ["reporterKey"] }),
  tableExport({ id: "forums.reputation", label: L("Réputation", "Reputation", "Reputación", "السمعة"), permission, table: forumUserStats, keys: ["siteId", "userId"], dateColumn: false, tenant: viaParent(forumUserStats.siteId, sites, sites.id, sites.organizationId) }),
  tableExport({ id: "forums.sanctions", label: L("Sanctions", "Sanctions", "Sanciones", "العقوبات"), permission, table: forumSanctions }),
  tableExport({
    id: "forums.categories", label: L("Catégories des forums", "Forum categories", "Categorías de los foros", "فئات المنتديات"), permission, table: forumCategories, include: ["id", "forumId", "slug", "translations", "position", "createdAt", "updatedAt"],
    tenant: viaParent(forumCategories.forumId, forums, forums.id, forums.organizationId), import: forumCategoryImport,
  }),
];
