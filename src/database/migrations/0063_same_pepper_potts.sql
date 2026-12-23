CREATE TABLE "platform_deployment_settings" (
	"id" text PRIMARY KEY DEFAULT 'default' NOT NULL,
	"profile" text DEFAULT 'hybrid' NOT NULL,
	"allow_self_service_org_creation" boolean DEFAULT true NOT NULL,
	"allow_personal_workspaces" boolean DEFAULT true NOT NULL,
	"require_approval_for_new_orgs" boolean DEFAULT false NOT NULL,
	"default_solo_org_id" text,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "platform_deployment_settings" ADD CONSTRAINT "platform_deployment_settings_default_solo_org_id_organization_id_fk" FOREIGN KEY ("default_solo_org_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_deployment_settings" ADD CONSTRAINT "platform_deployment_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;