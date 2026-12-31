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
  }),
  tableExport({
    id: "accounting.fiscal-years",
    label: L("Exercices comptables", "Fiscal years", "Ejercicios fiscales", "السنوات المالية"),
    permission,
    table: fiscalYears,
    dateColumn: "startDate",
    searchColumns: ["code", "label"],
    include: ["id", "code", "label", "startDate", "endDate", "status", "closedAt", "fecSha256", "createdAt"],
  }),
  tableExport({
    id: "accounting.vat",
    label: L("Déclarations TVA", "VAT declarations", "Declaraciones IVA", "إقرارات الضريبة"),
    permission,
    table: vatDeclarations,
    dateColumn: "periodStart",
    searchColumns: ["regime", "status"],
    include: ["id", "regime", "periodStart", "periodEnd", "status", "taxableBaseMinor", "exemptBaseMinor", "vatCollectedMinor", "vatDeductibleGoodsMinor", "vatDeductibleAssetsMinor", "vatNetDueMinor", "vatCreditMinor", "validatedAt", "filedAt"],
  }),
  tableExport({
    id: "accounting.fec",
    label: L("Exports FEC", "FEC exports", "Exportaciones FEC", "صادرات FEC"),
    permission,
    table: fecExports,
    dateColumn: "createdAt",
    searchColumns: ["filename", "sha256"],
    include: ["id", "filename", "format", "encoding", "entryCount", "lineCount", "totalDebitMinor", "totalCreditMinor", "sha256", "validationStatus", "createdAt"],
  }),
];
