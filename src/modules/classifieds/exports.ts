/**
 * Exports petites annonces (E12) — annonces, contacts (mises en relation, sans contenu de
 * messagerie), catégories, signalements.
 */
import { sql } from "drizzle-orm";
import { moderationReports } from "@database/schemas/moderation.schema";
import { sites } from "@database/schemas/content.schema";
import { L } from "@/core/exports/labels";
import { tableExport, viaParent } from "@/core/exports/table";
import { classifiedAds, classifiedCategories, classifiedInquiries } from "@/modules/classifieds/schema";
import { classifiedCategoryImport } from "@/modules/classifieds/imports";

const permission = { namespace: "classifieds", action: "export" } as const;

export const classifiedsExports = [
  tableExport({ id: "classifieds.ads", label: L("Annonces", "Ads", "Anuncios", "الإعلانات"), permission, table: classifiedAds, overrides: { body: { default: false } }, searchColumns: ["title", "city"] }),
  tableExport({
    id: "classifieds.inquiries", label: L("Contacts d'annonces", "Ad inquiries", "Contactos de anuncios", "استفسارات الإعلانات"), permission, table: classifiedInquiries, exclude: ["conversationId"],
    tenant: viaParent(classifiedInquiries.adId, classifiedAds, classifiedAds.id, classifiedAds.organizationId),
    computed: { adTitle: { sql: sql`(select a.title from classified_ads a where a.id = ${classifiedInquiries.adId})` } },
  }),
  tableExport({
    id: "classifieds.categories", label: L("Catégories d'annonces", "Ad categories", "Categorías de anuncios", "فئات الإعلانات"), permission, table: classifiedCategories,
    tenant: viaParent(classifiedCategories.siteId, sites, sites.id, sites.organizationId),
    computed: { name: { sql: sql`(select t.name from classified_category_translations t where t.category_id = ${classifiedCategories.id} order by array_position(array['fr','en','es','ar'], t.locale::text) limit 1)` } },
    import: classifiedCategoryImport,
  }),
  tableExport({ id: "classifieds.reports", label: L("Signalements d'annonces", "Ad reports", "Denuncias de anuncios", "بلاغات الإعلانات"), permission, table: moderationReports, where: () => sql`${moderationReports.module} = 'classifieds'`, exclude: ["reporterKey"] }),
];
