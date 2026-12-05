/** Exports du module achats (E12) — fournisseurs, commandes, factures fournisseurs, paiements, lots SEPA, échéancier. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { tableExport, viaParent } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { purchasingInvoices, purchasingOrderLines, purchasingOrders, purchasingPayments, purchasingSepaExportLines, purchasingSepaExports, purchasingSuppliers } from "@/modules/purchasing/schema";
import { approvalRequests } from "@/core/approvals/schema";
import { supplierImport } from "@/modules/purchasing/imports";

const permission = { namespace: "purchasing", action: "export" } as const;
const supplierName = (fk: unknown) => sql`(select s.name from purchasing_suppliers s where s.id = ${fk})`;

export const purchasingExports = [
  tableExport({ id: "purchasing.suppliers", label: L("Fournisseurs", "Suppliers", "Proveedores", "الموردون"), permission, table: purchasingSuppliers, import: supplierImport }),
  tableExport({
    id: "purchasing.orders", label: L("Commandes fournisseurs", "Purchase orders", "Pedidos de compra", "أوامر الشراء"), permission, table: purchasingOrders,
    list: ADMIN_LISTS["purchasing-order"]!.definition, computed: { supplierName: { sql: supplierName(purchasingOrders.supplierId) } },
  }),
  tableExport({
    id: "purchasing.orderLines", label: L("Lignes de commandes", "Purchase order lines", "Líneas de pedidos", "بنود أوامر الشراء"), permission, table: purchasingOrderLines, dateColumn: false,
    tenant: viaParent(purchasingOrderLines.orderId, purchasingOrders, purchasingOrders.id, purchasingOrders.organizationId),
    computed: { orderNumber: { sql: sql`(select o.number from purchasing_orders o where o.id = ${purchasingOrderLines.orderId})` }, currency: { sql: sql`(select o.currency from purchasing_orders o where o.id = ${purchasingOrderLines.orderId})`, default: false } },
    searchColumns: ["sku", "description"],
  }),
  tableExport({
    id: "purchasing.invoices", label: L("Factures fournisseurs", "Supplier invoices", "Facturas de proveedores", "فواتير الموردين"), permission, table: purchasingInvoices, dateColumn: "issueDate",
    computed: { supplierName: { sql: supplierName(purchasingInvoices.supplierId) } },
    templates: [{ id: "accounting", label: L("Comptable", "Accounting", "Contable", "محاسبي"), columns: ["number", "supplierInvoiceNumber", "supplierName", "issueDate", "dueDate", "net", "tax", "gross", "paid", "status", "letteringCode"], options: { money: "split" } }],
  }),
  tableExport({ id: "purchasing.payments", label: L("Paiements fournisseurs", "Supplier payments", "Pagos a proveedores", "مدفوعات الموردين"), permission, table: purchasingPayments, dateColumn: "paidAt", searchColumns: ["reference"] }),
  tableExport({
    id: "purchasing.approvals", label: L("Approbations d'achats", "Purchase approvals", "Aprobaciones de compras", "موافقات المشتريات"), permission, table: approvalRequests,
    where: () => sql`${approvalRequests.module} = 'purchasing'`, searchColumns: ["resourceId", "comment"],
  }),
  tableExport({ id: "purchasing.sepaBatches", label: L("Lots de virements SEPA", "SEPA transfer batches", "Lotes de transferencias SEPA", "دفعات تحويل SEPA"), permission, table: purchasingSepaExports }),
  tableExport({ id: "purchasing.sepaLines", label: L("Virements SEPA", "SEPA transfers", "Transferencias SEPA", "تحويلات SEPA"), permission, table: purchasingSepaExportLines, searchColumns: ["endToEndId"] }),
  tableExport({
    id: "purchasing.schedule", label: L("Échéancier fournisseurs", "Supplier payment schedule", "Calendario de pagos a proveedores", "جدول استحقاق الموردين"), permission, table: purchasingInvoices, dateColumn: "dueDate",
    include: ["id", "number", "supplierInvoiceNumber", "dueDate", "status", "currency", "grossMinor", "paidMinor"],
    where: () => sql`${purchasingInvoices.status} in ('ISSUED', 'PARTIALLY_PAID')`,
    computed: { supplierName: { sql: supplierName(purchasingInvoices.supplierId) }, remaining: { sql: sql`(${purchasingInvoices.grossMinor} - ${purchasingInvoices.paidMinor} - ${purchasingInvoices.creditedMinor})`, type: "int", default: false } },
  }),
];
