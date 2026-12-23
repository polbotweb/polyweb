CREATE TABLE "org_governance" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"suspended_reason" text,
	"suspended_at" timestamp,
	"suspended_by" text,
	"plan" text DEFAULT 'standard' NOT NULL,
	"max_members" integer,
	"max_storage_mb" integer,
	"max_api_requests_per_day" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "org_module_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"module_id" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "org_governance" ADD CONSTRAINT "org_governance_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_governance" ADD CONSTRAINT "org_governance_suspended_by_user_id_fk" FOREIGN KEY ("suspended_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_module_settings" ADD CONSTRAINT "org_module_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_module_settings" ADD CONSTRAINT "org_module_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "org_governance_status_idx" ON "org_governance" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "org_module_settings_org_mod_uidx" ON "org_module_settings" USING btree ("organization_id","module_id");--> statement-breakpoint
CREATE INDEX "org_module_settings_org_idx" ON "org_module_settings" USING btree ("organization_id");