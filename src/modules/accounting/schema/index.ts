/**
 * Schéma Drizzle du module Comptabilité générale (`accounting`).
 *
 * Toutes les tables portent `organization_id` (FK cascade vers `organization.id`)
 * et bénéficient automatiquement de l'isolation Row-Level Security (`04-rls.sql`).
 * Montants stockés en unités mineures (`bigint` mode number, core/money).
 * Aucune migration incrémentale : régénérer la baseline unique via `pnpm db:baseline`.
 */
import { type AnyPgColumn, bigint, boolean, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organization, user } from "@database/schemas/auth.schema";

export const FISCAL_YEAR_STATUSES = ["OPEN", "CLOSING", "CLOSED"] as const;
export type FiscalYearStatus = (typeof FISCAL_YEAR_STATUSES)[number];

export const ACCOUNTING_PERIOD_STATUSES = ["OPEN", "LOCKED"] as const;
export type AccountingPeriodStatus = (typeof ACCOUNTING_PERIOD_STATUSES)[number];

export const ENTRY_STATUSES = ["DRAFT", "POSTED"] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

export const ENTRY_SOURCE_MODULES = [
  "manual",
  "sales",
  "shop",
  "purchasing",
  "banking",
  "einvoicing",
  "closing",
  "opening",
  "reversal",
  "vat",
] as const;
export type EntrySourceModule = (typeof ENTRY_SOURCE_MODULES)[number];

export const VAT_DECLARATION_REGIMES = ["CA3", "CA12", "FRANCHISE_293B", "EXEMPT"] as const;
export type VatDeclarationRegime = (typeof VAT_DECLARATION_REGIMES)[number];

export const VAT_DECLARATION_STATUSES = ["DRAFT", "VALIDATED", "FILED"] as const;
export type VatDeclarationStatus = (typeof VAT_DECLARATION_STATUSES)[number];

export const FEC_VALIDATION_STATUSES = ["VALID", "WARNINGS", "INVALID"] as const;
export type FecValidationStatus = (typeof FEC_VALIDATION_STATUSES)[number];

export interface OdTemplateLine {
  readonly accountCode: string;
  readonly label: string;
  readonly side: "debit" | "credit";
  readonly ratioPercent: number;
}

/** Exercices comptables par organisation (ouverture, clôture, à-nouveaux, empreinte FEC). */
export const fiscalYears = pgTable("fiscal_years", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  label: text("label").notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  status: text("status", { enum: FISCAL_YEAR_STATUSES }).default("OPEN").notNull(),
  closedAt: timestamp("closed_at"),
  closedBy: text("closed_by").references(() => user.id, { onDelete: "set null" }),
  closingEntryId: text("closing_entry_id"),
  openingEntryId: text("opening_entry_id"),
  fecSha256: text("fec_sha256"),
  fecGeneratedAt: timestamp("fec_generated_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => [
  uniqueIndex("fiscal_years_org_code_uidx").on(sql`coalesce(${t.organizationId}, '')`, t.code),
  index("fiscal_years_org_status_idx").on(t.organizationId, t.status),
]);

/** Périodes mensuelles verrouillables d'un exercice comptable. */
export const accountingPeriods = pgTable("accounting_periods", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  fiscalYearId: text("fiscal_year_id").notNull().references(() => fiscalYears.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  status: text("status", { enum: ACCOUNTING_PERIOD_STATUSES }).default("OPEN").notNull(),
  lockedAt: timestamp("locked_at"),
  lockedBy: text("locked_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  uniqueIndex("accounting_periods_fy_ym_uidx").on(t.fiscalYearId, t.year, t.month),
  index("accounting_periods_org_idx").on(t.organizationId, t.fiscalYearId),
]);

/** En-têtes d'écritures comptables (partie double, numérotation sans trou, chaîne SHA-256). */
export const accountingEntries = pgTable("accounting_entries", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  fiscalYearId: text("fiscal_year_id").notNull().references(() => fiscalYears.id, { onDelete: "restrict" }),
  periodId: text("period_id").references(() => accountingPeriods.id, { onDelete: "set null" }),
  journalCode: text("journal_code").notNull(),
  journalLabel: text("journal_label").notNull(),
  /** Numéro continu sans trou attribué à la validation (`<journal><AAAA><seq:6>`) ou `DRAFT-…` en brouillon. */
  entryNumber: text("entry_number").notNull(),
  entryDate: date("entry_date", { mode: "string" }).notNull(),
  pieceRef: text("piece_ref").notNull(),
  pieceDate: date("piece_date", { mode: "string" }).notNull(),
  label: text("label").notNull(),
  status: text("status", { enum: ENTRY_STATUSES }).default("DRAFT").notNull(),
  validationDate: date("validation_date", { mode: "string" }),
  validatedBy: text("validated_by").references(() => user.id, { onDelete: "set null" }),
  sourceModule: text("source_module", { enum: ENTRY_SOURCE_MODULES }).default("manual").notNull(),
  /** Identifiant source pour idempotence de l'imputation automatique. */
  sourceId: text("source_id"),
  currency: text("currency").default("EUR").notNull(),
  reversedEntryId: text("reversed_entry_id").references((): AnyPgColumn => accountingEntries.id, { onDelete: "set null" }),
  /** Chaîne cryptographique SHA-256 d'inaltérabilité (art. A47 A-1 LPF). */
  prevHash: text("prev_hash"),
  entryHash: text("entry_hash"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => [
  uniqueIndex("accounting_entries_org_fy_j_num_uidx").on(sql`coalesce(${t.organizationId}, '')`, t.fiscalYearId, t.journalCode, t.entryNumber),
  index("accounting_entries_org_fy_date_idx").on(t.organizationId, t.fiscalYearId, t.entryDate),
  index("accounting_entries_org_status_idx").on(t.organizationId, t.status),
  index("accounting_entries_source_idx").on(t.organizationId, t.sourceModule, t.sourceId),
]);

/** Lignes d'écritures comptables (débit / crédit en unités mineures, auxiliaire, lettrage, analytique). */
export const accountingLines = pgTable("accounting_lines", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  entryId: text("entry_id").notNull().references(() => accountingEntries.id, { onDelete: "cascade" }),
  lineOrder: integer("line_order").default(0).notNull(),
  accountCode: text("account_code").notNull(),
  accountLabel: text("account_label").notNull(),
  auxAccount: text("aux_account"),
  auxLabel: text("aux_label"),
  label: text("label").notNull(),
  debitMinor: bigint("debit_minor", { mode: "number" }).default(0).notNull(),
  creditMinor: bigint("credit_minor", { mode: "number" }).default(0).notNull(),
  currencyAmountMinor: bigint("currency_amount_minor", { mode: "number" }),
  currencyCode: text("currency_code"),
  letteringCode: text("lettering_code"),
  letteringDate: date("lettering_date", { mode: "string" }),
  analyticAxis: text("analytic_axis"),
  dueDate: date("due_date", { mode: "string" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("accounting_lines_entry_idx").on(t.entryId, t.lineOrder),
  index("accounting_lines_org_account_idx").on(t.organizationId, t.accountCode),
  index("accounting_lines_org_lettering_idx").on(t.organizationId, t.accountCode, t.letteringCode),
]);

/** Modèles d'Opérations Diverses (paie, amortissements, provisions, variation de stock). */
export const accountingOdTemplates = pgTable("accounting_od_templates", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  journalCode: text("journal_code").default("OD").notNull(),
  lines: jsonb("lines").$type<OdTemplateLine[]>().default([]).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => [
  uniqueIndex("accounting_od_templates_org_code_uidx").on(sql`coalesce(${t.organizationId}, '')`, t.code),
]);

/** Préparations et déclarations de TVA (CA3 / CA12 / Franchise 293 B / Exonéré). */
export const vatDeclarations = pgTable("vat_declarations", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  fiscalYearId: text("fiscal_year_id").notNull().references(() => fiscalYears.id, { onDelete: "cascade" }),
  regime: text("regime", { enum: VAT_DECLARATION_REGIMES }).notNull(),
  periodStart: date("period_start", { mode: "string" }).notNull(),
  periodEnd: date("period_end", { mode: "string" }).notNull(),
  status: text("status", { enum: VAT_DECLARATION_STATUSES }).default("DRAFT").notNull(),
  taxableBaseMinor: bigint("taxable_base_minor", { mode: "number" }).default(0).notNull(),
  exemptBaseMinor: bigint("exempt_base_minor", { mode: "number" }).default(0).notNull(),
  vatCollectedMinor: bigint("vat_collected_minor", { mode: "number" }).default(0).notNull(),
  vatDeductibleGoodsMinor: bigint("vat_deductible_goods_minor", { mode: "number" }).default(0).notNull(),
  vatDeductibleAssetsMinor: bigint("vat_deductible_assets_minor", { mode: "number" }).default(0).notNull(),
  vatNetDueMinor: bigint("vat_net_due_minor", { mode: "number" }).default(0).notNull(),
  vatCreditMinor: bigint("vat_credit_minor", { mode: "number" }).default(0).notNull(),
  breakdown: jsonb("breakdown").$type<Record<string, unknown>>().default({}).notNull(),
  entryId: text("entry_id").references(() => accountingEntries.id, { onDelete: "set null" }),
  validatedAt: timestamp("validated_at"),
  validatedBy: text("validated_by").references(() => user.id, { onDelete: "set null" }),
  filedAt: timestamp("filed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => [
  index("vat_declarations_org_fy_idx").on(t.organizationId, t.fiscalYearId, t.periodStart),
]);

/** Historique probant des exports FEC générés (art. A47 A-1 LPF, empreinte SHA-256). */
export const fecExports = pgTable("fec_exports", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  fiscalYearId: text("fiscal_year_id").notNull().references(() => fiscalYears.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  format: text("format").default("pipe").notNull(),
  encoding: text("encoding").default("utf-8").notNull(),
  entryCount: integer("entry_count").default(0).notNull(),
  lineCount: integer("line_count").default(0).notNull(),
  totalDebitMinor: bigint("total_debit_minor", { mode: "number" }).default(0).notNull(),
  totalCreditMinor: bigint("total_credit_minor", { mode: "number" }).default(0).notNull(),
  sha256: text("sha256").notNull(),
  validationStatus: text("validation_status", { enum: FEC_VALIDATION_STATUSES }).default("VALID").notNull(),
  validationReport: jsonb("validation_report").$type<Record<string, unknown>>().default({}).notNull(),
  generatedBy: text("generated_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("fec_exports_org_fy_idx").on(t.organizationId, t.fiscalYearId, t.createdAt),
]);
