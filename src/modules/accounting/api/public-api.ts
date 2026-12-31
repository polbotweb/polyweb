import { desc, eq } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import type { ApiResourceDefinition, ModuleApiDeclaration } from "@/core/api/contract";
import { tableReader } from "@/core/api/table";
import { accountingEntries, ENTRY_SOURCE_MODULES, ENTRY_STATUSES } from "../schema";

type Row = typeof accountingEntries.$inferSelect;

export const serializeAccountingEntry = (r: Row) => ({
  id: r.id,
  fiscalYearId: r.fiscalYearId,
  journalCode: r.journalCode,
  journalLabel: r.journalLabel,
  entryNumber: r.entryNumber,
  entryDate: r.entryDate,
  pieceRef: r.pieceRef,
  pieceDate: r.pieceDate,
  label: r.label,
  status: r.status,
  validationDate: r.validationDate,
  sourceModule: r.sourceModule,
  sourceId: r.sourceId,
  currency: r.currency,
  entryHash: r.entryHash,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

const reader = tableReader<Row, ReturnType<typeof serializeAccountingEntry>>(
  {
    name: "accounting-entries",
    columns: { id: accountingEntries.id, createdAt: accountingEntries.createdAt, organizationId: accountingEntries.organizationId },
    select: (where, limit) =>
      getDrizzle().select().from(accountingEntries).where(where).orderBy(desc(accountingEntries.entryDate), desc(accountingEntries.id)).limit(limit),
    filters: [
      { name: "status", description: "Statut de l'écriture (DRAFT / POSTED).", values: ENTRY_STATUSES, where: (v) => eq(accountingEntries.status, v as Row["status"]) },
      { name: "sourceModule", description: "Module d'origine.", values: ENTRY_SOURCE_MODULES, where: (v) => eq(accountingEntries.sourceModule, v as Row["sourceModule"]) },
    ],
  },
  serializeAccountingEntry,
);

const resource: ApiResourceDefinition<ReturnType<typeof serializeAccountingEntry>> = {
  name: "accounting-entries",
  module: "accounting",
  description: "Écritures de comptabilité générale (partie double, chaîne SHA-256, FEC art. A47 A-1 LPF).",
  scope: "accounting:read",
  filters: reader.filters,
  schema: {
    properties: {
      id: { type: "string" }, fiscalYearId: { type: "string" }, journalCode: { type: "string" },
      journalLabel: { type: "string" }, entryNumber: { type: "string" }, entryDate: { type: "string" },
      pieceRef: { type: "string" }, pieceDate: { type: "string" }, label: { type: "string" },
      status: { type: "string" }, validationDate: { type: "string", nullable: true },
      sourceModule: { type: "string" }, sourceId: { type: "string", nullable: true },
      currency: { type: "string" }, entryHash: { type: "string", nullable: true },
      createdAt: { type: "string", format: "date-time" }, updatedAt: { type: "string", format: "date-time" },
    },
    required: ["id", "fiscalYearId", "journalCode", "entryNumber", "entryDate", "status", "createdAt"],
  },
  list: reader.list,
  get: reader.get,
};

export const accountingApi: ModuleApiDeclaration = {
  module: "accounting",
  resources: [resource as ApiResourceDefinition<unknown>],
  events: [
    { name: "accounting.entry_posted", description: "Écriture comptable validée et verrouillée (chaîne SHA-256)." },
    { name: "accounting.fiscal_year_closed", description: "Exercice comptable clôturé avec génération des À-Nouveaux et du FEC." },
    { name: "accounting.fec_generated", description: "Fichier des Écritures Comptables (FEC) généré et contrôlé." },
    { name: "accounting.vat_validated", description: "Déclaration de TVA (CA3/CA12) validée." },
  ],
};
