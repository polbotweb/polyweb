/** Import des catégories de forums (E14) — clé : identifiant ; forum vérifié dans l'org. */
import { sql } from "drizzle-orm";
import { tableImport } from "@/core/imports/table";
import { forumCategories, forums } from "@/modules/forums/schema";

const orgForums = (organizationId: string | null) => sql`${forums.organizationId} ${organizationId === null ? sql`is null` : sql`= ${organizationId}`}`;

export const forumCategoryImport = tableImport({
  table: forumCategories, permission: { namespace: "forums", action: "configure" },
  columns: ["id", "forumId", "slug", "position"], required: ["forumId", "slug"], naturalKey: ["id"],
  tenant: (ctx) => sql`${forumCategories.forumId} in (select id from forums where ${orgForums(ctx.organizationId)})`,
  parents: [{ key: "forumId", table: forums, id: forums.id, tenant: (ctx) => orgForums(ctx.organizationId) }],
  defaults: () => ({ translations: {} }),
});
