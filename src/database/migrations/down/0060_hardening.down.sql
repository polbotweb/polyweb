-- Retour arrière de 0060 (durcissement). Les auteurs anonymisés (NULL) empêchent de rétablir NOT NULL :
-- la contrainte n'est remise que si aucune ligne n'est anonymisée (sinon colonne laissée nullable, FK en cascade).
DROP TABLE IF EXISTS "personal_data_requests";--> statement-breakpoint
DROP TABLE IF EXISTS "cookie_consents";--> statement-breakpoint
DROP TABLE IF EXISTS "csp_reports";--> statement-breakpoint
DROP TABLE IF EXISTS "cron_runs";--> statement-breakpoint
DROP TABLE IF EXISTS "ops_settings";--> statement-breakpoint
DROP TABLE IF EXISTS "cache_invalidations";--> statement-breakpoint
DROP TABLE IF EXISTS "rate_limit_buckets";--> statement-breakpoint
ALTER TABLE "event_outbox" DROP CONSTRAINT IF EXISTS "event_outbox_status_check";--> statement-breakpoint
DROP INDEX IF EXISTS "event_outbox_status_next_idx";--> statement-breakpoint
ALTER TABLE "event_outbox" DROP COLUMN IF EXISTS "dead_at";--> statement-breakpoint
ALTER TABLE "event_outbox" DROP COLUMN IF EXISTS "next_attempt_at";--> statement-breakpoint
ALTER TABLE "event_outbox" DROP COLUMN IF EXISTS "status";--> statement-breakpoint
ALTER TABLE "service_revisions" DROP CONSTRAINT IF EXISTS "service_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "service_revisions" ADD CONSTRAINT "service_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "service_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "service_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "blog_post_revisions" DROP CONSTRAINT IF EXISTS "blog_post_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "blog_post_revisions" ADD CONSTRAINT "blog_post_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "blog_post_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "blog_post_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "blog_posts" DROP CONSTRAINT IF EXISTS "blog_posts_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "blog_posts" WHERE "author_id" IS NULL) THEN ALTER TABLE "blog_posts" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "services" DROP CONSTRAINT IF EXISTS "services_provider_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_provider_id_user_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "services" WHERE "provider_id" IS NULL) THEN ALTER TABLE "services" ALTER COLUMN "provider_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "event_revisions" DROP CONSTRAINT IF EXISTS "event_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "event_revisions" ADD CONSTRAINT "event_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "event_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "event_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "product_revisions" DROP CONSTRAINT IF EXISTS "product_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "product_revisions" ADD CONSTRAINT "product_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "product_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "product_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "tax_rate_revisions" DROP CONSTRAINT IF EXISTS "tax_rate_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "tax_rate_revisions" ADD CONSTRAINT "tax_rate_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "tax_rate_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "tax_rate_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "course_revisions" DROP CONSTRAINT IF EXISTS "course_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "course_revisions" ADD CONSTRAINT "course_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "course_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "course_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "formation_revisions" DROP CONSTRAINT IF EXISTS "formation_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "formation_revisions" ADD CONSTRAINT "formation_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "formation_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "formation_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "sales_document_revisions" DROP CONSTRAINT IF EXISTS "sales_document_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "sales_document_revisions" ADD CONSTRAINT "sales_document_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "sales_document_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "sales_document_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "crm_opportunity_revisions" DROP CONSTRAINT IF EXISTS "crm_opportunity_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "crm_opportunity_revisions" ADD CONSTRAINT "crm_opportunity_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "crm_opportunity_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "crm_opportunity_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "logistics_shipment_revisions" DROP CONSTRAINT IF EXISTS "logistics_shipment_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "logistics_shipment_revisions" ADD CONSTRAINT "logistics_shipment_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "logistics_shipment_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "logistics_shipment_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "purchasing_order_revisions" DROP CONSTRAINT IF EXISTS "purchasing_order_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "purchasing_order_revisions" ADD CONSTRAINT "purchasing_order_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "purchasing_order_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "purchasing_order_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_revisions" DROP CONSTRAINT IF EXISTS "purchasing_invoice_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "purchasing_invoice_revisions" ADD CONSTRAINT "purchasing_invoice_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "purchasing_invoice_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "purchasing_invoice_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "bookings_revisions" DROP CONSTRAINT IF EXISTS "bookings_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "bookings_revisions" ADD CONSTRAINT "bookings_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "bookings_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "bookings_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;--> statement-breakpoint
ALTER TABLE "forum_revisions" DROP CONSTRAINT IF EXISTS "forum_revisions_author_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "forum_revisions" ADD CONSTRAINT "forum_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM "forum_revisions" WHERE "author_id" IS NULL) THEN ALTER TABLE "forum_revisions" ALTER COLUMN "author_id" SET NOT NULL; END IF; END $$;
