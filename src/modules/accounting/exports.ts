import { L } from "@/core/exports/labels";
import type { ExportDefinition } from "@/core/exports/registry";
import { tableExport } from "@/core/exports/table";
import { accountingEntries, fecExports, fiscalYears, vatDeclarations } from "@/modules/accounting/schema";

const permission = { namespace: "accounting", action: "export" } as const;

export const accountingExports: ExportDefinition[] = [
  tableExport({
    id: "accounting.entries",
    label: L("Écritures comptables", "Journal entries", "Asientos contables", "القيود المحاسبية"),
    permission,
    table: accountingEntries,
    dateColumn: "entryDate",
    searchColumns: ["entryNumber", "pieceRef", "label", "journalCode"],
    include: ["id", "journalCode", "journalLabel", "entryNumber", "entryDate", "pieceRef", "pieceDate", "label", "status", "validationDate", "sourceModule", "sourceId", "currency", "entryHash", "createdAt"],
    overrides: {
      journalCode: { label: L("Code journal", "Journal code", "Código diario", "رمز اليومية") },
      journalLabel: { label: L("Journal", "Journal", "Diario", "اليومية") },
      entryNumber: { label: L("N° écriture", "Entry number", "N.º asiento", "رقم القيد") },
      entryDate: { label: L("Date écriture", "Entry date", "Fecha asiento", "تاريخ القيد") },
      pieceRef: { label: L("Réf. pièce", "Piece reference", "Ref. documento", "مرجع المستند") },
      pieceDate: { label: L("Date pièce", "Piece date", "Fecha documento", "تاريخ المستند") },
      validationDate: { label: L("Date validation", "Validation date", "Fecha validación", "تاريخ الاعتماد") },
      sourceModule: { label: L("Module source", "Source module", "Módulo origen", "الوحدة المصدر") },
      sourceId: { label: L("ID source", "Source ID", "ID origen", "معرّف المصدر") },
      entryHash: { label: L("Empreinte SHA-256", "SHA-256 hash", "Huella SHA-256", "بصمة SHA-256") },
    },
  }),
  tableExport({
    id: "accounting.fiscal-years",
    label: L("Exercices comptables", "Fiscal years", "Ejercicios fiscales", "السنوات المالية"),
    permission,
    table: fiscalYears,
    dateColumn: "startDate",
    searchColumns: ["code", "label"],
    include: ["id", "code", "label", "startDate", "endDate", "status", "closedAt", "fecSha256", "createdAt"],
    overrides: {
      closedAt: { label: L("Clôturé le", "Closed at", "Cerrado el", "تاريخ الإقفال") },
      fecSha256: { label: L("Empreinte FEC", "FEC SHA-256", "Huella FEC", "بصمة FEC") },
    },
  }),
  tableExport({
    id: "accounting.vat",
    label: L("Déclarations TVA", "VAT declarations", "Declaraciones IVA", "إقرارات الضريبة"),
    permission,
    table: vatDeclarations,
    dateColumn: "periodStart",
    searchColumns: ["regime", "status"],
    include: ["id", "regime", "periodStart", "periodEnd", "status", "taxableBaseMinor", "exemptBaseMinor", "vatCollectedMinor", "vatDeductibleGoodsMinor", "vatDeductibleAssetsMinor", "vatNetDueMinor", "vatCreditMinor", "validatedAt", "filedAt"],
    overrides: {
      regime: { label: L("Régime TVA", "VAT regime", "Régimen IVA", "نظام الضريبة") },
      periodStart: { label: L("Début période", "Period start", "Inicio período", "بداية الفترة") },
      periodEnd: { label: L("Fin période", "Period end", "Fin período", "نهاية الفترة") },
      taxableBaseMinor: { label: L("Base taxable", "Taxable base", "Base imponible", "الوعاء الخاضع") },
      exemptBaseMinor: { label: L("Base exonérée", "Exempt base", "Base exenta", "الوعاء المعفى") },
      vatCollectedMinor: { label: L("TVA collectée", "Output VAT", "IVA repercutido", "الضريبة المحصلة") },
      vatDeductibleGoodsMinor: { label: L("TVA déductible ABS", "Input VAT goods", "IVA soportado bienes", "ضريبة السلع القابلة للخصم") },
      vatDeductibleAssetsMinor: { label: L("TVA déductible immo", "Input VAT assets", "IVA soportado immo", "ضريبة الأصول القابلة للخصم") },
      vatNetDueMinor: { label: L("TVA nette due", "Net VAT due", "IVA neto a ingresar", "صافي الضريبة المستحقة") },
      vatCreditMinor: { label: L("Crédit TVA", "VAT credit", "Crédito IVA", "رصيد الضريبة") },
      validatedAt: { label: L("Validée le", "Validated at", "Validada el", "تاريخ الاعتماد") },
      filedAt: { label: L("Déclarée le", "Filed at", "Presentada el", "تاريخ التصريح") },
    },
  }),
  tableExport({
    id: "accounting.fec",
    label: L("Exports FEC", "FEC exports", "Exportaciones FEC", "صادرات FEC"),
    permission,
    table: fecExports,
    dateColumn: "createdAt",
    searchColumns: ["filename", "sha256"],
    include: ["id", "filename", "format", "encoding", "entryCount", "lineCount", "totalDebitMinor", "totalCreditMinor", "sha256", "validationStatus", "createdAt"],
    overrides: {
      filename: { label: L("Fichier", "Filename", "Archivo", "اسم الملف") },
      format: { label: L("Format", "Format", "Formato", "التنسيق") },
      encoding: { label: L("Encodage", "Encoding", "Codificación", "الترميز") },
      entryCount: { label: L("Écritures", "Entries", "Asientos", "القيود") },
      lineCount: { label: L("Lignes", "Lines", "Líneas", "السطور") },
      totalDebitMinor: { label: L("Total débit", "Total debit", "Total debe", "إجمالي المدين") },
      totalCreditMinor: { label: L("Total crédit", "Total credit", "Total haber", "إجمالي الدائن") },
      sha256: { label: L("SHA-256", "SHA-256", "SHA-256", "SHA-256") },
      validationStatus: { label: L("Conformité LPF", "LPF status", "Estado LPF", "حالة LPF") },
    },
  }),
];
