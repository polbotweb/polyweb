-- 0060 : durcissement de production (H1, H2, H10, H12, H17, H18). Voir docs/security.md, docs/ops.md, docs/gdpr.md.
CREATE TABLE "cache_invalidations" (
	"seq" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "cache_invalidations_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"prefix" varchar(300) NOT NULL,
	"origin" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cookie_consents" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"subject_hash" varchar(64) NOT NULL,
	"policy_version" varchar(40) NOT NULL,
	"categories" jsonb NOT NULL,
	"action" varchar(12) NOT NULL,
	"locale" varchar(5),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cookie_consents_action_check" CHECK ("action" in ('grant', 'withdraw'))
);
--> statement-breakpoint
CREATE TABLE "cron_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"job" varchar(64) NOT NULL,
	"status" varchar(12) NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"duration_ms" integer,
	"request_id" varchar(64),
	"error" varchar(500),
	"result" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "cron_runs_status_check" CHECK ("status" in ('running', 'succeeded', 'failed', 'skipped'))
);
--> statement-breakpoint
CREATE TABLE "csp_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"fingerprint" varchar(64) NOT NULL,
	"organization_id" text,
	"directive" varchar(80) NOT NULL,
	"blocked" varchar(200) NOT NULL,
	"document_path" varchar(300) NOT NULL,
	"disposition" varchar(12) DEFAULT 'enforce' NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ops_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_data_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"status" varchar(12) DEFAULT 'queued' NOT NULL,
	"storage_key" text,
	"bytes" bigint,
	"sha256" varchar(64),
	"rows" integer,
	"attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"error" varchar(200),
	"emailed" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "personal_data_requests_status_check" CHECK ("status" in ('queued', 'running', 'completed', 'failed', 'expired'))
);
--> statement-breakpoint
CREATE TABLE "rate_limit_buckets" (
	"key" varchar(300) PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "blog_post_revisions" DROP CONSTRAINT "blog_post_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "service_revisions" DROP CONSTRAINT "service_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "blog_posts" DROP CONSTRAINT "blog_posts_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "services" DROP CONSTRAINT "services_provider_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "event_revisions" DROP CONSTRAINT "event_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "product_revisions" DROP CONSTRAINT "product_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "tax_rate_revisions" DROP CONSTRAINT "tax_rate_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "course_revisions" DROP CONSTRAINT "course_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "formation_revisions" DROP CONSTRAINT "formation_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "sales_document_revisions" DROP CONSTRAINT "sales_document_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "crm_opportunity_revisions" DROP CONSTRAINT "crm_opportunity_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "logistics_shipment_revisions" DROP CONSTRAINT "logistics_shipment_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "purchasing_order_revisions" DROP CONSTRAINT "purchasing_order_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "purchasing_invoice_revisions" DROP CONSTRAINT "purchasing_invoice_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "bookings_revisions" DROP CONSTRAINT "bookings_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "forum_revisions" DROP CONSTRAINT "forum_revisions_author_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "blog_post_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "service_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "blog_posts" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ALTER COLUMN "provider_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "event_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "product_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tax_rate_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "course_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "formation_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "sales_document_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "crm_opportunity_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "logistics_shipment_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "purchasing_order_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "forum_revisions" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "event_outbox" ADD COLUMN "status" varchar(12) DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "event_outbox" ADD COLUMN "next_attempt_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "event_outbox" ADD COLUMN "dead_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cookie_consents" ADD CONSTRAINT "cookie_consents_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "csp_reports" ADD CONSTRAINT "csp_reports_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ops_settings" ADD CONSTRAINT "ops_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ops_settings" ADD CONSTRAINT "ops_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_data_requests" ADD CONSTRAINT "personal_data_requests_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cache_invalidations_created_idx" ON "cache_invalidations" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "cookie_consents_subject_idx" ON "cookie_consents" USING btree ("subject_hash","created_at");--> statement-breakpoint
CREATE INDEX "cookie_consents_user_idx" ON "cookie_consents" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "cron_runs_job_started_idx" ON "cron_runs" USING btree ("job","started_at");--> statement-breakpoint
CREATE INDEX "cron_runs_started_idx" ON "cron_runs" USING btree ("started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "csp_reports_fingerprint_uidx" ON "csp_reports" USING btree ("fingerprint");--> statement-breakpoint
CREATE INDEX "csp_reports_last_seen_idx" ON "csp_reports" USING btree ("last_seen_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ops_settings_org_uidx" ON "ops_settings" USING btree (coalesce("organization_id", ''));--> statement-breakpoint
CREATE INDEX "personal_data_requests_user_idx" ON "personal_data_requests" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "personal_data_requests_status_idx" ON "personal_data_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "rate_limit_buckets_reset_idx" ON "rate_limit_buckets" USING btree ("reset_at");--> statement-breakpoint
ALTER TABLE "blog_post_revisions" ADD CONSTRAINT "blog_post_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_revisions" ADD CONSTRAINT "service_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_provider_id_user_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_revisions" ADD CONSTRAINT "event_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_revisions" ADD CONSTRAINT "product_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_rate_revisions" ADD CONSTRAINT "tax_rate_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_revisions" ADD CONSTRAINT "course_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_revisions" ADD CONSTRAINT "formation_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_document_revisions" ADD CONSTRAINT "sales_document_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunity_revisions" ADD CONSTRAINT "crm_opportunity_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipment_revisions" ADD CONSTRAINT "logistics_shipment_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_order_revisions" ADD CONSTRAINT "purchasing_order_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_revisions" ADD CONSTRAINT "purchasing_invoice_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings_revisions" ADD CONSTRAINT "bookings_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_revisions" ADD CONSTRAINT "forum_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_outbox_status_next_idx" ON "event_outbox" USING btree ("status","next_attempt_at");--> statement-breakpoint
ALTER TABLE "event_outbox" ADD CONSTRAINT "event_outbox_status_check" CHECK ("event_outbox"."status" in ('pending', 'dispatched', 'dead'));--> statement-breakpoint
UPDATE "event_outbox" SET "status" = 'dispatched' WHERE "dispatched_at" IS NOT NULL;
