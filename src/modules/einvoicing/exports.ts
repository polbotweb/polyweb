import { L } from "@/core/exports/labels";
import type { ExportDefinition } from "@/core/exports/registry";
import { tableExport } from "@/core/exports/table";
import { einvoiceTransmissions, ereportingBatches } from "@/modules/einvoicing/schema";

const permission = { namespace: "einvoicing", action: "export" } as const;

export const einvoicingExports: ExportDefinition[] = [
  tableExport({
    id: "einvoicing.transmissions",
    label: L("Transmissions e-factures", "E-invoice transmissions", "Transmisiones de e-facturas", "إرسالات الفواتير الإلكترونية"),
    permission,
    table: einvoiceTransmissions,
    dateColumn: "issueDate",
    searchColumns: ["documentNumber", "counterpartyName", "counterpartySiren", "externalId"],
    include: ["id", "direction", "documentNumber", "documentType", "provider", "format", "profile", "lifecycleStatus", "externalId", "counterpartyName", "counterpartySiren", "currency", "netMinor", "taxMinor", "grossMinor", "issueDate", "dueDate", "payloadSha256", "errorCode", "errorMessage", "batchId", "createdAt", "updatedAt"],
    overrides: {
      direction: { label: L("Sens", "Direction", "Sentido", "الاتجاه") },
      documentNumber: { label: L("Numéro", "Number", "Número", "الرقم") },
      documentType: { label: L("Type", "Type", "Tipo", "النوع") },
      provider: { label: L("Connecteur PA", "PA connector", "Conector PA", "موصل المنصة") },
      format: { label: L("Format", "Format", "Formato", "التنسيق") },
      profile: { label: L("Profil Factur-X", "Factur-X profile", "Perfil Factur-X", "ملف Factur-X") },
      lifecycleStatus: { label: L("Statut AFNOR", "AFNOR status", "Estado AFNOR", "حالة AFNOR") },
      externalId: { label: L("Identifiant PA", "PA ID", "ID PA", "معرف المنصة") },
      counterpartyName: { label: L("Tiers", "Counterparty", "Tercero", "الطرف المقابل") },
      counterpartySiren: { label: L("SIREN tiers", "Counterparty SIREN", "SIREN tercero", "SIREN الطرف المقابل") },
      payloadSha256: { label: L("Empreinte SHA-256", "SHA-256 hash", "Huella SHA-256", "بصمة SHA-256") },
      batchId: { label: L("Lot", "Batch", "Lote", "الدفعة") },
    },
  }),
  tableExport({
    id: "einvoicing.ereporting",
    label: L("Lots e-reporting", "E-reporting batches", "Lotes e-reporting", "دفعات التقرير الإلكتروني"),
    permission,
    table: ereportingBatches,
    dateColumn: "periodStart",
    searchColumns: ["externalId"],
    include: ["id", "flowType", "frequency", "periodStart", "periodEnd", "status", "provider", "transactionCount", "currency", "netMinor", "taxMinor", "grossMinor", "payloadSha256", "externalId", "errorMessage", "submittedAt", "createdAt", "updatedAt"],
    overrides: {
      flowType: { label: L("Type de flux", "Flow type", "Tipo de flujo", "نوع التدفق") },
      frequency: { label: L("Fréquence", "Frequency", "Frecuencia", "الوتيرة") },
      periodStart: { label: L("Début période", "Period start", "Inicio período", "بداية الفترة") },
      periodEnd: { label: L("Fin période", "Period end", "Fin período", "نهاية الفترة") },
      provider: { label: L("Connecteur PA", "PA connector", "Conector PA", "موصل المنصة") },
      transactionCount: { label: L("Opérations", "Transactions", "Operaciones", "المعاملات") },
      payloadSha256: { label: L("Empreinte SHA-256", "SHA-256 hash", "Huella SHA-256", "بصمة SHA-256") },
      externalId: { label: L("Identifiant PA", "PA ID", "ID PA", "معرف المنصة") },
      submittedAt: { label: L("Transmis le", "Submitted at", "Enviado el", "تاريخ الإرسال") },
    },
  }),
];
