import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { einvoiceTransmissions } from "@/modules/einvoicing/schema";

export const einvoicingSearchables = [
  defineSearchable({
    entity: "einvoicing.transmission",
    label: L("Factures électroniques", "E-invoices", "Facturas electrónicas", "الفواتير الإلكترونية"),
    table: einvoiceTransmissions,
    permission: "einvoicing:read",
    title: einvoiceTransmissions.documentNumber,
    subtitle: einvoiceTransmissions.counterpartyName,
    keys: [einvoiceTransmissions.externalId, einvoiceTransmissions.counterpartySiren, einvoiceTransmissions.payloadSha256],
    status: einvoiceTransmissions.lifecycleStatus,
    path: adminPath("/admin/einvoicing/", einvoiceTransmissions.id),
    sensitive: true,
    icon: "file-check",
  }),
];
