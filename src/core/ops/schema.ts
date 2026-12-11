/**
 * Tables du durcissement de production (migration 0060, H2 / H10 / H17 / H18 / H1) :
 * - `rate_limit_buckets` : compteurs partagés des limites de débit (fenêtre fixe, une ligne par clé) ;
 * - `cache_invalidations` : journal d'invalidation du cache partagé entre instances ;
 * - `ops_settings` : réglages d'exploitation et de sécurité (`null` = plateforme, sinon organisation) ;
 * - `cron_runs` : journal des exécutions de tâches planifiées (verrou consultatif + issue) ;
 * - `csp_reports` : violations CSP agrégées par empreinte (sans requête, cookie ni IP) ;
 * - `cookie_consents` : preuve serveur du consentement aux cookies (empreinte, version, catégories) ;
 * - `personal_data_requests` : exports RGPD asynchrones (fichier privé, lien signé, expiration).
 */
import { bigint, boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organization, user } from "@database/schemas/auth.schema";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const ts = (name: string) => timestamp(name, { withTimezone: true });
const inList = (column: string, values: readonly string[]) => sql.raw(`"${column}" in (${values.map((v) => `'${v}'`).join(", ")})`);

/** Compteur de fenêtre fixe : `count` requêtes jusqu'à `reset_at` (mise à jour atomique par UPSERT). */
export const rateLimitBuckets = pgTable("rate_limit_buckets", {
  key: varchar("key", { length: 300 }).primaryKey(),
  count: integer("count").notNull(),
  resetAt: ts("reset_at").notNull(),
}, (t) => [index("rate_limit_buckets_reset_idx").on(t.resetAt)]);

/** Invalidation diffusée : chaque instance rejoue les lignes `seq` > dernier vu (préfixe vide = tout). */
export const cacheInvalidations = pgTable("cache_invalidations", {
  seq: bigint("seq", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  prefix: varchar("prefix", { length: 300 }).notNull(),
  origin: varchar("origin", { length: 64 }).notNull(),
  createdAt: ts("created_at").defaultNow().notNull(),
}, (t) => [index("cache_invalidations_created_idx").on(t.createdAt)]);

/** Réglages d'exploitation (JSON validé par `resolveOpsSettings`) ; une ligne par organisation, `null` = plateforme. */
export const opsSettings = pgTable("ops_settings", {
  id: id(),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  config: jsonb("config").$type<Record<string, unknown>>().default({}).notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: ts("created_at").defaultNow().notNull(),
  updatedAt: ts("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => [uniqueIndex("ops_settings_org_uidx").on(sql`coalesce(${t.organizationId}, '')`)]);

export const CRON_RUN_STATUSES = ["running", "succeeded", "failed", "skipped"] as const;
export type CronRunStatus = (typeof CRON_RUN_STATUSES)[number];

/** Journal des tâches planifiées (`core/scheduling/cron`) : une ligne par tick, y compris les ticks sautés. */
export const cronRuns = pgTable("cron_runs", {
  id: id(),
  job: varchar("job", { length: 64 }).notNull(),
  status: varchar("status", { length: 12 }).$type<CronRunStatus>().notNull(),
  startedAt: ts("started_at").defaultNow().notNull(),
  finishedAt: ts("finished_at"),
  durationMs: integer("duration_ms"),
  requestId: varchar("request_id", { length: 64 }),
  error: varchar("error", { length: 500 }),
  result: jsonb("result").$type<Record<string, unknown>>().default({}).notNull(),
}, (t) => [
  index("cron_runs_job_started_idx").on(t.job, t.startedAt),
  index("cron_runs_started_idx").on(t.startedAt),
  check("cron_runs_status_check", inList("status", CRON_RUN_STATUSES)),
]);

/** Violations CSP agrégées (H1) : empreinte = directive + origine bloquée + chemin du document. */
export const cspReports = pgTable("csp_reports", {
  id: id(),
  fingerprint: varchar("fingerprint", { length: 64 }).notNull(),
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
  directive: varchar("directive", { length: 80 }).notNull(),
  blocked: varchar("blocked", { length: 200 }).notNull(),
  documentPath: varchar("document_path", { length: 300 }).notNull(),
  disposition: varchar("disposition", { length: 12 }).default("enforce").notNull(),
  count: integer("count").default(1).notNull(),
  firstSeenAt: ts("first_seen_at").defaultNow().notNull(),
  lastSeenAt: ts("last_seen_at").defaultNow().notNull(),
}, (t) => [uniqueIndex("csp_reports_fingerprint_uidx").on(t.fingerprint), index("csp_reports_last_seen_idx").on(t.lastSeenAt)]);

export const CONSENT_ACTIONS = ["grant", "withdraw"] as const;
export type ConsentAction = (typeof CONSENT_ACTIONS)[number];

/** Preuve de consentement (H18) : empreinte HMAC de l'identifiant anonyme, jamais d'IP ni d'identifiant publicitaire. */
export const cookieConsents = pgTable("cookie_consents", {
  id: id(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  subjectHash: varchar("subject_hash", { length: 64 }).notNull(),
  policyVersion: varchar("policy_version", { length: 40 }).notNull(),
  categories: jsonb("categories").$type<{ necessary: true; analytics: boolean; marketing: boolean }>().notNull(),
  action: varchar("action", { length: 12 }).$type<ConsentAction>().notNull(),
  locale: varchar("locale", { length: 5 }),
  createdAt: ts("created_at").defaultNow().notNull(),
}, (t) => [
  index("cookie_consents_subject_idx").on(t.subjectHash, t.createdAt),
  index("cookie_consents_user_idx").on(t.userId),
  check("cookie_consents_action_check", inList("action", CONSENT_ACTIONS)),
]);

export const PERSONAL_DATA_STATUSES = ["queued", "running", "completed", "failed", "expired"] as const;
export type PersonalDataStatus = (typeof PERSONAL_DATA_STATUSES)[number];

/** Exports RGPD asynchrones (H18) : fichier dans `PrivateStorage`, téléchargement par jeton signé + session. */
export const personalDataRequests = pgTable("personal_data_requests", {
  id: id(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 12 }).$type<PersonalDataStatus>().default("queued").notNull(),
  storageKey: text("storage_key"),
  bytes: bigint("bytes", { mode: "number" }),
  sha256: varchar("sha256", { length: 64 }),
  rows: integer("rows"),
  attempts: integer("attempts").default(0).notNull(),
  lockedUntil: ts("locked_until"),
  error: varchar("error", { length: 200 }),
  emailed: boolean("emailed").default(false).notNull(),
  expiresAt: ts("expires_at"),
  createdAt: ts("created_at").defaultNow().notNull(),
  completedAt: ts("completed_at"),
}, (t) => [
  index("personal_data_requests_user_idx").on(t.userId, t.createdAt),
  index("personal_data_requests_status_idx").on(t.status, t.createdAt),
  check("personal_data_requests_status_check", inList("status", PERSONAL_DATA_STATUSES)),
]);
