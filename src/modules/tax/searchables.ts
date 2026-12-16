/** Recherche globale admin — fiscalité (S2) : taux de TVA (pays, catégorie). */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { tax } from "@/modules/tax/schema";

export const taxSearchables = [
  defineSearchable({
    entity: "tax.rate", label: L("Taux de TVA", "VAT rates", "Tipos de IVA", "نسب ضريبة القيمة المضافة"), table: tax, permission: "tax:read",
    title: tax.title, subtitle: sql`${tax.countryCode} || ' · ' || ${tax.category} || ' · ' || ${tax.ratePercent}::text || ' %'`, keys: [tax.slug, tax.countryCode],
    status: tax.status, path: adminPath("/admin/tax/", tax.id, "/edit"), icon: "percent",
  }),
];
