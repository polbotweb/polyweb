/**
 * Tables de core/exports et core/imports (migration 0059) : réglages par organisation, modèles,
 * jobs d'export (synchrones journalisés, asynchrones, planifiés, API), planifications, jobs
 * d'import et mappages mémorisés. Toutes cloisonnées par `organization_id` (`null` = plateforme,
 * FK cascade) ; index `(organization_id, status, created_at)` ; CHECK sur les énumérations.
 * Les fichiers vivent dans `PrivateStorage` (jamais public) ; seules les métadonnées sont ici.
 */
import { bigint, boolean, index, integer, jsonb, pgTable, smallint, text, timestamp, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organization, user } from "@database/schemas/auth.schema";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const org = () => text("organization_id").references(() => organization.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull();
const inList = (column: string, values: readonly string[]) => sql.raw(`"${column}" in (${values.map((v) => `'${v}'`).join(", ")})`);

/** Réglages d'export / import par organisation (JSON validé par `resolveExportSettings`). */
export const exportSettings = pgTable("export_settings", {
  id: id(),
  organizationId: org(),
  config: jsonb("config").$type<Record<string, unknown>>().default({}).notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [uniqueIndex("export_settings_org_uidx").on(sql`coalesce(${t.organizationId}, '')`)]);

/** Modèles d'export (E5) : personnels (`owner_id`) ou partagés (`shared`, permission `exports:template`). */
export const exportTemplates = pgTable("export_templates", {
  id: id(),
  organizationId: org(),
  exportId: text("export_id").notNull(),
  name: text("name").notNull(),
  ownerId: text("owner_id").references(() => user.id, { onDelete: "cascade" }),
  shared: boolean("shared").default(false).notNull(),
  format: text("format").default("csv").notNull(),
  columns: jsonb("columns").$type<string[]>().default([]).notNull(),
  headers: jsonb("headers").$type<Record<string, string>>().default({}).notNull(),
  options: jsonb("options").$type<Record<string, unknown>>().default({}).notNull(),
  filters: jsonb("filters").$type<Record<string, unknown>>().default({}).notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("export_templates_org_name_uidx").on(sql`coalesce(${t.organizationId}, '')`, t.exportId, sql`coalesce(${t.ownerId}, '')`, t.name),
  index("export_templates_org_export_idx").on(t.organizationId, t.exportId),
  check("export_templates_format_check", inList("format", ["csv", "xlsx", "ods", "json", "ndjson"])),
]);

/** Planifications (E9) : fréquence, heure locale, fuseau, plage relative, destinataires. */
export const exportSchedules = pgTable("export_schedules", {
  id: id(),
  organizationId: org(),
  name: text("name").notNull(),
  exportIds: jsonb("export_ids").$type<string[]>().notNull(),
  format: text("format").default("xlsx").notNull(),
  templateId: text("template_id").references(() => exportTemplates.id, { onDelete: "set null" }),
  params: jsonb("params").$type<Record<string, unknown>>().default({}).notNull(),
  frequency: text("frequency").notNull(),
  hour: smallint("hour").default(6).notNull(),
  minute: smallint("minute").default(0).notNull(),
  weekday: smallint("weekday"),
  monthDay: smallint("month_day"),
  timeZone: text("time_zone").default("Europe/Paris").notNull(),
  relativeRange: text("relative_range").default("none").notNull(),
  recipients: jsonb("recipients").$type<{ userIds?: string[]; roles?: string[]; emails?: string[] }>().default({}).notNull(),
  active: boolean("active").default(true).notNull(),
  failureCount: integer("failure_count").default(0).notNull(),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  lastJobId: text("last_job_id"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("export_schedules_due_idx").on(t.active, t.nextRunAt),
  index("export_schedules_org_idx").on(t.organizationId, t.createdAt),
  check("export_schedules_frequency_check", inList("frequency", ["daily", "weekly", "monthly", "firstBusinessDay", "endOfMonth"])),
  check("export_schedules_format_check", inList("format", ["csv", "xlsx", "ods", "json", "ndjson", "zip"])),
  check("export_schedules_hour_check", sql`"hour" between 0 and 23 and "minute" between 0 and 59`),
]);

/** Jobs d'export (E7/E8/E11) : tout export, même synchrone, laisse une ligne (historique, audit). */
export const exportJobs = pgTable("export_jobs", {
  id: id(),
  organizationId: org(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  exportIds: jsonb("export_ids").$type<string[]>().notNull(),
  format: text("format").notNull(),
  mode: text("mode").notNull(),
  status: text("status").default("queued").notNull(),
  params: jsonb("params").$type<Record<string, unknown>>().default({}).notNull(),
  templateId: text("template_id").references(() => exportTemplates.id, { onDelete: "set null" }),
  scheduleId: text("schedule_id").references(() => exportSchedules.id, { onDelete: "set null" }),
  dedupeKey: text("dedupe_key"),
  estimate: integer("estimate"),
  progressRows: integer("progress_rows").default(0).notNull(),
  rows: integer("rows"),
  bytes: bigint("bytes", { mode: "number" }),
  sha256: text("sha256"),
  pii: boolean("pii").default(false).notNull(),
  storageKey: text("storage_key"),
  fileName: text("file_name"),
  attempts: integer("attempts").default(0).notNull(),
  maxAttempts: integer("max_attempts").default(3).notNull(),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).defaultNow(),
  leaseUntil: timestamp("lease_until", { withTimezone: true }),
  error: text("error"),
  downloadCount: integer("download_count").default(0).notNull(),
  maxDownloads: integer("max_downloads"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  purgedAt: timestamp("purged_at", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [
  index("export_jobs_org_status_created_idx").on(t.organizationId, t.status, t.createdAt),
  index("export_jobs_due_idx").on(t.status, t.nextAttemptAt),
  index("export_jobs_dedupe_idx").on(t.dedupeKey, t.createdAt),
  index("export_jobs_expiry_idx").on(t.expiresAt),
  index("export_jobs_user_idx").on(t.userId, t.createdAt),
  check("export_jobs_status_check", inList("status", ["queued", "running", "completed", "failed", "cancelled", "expired"])),
  check("export_jobs_mode_check", inList("mode", ["sync", "async", "scheduled", "api"])),
  check("export_jobs_format_check", inList("format", ["csv", "xlsx", "ods", "json", "ndjson", "zip"])),
]);

/** Jobs d'import de données de référence (E14) : fichier → mappage → simulation → application. */
export const importJobs = pgTable("import_jobs", {
  id: id(),
  organizationId: org(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  exportId: text("export_id").notNull(),
  status: text("status").default("uploaded").notNull(),
  fileName: text("file_name").notNull(),
  fileKey: text("file_key"),
  sha256: text("sha256"),
  mapping: jsonb("mapping").$type<Record<string, string>>().default({}).notNull(),
  options: jsonb("options").$type<Record<string, unknown>>().default({}).notNull(),
  totalRows: integer("total_rows").default(0).notNull(),
  validRows: integer("valid_rows").default(0).notNull(),
  errorRows: integer("error_rows").default(0).notNull(),
  createdCount: integer("created_count").default(0).notNull(),
  updatedCount: integer("updated_count").default(0).notNull(),
  unchangedCount: integer("unchanged_count").default(0).notNull(),
  reportKey: text("report_key"),
  outcomesKey: text("outcomes_key"),
  approvalRequestId: text("approval_request_id"),
  error: text("error"),
  appliedAt: timestamp("applied_at", { withTimezone: true }),
  revertedAt: timestamp("reverted_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("import_jobs_org_status_created_idx").on(t.organizationId, t.status, t.createdAt),
  check("import_jobs_status_check", inList("status", ["uploaded", "simulated", "pending_approval", "applying", "applied", "failed", "reverted", "cancelled"])),
]);

/** Mappages de colonnes mémorisés par entité (E14). */
export const importMappings = pgTable("import_mappings", {
  id: id(),
  organizationId: org(),
  exportId: text("export_id").notNull(),
  name: text("name").notNull(),
  mapping: jsonb("mapping").$type<Record<string, string>>().notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [uniqueIndex("import_mappings_org_name_uidx").on(sql`coalesce(${t.organizationId}, '')`, t.exportId, t.name)]);
