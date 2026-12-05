/** Import des catégories d'annonces (E14) — clé : slug ; site vérifié dans l'org. */
import { sql } from "drizzle-orm";
import { sites } from "@database/schemas/content.schema";
import { tableImport } from "@/core/imports/table";
import { classifiedCategories } from "@/modules/classifieds/schema";

const orgSites = (organizationId: string | null) => sql`${sites.organizationId} ${organizationId === null ? sql`is null` : sql`= ${organizationId}`}`;

export const classifiedCategoryImport = tableImport({
  table: classifiedCategories, permission: { namespace: "classifieds", action: "configure" },
  columns: ["siteId", "slug", "parentId", "position"], required: ["siteId", "slug"], naturalKey: ["siteId", "slug"],
  tenant: (ctx) => sql`${classifiedCategories.siteId} in (select id from sites where ${orgSites(ctx.organizationId)})`,
  parents: [{ key: "siteId", table: sites, id: sites.id, tenant: (ctx) => orgSites(ctx.organizationId) }],
});
