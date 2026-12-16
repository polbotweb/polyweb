/** Exports du module ventes (E12) — devis, factures, avoirs, lignes, paiements, relances, clients, tarifs. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { tableExport, viaParent } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { sales as salesDocuments, salesDocumentLines, salesPayments, salesReminders } from "@/modules/sales/schema";

const permission = { namespace: "sales", action: "export" } as const;
const documents = (id: string, label: ReturnType<typeof L>, kind: "quote" | "invoice" | "credit_note") =>
  tableExport({
    id, label, permission, table: salesDocuments, list: ADMIN_LISTS["sales-document"]!.definition,
    where: () => sql`${salesDocuments.kind} = ${kind}`,
    templates: [{ id: "accounting", label: L("Comptable", "Accounting", "Contable", "محاسبي"), columns: ["number", "issueDate", "dueDate", "customerName", "customerVatNumber", "customerCountry", "net", "tax", "gross", "paid", "status", "letteringCode"], options: { money: "split" } }],
  });

export const salesExports = [
  documents("sales.quotes", L("Devis", "Quotes", "Presupuestos", "عروض الأسعار"), "quote"),
  documents("sales.invoices", L("Factures", "Invoices", "Facturas", "الفواتير"), "invoice"),
  documents("sales.creditNotes", L("Avoirs", "Credit notes", "Facturas rectificativas", "إشعارات دائنة"), "credit_note"),
  tableExport({
    id: "sales.lines", label: L("Lignes de documents", "Document lines", "Líneas de documentos", "بنود المستندات"), permission, table: salesDocumentLines,
    tenant: viaParent(salesDocumentLines.documentId, salesDocuments, salesDocuments.id, salesDocuments.organizationId), dateColumn: false,
    computed: {
      documentNumber: { sql: sql`(select d.number from sales_documents d where d.id = ${salesDocumentLines.documentId})` },
      currency: { sql: sql`(select d.currency from sales_documents d where d.id = ${salesDocumentLines.documentId})`, default: false },
    },
    searchColumns: ["description"],
  }),
  tableExport({ id: "sales.payments", label: L("Paiements reçus", "Payments received", "Pagos recibidos", "المدفوعات المستلمة"), permission, table: salesPayments, dateColumn: "paidAt", searchColumns: ["reference"] }),
  tableExport({
    id: "sales.reminders", label: L("Relances", "Payment reminders", "Recordatorios de pago", "التذكيرات"), permission, table: salesReminders, dateColumn: "sentAt",
    tenant: viaParent(salesReminders.documentId, salesDocuments, salesDocuments.id, salesDocuments.organizationId),
    computed: { documentNumber: { sql: sql`(select d.number from sales_documents d where d.id = ${salesReminders.documentId})` } },
  }),
  tableExport({
    id: "sales.customers", label: L("Clients", "Customers", "Clientes", "العملاء"), permission, table: salesDocuments, keys: ["id"],
    include: ["id", "customerName", "customerEmail", "customerAddress", "customerCountry", "customerType", "customerVatNumber", "createdAt"],
    // Un client = dernier document par (organisation, e-mail ou nom) — pas de table clients dédiée.
    where: () => sql`${salesDocuments.id} in (select distinct on (organization_id, lower(coalesce(customer_email, customer_name))) id from sales_documents order by organization_id, lower(coalesce(customer_email, customer_name)), created_at desc)`,
    searchColumns: ["customerName", "customerEmail"],
  }),
];
