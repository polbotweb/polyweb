/**
 * Tables de la recherche globale ADMIN (migration 0059, décision D3 : projection indexée alimentée
 * par l'outbox d'événements et un rattrapage par point de contrôle). Strictement séparée de la
 * recherche publique (`search_documents`, schéma `src/database/schemas/search.schema.ts`) : aucune
 * table partagée. `tsv` (tsvector pondéré par langue + unaccent) et `norm` (texte normalisé pour
 * pg_trgm) sont calculés par SQL à l'écriture (`search_tsv`, `search_norm`).
 */
import { boolean, customType, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, varchar, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organization, user } from "@database/schemas/auth.schema";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
const org = () => text("organization_id").references(() => organization.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

/** Projection admin : une ligne par enregistrement (et par langue pour les contenus traduits). */
export const searchEntries = pgTable("search_entries", {
  id: varchar("id", { length: 240 }).primaryKey(),
  organizationId: org(),
  module: varchar("module", { length: 40 }).notNull(),
  entity: varchar("entity", { length: 64 }).notNull(),
  entityId: text("entity_id").notNull(),
  locale: varchar("locale", { length: 8 }).default("fr").notNull(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  body: text("body").default("").notNull(),
  url: text("url").notNull(),
  status: varchar("status", { length: 40 }),
  keys: text("keys").array().default(sql`'{}'::text[]`).notNull(),
  facets: jsonb("facets").$type<Record<string, string | string[]>>().default({}).notNull(),
  permission: varchar("permission", { length: 80 }).notNull(),
  visibility: varchar("visibility", { length: 16 }).default("org").notNull(),
  ownerId: text("owner_id"),
  sensitive: boolean("sensitive").default(false).notNull(),
  norm: text("norm").default("").notNull(),
  tsv: tsvector("tsv"),
  sourceUpdatedAt: timestamp("source_updated_at", { withTimezone: true }),
  indexedAt: timestamp("indexed_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("search_entries_tsv_gin_idx").using("gin", t.tsv),
  index("search_entries_norm_trgm_idx").using("gin", sql`${t.norm} gin_trgm_ops`),
  index("search_entries_keys_gin_idx").using("gin", t.keys),
  index("search_entries_org_entity_idx").on(sql`coalesce(${t.organizationId}, '')`, t.entity, t.sourceUpdatedAt),
  index("search_entries_entity_id_idx").on(t.entity, t.entityId),
  check("search_entries_visibility_check", sql`"visibility" in ('org', 'owner', 'permission')`),
]);

/** Synonymes par organisation (équivalence ou sens unique), par langue ou toutes langues. */
export const searchSynonyms = pgTable("search_synonyms", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: org(),
  surface: varchar("surface", { length: 8 }).default("admin").notNull(),
  locale: varchar("locale", { length: 8 }),
  term: text("term").notNull(),
  synonyms: text("synonyms").array().notNull(),
  mode: varchar("mode", { length: 12 }).default("equivalent").notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [
  index("search_synonyms_org_idx").on(sql`coalesce(${t.organizationId}, '')`, t.surface),
  check("search_synonyms_mode_check", sql`"mode" in ('equivalent', 'oneway')`),
  check("search_synonyms_surface_check", sql`"surface" in ('admin', 'public')`),
]);

/** « Meilleurs résultats » : épinglés / masqués pour une requête normalisée. */
export const searchCurations = pgTable("search_curations", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: org(),
  surface: varchar("surface", { length: 8 }).default("admin").notNull(),
  query: text("query").notNull(),
  pinned: jsonb("pinned").$type<string[]>().default([]).notNull(),
  hidden: jsonb("hidden").$type<string[]>().default([]).notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("search_curations_org_query_uidx").on(sql`coalesce(${t.organizationId}, '')`, t.surface, t.query),
  check("search_curations_surface_check", sql`"surface" in ('admin', 'public')`),
]);

/** Analytique (S13) : requête normalisée, sans IP ni identifiant d'utilisateur côté public. */
export const searchQueries = pgTable("search_queries", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: org(),
  siteId: text("site_id"),
  surface: varchar("surface", { length: 8 }).notNull(),
  query: text("query").notNull(),
  locale: varchar("locale", { length: 8 }),
  results: integer("results").default(0).notNull(),
  clickedId: text("clicked_id"),
  clickedPosition: integer("clicked_position"),
  createdAt: createdAt(),
}, (t) => [
  index("search_queries_org_surface_created_idx").on(sql`coalesce(${t.organizationId}, '')`, t.surface, t.createdAt),
  check("search_queries_surface_check", sql`"surface" in ('admin', 'public')`),
]);

/** Points de contrôle d'indexation par entité (rattrapage, retard, erreurs, réindexation). */
export const searchIndexState = pgTable("search_index_state", {
  entity: varchar("entity", { length: 64 }).primaryKey(),
  checkpointAt: timestamp("checkpoint_at", { withTimezone: true }),
  checkpointId: text("checkpoint_id"),
  indexed: integer("indexed").default(0).notNull(),
  errors: integer("errors").default(0).notNull(),
  lastError: text("last_error"),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  reindexRequestedAt: timestamp("reindex_requested_at", { withTimezone: true }),
});

/** Réglages de recherche par organisation (entités, boosts, langues, seuils, analytique…). */
export const searchSettings = pgTable("search_settings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: org(),
  config: jsonb("config").$type<Record<string, unknown>>().default({}).notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => [uniqueIndex("search_settings_org_uidx").on(sql`coalesce(${t.organizationId}, '')`)]);
