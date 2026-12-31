/**
 * Tables du paramétrage comptable (core/accounting), partagées par ventes, achats, banque et comptabilité générale.
 * Exportées depuis `src/database/schemas.ts`.
 */
import { boolean, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organization, user } from "@database/schemas/auth.schema";
import { VAT_REGIMES, type VatRegime } from "@/core/tenancy/legal.schema";
import { ACCOUNT_KINDS, VAT_DECLARATION_PERIODS, type AccountRole, type Journal, type JournalKind, type VatDeclarationPeriod } from "./chart";
import { CHART_PRESETS, type ChartPreset } from "./presets";

/** Comptes ajoutés ou renommés par une organisation (le plan par défaut reste implicite). */
export const accountingAccounts = pgTable("accounting_accounts", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  label: text("label").notNull(),
  kind: text("kind", { enum: ACCOUNT_KINDS }).notNull(),
  active: boolean("active").default(true).notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [uniqueIndex("accounting_accounts_org_code_uidx").on(sql`coalesce(${table.organizationId}, '')`, table.code)]);

/** Rôles comptables, journaux et réglages généraux par organisation (absent = défauts). */
export const accountingSettings = pgTable("accounting_settings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  roleCodes: jsonb("role_codes").$type<Partial<Record<AccountRole, string>>>().default({}).notNull(),
  journals: jsonb("journals").$type<Partial<Record<JournalKind, Journal>>>().default({}).notNull(),
  letteringEnabled: boolean("lettering_enabled").default(true).notNull(),
  chartPreset: text("chart_preset", { enum: CHART_PRESETS }).default("pcg_company").notNull().$type<ChartPreset>(),
  vatRegime: text("vat_regime", { enum: VAT_REGIMES }).default("normal").notNull().$type<VatRegime>(),
  vatDeclarationPeriod: text("vat_declaration_period", { enum: VAT_DECLARATION_PERIODS }).default("monthly").notNull().$type<VatDeclarationPeriod>(),
  autoPostEntries: boolean("auto_post_entries").default(true).notNull(),
  defaultCurrency: text("default_currency").default("EUR").notNull(),
  fiscalYearStartMonth: integer("fiscal_year_start_month").default(1).notNull(),
  fiscalYearStartDay: integer("fiscal_year_start_day").default(1).notNull(),
  analyticAxes: jsonb("analytic_axes").$type<string[]>().default([]).notNull(),
  sirenOverride: text("siren_override"),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [uniqueIndex("accounting_settings_org_uidx").on(sql`coalesce(${table.organizationId}, '')`)]);
