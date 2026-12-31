/**
 * Schéma Drizzle du module « einvoicing » (Facturation électronique France 2026).
 * 5 tables cloisonnées par organization_id (RLS PostgreSQL automatique via 04-rls.sql).
 * Tous les secrets de connecteurs PA/Chorus/Peppol sont stockés chiffrés AES-256-GCM via core/secrets.
 */
import { bigint, boolean, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organization, user } from "@database/schemas/auth.schema";
import {
  EINVOICE_EMISSION_MODES,
  EINVOICE_FORMATS,
  EINVOICE_LIFECYCLE_STATUSES,
  EINVOICE_PROVIDERS,
  EREPORTING_FLOW_TYPES,
  EREPORTING_FREQUENCIES,
  EREPORTING_STATUSES,
  FACTURX_PROFILES,
  PA_AUTH_TYPES,
  PA_ENVIRONMENTS,
  PDP_PRESETS,
  type OrgVatExemptionOverrides,
} from "@/core/einvoice";

export const EINVOICE_DIRECTIONS = ["outbound", "inbound"] as const;
export type EInvoiceDirection = (typeof EINVOICE_DIRECTIONS)[number];

export const EINVOICE_SOURCE_MODULES = ["sales", "purchasing", "manual"] as const;
export type EInvoiceSourceModule = (typeof EINVOICE_SOURCE_MODULES)[number];

export const EINVOICE_ACTOR_TYPES = ["user", "system", "pa_webhook", "cron"] as const;
export type EInvoiceActorType = (typeof EINVOICE_ACTOR_TYPES)[number];

/** Réglages de facturation électronique par organisation (prêt-à-porter sur mesure). */
export const einvoiceSettings = pgTable("einvoice_settings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").default(false).notNull(),
  defaultProvider: text("default_provider", { enum: EINVOICE_PROVIDERS }).default("sandbox").notNull(),
  providerPreset: text("provider_preset", { enum: PDP_PRESETS }).default("custom").notNull(),
  environment: text("environment", { enum: PA_ENVIRONMENTS }).default("sandbox").notNull(),
  preferredFormat: text("preferred_format", { enum: EINVOICE_FORMATS }).default("facturx").notNull(),
  facturxProfile: text("facturx_profile", { enum: FACTURX_PROFILES }).default("en16931").notNull(),
  /** Par défaut : brouillon validable en lot ; option par organisation : émission automatique. */
  emissionMode: text("emission_mode", { enum: EINVOICE_EMISSION_MODES }).default("draft_batch").notNull(),
  ereportingEnabled: boolean("ereporting_enabled").default(true).notNull(),
  ereportingFrequency: text("ereporting_frequency", { enum: EREPORTING_FREQUENCIES }).default("monthly").notNull(),
  archiveRetentionYears: integer("archive_retention_years").default(10).notNull(),
  paBaseUrl: text("pa_base_url"),
  paAuthType: text("pa_auth_type", { enum: PA_AUTH_TYPES }).default("bearer").notNull(),
  paClientId: text("pa_client_id"),
  paClientSecretEncrypted: text("pa_client_secret_encrypted"),
  paApiKeyEncrypted: text("pa_api_key_encrypted"),
  paWebhookSecretEncrypted: text("pa_webhook_secret_encrypted"),
  chorusTechUser: text("chorus_tech_user"),
  chorusTechPasswordEncrypted: text("chorus_tech_password_encrypted"),
  chorusServiceCode: text("chorus_service_code"),
  peppolParticipantId: text("peppol_participant_id"),
  ppfRoutingCode: text("ppf_routing_code"),
  ppfDirectoryUrl: text("ppf_directory_url"),
  /** Surcharges de codes VATEX et mentions d'exonération TVA par catégorie (E, K, G, AE, O). */
  vatExemptionOverrides: jsonb("vat_exemption_overrides").$type<OrgVatExemptionOverrides>().default({}).notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  uniqueIndex("einvoice_settings_org_uidx").on(sql`coalesce(${table.organizationId}, '')`),
]);

/** Journal des transmissions sortantes et entrantes (AFNOR XP Z12-012 + archivage probant 10 ans). */
export const einvoiceTransmissions = pgTable("einvoice_transmissions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  direction: text("direction", { enum: EINVOICE_DIRECTIONS }).default("outbound").notNull(),
  sourceModule: text("source_module", { enum: EINVOICE_SOURCE_MODULES }).default("sales").notNull(),
  sourceDocumentId: text("source_document_id"),
  documentNumber: text("document_number").notNull(),
  documentType: text("document_type", { enum: ["380", "381"] }).default("380").notNull(),
  provider: text("provider", { enum: EINVOICE_PROVIDERS }).default("sandbox").notNull(),
  format: text("format", { enum: EINVOICE_FORMATS }).default("facturx").notNull(),
  profile: text("profile", { enum: FACTURX_PROFILES }).default("en16931").notNull(),
  lifecycleStatus: text("lifecycle_status", { enum: EINVOICE_LIFECYCLE_STATUSES }).default("DRAFT").notNull(),
  externalId: text("external_id"),
  counterpartyName: text("counterparty_name").notNull(),
  counterpartySiren: text("counterparty_siren"),
  counterpartySiret: text("counterparty_siret"),
  counterpartyPaId: text("counterparty_pa_id"),
  currency: text("currency").default("EUR").notNull(),
  netMinor: bigint("net_minor", { mode: "number" }).default(0).notNull(),
  taxMinor: bigint("tax_minor", { mode: "number" }).default(0).notNull(),
  grossMinor: bigint("gross_minor", { mode: "number" }).default(0).notNull(),
  issueDate: date("issue_date", { mode: "string" }).notNull(),
  dueDate: date("due_date", { mode: "string" }),
  payloadSha256: text("payload_sha256"),
  /** Clé PrivateStorage du scellement probant 10 ans (verrouillé contre l'effacement RGPD). */
  archiveStorageKey: text("archive_storage_key"),
  archiveSealedAt: timestamp("archive_sealed_at"),
  errorCode: text("error_code"),
  errorMessage: text("error_message"),
  batchId: text("batch_id"),
  validatedBy: text("validated_by").references(() => user.id, { onDelete: "set null" }),
  validatedAt: timestamp("validated_at"),
  transmittedAt: timestamp("transmitted_at"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index("einvoice_tx_org_status_idx").on(table.organizationId, table.lifecycleStatus),
  index("einvoice_tx_org_dir_idx").on(table.organizationId, table.direction),
  index("einvoice_tx_source_idx").on(table.sourceModule, table.sourceDocumentId),
  uniqueIndex("einvoice_tx_org_ext_uidx").on(sql`coalesce(${table.organizationId}, '')`, table.provider, table.externalId).where(sql`${table.externalId} is not null`),
]);

/** Journal immuable des transitions de cycle de vie AFNOR XP Z12-012. */
export const einvoiceStatusEvents = pgTable("einvoice_status_events", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  transmissionId: text("transmission_id").notNull().references(() => einvoiceTransmissions.id, { onDelete: "cascade" }),
  fromStatus: text("from_status", { enum: EINVOICE_LIFECYCLE_STATUSES }),
  toStatus: text("to_status", { enum: EINVOICE_LIFECYCLE_STATUSES }).notNull(),
  afnorCode: text("afnor_code"),
  reasonCode: text("reason_code"),
  reasonMessage: text("reason_message"),
  actorType: text("actor_type", { enum: EINVOICE_ACTOR_TYPES }).default("system").notNull(),
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
  externalEventId: text("external_event_id"),
  occurredAt: timestamp("occurred_at").defaultNow().notNull(),
}, (table) => [
  index("einvoice_events_tx_idx").on(table.transmissionId, table.occurredAt),
  index("einvoice_events_org_idx").on(table.organizationId),
]);

/** Lots d'e-reporting (B2C boutique/ventes, B2B international, données d'encaissement). */
export const ereportingBatches = pgTable("ereporting_batches", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  flowType: text("flow_type", { enum: EREPORTING_FLOW_TYPES }).notNull(),
  frequency: text("frequency", { enum: EREPORTING_FREQUENCIES }).default("monthly").notNull(),
  periodStart: date("period_start", { mode: "string" }).notNull(),
  periodEnd: date("period_end", { mode: "string" }).notNull(),
  status: text("status", { enum: EREPORTING_STATUSES }).default("DRAFT").notNull(),
  provider: text("provider", { enum: EINVOICE_PROVIDERS }).default("sandbox").notNull(),
  transactionCount: integer("transaction_count").default(0).notNull(),
  currency: text("currency").default("EUR").notNull(),
  netMinor: bigint("net_minor", { mode: "number" }).default(0).notNull(),
  taxMinor: bigint("tax_minor", { mode: "number" }).default(0).notNull(),
  grossMinor: bigint("gross_minor", { mode: "number" }).default(0).notNull(),
  vatBreakdown: jsonb("vat_breakdown").$type<{ category: string; ratePercent: string; baseMinor: number; taxMinor: number }[]>().default([]).notNull(),
  payloadSha256: text("payload_sha256"),
  archiveStorageKey: text("archive_storage_key"),
  externalId: text("external_id"),
  errorMessage: text("error_message"),
  validatedBy: text("validated_by").references(() => user.id, { onDelete: "set null" }),
  submittedAt: timestamp("submitted_at"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index("ereporting_org_period_idx").on(table.organizationId, table.flowType, table.periodStart),
]);

/** Cache local de l'annuaire PPF (SIREN / SIRET -> PA de réception & routage). */
export const einvoiceDirectoryCache = pgTable("einvoice_directory_cache", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  siren: text("siren").notNull(),
  siret: text("siret"),
  entityName: text("entity_name").notNull(),
  routingCode: text("routing_code").notNull(),
  paId: text("pa_id").notNull(),
  paName: text("pa_name").notNull(),
  isPublicEntity: boolean("is_public_entity").default(false).notNull(),
  recommendedProvider: text("recommended_provider", { enum: EINVOICE_PROVIDERS }).default("pdp_generic").notNull(),
  acceptedFormats: jsonb("accepted_formats").$type<string[]>().default(["facturx", "ubl", "cii"]).notNull(),
  checkedAt: timestamp("checked_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
}, (table) => [
  uniqueIndex("einvoice_dir_org_siren_uidx").on(sql`coalesce(${table.organizationId}, '')`, table.siren, sql`coalesce(${table.siret}, '')`),
]);

export type EInvoiceSettingsRow = typeof einvoiceSettings.$inferSelect;
export type EInvoiceTransmissionRow = typeof einvoiceTransmissions.$inferSelect;
export type EInvoiceStatusEventRow = typeof einvoiceStatusEvents.$inferSelect;
export type EReportingBatchRow = typeof ereportingBatches.$inferSelect;
export type EInvoiceDirectoryCacheRow = typeof einvoiceDirectoryCache.$inferSelect;
