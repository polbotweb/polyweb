-- 0059 — exports (core/exports, core/imports) + recherche globale (core/search).
-- Extensions contrib livrées avec PostgreSQL (décision D2) ; « trusted » depuis PG 13 :
-- installables par le propriétaire de la base. Vérifiées au démarrage par /api/health.
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
-- unaccent() est STABLE : enveloppe IMMUTABLE (dictionnaire explicite) indispensable pour indexer.
CREATE OR REPLACE FUNCTION immutable_unaccent(input text) RETURNS text AS $$
  SELECT public.unaccent('public.unaccent'::regdictionary, input)
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;--> statement-breakpoint
-- Texte normalisé pour pg_trgm : minuscules, sans accents ; arabe : alifs unifiés, ى→ي, ة→ه, sans tachkil ni tatwil.
CREATE OR REPLACE FUNCTION search_norm(input text) RETURNS text AS $$
  SELECT translate(lower(immutable_unaccent(coalesce(input, ''))), 'أإآٱىةًٌٍَُِّْـ', 'اااايه')
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE;--> statement-breakpoint
-- Configuration plein texte par langue : fr/en/es lemmatisés ; arabe si le serveur fournit `arabic`.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_ts_config WHERE cfgname = 'arabic') THEN
    EXECUTE $f$CREATE OR REPLACE FUNCTION search_regconfig(loc text) RETURNS regconfig AS $b$
      SELECT CASE loc WHEN 'fr' THEN 'french'::regconfig WHEN 'en' THEN 'english'::regconfig WHEN 'es' THEN 'spanish'::regconfig WHEN 'ar' THEN 'arabic'::regconfig ELSE 'simple'::regconfig END
    $b$ LANGUAGE sql IMMUTABLE PARALLEL SAFE$f$;
  ELSE
    EXECUTE $f$CREATE OR REPLACE FUNCTION search_regconfig(loc text) RETURNS regconfig AS $b$
      SELECT CASE loc WHEN 'fr' THEN 'french'::regconfig WHEN 'en' THEN 'english'::regconfig WHEN 'es' THEN 'spanish'::regconfig ELSE 'simple'::regconfig END
    $b$ LANGUAGE sql IMMUTABLE PARALLEL SAFE$f$;
  END IF;
END
$$;--> statement-breakpoint
-- tsvector pondéré (A titre, B sous-titre/identifiants, C corps, D étiquettes), insensible aux accents.
CREATE OR REPLACE FUNCTION search_tsv(cfg regconfig, a text, b text, c text, d text) RETURNS tsvector AS $$
  SELECT setweight(to_tsvector(cfg, immutable_unaccent(coalesce(a, ''))), 'A')
      || setweight(to_tsvector(cfg, immutable_unaccent(coalesce(b, ''))), 'B')
      || setweight(to_tsvector(cfg, immutable_unaccent(coalesce(c, ''))), 'C')
      || setweight(to_tsvector(cfg, immutable_unaccent(coalesce(d, ''))), 'D')
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE;--> statement-breakpoint
CREATE TABLE "export_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"user_id" text,
	"export_ids" jsonb NOT NULL,
	"format" text NOT NULL,
	"mode" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"params" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"template_id" text,
	"schedule_id" text,
	"dedupe_key" text,
	"estimate" integer,
	"progress_rows" integer DEFAULT 0 NOT NULL,
	"rows" integer,
	"bytes" bigint,
	"sha256" text,
	"pii" boolean DEFAULT false NOT NULL,
	"storage_key" text,
	"file_name" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 3 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now(),
	"lease_until" timestamp with time zone,
	"error" text,
	"download_count" integer DEFAULT 0 NOT NULL,
	"max_downloads" integer,
	"expires_at" timestamp with time zone,
	"purged_at" timestamp with time zone,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "export_jobs_status_check" CHECK ("status" in ('queued', 'running', 'completed', 'failed', 'cancelled', 'expired')),
	CONSTRAINT "export_jobs_mode_check" CHECK ("mode" in ('sync', 'async', 'scheduled', 'api')),
	CONSTRAINT "export_jobs_format_check" CHECK ("format" in ('csv', 'xlsx', 'ods', 'json', 'ndjson', 'zip'))
);
--> statement-breakpoint
CREATE TABLE "export_schedules" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"name" text NOT NULL,
	"export_ids" jsonb NOT NULL,
	"format" text DEFAULT 'xlsx' NOT NULL,
	"template_id" text,
	"params" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"frequency" text NOT NULL,
	"hour" smallint DEFAULT 6 NOT NULL,
	"minute" smallint DEFAULT 0 NOT NULL,
	"weekday" smallint,
	"month_day" smallint,
	"time_zone" text DEFAULT 'Europe/Paris' NOT NULL,
	"relative_range" text DEFAULT 'none' NOT NULL,
	"recipients" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"failure_count" integer DEFAULT 0 NOT NULL,
	"last_run_at" timestamp with time zone,
	"next_run_at" timestamp with time zone,
	"last_job_id" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "export_schedules_frequency_check" CHECK ("frequency" in ('daily', 'weekly', 'monthly', 'firstBusinessDay', 'endOfMonth')),
	CONSTRAINT "export_schedules_format_check" CHECK ("format" in ('csv', 'xlsx', 'ods', 'json', 'ndjson', 'zip')),
	CONSTRAINT "export_schedules_hour_check" CHECK ("hour" between 0 and 23 and "minute" between 0 and 59)
);
--> statement-breakpoint
CREATE TABLE "export_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "export_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"export_id" text NOT NULL,
	"name" text NOT NULL,
	"owner_id" text,
	"shared" boolean DEFAULT false NOT NULL,
	"format" text DEFAULT 'csv' NOT NULL,
	"columns" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"headers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"options" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"filters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "export_templates_format_check" CHECK ("format" in ('csv', 'xlsx', 'ods', 'json', 'ndjson'))
);
--> statement-breakpoint
CREATE TABLE "import_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"user_id" text,
	"export_id" text NOT NULL,
	"status" text DEFAULT 'uploaded' NOT NULL,
	"file_name" text NOT NULL,
	"file_key" text,
	"sha256" text,
	"mapping" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"options" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"total_rows" integer DEFAULT 0 NOT NULL,
	"valid_rows" integer DEFAULT 0 NOT NULL,
	"error_rows" integer DEFAULT 0 NOT NULL,
	"created_count" integer DEFAULT 0 NOT NULL,
	"updated_count" integer DEFAULT 0 NOT NULL,
	"unchanged_count" integer DEFAULT 0 NOT NULL,
	"report_key" text,
	"outcomes_key" text,
	"approval_request_id" text,
	"error" text,
	"applied_at" timestamp with time zone,
	"reverted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_jobs_status_check" CHECK ("status" in ('uploaded', 'simulated', 'pending_approval', 'applying', 'applied', 'failed', 'reverted', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "import_mappings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"export_id" text NOT NULL,
	"name" text NOT NULL,
	"mapping" jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "search_curations" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"surface" varchar(8) DEFAULT 'admin' NOT NULL,
	"query" text NOT NULL,
	"pinned" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"hidden" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "search_curations_surface_check" CHECK ("surface" in ('admin', 'public'))
);
--> statement-breakpoint
CREATE TABLE "search_entries" (
	"id" varchar(240) PRIMARY KEY NOT NULL,
	"organization_id" text,
	"module" varchar(40) NOT NULL,
	"entity" varchar(64) NOT NULL,
	"entity_id" text NOT NULL,
	"locale" varchar(8) DEFAULT 'fr' NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"body" text DEFAULT '' NOT NULL,
	"url" text NOT NULL,
	"status" varchar(40),
	"keys" text[] DEFAULT '{}'::text[] NOT NULL,
	"facets" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"permission" varchar(80) NOT NULL,
	"visibility" varchar(16) DEFAULT 'org' NOT NULL,
	"owner_id" text,
	"sensitive" boolean DEFAULT false NOT NULL,
	"norm" text DEFAULT '' NOT NULL,
	"tsv" "tsvector",
	"source_updated_at" timestamp with time zone,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "search_entries_visibility_check" CHECK ("visibility" in ('org', 'owner', 'permission'))
);
--> statement-breakpoint
CREATE TABLE "search_index_state" (
	"entity" varchar(64) PRIMARY KEY NOT NULL,
	"checkpoint_at" timestamp with time zone,
	"checkpoint_id" text,
	"indexed" integer DEFAULT 0 NOT NULL,
	"errors" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"last_run_at" timestamp with time zone,
	"reindex_requested_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "search_queries" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"surface" varchar(8) NOT NULL,
	"query" text NOT NULL,
	"locale" varchar(8),
	"results" integer DEFAULT 0 NOT NULL,
	"clicked_id" text,
	"clicked_position" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "search_queries_surface_check" CHECK ("surface" in ('admin', 'public'))
);
--> statement-breakpoint
CREATE TABLE "search_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "search_synonyms" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"surface" varchar(8) DEFAULT 'admin' NOT NULL,
	"locale" varchar(8),
	"term" text NOT NULL,
	"synonyms" text[] NOT NULL,
	"mode" varchar(12) DEFAULT 'equivalent' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "search_synonyms_mode_check" CHECK ("mode" in ('equivalent', 'oneway')),
	CONSTRAINT "search_synonyms_surface_check" CHECK ("surface" in ('admin', 'public'))
);
--> statement-breakpoint
ALTER TABLE "search_documents" ADD COLUMN "norm" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "search_documents" ADD COLUMN "keys" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "search_documents" ADD COLUMN "facets" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_template_id_export_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."export_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_schedule_id_export_schedules_id_fk" FOREIGN KEY ("schedule_id") REFERENCES "public"."export_schedules"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_schedules" ADD CONSTRAINT "export_schedules_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_schedules" ADD CONSTRAINT "export_schedules_template_id_export_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."export_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_schedules" ADD CONSTRAINT "export_schedules_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_settings" ADD CONSTRAINT "export_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_settings" ADD CONSTRAINT "export_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_templates" ADD CONSTRAINT "export_templates_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_templates" ADD CONSTRAINT "export_templates_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_templates" ADD CONSTRAINT "export_templates_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_mappings" ADD CONSTRAINT "import_mappings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_mappings" ADD CONSTRAINT "import_mappings_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_curations" ADD CONSTRAINT "search_curations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_curations" ADD CONSTRAINT "search_curations_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_entries" ADD CONSTRAINT "search_entries_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_queries" ADD CONSTRAINT "search_queries_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_settings" ADD CONSTRAINT "search_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_settings" ADD CONSTRAINT "search_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_synonyms" ADD CONSTRAINT "search_synonyms_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_synonyms" ADD CONSTRAINT "search_synonyms_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "export_jobs_org_status_created_idx" ON "export_jobs" USING btree ("organization_id","status","created_at");--> statement-breakpoint
CREATE INDEX "export_jobs_due_idx" ON "export_jobs" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX "export_jobs_dedupe_idx" ON "export_jobs" USING btree ("dedupe_key","created_at");--> statement-breakpoint
CREATE INDEX "export_jobs_expiry_idx" ON "export_jobs" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "export_jobs_user_idx" ON "export_jobs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "export_schedules_due_idx" ON "export_schedules" USING btree ("active","next_run_at");--> statement-breakpoint
CREATE INDEX "export_schedules_org_idx" ON "export_schedules" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "export_settings_org_uidx" ON "export_settings" USING btree (coalesce("organization_id", ''));--> statement-breakpoint
CREATE UNIQUE INDEX "export_templates_org_name_uidx" ON "export_templates" USING btree (coalesce("organization_id", ''),"export_id",coalesce("owner_id", ''),"name");--> statement-breakpoint
CREATE INDEX "export_templates_org_export_idx" ON "export_templates" USING btree ("organization_id","export_id");--> statement-breakpoint
CREATE INDEX "import_jobs_org_status_created_idx" ON "import_jobs" USING btree ("organization_id","status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "import_mappings_org_name_uidx" ON "import_mappings" USING btree (coalesce("organization_id", ''),"export_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "search_curations_org_query_uidx" ON "search_curations" USING btree (coalesce("organization_id", ''),"surface","query");--> statement-breakpoint
CREATE INDEX "search_entries_tsv_gin_idx" ON "search_entries" USING gin ("tsv");--> statement-breakpoint
CREATE INDEX "search_entries_norm_trgm_idx" ON "search_entries" USING gin ("norm" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "search_entries_keys_gin_idx" ON "search_entries" USING gin ("keys");--> statement-breakpoint
CREATE INDEX "search_entries_org_entity_idx" ON "search_entries" USING btree (coalesce("organization_id", ''),"entity","source_updated_at");--> statement-breakpoint
CREATE INDEX "search_entries_entity_id_idx" ON "search_entries" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "search_queries_org_surface_created_idx" ON "search_queries" USING btree (coalesce("organization_id", ''),"surface","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "search_settings_org_uidx" ON "search_settings" USING btree (coalesce("organization_id", ''));--> statement-breakpoint
CREATE INDEX "search_synonyms_org_idx" ON "search_synonyms" USING btree (coalesce("organization_id", ''),"surface");--> statement-breakpoint
CREATE INDEX "search_documents_norm_trgm_idx" ON "search_documents" USING gin ("norm" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "search_documents_keys_gin_idx" ON "search_documents" USING gin ("keys");--> statement-breakpoint
-- Rétro-remplissage de la colonne normalisée de la recherche publique (les clés seront complétées à la réindexation).
UPDATE "search_documents" SET "norm" = search_norm(coalesce("title", '') || ' ' || coalesce("excerpt", ''));
