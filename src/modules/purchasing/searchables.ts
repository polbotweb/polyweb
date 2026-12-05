/** Recherche globale admin — achats (S2) : fournisseurs, commandes, factures fournisseurs. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { purchasingInvoices, purchasingOrders, purchasingSuppliers } from "@/modules/purchasing/schema";

const supplierName = (fk: typeof purchasingOrders.supplierId | typeof purchasingInvoices.supplierId) => sql`(select s.name from purchasing_suppliers s where s.id = ${fk})`;

export const purchasingSearchables = [
  defineSearchable({
    entity: "purchasing.supplier", label: L("Fournisseurs", "Suppliers", "Proveedores", "الموردون"), table: purchasingSuppliers, permission: "purchasing:read",
    title: purchasingSuppliers.name, subtitle: sql`concat_ws(' · ', ${purchasingSuppliers.code}, ${purchasingSuppliers.country}, ${purchasingSuppliers.email})`,
    keys: [purchasingSuppliers.code, purchasingSuppliers.vatNumber, purchasingSuppliers.email, purchasingSuppliers.iban], path: adminPath("/admin/purchasing/suppliers/", purchasingSuppliers.id), sensitive: true, icon: "truck",
  }),
  defineSearchable({
    entity: "purchasing.order", label: L("Commandes fournisseurs", "Purchase orders", "Pedidos de compra", "أوامر الشراء"), table: purchasingOrders, permission: "purchasing:read",
    title: purchasingOrders.title, subtitle: supplierName(purchasingOrders.supplierId), keys: [purchasingOrders.number, purchasingOrders.slug], body: purchasingOrders.notes,
    status: purchasingOrders.status, path: adminPath("/admin/purchasing/", purchasingOrders.id), icon: "clipboard-list",
  }),
  defineSearchable({
    entity: "purchasing.invoice", label: L("Factures fournisseurs", "Supplier invoices", "Facturas de proveedores", "فواتير الموردين"), table: purchasingInvoices, permission: "purchasing:read",
    title: purchasingInvoices.title, subtitle: supplierName(purchasingInvoices.supplierId), keys: [purchasingInvoices.number, purchasingInvoices.supplierInvoiceNumber, purchasingInvoices.slug],
    status: purchasingInvoices.status, tags: purchasingInvoices.kind, path: adminPath("/admin/purchasing/invoices/", purchasingInvoices.id), icon: "file-text",
  }),
];
