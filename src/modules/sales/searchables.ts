/** Recherche globale admin — ventes (S2) : devis, factures, avoirs (numéro, client, e-mail). */
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { sales } from "@/modules/sales/schema";

export const salesSearchables = [
  defineSearchable({
    entity: "sales.document", label: L("Documents de vente", "Sales documents", "Documentos de venta", "مستندات المبيعات"), table: sales, permission: "sales:read",
    title: sales.title, subtitle: sales.customerName, keys: [sales.number, sales.customerEmail, sales.customerVatNumber, sales.slug], tags: sales.kind, status: sales.status,
    path: adminPath("/admin/sales/", sales.id), sensitive: true, icon: "receipt", events: ["invoice.paid"],
  }),
];
