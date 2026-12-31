-- Baseline pré-production générée depuis les schémas Drizzle (src/database/schemas.ts).
-- Règle : avant mise en production, modifier les schémas et régénérer cette baseline (pas de migrations incrémentales).
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"issuer" text DEFAULT '' NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"email" text NOT NULL,
	"role" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"inviter_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"logo" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp DEFAULT now(),
	"metadata" text,
	CONSTRAINT "organization_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "organization_role" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"role" text NOT NULL,
	"permission" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "passkey" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"public_key" text NOT NULL,
	"user_id" text NOT NULL,
	"credential_id" text NOT NULL,
	"counter" integer NOT NULL,
	"device_type" text NOT NULL,
	"backed_up" boolean NOT NULL,
	"transports" text,
	"created_at" timestamp,
	"aaguid" text
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text,
	"active_organization_id" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "two_factor" (
	"id" text PRIMARY KEY NOT NULL,
	"secret" text NOT NULL,
	"backup_codes" text NOT NULL,
	"user_id" text NOT NULL,
	"verified" boolean DEFAULT true,
	"failed_verification_count" integer DEFAULT 0,
	"locked_until" timestamp
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"username" text,
	"display_username" text,
	"bio" text,
	"website" text,
	"twitter" text,
	"linkedin" text,
	"role" text,
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp,
	"two_factor_enabled" boolean DEFAULT false,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"action" text NOT NULL,
	"resource" text,
	"resource_id" text,
	"metadata" jsonb,
	"organization_id" text,
	"site_id" text,
	"module" varchar(64),
	"outcome" varchar(16) DEFAULT 'success' NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_info" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"email" text,
	"phone" text,
	"address" text,
	"city" text,
	"postal_code" text,
	"country" text,
	"map_url" text,
	"latitude" text,
	"longitude" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opening_hours" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"day_of_week" integer NOT NULL,
	"open_time" text,
	"close_time" text,
	"has_midday_break" boolean DEFAULT false NOT NULL,
	"morning_open" text,
	"morning_close" text,
	"afternoon_open" text,
	"afternoon_close" text,
	"is_closed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "opening_hours_day_range" CHECK ("opening_hours"."day_of_week" >= 0 AND "opening_hours"."day_of_week" <= 6),
	CONSTRAINT "opening_hours_midday_consistency" CHECK (NOT "opening_hours"."has_midday_break" OR ("opening_hours"."afternoon_open" IS NOT NULL AND "opening_hours"."afternoon_close" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"locale" text NOT NULL,
	"site_name" text NOT NULL,
	"site_description" text,
	"site_slogan" text,
	"meta_title" text,
	"meta_description" text,
	"logo_light" text,
	"logo_dark" text,
	"favicon" text,
	"og_image" text,
	"header_cta_text" text,
	"header_cta_url" text,
	"header_secondary_text" text,
	"header_secondary_url" text,
	"header_sticky" boolean DEFAULT true NOT NULL,
	"footer_copyright_text" text,
	"footer_copyright_url" text,
	"footer_social_heading" text,
	"footer_nav_primary_heading" text,
	"footer_nav_secondary_heading" text,
	"footer_legal_heading" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_links" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"platform" text NOT NULL,
	"url" text NOT NULL,
	"icon" text,
	"label" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "theme_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"light_tokens" text,
	"dark_tokens" text,
	"primary_color" text,
	"secondary_color" text,
	"accent_color" text,
	"background_color" text,
	"foreground_color" text,
	"muted_color" text,
	"muted_foreground_color" text,
	"font_heading" text,
	"font_body" text,
	"border_radius" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "navigation_items" (
	"id" text PRIMARY KEY NOT NULL,
	"menu_id" text NOT NULL,
	"parent_id" text,
	"locale" text NOT NULL,
	"label" text NOT NULL,
	"url" text,
	"icon" text,
	"show_icon" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"open_in_new_tab" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "nav_items_no_self_parent" CHECK ("navigation_items"."parent_id" IS NULL OR "navigation_items"."parent_id" != "navigation_items"."id")
);
--> statement-breakpoint
CREATE TABLE "navigation_menus" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"name" text NOT NULL,
	"description" text,
	"is_visible" boolean DEFAULT true NOT NULL,
	"display_label" text,
	"show_heading" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "page_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "page_locks_page_id_unique" UNIQUE("page_id"),
	CONSTRAINT "page_locks_expiry_after_lock" CHECK ("page_locks"."expires_at" > "page_locks"."locked_at")
);
--> statement-breakpoint
CREATE TABLE "page_sections" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"type" text NOT NULL,
	"content" jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_visible" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "pages" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"locale" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"meta_title" text,
	"meta_description" text,
	"og_image" text,
	"canonical" text,
	"robots" text,
	"template" text DEFAULT 'default' NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp,
	"scheduled_at" timestamp,
	"scheduled_unpublish_at" timestamp,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"deleted_at" timestamp,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pages_publish_consistency" CHECK (NOT "pages"."is_published" OR "pages"."published_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "page_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_by" text,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_file_alts" (
	"id" text PRIMARY KEY NOT NULL,
	"file_id" text NOT NULL,
	"locale" text NOT NULL,
	"alt" text NOT NULL,
	"title" text
);
--> statement-breakpoint
CREATE TABLE "media_files" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"folder_id" text,
	"filename" text NOT NULL,
	"url" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"width" integer,
	"height" integer,
	"variants" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "media_files_size_positive" CHECK ("media_files"."size" > 0)
);
--> statement-breakpoint
CREATE TABLE "media_folders" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"name" text NOT NULL,
	"parent_id" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consent_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"accept_all" text NOT NULL,
	"reject_all" text NOT NULL,
	"customize" text NOT NULL,
	"save_preferences" text NOT NULL,
	"necessary_label" text NOT NULL,
	"necessary_description" text NOT NULL,
	"analytics_label" text NOT NULL,
	"analytics_description" text NOT NULL,
	"marketing_label" text NOT NULL,
	"marketing_description" text NOT NULL,
	"privacy_policy_label" text NOT NULL,
	"privacy_policy_url" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"parent_id" text,
	"slug" text NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blog_categories_no_self_parent" CHECK ("blog_categories"."parent_id" IS NULL OR "blog_categories"."parent_id" != "blog_categories"."id")
);
--> statement-breakpoint
CREATE TABLE "blog_category_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"meta_title" text,
	"meta_description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"author_id" text,
	"parent_id" text,
	"guest_name" text,
	"guest_email" text,
	"content" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"karma" integer DEFAULT 0 NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"is_edited" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_post_categories" (
	"post_id" text NOT NULL,
	"category_id" text NOT NULL,
	CONSTRAINT "blog_post_categories_post_id_category_id_pk" PRIMARY KEY("post_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "blog_post_favorites" (
	"post_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blog_post_favorites_post_id_user_id_pk" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "blog_post_galleries" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"title" text,
	"description" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_post_gallery_media" (
	"gallery_id" text NOT NULL,
	"media_id" text NOT NULL,
	"alt_text" text NOT NULL,
	"caption" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "blog_post_gallery_media_gallery_id_media_id_pk" PRIMARY KEY("gallery_id","media_id")
);
--> statement-breakpoint
CREATE TABLE "blog_post_links" (
	"id" text PRIMARY KEY NOT NULL,
	"source_post_id" text NOT NULL,
	"target_post_id" text NOT NULL,
	"link_type" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blog_post_links_no_self_check" CHECK ("blog_post_links"."source_post_id" <> "blog_post_links"."target_post_id")
);
--> statement-breakpoint
CREATE TABLE "blog_post_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "blog_post_locks_post_id_unique" UNIQUE("post_id")
);
--> statement-breakpoint
CREATE TABLE "blog_post_reactions" (
	"post_id" text NOT NULL,
	"user_id" text NOT NULL,
	"reaction_type" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blog_post_reactions_post_id_user_id_pk" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "blog_post_review_helpful" (
	"review_id" text NOT NULL,
	"user_id" text NOT NULL,
	"is_helpful" boolean NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blog_post_review_helpful_review_id_user_id_pk" PRIMARY KEY("review_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "blog_post_reviews" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"author_id" text,
	"rating" integer NOT NULL,
	"title" text,
	"content" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"is_recommended" boolean DEFAULT true NOT NULL,
	"helpful_count" integer DEFAULT 0 NOT NULL,
	"ip_address" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blog_post_reviews_rating_check" CHECK ("blog_post_reviews"."rating" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "blog_post_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"author_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"content" text NOT NULL,
	"excerpt" text,
	"status" text NOT NULL,
	"revision_note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_post_seo" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"locale" text NOT NULL,
	"focus_keyword" text,
	"focus_keyword_score" integer,
	"readability_score" integer,
	"meta_robots" text DEFAULT 'index,follow',
	"meta_og_type" text DEFAULT 'article',
	"meta_og_locale" text,
	"meta_twitter_card" text DEFAULT 'summary_large_image',
	"schema_markup" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_post_tags" (
	"post_id" text NOT NULL,
	"tag_id" text NOT NULL,
	CONSTRAINT "blog_post_tags_post_id_tag_id_pk" PRIMARY KEY("post_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "blog_post_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"content" text NOT NULL,
	"excerpt" text,
	"meta_title" text,
	"meta_description" text,
	"meta_keywords" text,
	"canonical_url" text,
	"og_title" text,
	"og_description" text,
	"og_image_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_post_view_stats" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"viewed_at" timestamp DEFAULT now() NOT NULL,
	"date" text NOT NULL,
	"hour" integer NOT NULL,
	"referrer" text,
	"country" varchar(2),
	"device_type" text,
	"session_id" text,
	CONSTRAINT "blog_post_view_stats_hour_check" CHECK ("blog_post_view_stats"."hour" BETWEEN 0 AND 23)
);
--> statement-breakpoint
CREATE TABLE "blog_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"author_id" text,
	"slug" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"featured_image_id" text,
	"view_count" integer DEFAULT 0 NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_sticky" boolean DEFAULT false NOT NULL,
	"comment_status" text DEFAULT 'OPEN' NOT NULL,
	"allow_reviews" boolean DEFAULT true NOT NULL,
	"seo_score" integer,
	"published_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"updated_by" text,
	"locked_by" text,
	"locked_at" timestamp,
	CONSTRAINT "blog_posts_publish_consistency" CHECK (NOT "blog_posts"."status" = 'PUBLISHED' OR "blog_posts"."published_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "blog_subscribers" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"email" text NOT NULL,
	"locale" text NOT NULL,
	"token" text,
	"token_used_at" timestamp,
	"confirmation_token_hash" text,
	"confirmation_token_expires_at" timestamp,
	"confirmation_token_used_at" timestamp,
	"unsubscribe_token_hash" text,
	"unsubscribe_token_used_at" timestamp,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"confirmed_at" timestamp,
	"unsubscribed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blog_subscribers_token_unique" UNIQUE("token"),
	CONSTRAINT "blog_subscribers_token_purpose_check" CHECK ("blog_subscribers"."confirmation_token_hash" IS NULL OR "blog_subscribers"."unsubscribe_token_hash" IS NULL OR "blog_subscribers"."confirmation_token_hash" <> "blog_subscribers"."unsubscribe_token_hash" OR ("blog_subscribers"."token" IS NULL AND "blog_subscribers"."token_used_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "blog_tag_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"tag_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blog_tags" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"color" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_attribute_definitions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"type" text NOT NULL,
	"options" text,
	"required" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_attribute_values" (
	"service_id" text NOT NULL,
	"definition_id" text NOT NULL,
	"string_value" text,
	"number_value" integer,
	"boolean_value" boolean,
	"selected_value" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "service_attribute_values_service_id_definition_id_pk" PRIMARY KEY("service_id","definition_id")
);
--> statement-breakpoint
CREATE TABLE "service_availability" (
	"id" text PRIMARY KEY NOT NULL,
	"service_id" text NOT NULL,
	"day_of_week" integer NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"max_participants" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "service_availability_day_range" CHECK ("service_availability"."day_of_week" BETWEEN 0 AND 6),
	CONSTRAINT "service_availability_time_order" CHECK ("service_availability"."start_time" < "service_availability"."end_time"),
	CONSTRAINT "service_availability_participants_positive" CHECK ("service_availability"."max_participants" IS NULL OR "service_availability"."max_participants" > 0)
);
--> statement-breakpoint
CREATE TABLE "service_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"parent_id" text,
	"slug" text NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "service_categories_no_self_parent" CHECK ("service_categories"."parent_id" IS NULL OR "service_categories"."parent_id" != "service_categories"."id")
);
--> statement-breakpoint
CREATE TABLE "service_category_links" (
	"service_id" text NOT NULL,
	"category_id" text NOT NULL,
	CONSTRAINT "service_category_links_service_id_category_id_pk" PRIMARY KEY("service_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "service_category_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"meta_title" text,
	"meta_description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"service_id" text NOT NULL,
	"author_id" text,
	"parent_id" text,
	"content" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_favorites" (
	"service_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "service_favorites_service_id_user_id_pk" PRIMARY KEY("service_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "service_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"service_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "service_locks_service_id_unique" UNIQUE("service_id"),
	CONSTRAINT "service_locks_expiry_after_lock" CHECK ("service_locks"."expires_at" > "service_locks"."locked_at")
);
--> statement-breakpoint
CREATE TABLE "service_media" (
	"service_id" text NOT NULL,
	"media_id" text NOT NULL,
	"kind" text DEFAULT 'GALLERY' NOT NULL,
	"alt_text" text NOT NULL,
	"caption" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "service_media_service_id_media_id_pk" PRIMARY KEY("service_id","media_id")
);
--> statement-breakpoint
CREATE TABLE "service_reactions" (
	"service_id" text NOT NULL,
	"user_id" text NOT NULL,
	"reaction_type" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "service_reactions_service_id_user_id_pk" PRIMARY KEY("service_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "service_reviews" (
	"id" text PRIMARY KEY NOT NULL,
	"service_id" text NOT NULL,
	"author_id" text,
	"rating" integer NOT NULL,
	"title" text,
	"content" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"is_recommended" boolean DEFAULT true NOT NULL,
	"helpful_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "service_reviews_rating_range" CHECK ("service_reviews"."rating" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "service_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"service_id" text NOT NULL,
	"author_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"content" text NOT NULL,
	"excerpt" text,
	"status" text NOT NULL,
	"revision_note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_seo" (
	"id" text PRIMARY KEY NOT NULL,
	"service_id" text NOT NULL,
	"locale" text NOT NULL,
	"focus_keyword" text,
	"focus_keyword_score" integer,
	"readability_score" integer,
	"meta_robots" text DEFAULT 'index,follow',
	"meta_og_type" text DEFAULT 'service',
	"meta_og_locale" text,
	"schema_markup" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_tag_links" (
	"service_id" text NOT NULL,
	"tag_id" text NOT NULL,
	CONSTRAINT "service_tag_links_service_id_tag_id_pk" PRIMARY KEY("service_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "service_tag_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"tag_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_tags" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"color" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"service_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"excerpt" text,
	"content" text NOT NULL,
	"location_label" text,
	"location_address" text,
	"meta_title" text,
	"meta_description" text,
	"meta_keywords" text,
	"canonical_url" text,
	"og_title" text,
	"og_description" text,
	"og_image_id" text,
	"search_vector" "tsvector",
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_view_stats" (
	"id" text PRIMARY KEY NOT NULL,
	"service_id" text NOT NULL,
	"viewed_at" timestamp DEFAULT now() NOT NULL,
	"date" text NOT NULL,
	"hour" integer NOT NULL,
	"referrer" text,
	"country" varchar(2),
	CONSTRAINT "service_view_stats_hour_range" CHECK ("service_view_stats"."hour" BETWEEN 0 AND 23)
);
--> statement-breakpoint
CREATE TABLE "services" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"provider_id" text,
	"slug" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"cover_image_id" text,
	"price_minor" integer,
	"currency" varchar(3),
	"duration_minutes" integer,
	"max_participants" integer,
	"is_mobile" boolean DEFAULT false NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"view_count" integer DEFAULT 0 NOT NULL,
	"rating_average_100" integer DEFAULT 0 NOT NULL,
	"rating_count" integer DEFAULT 0 NOT NULL,
	"seo_score" integer,
	"published_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"updated_by" text,
	"locked_by" text,
	"locked_at" timestamp,
	CONSTRAINT "services_publish_consistency" CHECK (NOT "services"."status" = 'PUBLISHED' OR "services"."published_at" IS NOT NULL),
	CONSTRAINT "services_price_non_negative" CHECK ("services"."price_minor" IS NULL OR "services"."price_minor" >= 0),
	CONSTRAINT "services_duration_positive" CHECK ("services"."duration_minutes" IS NULL OR "services"."duration_minutes" > 0),
	CONSTRAINT "services_participants_positive" CHECK ("services"."max_participants" IS NULL OR "services"."max_participants" > 0),
	CONSTRAINT "services_rating_average_range" CHECK ("services"."rating_average_100" >= 0 AND "services"."rating_average_100" <= 500)
);
--> statement-breakpoint
CREATE TABLE "service_review_helpful" (
	"review_id" text NOT NULL,
	"user_id" text NOT NULL,
	"is_helpful" boolean NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "service_review_helpful_review_id_user_id_pk" PRIMARY KEY("review_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "payment_events" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" varchar(32) NOT NULL,
	"event_id" varchar(160) NOT NULL,
	"type" varchar(80) NOT NULL,
	"payment_id" text,
	"processed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"enabled" boolean DEFAULT false NOT NULL,
	"default_currency" varchar(3) DEFAULT 'EUR' NOT NULL,
	"stripe_account_id" varchar(64),
	"statement_descriptor" varchar(22),
	"checkout_expiry_minutes" integer DEFAULT 60 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payment_settings_org_uq" UNIQUE NULLS NOT DISTINCT("organization_id"),
	CONSTRAINT "payment_settings_expiry_ck" CHECK ("payment_settings"."checkout_expiry_minutes" between 30 and 1440)
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"reference" varchar(200) NOT NULL,
	"description" text,
	"provider" varchar(32) NOT NULL,
	"provider_session_id" varchar(160),
	"provider_payment_id" varchar(160),
	"status" text DEFAULT 'created' NOT NULL,
	"amount" bigint NOT NULL,
	"currency" varchar(3) DEFAULT 'EUR' NOT NULL,
	"customer_email" text,
	"idempotency_key" varchar(160) NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"paid_at" timestamp,
	"failed_at" timestamp,
	"expires_at" timestamp,
	CONSTRAINT "payments_amount_ck" CHECK ("payments"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "refunds" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"payment_id" text NOT NULL,
	"reference" varchar(200) NOT NULL,
	"provider" varchar(32) NOT NULL,
	"provider_refund_id" varchar(160),
	"status" text DEFAULT 'pending' NOT NULL,
	"amount" bigint NOT NULL,
	"currency" varchar(3) NOT NULL,
	"reason" text DEFAULT 'requested_by_customer' NOT NULL,
	"note" varchar(500),
	"idempotency_key" varchar(160) NOT NULL,
	"requested_by" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"failure_reason" varchar(200),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"succeeded_at" timestamp,
	"failed_at" timestamp,
	CONSTRAINT "refunds_amount_ck" CHECK ("refunds"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "exchange_rate_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"base_currency" varchar(3) DEFAULT 'EUR' NOT NULL,
	"locked_at" timestamp,
	"last_fetched_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_rate_settings_org_uq" UNIQUE NULLS NOT DISTINCT("organization_id")
);
--> statement-breakpoint
CREATE TABLE "exchange_rates" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"base_currency" varchar(3) NOT NULL,
	"quote_currency" varchar(3) NOT NULL,
	"rate_date" date NOT NULL,
	"rate" text NOT NULL,
	"source" text NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_rates_pair_day_source_uq" UNIQUE NULLS NOT DISTINCT("organization_id","base_currency","quote_currency","rate_date","source"),
	CONSTRAINT "exchange_rates_rate_ck" CHECK ("exchange_rates"."rate" ~ '^[0-9]+(\.[0-9]+)?$' and "exchange_rates"."rate" !~ '^0+(\.0+)?$'),
	CONSTRAINT "exchange_rates_pair_ck" CHECK ("exchange_rates"."base_currency" <> "exchange_rates"."quote_currency"),
	CONSTRAINT "exchange_rates_source_ck" CHECK ("exchange_rates"."source" in ('ecb', 'manual'))
);
--> statement-breakpoint
CREATE TABLE "content_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"type_id" text NOT NULL,
	"slug" varchar(200) NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"shared_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"published_at" timestamp with time zone,
	"author_id" text,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_entry_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"entry_id" text NOT NULL,
	"version" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"message" varchar(300),
	"author_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_entry_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"entry_id" text NOT NULL,
	"locale" varchar(8) NOT NULL,
	"title" varchar(300) NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"blocks" jsonb,
	"seo" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_types" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"slug" varchar(64) NOT NULL,
	"name" varchar(160) NOT NULL,
	"description" text,
	"fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sites" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" varchar(64) NOT NULL,
	"name" varchar(160) NOT NULL,
	"domains" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"default_locale" varchar(8) DEFAULT 'fr' NOT NULL,
	"locales" jsonb DEFAULT '["fr","en","es","ar"]'::jsonb NOT NULL,
	"organization_id" text,
	"is_default" boolean DEFAULT false NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_access" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"site_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text
);
--> statement-breakpoint
CREATE TABLE "api_idempotency_keys" (
	"token_id" text NOT NULL,
	"key" varchar(255) NOT NULL,
	"request_hash" varchar(64) NOT NULL,
	"status" integer,
	"body" jsonb,
	"location" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_idempotency_keys_token_id_key_pk" PRIMARY KEY("token_id","key")
);
--> statement-breakpoint
CREATE TABLE "api_rate_windows" (
	"token_id" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "api_rate_windows_token_id_window_start_pk" PRIMARY KEY("token_id","window_start")
);
--> statement-breakpoint
CREATE TABLE "api_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"name" varchar(120) NOT NULL,
	"prefix" varchar(16) NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"scopes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text,
	"last_used_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"rate_limit_per_minute" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_tokens_rate_limit_ck" CHECK ("api_tokens"."rate_limit_per_minute" is null or "api_tokens"."rate_limit_per_minute" between 1 and 100000)
);
--> statement-breakpoint
CREATE TABLE "webhook_deliveries" (
	"id" text PRIMARY KEY NOT NULL,
	"webhook_id" text NOT NULL,
	"event_id" text NOT NULL,
	"event" varchar(80) NOT NULL,
	"payload" jsonb NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now(),
	"locked_until" timestamp with time zone,
	"last_status_code" integer,
	"last_error" varchar(500),
	"response_snippet" varchar(1000),
	"duration_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "webhooks" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"name" varchar(120) NOT NULL,
	"url" varchar(2000) NOT NULL,
	"secret_encrypted" text NOT NULL,
	"events" jsonb DEFAULT '["*"]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"disabled_reason" varchar(300),
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_outbox" (
	"id" text PRIMARY KEY NOT NULL,
	"name" varchar(80) NOT NULL,
	"organization_id" text,
	"payload" jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"dispatched_at" timestamp with time zone,
	"locked_until" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" varchar(500),
	"status" varchar(12) DEFAULT 'pending' NOT NULL,
	"next_attempt_at" timestamp with time zone,
	"dead_at" timestamp with time zone,
	CONSTRAINT "event_outbox_status_check" CHECK ("event_outbox"."status" in ('pending', 'dispatched', 'dead'))
);
--> statement-breakpoint
CREATE TABLE "email_outbox" (
	"id" text PRIMARY KEY NOT NULL,
	"dedupe_key" varchar(200) NOT NULL,
	"user_id" text,
	"organization_id" text,
	"to_email" text NOT NULL,
	"locale" varchar(5) NOT NULL,
	"template" varchar(120) NOT NULL,
	"category" varchar(40) NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" varchar(12) DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_until" timestamp with time zone,
	"last_error" varchar(120),
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_outbox_attempts_check" CHECK ("email_outbox"."attempts" >= 0)
);
--> statement-breakpoint
CREATE TABLE "notification_preferences" (
	"user_id" text NOT NULL,
	"category" varchar(40) NOT NULL,
	"channel" varchar(20) NOT NULL,
	"enabled" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_preferences_user_id_category_channel_pk" PRIMARY KEY("user_id","category","channel")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"organization_id" text,
	"module" varchar(40) NOT NULL,
	"type" varchar(80) NOT NULL,
	"category" varchar(40) NOT NULL,
	"actor_id" text,
	"resource_type" varchar(40),
	"resource_id" text,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"title" text,
	"message" text,
	"read_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"dedupe_key" varchar(200)
);
--> statement-breakpoint
CREATE TABLE "moderation_actions" (
	"id" text PRIMARY KEY NOT NULL,
	"module" varchar(40) NOT NULL,
	"target_type" varchar(40) NOT NULL,
	"target_id" text NOT NULL,
	"organization_id" text,
	"actor_id" text,
	"action" varchar(20) NOT NULL,
	"reason_code" varchar(40),
	"note" text,
	"from_status" varchar(20),
	"to_status" varchar(20),
	"previous_values" jsonb,
	"legacy" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderation_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"module" varchar(40) NOT NULL,
	"target_type" varchar(40) NOT NULL,
	"target_id" text NOT NULL,
	"organization_id" text,
	"reporter_id" text,
	"reporter_key" varchar(96) NOT NULL,
	"reason" varchar(20) NOT NULL,
	"description" text,
	"status" varchar(12) DEFAULT 'open' NOT NULL,
	"resolved_by" text,
	"resolved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"legacy" jsonb,
	CONSTRAINT "moderation_reports_reason_check" CHECK ("moderation_reports"."reason" IN ('spam', 'abusive', 'off_topic', 'hate_speech', 'other')),
	CONSTRAINT "moderation_reports_status_check" CHECK ("moderation_reports"."status" IN ('open', 'resolved', 'dismissed'))
);
--> statement-breakpoint
CREATE TABLE "form_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"form_id" text NOT NULL,
	"data" jsonb NOT NULL,
	"locale" varchar(8),
	"ip_hash" varchar(32),
	"user_agent" varchar(300),
	"status" varchar(16) DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forms" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"slug" varchar(64) NOT NULL,
	"name" varchar(160) NOT NULL,
	"description" text,
	"fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plugin_states" (
	"plugin_id" varchar(64) PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"last_error" text,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "search_documents" (
	"id" varchar(200) PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"kind" varchar(32) NOT NULL,
	"type" varchar(64),
	"entity_id" text NOT NULL,
	"locale" varchar(8) NOT NULL,
	"title" text NOT NULL,
	"excerpt" text,
	"body" text DEFAULT '' NOT NULL,
	"url" text NOT NULL,
	"published_at" timestamp with time zone,
	"tsv" "tsvector",
	"norm" text DEFAULT '' NOT NULL,
	"keys" text[] DEFAULT '{}'::text[] NOT NULL,
	"facets" text[] DEFAULT '{}'::text[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_saved_views" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"organization_id" text,
	"resource" text NOT NULL,
	"name" text NOT NULL,
	"query" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "admin_saved_views_owner_name_uq" UNIQUE NULLS NOT DISTINCT("user_id","resource","organization_id","name")
);
--> statement-breakpoint
CREATE TABLE "document_sequences" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"key" text NOT NULL,
	"period" text DEFAULT '' NOT NULL,
	"last_value" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "document_sequences_scope_uq" UNIQUE NULLS NOT DISTINCT("organization_id","key","period")
);
--> statement-breakpoint
CREATE TABLE "event_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"parent_id" text,
	"slug" text NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "event_categories_no_self_parent" CHECK ("event_categories"."parent_id" IS NULL OR "event_categories"."parent_id" != "event_categories"."id")
);
--> statement-breakpoint
CREATE TABLE "event_category_links" (
	"event_id" text NOT NULL,
	"category_id" text NOT NULL,
	CONSTRAINT "event_category_links_event_id_category_id_pk" PRIMARY KEY("event_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "event_category_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "event_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "event_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"excerpt" text,
	"content" text DEFAULT '' NOT NULL,
	"venue_name" text,
	"venue_address" text,
	"meta_title" text,
	"meta_description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"timezone" text,
	"capacity" integer,
	"price_minor" integer,
	"currency" varchar(3),
	"cover_image_id" text,
	"published_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "events_dates_order" CHECK ("events"."ends_at" IS NULL OR "events"."starts_at" IS NULL OR "events"."ends_at" >= "events"."starts_at"),
	CONSTRAINT "events_capacity_positive" CHECK ("events"."capacity" IS NULL OR "events"."capacity" > 0),
	CONSTRAINT "events_price_non_negative" CHECK ("events"."price_minor" IS NULL OR "events"."price_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "product_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"parent_id" text,
	"slug" text NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "product_categories_no_self_parent" CHECK ("product_categories"."parent_id" IS NULL OR "product_categories"."parent_id" != "product_categories"."id")
);
--> statement-breakpoint
CREATE TABLE "product_category_links" (
	"product_id" text NOT NULL,
	"category_id" text NOT NULL,
	CONSTRAINT "product_category_links_product_id_category_id_pk" PRIMARY KEY("product_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "product_category_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "product_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "product_option_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"option_id" text NOT NULL,
	"locale" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_option_value_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"value_id" text NOT NULL,
	"locale" text NOT NULL,
	"label" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_option_values" (
	"id" text PRIMARY KEY NOT NULL,
	"option_id" text NOT NULL,
	"code" varchar(64) NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_options" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"code" varchar(64) NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"excerpt" text,
	"content" text DEFAULT '' NOT NULL,
	"meta_title" text,
	"meta_description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_variant_option_values" (
	"variant_id" text NOT NULL,
	"option_id" text NOT NULL,
	"value_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_variants" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"sku" varchar(64) NOT NULL,
	"position" integer NOT NULL,
	"price_minor" integer NOT NULL,
	"currency" varchar(3) NOT NULL,
	"available" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "product_variants_price_non_negative" CHECK ("product_variants"."price_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"cover_image_id" text,
	"published_at" timestamp,
	"withdrawal_exempt" boolean DEFAULT false NOT NULL,
	"withdrawal_exempt_reason" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_rates" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"country_code" text NOT NULL,
	"category" text DEFAULT 'standard' NOT NULL,
	"customer_type" text,
	"rate_percent" numeric(7, 4) NOT NULL,
	"valid_from" date,
	"valid_to" date,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_rate_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "tax_rate_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "tax_rate_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"country_code" text NOT NULL,
	"category" text NOT NULL,
	"customer_type" text,
	"rate_percent" numeric(7, 4) NOT NULL,
	"valid_from" date,
	"valid_to" date,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "course_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"parent_id" text,
	"slug" text NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "course_categories_no_self_parent" CHECK ("course_categories"."parent_id" IS NULL OR "course_categories"."parent_id" != "course_categories"."id")
);
--> statement-breakpoint
CREATE TABLE "course_category_links" (
	"course_id" text NOT NULL,
	"category_id" text NOT NULL,
	CONSTRAINT "course_category_links_course_id_category_id_pk" PRIMARY KEY("course_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "course_category_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "course_lesson_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"lesson_id" text NOT NULL,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"summary" text
);
--> statement-breakpoint
CREATE TABLE "course_lessons" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"position" integer NOT NULL,
	"duration_minutes" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "course_lessons_position_non_negative" CHECK ("course_lessons"."position" >= 0),
	CONSTRAINT "course_lessons_duration_positive" CHECK ("course_lessons"."duration_minutes" IS NULL OR "course_lessons"."duration_minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "course_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "course_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "course_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "course_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"excerpt" text,
	"content" text DEFAULT '' NOT NULL,
	"prerequisites" text,
	"meta_title" text,
	"meta_description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "courses" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"level" text,
	"duration_minutes" integer,
	"price_minor" integer,
	"currency" varchar(3),
	"cover_image_id" text,
	"published_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "courses_duration_positive" CHECK ("courses"."duration_minutes" IS NULL OR "courses"."duration_minutes" > 0),
	CONSTRAINT "courses_price_non_negative" CHECK ("courses"."price_minor" IS NULL OR "courses"."price_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "formation_courses" (
	"formation_id" text NOT NULL,
	"course_id" text NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "formation_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"parent_id" text,
	"slug" text NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "formation_categories_no_self_parent" CHECK ("formation_categories"."parent_id" IS NULL OR "formation_categories"."parent_id" != "formation_categories"."id")
);
--> statement-breakpoint
CREATE TABLE "formation_category_links" (
	"formation_id" text NOT NULL,
	"category_id" text NOT NULL,
	CONSTRAINT "formation_category_links_formation_id_category_id_pk" PRIMARY KEY("formation_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "formation_category_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "formation_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "formation_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "formation_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "formation_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"formation_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"excerpt" text,
	"content" text DEFAULT '' NOT NULL,
	"objectives" text,
	"prerequisites" text,
	"meta_title" text,
	"meta_description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "formations" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"level" text,
	"duration_hours" integer,
	"price_minor" integer,
	"currency" varchar(3),
	"certificate" boolean DEFAULT false NOT NULL,
	"cover_image_id" text,
	"published_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "formations_duration_positive" CHECK ("formations"."duration_hours" IS NULL OR "formations"."duration_hours" > 0),
	CONSTRAINT "formations_price_non_negative" CHECK ("formations"."price_minor" IS NULL OR "formations"."price_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "sales_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"kind" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"number" text,
	"source_document_id" text,
	"customer_name" text NOT NULL,
	"customer_email" text,
	"customer_user_id" text,
	"customer_address" text,
	"customer_country" text NOT NULL,
	"customer_type" text DEFAULT 'B2B' NOT NULL,
	"customer_vat_number" text,
	"seller_siren" text,
	"customer_siren" text,
	"delivery_address" text,
	"operation_nature" text DEFAULT 'services' NOT NULL,
	"vat_on_debits" boolean DEFAULT false NOT NULL,
	"seller_country" text NOT NULL,
	"supply_type" text DEFAULT 'services' NOT NULL,
	"oss_registered" boolean DEFAULT false NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"base_currency" text,
	"exchange_rate" text,
	"exchange_rate_date" date,
	"net_base_minor" bigint,
	"tax_base_minor" bigint,
	"gross_base_minor" bigint,
	"issue_date" date,
	"due_date" date,
	"valid_until" date,
	"payment_term_days" integer DEFAULT 30 NOT NULL,
	"net_minor" bigint DEFAULT 0 NOT NULL,
	"tax_minor" bigint DEFAULT 0 NOT NULL,
	"gross_minor" bigint DEFAULT 0 NOT NULL,
	"paid_minor" bigint DEFAULT 0 NOT NULL,
	"credited_minor" bigint DEFAULT 0 NOT NULL,
	"tax_mention" text,
	"reminder_level" integer DEFAULT 0 NOT NULL,
	"provider_invoice_id" text,
	"notes" text,
	"lettering_code" text,
	"lettering_date" date,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales_document_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"document_id" text NOT NULL,
	"position" integer NOT NULL,
	"description" text NOT NULL,
	"quantity" numeric(13, 4) NOT NULL,
	"unit_price_minor" bigint NOT NULL,
	"discount_percent" numeric(7, 4) DEFAULT '0' NOT NULL,
	"tax_category" text DEFAULT 'standard' NOT NULL,
	"rate_percent" numeric(7, 4) DEFAULT '0' NOT NULL,
	"net_minor" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales_document_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "sales_document_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "sales_document_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"number" text,
	"gross_minor" bigint NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales_fec_exports" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"period" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"filename" text,
	"storage_key" text,
	"size_bytes" integer,
	"sha256" text,
	"entry_count" integer,
	"line_count" integer,
	"debit_minor" bigint,
	"credit_minor" bigint,
	"error" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"generated_by" text,
	"attempted_at" timestamp DEFAULT now() NOT NULL,
	"generated_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales_payments" (
	"id" text PRIMARY KEY NOT NULL,
	"document_id" text NOT NULL,
	"organization_id" text,
	"amount_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"method" text DEFAULT 'bank_transfer' NOT NULL,
	"paid_at" date NOT NULL,
	"reference" text,
	"bank_account_id" text,
	"reconciliation_id" text,
	"lettering_code" text,
	"lettering_date" date,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales_reminders" (
	"id" text PRIMARY KEY NOT NULL,
	"document_id" text NOT NULL,
	"level" integer NOT NULL,
	"days_overdue" integer NOT NULL,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	"sent_by" text
);
--> statement-breakpoint
CREATE TABLE "sales_seller_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"legal_name" text NOT NULL,
	"vat_number" text,
	"legal_id" text,
	"legal_id_scheme" text,
	"address_line1" text,
	"address_line2" text,
	"postcode" text,
	"city" text,
	"country" text NOT NULL,
	"email" text,
	"iban" text,
	"bic" text,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crm_opportunities" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'NEW' NOT NULL,
	"company_id" text,
	"contact_id" text,
	"owner_id" text,
	"amount_minor" bigint DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"probability" integer,
	"expected_close_date" date,
	"lost_reason" text,
	"closed_at" timestamp,
	"quote_id" text,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crm_activities" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"kind" text NOT NULL,
	"subject" text NOT NULL,
	"body" text,
	"opportunity_id" text,
	"contact_id" text,
	"company_id" text,
	"due_at" timestamp,
	"done_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crm_companies" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"name" text NOT NULL,
	"email" text,
	"phone" text,
	"website" text,
	"country" text,
	"vat_number" text,
	"address" text,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crm_contacts" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"company_id" text,
	"first_name" text,
	"last_name" text NOT NULL,
	"email" text,
	"phone" text,
	"job_title" text,
	"dedup_key" text NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crm_opportunity_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "crm_opportunity_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "crm_opportunity_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "logistics_shipments" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"number" text,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"warehouse_id" text NOT NULL,
	"sales_document_id" text,
	"recipient_name" text NOT NULL,
	"address" text,
	"country" text NOT NULL,
	"carrier" text,
	"tracking_number" text,
	"weight_grams" integer,
	"shipped_at" timestamp,
	"delivered_at" timestamp,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "logistics_shipments_weight_non_negative" CHECK ("logistics_shipments"."weight_grams" IS NULL OR "logistics_shipments"."weight_grams" >= 0)
);
--> statement-breakpoint
CREATE TABLE "logistics_inventory_count_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"count_id" text NOT NULL,
	"item_id" text NOT NULL,
	"sku" text NOT NULL,
	"expected" integer NOT NULL,
	"counted" integer,
	"system" integer,
	"variance" integer,
	"counted_by" text,
	"counted_at" timestamp,
	CONSTRAINT "logistics_inventory_count_lines_counted_non_negative" CHECK ("logistics_inventory_count_lines"."counted" IS NULL OR "logistics_inventory_count_lines"."counted" >= 0)
);
--> statement-breakpoint
CREATE TABLE "logistics_inventory_counts" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"warehouse_id" text NOT NULL,
	"number" text NOT NULL,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"note" text,
	"created_by" text,
	"validated_by" text,
	"validated_at" timestamp,
	"cancelled_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "logistics_items" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"variant_id" text,
	"low_stock_threshold" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "logistics_items_low_stock_ck" CHECK ("logistics_items"."low_stock_threshold" is null or "logistics_items"."low_stock_threshold" >= 0)
);
--> statement-breakpoint
CREATE TABLE "logistics_shipment_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_id" text NOT NULL,
	"position" integer NOT NULL,
	"item_id" text NOT NULL,
	"sku" text NOT NULL,
	"description" text,
	"quantity" integer NOT NULL,
	CONSTRAINT "logistics_shipment_lines_quantity_positive" CHECK ("logistics_shipment_lines"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "logistics_shipment_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "logistics_shipment_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "logistics_shipment_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "logistics_stock_movements" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"warehouse_id" text NOT NULL,
	"item_id" text NOT NULL,
	"kind" text NOT NULL,
	"delta" integer NOT NULL,
	"shipment_id" text,
	"source" text DEFAULT 'manual' NOT NULL,
	"inventory_count_id" text,
	"reference" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "logistics_stock_movements_delta_non_zero" CHECK ("logistics_stock_movements"."delta" <> 0)
);
--> statement-breakpoint
CREATE TABLE "logistics_stock_reservations" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"warehouse_id" text NOT NULL,
	"item_id" text NOT NULL,
	"quantity" integer NOT NULL,
	"reference" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "logistics_stock_reservations_quantity_positive" CHECK ("logistics_stock_reservations"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "logistics_warehouses" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"country" text,
	"address" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cart_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"cart_id" text NOT NULL,
	"variant_id" text NOT NULL,
	"quantity" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cart_lines_quantity_range" CHECK ("cart_lines"."quantity" between 1 and 99)
);
--> statement-breakpoint
CREATE TABLE "carts" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"user_id" text,
	"currency" varchar(3),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"position" integer NOT NULL,
	"variant_id" text,
	"sku" text NOT NULL,
	"description" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_minor" integer NOT NULL,
	"line_total_minor" integer NOT NULL,
	"tax_category" text NOT NULL,
	CONSTRAINT "order_lines_quantity_positive" CHECK ("order_lines"."quantity" > 0),
	CONSTRAINT "order_lines_total_consistent" CHECK ("order_lines"."line_total_minor" = "order_lines"."unit_price_minor" * "order_lines"."quantity")
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"number" text NOT NULL,
	"status" text DEFAULT 'PENDING_PAYMENT' NOT NULL,
	"locale" text NOT NULL,
	"user_id" text,
	"email" text NOT NULL,
	"customer_name" text NOT NULL,
	"phone" text,
	"address_line1" text NOT NULL,
	"address_line2" text,
	"postcode" text NOT NULL,
	"city" text NOT NULL,
	"country" varchar(2) NOT NULL,
	"shipping_method" text NOT NULL,
	"shipping_minor" integer NOT NULL,
	"currency" varchar(3) NOT NULL,
	"net_minor" integer NOT NULL,
	"tax_minor" integer NOT NULL,
	"gross_minor" integer NOT NULL,
	"tax_treatment" text NOT NULL,
	"tax_country" varchar(2),
	"tax_breakdown" jsonb NOT NULL,
	"payment_id" text,
	"stock_shortage" text,
	"sales_document_id" text,
	"shipment_id" text,
	"expires_at" timestamp NOT NULL,
	"paid_at" timestamp,
	"shipped_at" timestamp,
	"cancelled_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "orders_amounts_consistent" CHECK ("orders"."net_minor" >= 0 and "orders"."tax_minor" >= 0 and "orders"."shipping_minor" >= 0 and "orders"."gross_minor" = "orders"."net_minor" + "orders"."tax_minor")
);
--> statement-breakpoint
CREATE TABLE "order_return_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"return_id" text NOT NULL,
	"order_line_id" text NOT NULL,
	"quantity" integer NOT NULL,
	"accepted_quantity" integer,
	"restocked_quantity" integer,
	"condition" text,
	CONSTRAINT "order_return_lines_quantities" CHECK ("order_return_lines"."quantity" > 0
    and ("order_return_lines"."accepted_quantity" is null or ("order_return_lines"."accepted_quantity" >= 0 and "order_return_lines"."accepted_quantity" <= "order_return_lines"."quantity"))
    and ("order_return_lines"."restocked_quantity" is null or ("order_return_lines"."restocked_quantity" >= 0 and "order_return_lines"."restocked_quantity" <= coalesce("order_return_lines"."accepted_quantity", 0))))
);
--> statement-breakpoint
CREATE TABLE "order_returns" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"order_id" text NOT NULL,
	"number" text NOT NULL,
	"status" text DEFAULT 'REQUESTED' NOT NULL,
	"reason" text NOT NULL,
	"customer_note" varchar(1000),
	"admin_note" varchar(1000),
	"currency" varchar(3) NOT NULL,
	"refund_minor" integer,
	"refund_id" text,
	"refund_attempts" integer DEFAULT 0 NOT NULL,
	"approved_by" text,
	"approved_at" timestamp,
	"received_by" text,
	"received_at" timestamp,
	"inspected_by" text,
	"inspected_at" timestamp,
	"closed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "order_returns_refund_non_negative" CHECK ("order_returns"."refund_minor" is null or "order_returns"."refund_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "approval_bands" (
	"id" text PRIMARY KEY NOT NULL,
	"policy_id" text NOT NULL,
	"level" integer NOT NULL,
	"min_minor" bigint NOT NULL,
	"max_minor" bigint,
	"required_role" text DEFAULT 'orgAdmin' NOT NULL,
	"required_permission" text
);
--> statement-breakpoint
CREATE TABLE "approval_policies" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"module" text NOT NULL,
	"resource_type" text NOT NULL,
	"mode" text DEFAULT 'none' NOT NULL,
	"threshold_minor" bigint DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"module" text NOT NULL,
	"resource_type" text NOT NULL,
	"resource_id" text NOT NULL,
	"policy_id" text,
	"amount_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"requested_by" text,
	"comment" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"decided_at" timestamp,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_steps" (
	"id" text PRIMARY KEY NOT NULL,
	"request_id" text NOT NULL,
	"level" integer NOT NULL,
	"required_role" text NOT NULL,
	"required_permission" text,
	"status" text DEFAULT 'WAITING' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp,
	"comment" text
);
--> statement-breakpoint
CREATE TABLE "purchasing_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"number" text,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"supplier_id" text NOT NULL,
	"warehouse_id" text NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"expected_date" date,
	"net_minor" bigint DEFAULT 0 NOT NULL,
	"tax_minor" bigint DEFAULT 0 NOT NULL,
	"gross_minor" bigint DEFAULT 0 NOT NULL,
	"approval_request_id" text,
	"origin" text DEFAULT 'manual' NOT NULL,
	"sent_at" timestamp,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_order_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"position" integer NOT NULL,
	"item_id" text,
	"sku" text NOT NULL,
	"description" text,
	"kind" text DEFAULT 'stock' NOT NULL,
	"warehouse_id" text,
	"quantity" integer NOT NULL,
	"received_quantity" integer DEFAULT 0 NOT NULL,
	"unit_price_minor" bigint NOT NULL,
	"net_minor" bigint NOT NULL,
	"tax_category" text DEFAULT 'standard' NOT NULL,
	"rate_percent" text DEFAULT '0' NOT NULL,
	"tax_minor" bigint DEFAULT 0 NOT NULL,
	"gross_minor" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "purchasing_order_lines_quantity_positive" CHECK ("purchasing_order_lines"."quantity" > 0),
	CONSTRAINT "purchasing_order_lines_received_range" CHECK ("purchasing_order_lines"."received_quantity" >= 0 AND "purchasing_order_lines"."received_quantity" <= "purchasing_order_lines"."quantity"),
	CONSTRAINT "purchasing_order_lines_price_non_negative" CHECK ("purchasing_order_lines"."unit_price_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "purchasing_order_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "purchasing_order_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "purchasing_order_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_receipt_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"receipt_id" text NOT NULL,
	"order_line_id" text NOT NULL,
	"item_id" text NOT NULL,
	"sku" text NOT NULL,
	"quantity" integer NOT NULL,
	"movement_id" text NOT NULL,
	CONSTRAINT "purchasing_receipt_lines_quantity_positive" CHECK ("purchasing_receipt_lines"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "purchasing_receipts" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"order_id" text NOT NULL,
	"number" text NOT NULL,
	"warehouse_id" text NOT NULL,
	"supplier_reference" text,
	"notes" text,
	"received_at" timestamp DEFAULT now() NOT NULL,
	"created_by" text
);
--> statement-breakpoint
CREATE TABLE "purchasing_suppliers" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"country" text,
	"vat_number" text,
	"address" text,
	"payment_term_days" integer DEFAULT 30 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"crm_company_id" text,
	"crm_contact_id" text,
	"iban" text,
	"bic" text,
	"sepa_name" text,
	"trusted_catalogue" boolean DEFAULT false NOT NULL,
	"punchout_enabled" boolean DEFAULT false NOT NULL,
	"punchout_setup_url" text,
	"punchout_identity" text,
	"punchout_domain" text,
	"punchout_secret" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_einvoice_imports" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"filename" text NOT NULL,
	"format" text NOT NULL,
	"status" text DEFAULT 'parsed' NOT NULL,
	"error" text,
	"supplier_id" text,
	"invoice_id" text,
	"storage_key" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_email_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"purpose" text NOT NULL,
	"subject" text NOT NULL,
	"body_html" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_invoice_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"invoice_id" text NOT NULL,
	"position" integer NOT NULL,
	"kind" text DEFAULT 'stock' NOT NULL,
	"item_id" text,
	"sku" text,
	"description" text,
	"quantity" integer NOT NULL,
	"unit_price_minor" bigint NOT NULL,
	"tax_category" text DEFAULT 'standard' NOT NULL,
	"rate_percent" numeric(7, 4) DEFAULT '0' NOT NULL,
	"net_minor" bigint DEFAULT 0 NOT NULL,
	"tax_minor" bigint DEFAULT 0 NOT NULL,
	"order_line_id" text,
	"receipt_line_id" text,
	"match_status" text DEFAULT 'unmatched' NOT NULL,
	"accepted" boolean DEFAULT false NOT NULL,
	CONSTRAINT "purchasing_invoice_lines_qty_ck" CHECK ("purchasing_invoice_lines"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "purchasing_invoice_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "purchasing_invoice_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "purchasing_invoice_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_invoices" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"kind" text DEFAULT 'invoice' NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"number" text,
	"supplier_invoice_number" text,
	"supplier_id" text NOT NULL,
	"source_invoice_id" text,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"base_currency" text,
	"exchange_rate" text,
	"exchange_rate_date" text,
	"net_base_minor" bigint,
	"tax_base_minor" bigint,
	"gross_base_minor" bigint,
	"issue_date" text,
	"due_date" text,
	"payment_term_days" integer DEFAULT 30 NOT NULL,
	"net_minor" bigint DEFAULT 0 NOT NULL,
	"tax_minor" bigint DEFAULT 0 NOT NULL,
	"gross_minor" bigint DEFAULT 0 NOT NULL,
	"paid_minor" bigint DEFAULT 0 NOT NULL,
	"credited_minor" bigint DEFAULT 0 NOT NULL,
	"match_status" text DEFAULT 'unmatched' NOT NULL,
	"storage_key" text,
	"import_id" text,
	"order_id" text,
	"notes" text,
	"lettering_code" text,
	"lettering_date" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_landed_cost_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"landed_cost_id" text NOT NULL,
	"order_line_id" text NOT NULL,
	"amount_minor" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_landed_costs" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"order_id" text NOT NULL,
	"invoice_id" text,
	"category" text DEFAULT 'freight' NOT NULL,
	"method" text DEFAULT 'value' NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"allocated" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_payments" (
	"id" text PRIMARY KEY NOT NULL,
	"invoice_id" text NOT NULL,
	"organization_id" text,
	"amount_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"method" text DEFAULT 'bank_transfer' NOT NULL,
	"paid_at" text NOT NULL,
	"reference" text,
	"sepa_export_id" text,
	"bank_account_id" text,
	"reconciliation_id" text,
	"lettering_code" text,
	"lettering_date" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_punchout_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"supplier_id" text NOT NULL,
	"buyer_cookie" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"hook_url" text,
	"order_id" text,
	"expires_at" timestamp NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_quality_check_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"check_id" text NOT NULL,
	"receipt_line_id" text NOT NULL,
	"accepted" integer DEFAULT 0 NOT NULL,
	"rejected" integer DEFAULT 0 NOT NULL,
	"result" text DEFAULT 'pending' NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "purchasing_quality_checks" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"receipt_id" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"notes" text,
	"checked_by" text,
	"checked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_reorder_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"item_id" text NOT NULL,
	"warehouse_id" text NOT NULL,
	"min_qty" integer NOT NULL,
	"max_qty" integer NOT NULL,
	"pack_qty" integer DEFAULT 1 NOT NULL,
	"preferred_supplier_id" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "purchasing_reorder_rules_qty_ck" CHECK ("purchasing_reorder_rules"."min_qty" >= 0 AND "purchasing_reorder_rules"."max_qty" >= "purchasing_reorder_rules"."min_qty" AND "purchasing_reorder_rules"."pack_qty" > 0)
);
--> statement-breakpoint
CREATE TABLE "purchasing_reorder_suggestions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"rule_id" text,
	"item_id" text NOT NULL,
	"warehouse_id" text NOT NULL,
	"supplier_id" text,
	"on_hand" integer NOT NULL,
	"outstanding" integer NOT NULL,
	"reserved" integer DEFAULT 0 NOT NULL,
	"suggested_qty" integer NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"order_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_return_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"return_id" text NOT NULL,
	"receipt_line_id" text,
	"item_id" text,
	"sku" text NOT NULL,
	"quantity" integer NOT NULL,
	"movement_id" text,
	"reason" text,
	CONSTRAINT "purchasing_return_lines_qty_ck" CHECK ("purchasing_return_lines"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "purchasing_returns" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"number" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"supplier_id" text NOT NULL,
	"warehouse_id" text NOT NULL,
	"order_id" text,
	"invoice_id" text,
	"reason" text DEFAULT 'other' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_sepa_export_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"export_id" text NOT NULL,
	"organization_id" text,
	"invoice_id" text NOT NULL,
	"end_to_end_id" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"payment_id" text,
	"return_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_sepa_exports" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"number" text NOT NULL,
	"status" text DEFAULT 'EXPORTED' NOT NULL,
	"payment_count" integer NOT NULL,
	"total_minor" bigint NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"storage_key" text NOT NULL,
	"sha256" text NOT NULL,
	"requested_execution_date" text NOT NULL,
	"executed_at" timestamp,
	"bank_account_id" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"reorder_mode" text DEFAULT 'suggestions' NOT NULL,
	"reorder_hour" integer DEFAULT 6 NOT NULL,
	"reorder_include_reservations" boolean DEFAULT false NOT NULL,
	"reorder_auto_send_trusted_only" boolean DEFAULT true NOT NULL,
	"matching_mode" text DEFAULT 'three_way' NOT NULL,
	"tolerance_absolute_minor" bigint DEFAULT 100 NOT NULL,
	"tolerance_percent" numeric(7, 4) DEFAULT '1' NOT NULL,
	"matching_policy" text DEFAULT 'allow_with_acceptance' NOT NULL,
	"default_tax_category" text DEFAULT 'standard' NOT NULL,
	"default_payment_term_days" integer DEFAULT 30 NOT NULL,
	"default_currency" text DEFAULT 'EUR' NOT NULL,
	"quality_control_required" boolean DEFAULT false NOT NULL,
	"allow_service_lines" boolean DEFAULT true NOT NULL,
	"allow_multi_warehouse" boolean DEFAULT true NOT NULL,
	"po_prefix" text DEFAULT 'BC' NOT NULL,
	"receipt_prefix" text DEFAULT 'BR' NOT NULL,
	"invoice_prefix" text DEFAULT 'FF' NOT NULL,
	"credit_prefix" text DEFAULT 'AF' NOT NULL,
	"return_prefix" text DEFAULT 'RF' NOT NULL,
	"sepa_prefix" text DEFAULT 'SEPA' NOT NULL,
	"debtor_name" text,
	"debtor_iban" text,
	"debtor_bic" text,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_supplier_contacts" (
	"id" text PRIMARY KEY NOT NULL,
	"supplier_id" text NOT NULL,
	"organization_id" text,
	"first_name" text,
	"last_name" text NOT NULL,
	"email" text,
	"phone" text,
	"role" text,
	"is_primary" boolean DEFAULT false NOT NULL,
	"crm_contact_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchasing_supplier_items" (
	"id" text PRIMARY KEY NOT NULL,
	"supplier_id" text NOT NULL,
	"organization_id" text,
	"item_id" text,
	"supplier_sku" text,
	"description" text,
	"unit_price_minor" bigint NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"lead_time_days" integer DEFAULT 0 NOT NULL,
	"min_order_qty" integer DEFAULT 1 NOT NULL,
	"pack_qty" integer DEFAULT 1 NOT NULL,
	"preferred" boolean DEFAULT false NOT NULL,
	"valid_from" timestamp,
	"valid_to" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "purchasing_supplier_items_price_ck" CHECK ("purchasing_supplier_items"."unit_price_minor" >= 0),
	CONSTRAINT "purchasing_supplier_items_qty_ck" CHECK ("purchasing_supplier_items"."min_order_qty" > 0 AND "purchasing_supplier_items"."pack_qty" > 0)
);
--> statement-breakpoint
CREATE TABLE "subscription_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"parent_id" text,
	"slug" text NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_categories_no_self_parent" CHECK ("subscription_categories"."parent_id" IS NULL OR "subscription_categories"."parent_id" != "subscription_categories"."id")
);
--> statement-breakpoint
CREATE TABLE "subscription_category_links" (
	"plan_id" text NOT NULL,
	"category_id" text NOT NULL,
	CONSTRAINT "subscription_category_links_plan_id_category_id_pk" PRIMARY KEY("plan_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "subscription_category_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"organization_id" text,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"tax_category" text DEFAULT 'standard' NOT NULL,
	"supply_type" text DEFAULT 'services' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"withdrawal_exempt" boolean DEFAULT false NOT NULL,
	"withdrawal_exempt_reason" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_prices" (
	"id" text PRIMARY KEY NOT NULL,
	"plan_id" text NOT NULL,
	"organization_id" text,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"amount_minor" bigint NOT NULL,
	"interval" text DEFAULT 'month' NOT NULL,
	"interval_count" integer DEFAULT 1 NOT NULL,
	"trial_days" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_prices_amount_positive" CHECK ("subscription_prices"."amount_minor" > 0),
	CONSTRAINT "subscription_prices_interval_count" CHECK ("subscription_prices"."interval_count" between 1 and 12),
	CONSTRAINT "subscription_prices_trial_days" CHECK ("subscription_prices"."trial_days" between 0 and 730)
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"plan_id" text NOT NULL,
	"price_id" text NOT NULL,
	"customer_user_id" text,
	"customer_email" text NOT NULL,
	"customer_name" text NOT NULL,
	"customer_country" text NOT NULL,
	"customer_type" text DEFAULT 'B2C' NOT NULL,
	"status" text DEFAULT 'incomplete' NOT NULL,
	"provider" text NOT NULL,
	"provider_subscription_id" text,
	"provider_customer_id" text,
	"provider_item_id" text,
	"provider_product_id" text,
	"checkout_session_id" text,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"current_period_end" timestamp,
	"cancelled_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"number" text,
	"status" text DEFAULT 'REQUESTED' NOT NULL,
	"resource_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"customer_name" text NOT NULL,
	"customer_email" text,
	"customer_user_id" text,
	"customer_phone" text,
	"party_size" integer DEFAULT 1 NOT NULL,
	"notes" text,
	"confirmed_at" timestamp,
	"deposit_minor" bigint DEFAULT 0 NOT NULL,
	"deposit_currency" varchar(3) DEFAULT 'EUR' NOT NULL,
	"payment_due_at" timestamp with time zone,
	"deposit_paid_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_interval_valid" CHECK ("bookings"."ends_at" > "bookings"."starts_at"),
	CONSTRAINT "bookings_party_size_positive" CHECK ("bookings"."party_size" > 0)
);
--> statement-breakpoint
CREATE TABLE "bookings_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "bookings_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "bookings_resources" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'room' NOT NULL,
	"capacity" integer DEFAULT 1 NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"slot_minutes" integer DEFAULT 30 NOT NULL,
	"windows" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"deposit_minor" bigint DEFAULT 0 NOT NULL,
	"deposit_currency" varchar(3) DEFAULT 'EUR' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_resources_capacity_positive" CHECK ("bookings_resources"."capacity" > 0),
	CONSTRAINT "bookings_resources_deposit_non_negative" CHECK ("bookings_resources"."deposit_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "bookings_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messaging_blocks" (
	"id" text PRIMARY KEY NOT NULL,
	"blocker_id" text NOT NULL,
	"blocked_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messaging_blocks_distinct" CHECK ("messaging_blocks"."blocker_id" <> "messaging_blocks"."blocked_id")
);
--> statement-breakpoint
CREATE TABLE "messaging_conversation_states" (
	"conversation_id" text NOT NULL,
	"user_id" text NOT NULL,
	"last_read_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "messaging_conversation_states_conversation_id_user_id_pk" PRIMARY KEY("conversation_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "messaging_conversations" (
	"id" text PRIMARY KEY NOT NULL,
	"user_lo" text NOT NULL,
	"user_hi" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_message_at" timestamp with time zone,
	CONSTRAINT "messaging_conversations_ordered" CHECK ("messaging_conversations"."user_lo" < "messaging_conversations"."user_hi")
);
--> statement-breakpoint
CREATE TABLE "messaging_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"sender_id" text NOT NULL,
	"body" text NOT NULL,
	"status" varchar(12) DEFAULT 'visible' NOT NULL,
	"organization_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messaging_messages_status_check" CHECK ("messaging_messages"."status" IN ('visible', 'hidden'))
);
--> statement-breakpoint
CREATE TABLE "messaging_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"who_can_message" varchar(16) DEFAULT 'shared_org' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messaging_preferences_who_check" CHECK ("messaging_preferences"."who_can_message" IN ('everyone', 'shared_org', 'nobody'))
);
--> statement-breakpoint
CREATE TABLE "badge_awards" (
	"id" text PRIMARY KEY NOT NULL,
	"module" varchar(40) NOT NULL,
	"scope_id" text NOT NULL,
	"user_id" text NOT NULL,
	"badge" varchar(64) NOT NULL,
	"awarded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forum_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"forum_id" text NOT NULL,
	"slug" varchar(80) NOT NULL,
	"translations" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forum_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"locked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "forum_locks_resource_id_unique" UNIQUE("resource_id")
);
--> statement-breakpoint
CREATE TABLE "forum_poll_ballots" (
	"poll_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_poll_ballots_pkey" PRIMARY KEY("poll_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "forum_poll_options" (
	"id" text PRIMARY KEY NOT NULL,
	"poll_id" text NOT NULL,
	"label" varchar(120) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forum_poll_votes" (
	"poll_id" text NOT NULL,
	"option_id" text NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "forum_poll_votes_pkey" PRIMARY KEY("poll_id","user_id","option_id")
);
--> statement-breakpoint
CREATE TABLE "forum_polls" (
	"id" text PRIMARY KEY NOT NULL,
	"topic_id" text NOT NULL,
	"question" varchar(200) NOT NULL,
	"multiple" boolean DEFAULT false NOT NULL,
	"results_visibility" varchar(16) DEFAULT 'always' NOT NULL,
	"closes_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_polls_topic_id_unique" UNIQUE("topic_id"),
	CONSTRAINT "forum_polls_results_check" CHECK ("forum_polls"."results_visibility" IN ('always', 'after_vote', 'after_close'))
);
--> statement-breakpoint
CREATE TABLE "forum_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"topic_id" text NOT NULL,
	"site_id" text NOT NULL,
	"organization_id" text,
	"author_id" text,
	"body" text NOT NULL,
	"body_html" text NOT NULL,
	"status" varchar(12) DEFAULT 'visible' NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"moderated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"search_vector" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, coalesce("body", ''))) STORED,
	CONSTRAINT "forum_posts_status_check" CHECK ("forum_posts"."status" IN ('visible', 'hidden', 'spam'))
);
--> statement-breakpoint
CREATE TABLE "forum_reactions" (
	"target_type" varchar(8) NOT NULL,
	"target_id" text NOT NULL,
	"user_id" text NOT NULL,
	"reaction" varchar(16) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_reactions_pkey" PRIMARY KEY("target_type","target_id","user_id","reaction")
);
--> statement-breakpoint
CREATE TABLE "forum_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forum_sanction_policies" (
	"site_id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"window_days" integer DEFAULT 30 NOT NULL,
	"mute_threshold" integer DEFAULT 3 NOT NULL,
	"mute_hours" integer DEFAULT 24 NOT NULL,
	"suspend_threshold" integer DEFAULT 5 NOT NULL,
	"suspend_days" integer DEFAULT 7 NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_sanction_policies_bounds" CHECK ("forum_sanction_policies"."window_days" BETWEEN 1 AND 365 AND "forum_sanction_policies"."mute_threshold" BETWEEN 1 AND 100 AND "forum_sanction_policies"."suspend_threshold" > "forum_sanction_policies"."mute_threshold" AND "forum_sanction_policies"."suspend_threshold" <= 200 AND "forum_sanction_policies"."mute_hours" BETWEEN 1 AND 720 AND "forum_sanction_policies"."suspend_days" BETWEEN 1 AND 365)
);
--> statement-breakpoint
CREATE TABLE "forum_sanctions" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"organization_id" text,
	"user_id" text NOT NULL,
	"kind" varchar(12) NOT NULL,
	"automatic" boolean DEFAULT true NOT NULL,
	"trigger_count" integer DEFAULT 0 NOT NULL,
	"note" text,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_by" text,
	"revoked_at" timestamp with time zone,
	"revoked_by" text,
	"revoke_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_sanctions_kind_check" CHECK ("forum_sanctions"."kind" IN ('mute', 'suspension')),
	CONSTRAINT "forum_sanctions_period_check" CHECK ("forum_sanctions"."ends_at" > "forum_sanctions"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "forum_tags" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"slug" varchar(40) NOT NULL,
	"label" varchar(40) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forum_topic_follows" (
	"topic_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_topic_follows_pkey" PRIMARY KEY("topic_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "forum_topic_participants" (
	"topic_id" text NOT NULL,
	"user_id" text NOT NULL,
	"invited_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_topic_participants_pkey" PRIMARY KEY("topic_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "forum_topic_tags" (
	"topic_id" text NOT NULL,
	"tag_id" text NOT NULL,
	CONSTRAINT "forum_topic_tags_pkey" PRIMARY KEY("topic_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "forum_topics" (
	"id" text PRIMARY KEY NOT NULL,
	"forum_id" text NOT NULL,
	"category_id" text NOT NULL,
	"site_id" text NOT NULL,
	"organization_id" text,
	"author_id" text,
	"title" varchar(200) NOT NULL,
	"body" text NOT NULL,
	"body_html" text NOT NULL,
	"status" varchar(12) DEFAULT 'visible' NOT NULL,
	"is_private" boolean DEFAULT false NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"reply_count" integer DEFAULT 0 NOT NULL,
	"accepted_post_id" text,
	"last_post_at" timestamp with time zone DEFAULT now() NOT NULL,
	"moderated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"search_vector" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, coalesce("title", '') || ' ' || coalesce("body", ''))) STORED,
	CONSTRAINT "forum_topics_status_check" CHECK ("forum_topics"."status" IN ('visible', 'hidden', 'spam'))
);
--> statement-breakpoint
CREATE TABLE "forum_user_stats" (
	"site_id" text NOT NULL,
	"user_id" text NOT NULL,
	"reputation" integer DEFAULT 0 NOT NULL,
	"topics" integer DEFAULT 0 NOT NULL,
	"posts" integer DEFAULT 0 NOT NULL,
	"accepted_answers" integer DEFAULT 0 NOT NULL,
	"upvotes_received" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_user_stats_pkey" PRIMARY KEY("site_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "forum_votes" (
	"target_type" varchar(8) NOT NULL,
	"target_id" text NOT NULL,
	"user_id" text NOT NULL,
	"value" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_votes_pkey" PRIMARY KEY("target_type","target_id","user_id"),
	CONSTRAINT "forum_votes_value_check" CHECK ("forum_votes"."value" IN (-1, 1)),
	CONSTRAINT "forum_votes_target_check" CHECK ("forum_votes"."target_type" IN ('topic', 'post'))
);
--> statement-breakpoint
CREATE TABLE "forums" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"site_id" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"visibility" varchar(16) DEFAULT 'public' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "forums_visibility_check" CHECK ("forums"."visibility" IN ('public', 'members', 'org'))
);
--> statement-breakpoint
CREATE TABLE "attribute_definition_translations" (
	"definition_id" text NOT NULL,
	"locale" text NOT NULL,
	"label" varchar(120) NOT NULL,
	"description" text,
	CONSTRAINT "attribute_definition_translations_pkey" PRIMARY KEY("definition_id","locale")
);
--> statement-breakpoint
CREATE TABLE "attribute_definitions" (
	"id" text PRIMARY KEY NOT NULL,
	"module" varchar(40) NOT NULL,
	"owner_type" varchar(40) NOT NULL,
	"owner_id" text NOT NULL,
	"key" varchar(64) NOT NULL,
	"kind" varchar(16) NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"filterable" boolean DEFAULT true NOT NULL,
	"unit" varchar(24),
	"min_value" double precision,
	"max_value" double precision,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attribute_definitions_kind_check" CHECK ("attribute_definitions"."kind" IN ('text', 'number', 'integer', 'boolean', 'select', 'multiselect', 'date')),
	CONSTRAINT "attribute_definitions_key_check" CHECK ("attribute_definitions"."key" ~ '^[a-z][a-z0-9_]{0,63}$')
);
--> statement-breakpoint
CREATE TABLE "attribute_option_translations" (
	"option_id" text NOT NULL,
	"locale" text NOT NULL,
	"label" varchar(120) NOT NULL,
	CONSTRAINT "attribute_option_translations_pkey" PRIMARY KEY("option_id","locale")
);
--> statement-breakpoint
CREATE TABLE "attribute_options" (
	"id" text PRIMARY KEY NOT NULL,
	"definition_id" text NOT NULL,
	"key" varchar(64) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "attribute_options_key_check" CHECK ("attribute_options"."key" ~ '^[a-z0-9][a-z0-9_]{0,63}$')
);
--> statement-breakpoint
CREATE TABLE "attribute_value_options" (
	"definition_id" text NOT NULL,
	"resource_type" varchar(40) NOT NULL,
	"resource_id" text NOT NULL,
	"option_id" text NOT NULL,
	CONSTRAINT "attribute_value_options_pkey" PRIMARY KEY("definition_id","resource_type","resource_id","option_id")
);
--> statement-breakpoint
CREATE TABLE "attribute_values" (
	"definition_id" text NOT NULL,
	"resource_type" varchar(40) NOT NULL,
	"resource_id" text NOT NULL,
	"text_value" text,
	"number_value" double precision,
	"boolean_value" boolean,
	"date_value" date,
	"option_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attribute_values_pkey" PRIMARY KEY("definition_id","resource_type","resource_id")
);
--> statement-breakpoint
CREATE TABLE "classified_ad_media" (
	"ad_id" text NOT NULL,
	"media_id" text NOT NULL,
	"alt_text" varchar(200) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "classified_ad_media_pkey" PRIMARY KEY("ad_id","media_id")
);
--> statement-breakpoint
CREATE TABLE "classified_ads" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"organization_id" text,
	"author_id" text,
	"category_id" text NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(120) NOT NULL,
	"body" text NOT NULL,
	"body_html" text NOT NULL,
	"kind" varchar(12) DEFAULT 'offer' NOT NULL,
	"condition" varchar(12) DEFAULT 'n_a' NOT NULL,
	"price_kind" varchar(16) DEFAULT 'fixed' NOT NULL,
	"price_minor" integer,
	"currency" varchar(3),
	"city" varchar(120) NOT NULL,
	"postal_code" varchar(20),
	"country" varchar(2),
	"cover_image_id" text,
	"lifecycle" varchar(16) DEFAULT 'draft' NOT NULL,
	"moderation_status" varchar(12) DEFAULT 'visible' NOT NULL,
	"expires_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"renewed_at" timestamp with time zone,
	"renew_count" integer DEFAULT 0 NOT NULL,
	"sold_at" timestamp with time zone,
	"moderated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"search_vector" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, coalesce("title", '') || ' ' || coalesce("body", '') || ' ' || coalesce("city", ''))) STORED,
	CONSTRAINT "classified_ads_kind_check" CHECK ("classified_ads"."kind" IN ('offer', 'wanted')),
	CONSTRAINT "classified_ads_condition_check" CHECK ("classified_ads"."condition" IN ('new', 'used', 'n_a')),
	CONSTRAINT "classified_ads_price_kind_check" CHECK ("classified_ads"."price_kind" IN ('fixed', 'free', 'on_request')),
	CONSTRAINT "classified_ads_lifecycle_check" CHECK ("classified_ads"."lifecycle" IN ('draft', 'pending', 'published', 'expired', 'sold', 'archived')),
	CONSTRAINT "classified_ads_moderation_check" CHECK ("classified_ads"."moderation_status" IN ('visible', 'hidden', 'spam')),
	CONSTRAINT "classified_ads_price_non_negative" CHECK ("classified_ads"."price_minor" IS NULL OR "classified_ads"."price_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "classified_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"parent_id" text,
	"slug" varchar(80) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classified_category_translations" (
	"category_id" text NOT NULL,
	"locale" text NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" text,
	CONSTRAINT "classified_category_translations_pkey" PRIMARY KEY("category_id","locale")
);
--> statement-breakpoint
CREATE TABLE "classified_favorites" (
	"ad_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classified_favorites_pkey" PRIMARY KEY("ad_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "classified_inquiries" (
	"id" text PRIMARY KEY NOT NULL,
	"ad_id" text NOT NULL,
	"conversation_id" text NOT NULL,
	"buyer_id" text NOT NULL,
	"seller_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classified_saved_search_filters" (
	"search_id" text NOT NULL,
	"definition_key" varchar(64) NOT NULL,
	"text_value" text,
	"number_min" integer,
	"number_max" integer,
	"boolean_value" boolean,
	"option_key" varchar(64),
	CONSTRAINT "classified_saved_search_filters_pkey" PRIMARY KEY("search_id","definition_key")
);
--> statement-breakpoint
CREATE TABLE "classified_saved_searches" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"site_id" text NOT NULL,
	"name" varchar(120),
	"query" varchar(200),
	"category_id" text,
	"kind" varchar(12),
	"condition" varchar(12),
	"price_min_minor" integer,
	"price_max_minor" integer,
	"currency" varchar(3),
	"city" varchar(120),
	"postal_code" varchar(20),
	"notify" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classified_site_settings" (
	"site_id" text PRIMARY KEY NOT NULL,
	"visibility" varchar(16) DEFAULT 'public' NOT NULL,
	"pre_moderation" boolean DEFAULT true NOT NULL,
	"duration_days" integer DEFAULT 30 NOT NULL,
	"default_currency" varchar(3) DEFAULT 'EUR' NOT NULL,
	"max_images" integer DEFAULT 8 NOT NULL,
	"max_renewals" integer DEFAULT 3 NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classified_site_settings_visibility" CHECK ("classified_site_settings"."visibility" IN ('public', 'members', 'org')),
	CONSTRAINT "classified_site_settings_bounds" CHECK ("classified_site_settings"."duration_days" BETWEEN 7 AND 90 AND "classified_site_settings"."max_images" BETWEEN 1 AND 8 AND "classified_site_settings"."max_renewals" BETWEEN 0 AND 20)
);
--> statement-breakpoint
CREATE TABLE "accounting_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"code" text NOT NULL,
	"label" text NOT NULL,
	"kind" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounting_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"role_codes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"journals" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"lettering_enabled" boolean DEFAULT true NOT NULL,
	"chart_preset" text DEFAULT 'pcg_company' NOT NULL,
	"vat_regime" text DEFAULT 'normal' NOT NULL,
	"vat_declaration_period" text DEFAULT 'monthly' NOT NULL,
	"auto_post_entries" boolean DEFAULT true NOT NULL,
	"default_currency" text DEFAULT 'EUR' NOT NULL,
	"fiscal_year_start_month" integer DEFAULT 1 NOT NULL,
	"fiscal_year_start_day" integer DEFAULT 1 NOT NULL,
	"analytic_axes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"siren_override" text,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"label" text NOT NULL,
	"iban" text,
	"bic" text,
	"account_number" text,
	"bank_name" text,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"ledger_account" text DEFAULT '512000' NOT NULL,
	"journal_code" text DEFAULT 'BQ' NOT NULL,
	"journal_label" text DEFAULT 'Banque' NOT NULL,
	"opening_balance_minor" bigint,
	"opening_balance_date" date,
	"default_format" text,
	"csv_profile_id" text,
	"automation_mode" text,
	"status" text DEFAULT 'active' NOT NULL,
	"last_closing_balance_minor" bigint,
	"last_closing_date" date,
	"last_sequence" text,
	"continuity_status" text DEFAULT 'unknown' NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_csv_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"name" text NOT NULL,
	"profile" jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_feed_connections" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"provider" text DEFAULT 'gocardless' NOT NULL,
	"bank_account_id" text,
	"sealed_credentials" text NOT NULL,
	"credentials_hint" text,
	"institution_id" text,
	"requisition_id" text,
	"external_account_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp,
	"last_sync_at" timestamp,
	"last_synced_date" date,
	"last_error" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_imports" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"bank_account_id" text NOT NULL,
	"source" text DEFAULT 'upload' NOT NULL,
	"format" text NOT NULL,
	"status" text NOT NULL,
	"file_name" text,
	"storage_key" text,
	"sha256" text NOT NULL,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"statement_count" integer DEFAULT 0 NOT NULL,
	"line_count" integer DEFAULT 0 NOT NULL,
	"inserted_count" integer DEFAULT 0 NOT NULL,
	"duplicate_count" integer DEFAULT 0 NOT NULL,
	"merged_count" integer DEFAULT 0 NOT NULL,
	"auto_matched_count" integer DEFAULT 0 NOT NULL,
	"error" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_ledger_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"bank_account_id" text,
	"reconciliation_id" text,
	"transaction_id" text,
	"reversal_of_id" text,
	"kind" text NOT NULL,
	"date" date NOT NULL,
	"journal_code" text NOT NULL,
	"journal_label" text NOT NULL,
	"piece_ref" text NOT NULL,
	"label" text NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_ledger_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"entry_id" text NOT NULL,
	"position" integer NOT NULL,
	"account" text NOT NULL,
	"account_label" text NOT NULL,
	"aux_account" text,
	"aux_label" text,
	"label" text NOT NULL,
	"debit_minor" bigint DEFAULT 0 NOT NULL,
	"credit_minor" bigint DEFAULT 0 NOT NULL,
	"foreign_minor" bigint,
	"foreign_currency" text,
	"lettering" text,
	"lettering_date" date
);
--> statement-breakpoint
CREATE TABLE "bank_payout_items" (
	"id" text PRIMARY KEY NOT NULL,
	"payout_id" text NOT NULL,
	"external_id" text NOT NULL,
	"type" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"fee_minor" bigint DEFAULT 0 NOT NULL,
	"net_minor" bigint NOT NULL,
	"source_id" text,
	"payment_id" text
);
--> statement-breakpoint
CREATE TABLE "bank_payouts" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"provider" text DEFAULT 'stripe' NOT NULL,
	"external_id" text NOT NULL,
	"status" text NOT NULL,
	"arrival_date" date NOT NULL,
	"currency" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"gross_minor" bigint DEFAULT 0 NOT NULL,
	"refund_minor" bigint DEFAULT 0 NOT NULL,
	"fee_minor" bigint DEFAULT 0 NOT NULL,
	"adjustment_minor" bigint DEFAULT 0 NOT NULL,
	"reconciliation_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_reconciliation_allocations" (
	"id" text PRIMARY KEY NOT NULL,
	"reconciliation_id" text NOT NULL,
	"source" text NOT NULL,
	"target_id" text NOT NULL,
	"reference" text,
	"amount_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"effects" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_reconciliation_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"reconciliation_id" text NOT NULL,
	"transaction_id" text NOT NULL,
	"amount_minor" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_reconciliations" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"status" text NOT NULL,
	"mode" text DEFAULT 'manual' NOT NULL,
	"score" integer,
	"lettering_code" text,
	"date" date NOT NULL,
	"currency" text NOT NULL,
	"bank_total_minor" bigint NOT NULL,
	"allocated_minor" bigint NOT NULL,
	"adjustment_minor" bigint DEFAULT 0 NOT NULL,
	"approval_request_id" text,
	"plan" jsonb,
	"note" text,
	"rule_id" text,
	"created_by" text,
	"reversed_by" text,
	"reversed_at" timestamp,
	"reversal_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"name" text NOT NULL,
	"position" integer DEFAULT 100 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"conditions" jsonb NOT NULL,
	"actions" jsonb NOT NULL,
	"hit_count" integer DEFAULT 0 NOT NULL,
	"last_hit_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_statements" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"bank_account_id" text NOT NULL,
	"import_id" text NOT NULL,
	"kind" text DEFAULT 'statement' NOT NULL,
	"external_id" text,
	"sequence" text,
	"from_date" date,
	"to_date" date,
	"opening_balance_minor" bigint,
	"closing_balance_minor" bigint,
	"currency" text NOT NULL,
	"line_count" integer DEFAULT 0 NOT NULL,
	"continuity_status" text DEFAULT 'unknown' NOT NULL,
	"continuity_delta_minor" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"bank_account_id" text NOT NULL,
	"statement_id" text,
	"fingerprint" text NOT NULL,
	"booking_date" date NOT NULL,
	"value_date" date,
	"amount_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"original_amount_minor" bigint,
	"original_currency" text,
	"base_amount_minor" bigint,
	"base_rate" text,
	"label" text NOT NULL,
	"counterparty_name" text,
	"counterparty_iban" text,
	"end_to_end_id" text,
	"bank_reference" text,
	"references" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"bank_code" text,
	"return_reason" text,
	"provisional" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'unmatched' NOT NULL,
	"matched_minor" bigint DEFAULT 0 NOT NULL,
	"suggestion" jsonb,
	"rule_id" text,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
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
CREATE TABLE "org_governance" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"kind" text DEFAULT 'organization' NOT NULL,
	"owner_user_id" text,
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
CREATE TABLE "org_staff_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"member_id" text NOT NULL,
	"user_id" text NOT NULL,
	"employee_number" text,
	"job_title" text NOT NULL,
	"department" text,
	"manager_staff_id" text,
	"employment_type" text DEFAULT 'cdi' NOT NULL,
	"contract_reference" text,
	"hourly_cost_minor" integer,
	"billable_rate_minor" integer,
	"weekly_capacity_minutes" integer DEFAULT 2100 NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"work_schedule" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"visibility" text DEFAULT 'org_only' NOT NULL,
	"bio" text,
	"phone" text,
	"status" text DEFAULT 'active' NOT NULL,
	"hired_at" timestamp,
	"left_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "org_team_members" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"team_id" text NOT NULL,
	"member_id" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "org_teams" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"color" text DEFAULT '#2563eb' NOT NULL,
	"parent_team_id" text,
	"lead_member_id" text,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "org_legal_profiles" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"legal_name" text NOT NULL,
	"trade_name" text,
	"legal_form" text,
	"share_capital_minor" bigint,
	"share_capital_text" text,
	"siren" text,
	"siret" text,
	"vat_number" text,
	"vat_regime" text DEFAULT 'normal' NOT NULL,
	"vat_on_debits" boolean DEFAULT false NOT NULL,
	"default_operation_nature" text DEFAULT 'services' NOT NULL,
	"rcs_number" text,
	"rcs_city" text,
	"rm_number" text,
	"ape_code" text,
	"country" text DEFAULT 'FR' NOT NULL,
	"headquarters_address" text,
	"headquarters_postcode" text,
	"headquarters_city" text,
	"email" text,
	"phone" text,
	"website" text,
	"publication_director" text,
	"host_name" text,
	"host_address" text,
	"host_phone" text,
	"host_website" text,
	"mediator_name" text,
	"mediator_address" text,
	"mediator_website" text,
	"mediator_email" text,
	"rep_identifiers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"dpo_name" text,
	"dpo_email" text,
	"dpo_address" text,
	"bank_iban" text,
	"bank_bic" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contract_withdrawals" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"user_id" text,
	"target_type" text NOT NULL,
	"order_id" text,
	"subscription_id" text,
	"reference_number" text NOT NULL,
	"status" text DEFAULT 'CONFIRMED' NOT NULL,
	"customer_email" text NOT NULL,
	"customer_name" text NOT NULL,
	"reason" text,
	"delivered_at" timestamp,
	"deadline_at" timestamp NOT NULL,
	"withdrawn_at" timestamp DEFAULT now() NOT NULL,
	"durable_receipt_sent_at" timestamp,
	"return_id" text,
	"refund_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "einvoice_directory_cache" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"siren" text NOT NULL,
	"siret" text,
	"entity_name" text NOT NULL,
	"routing_code" text NOT NULL,
	"pa_id" text NOT NULL,
	"pa_name" text NOT NULL,
	"is_public_entity" boolean DEFAULT false NOT NULL,
	"recommended_provider" text DEFAULT 'pdp_generic' NOT NULL,
	"accepted_formats" jsonb DEFAULT '["facturx","ubl","cii"]'::jsonb NOT NULL,
	"checked_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "einvoice_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"enabled" boolean DEFAULT false NOT NULL,
	"default_provider" text DEFAULT 'sandbox' NOT NULL,
	"provider_preset" text DEFAULT 'custom' NOT NULL,
	"environment" text DEFAULT 'sandbox' NOT NULL,
	"preferred_format" text DEFAULT 'facturx' NOT NULL,
	"facturx_profile" text DEFAULT 'en16931' NOT NULL,
	"emission_mode" text DEFAULT 'draft_batch' NOT NULL,
	"ereporting_enabled" boolean DEFAULT true NOT NULL,
	"ereporting_frequency" text DEFAULT 'monthly' NOT NULL,
	"archive_retention_years" integer DEFAULT 10 NOT NULL,
	"pa_base_url" text,
	"pa_auth_type" text DEFAULT 'bearer' NOT NULL,
	"pa_client_id" text,
	"pa_client_secret_encrypted" text,
	"pa_api_key_encrypted" text,
	"pa_webhook_secret_encrypted" text,
	"chorus_tech_user" text,
	"chorus_tech_password_encrypted" text,
	"chorus_service_code" text,
	"peppol_participant_id" text,
	"ppf_routing_code" text,
	"ppf_directory_url" text,
	"vat_exemption_overrides" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "einvoice_status_events" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"transmission_id" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"afnor_code" text,
	"reason_code" text,
	"reason_message" text,
	"actor_type" text DEFAULT 'system' NOT NULL,
	"actor_id" text,
	"external_event_id" text,
	"occurred_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "einvoice_transmissions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"direction" text DEFAULT 'outbound' NOT NULL,
	"source_module" text DEFAULT 'sales' NOT NULL,
	"source_document_id" text,
	"document_number" text NOT NULL,
	"document_type" text DEFAULT '380' NOT NULL,
	"provider" text DEFAULT 'sandbox' NOT NULL,
	"format" text DEFAULT 'facturx' NOT NULL,
	"profile" text DEFAULT 'en16931' NOT NULL,
	"lifecycle_status" text DEFAULT 'DRAFT' NOT NULL,
	"external_id" text,
	"counterparty_name" text NOT NULL,
	"counterparty_siren" text,
	"counterparty_siret" text,
	"counterparty_pa_id" text,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"net_minor" bigint DEFAULT 0 NOT NULL,
	"tax_minor" bigint DEFAULT 0 NOT NULL,
	"gross_minor" bigint DEFAULT 0 NOT NULL,
	"issue_date" date NOT NULL,
	"due_date" date,
	"payload_sha256" text,
	"archive_storage_key" text,
	"archive_sealed_at" timestamp,
	"error_code" text,
	"error_message" text,
	"batch_id" text,
	"validated_by" text,
	"validated_at" timestamp,
	"transmitted_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ereporting_batches" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"flow_type" text NOT NULL,
	"frequency" text DEFAULT 'monthly' NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"provider" text DEFAULT 'sandbox' NOT NULL,
	"transaction_count" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"net_minor" bigint DEFAULT 0 NOT NULL,
	"tax_minor" bigint DEFAULT 0 NOT NULL,
	"gross_minor" bigint DEFAULT 0 NOT NULL,
	"vat_breakdown" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"payload_sha256" text,
	"archive_storage_key" text,
	"external_id" text,
	"error_message" text,
	"validated_by" text,
	"submitted_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounting_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"fiscal_year_id" text NOT NULL,
	"period_id" text,
	"journal_code" text NOT NULL,
	"journal_label" text NOT NULL,
	"entry_number" text NOT NULL,
	"entry_date" date NOT NULL,
	"piece_ref" text NOT NULL,
	"piece_date" date NOT NULL,
	"label" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"validation_date" date,
	"validated_by" text,
	"source_module" text DEFAULT 'manual' NOT NULL,
	"source_id" text,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"reversed_entry_id" text,
	"prev_hash" text,
	"entry_hash" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounting_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"entry_id" text NOT NULL,
	"line_order" integer DEFAULT 0 NOT NULL,
	"account_code" text NOT NULL,
	"account_label" text NOT NULL,
	"aux_account" text,
	"aux_label" text,
	"label" text NOT NULL,
	"debit_minor" bigint DEFAULT 0 NOT NULL,
	"credit_minor" bigint DEFAULT 0 NOT NULL,
	"currency_amount_minor" bigint,
	"currency_code" text,
	"lettering_code" text,
	"lettering_date" date,
	"analytic_axis" text,
	"due_date" date,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounting_od_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"journal_code" text DEFAULT 'OD' NOT NULL,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounting_periods" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"fiscal_year_id" text NOT NULL,
	"year" integer NOT NULL,
	"month" integer NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"locked_at" timestamp,
	"locked_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fec_exports" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"fiscal_year_id" text NOT NULL,
	"filename" text NOT NULL,
	"format" text DEFAULT 'pipe' NOT NULL,
	"encoding" text DEFAULT 'utf-8' NOT NULL,
	"entry_count" integer DEFAULT 0 NOT NULL,
	"line_count" integer DEFAULT 0 NOT NULL,
	"total_debit_minor" bigint DEFAULT 0 NOT NULL,
	"total_credit_minor" bigint DEFAULT 0 NOT NULL,
	"sha256" text NOT NULL,
	"validation_status" text DEFAULT 'VALID' NOT NULL,
	"validation_report" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"generated_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fiscal_years" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"code" text NOT NULL,
	"label" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"closed_at" timestamp,
	"closed_by" text,
	"closing_entry_id" text,
	"opening_entry_id" text,
	"fec_sha256" text,
	"fec_generated_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vat_declarations" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"fiscal_year_id" text NOT NULL,
	"regime" text NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"taxable_base_minor" bigint DEFAULT 0 NOT NULL,
	"exempt_base_minor" bigint DEFAULT 0 NOT NULL,
	"vat_collected_minor" bigint DEFAULT 0 NOT NULL,
	"vat_deductible_goods_minor" bigint DEFAULT 0 NOT NULL,
	"vat_deductible_assets_minor" bigint DEFAULT 0 NOT NULL,
	"vat_net_due_minor" bigint DEFAULT 0 NOT NULL,
	"vat_credit_minor" bigint DEFAULT 0 NOT NULL,
	"breakdown" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"entry_id" text,
	"validated_at" timestamp,
	"validated_by" text,
	"filed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviter_id_user_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_role" ADD CONSTRAINT "organization_role_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passkey" ADD CONSTRAINT "passkey_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_active_organization_id_organization_id_fk" FOREIGN KEY ("active_organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "two_factor" ADD CONSTRAINT "two_factor_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_info" ADD CONSTRAINT "contact_info_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_info" ADD CONSTRAINT "contact_info_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_links" ADD CONSTRAINT "social_links_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_links" ADD CONSTRAINT "social_links_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "theme_settings" ADD CONSTRAINT "theme_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "theme_settings" ADD CONSTRAINT "theme_settings_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "navigation_items" ADD CONSTRAINT "navigation_items_menu_id_navigation_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."navigation_menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "navigation_items" ADD CONSTRAINT "navigation_items_parent_id_navigation_items_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."navigation_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "navigation_menus" ADD CONSTRAINT "navigation_menus_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "navigation_menus" ADD CONSTRAINT "navigation_menus_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_locks" ADD CONSTRAINT "page_locks_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_locks" ADD CONSTRAINT "page_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_sections" ADD CONSTRAINT "page_sections_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_sections" ADD CONSTRAINT "page_sections_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_versions" ADD CONSTRAINT "page_versions_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_versions" ADD CONSTRAINT "page_versions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_file_alts" ADD CONSTRAINT "media_file_alts_file_id_media_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media_files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_files" ADD CONSTRAINT "media_files_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_files" ADD CONSTRAINT "media_files_folder_id_media_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."media_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_folders" ADD CONSTRAINT "media_folders_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_settings" ADD CONSTRAINT "consent_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_settings" ADD CONSTRAINT "consent_settings_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_categories" ADD CONSTRAINT "blog_categories_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_categories" ADD CONSTRAINT "blog_categories_parent_id_blog_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."blog_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_category_translations" ADD CONSTRAINT "blog_category_translations_category_id_blog_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."blog_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_category_translations" ADD CONSTRAINT "blog_category_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_comments" ADD CONSTRAINT "blog_comments_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_comments" ADD CONSTRAINT "blog_comments_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_comments" ADD CONSTRAINT "blog_comments_parent_id_blog_comments_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."blog_comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_categories" ADD CONSTRAINT "blog_post_categories_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_categories" ADD CONSTRAINT "blog_post_categories_category_id_blog_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."blog_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_favorites" ADD CONSTRAINT "blog_post_favorites_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_favorites" ADD CONSTRAINT "blog_post_favorites_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_galleries" ADD CONSTRAINT "blog_post_galleries_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_gallery_media" ADD CONSTRAINT "blog_post_gallery_media_gallery_id_blog_post_galleries_id_fk" FOREIGN KEY ("gallery_id") REFERENCES "public"."blog_post_galleries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_gallery_media" ADD CONSTRAINT "blog_post_gallery_media_media_id_media_files_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_links" ADD CONSTRAINT "blog_post_links_source_post_id_blog_posts_id_fk" FOREIGN KEY ("source_post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_links" ADD CONSTRAINT "blog_post_links_target_post_id_blog_posts_id_fk" FOREIGN KEY ("target_post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_locks" ADD CONSTRAINT "blog_post_locks_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_locks" ADD CONSTRAINT "blog_post_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_reactions" ADD CONSTRAINT "blog_post_reactions_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_reactions" ADD CONSTRAINT "blog_post_reactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_review_helpful" ADD CONSTRAINT "blog_post_review_helpful_review_id_blog_post_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."blog_post_reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_review_helpful" ADD CONSTRAINT "blog_post_review_helpful_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_reviews" ADD CONSTRAINT "blog_post_reviews_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_reviews" ADD CONSTRAINT "blog_post_reviews_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_revisions" ADD CONSTRAINT "blog_post_revisions_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_revisions" ADD CONSTRAINT "blog_post_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_seo" ADD CONSTRAINT "blog_post_seo_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_tags" ADD CONSTRAINT "blog_post_tags_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_tags" ADD CONSTRAINT "blog_post_tags_tag_id_blog_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."blog_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_translations" ADD CONSTRAINT "blog_post_translations_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_translations" ADD CONSTRAINT "blog_post_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_translations" ADD CONSTRAINT "blog_post_translations_og_image_id_media_files_id_fk" FOREIGN KEY ("og_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_post_view_stats" ADD CONSTRAINT "blog_post_view_stats_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_featured_image_id_media_files_id_fk" FOREIGN KEY ("featured_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_locked_by_user_id_fk" FOREIGN KEY ("locked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_subscribers" ADD CONSTRAINT "blog_subscribers_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_tag_translations" ADD CONSTRAINT "blog_tag_translations_tag_id_blog_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."blog_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_tag_translations" ADD CONSTRAINT "blog_tag_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_tags" ADD CONSTRAINT "blog_tags_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_attribute_definitions" ADD CONSTRAINT "service_attribute_definitions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_attribute_values" ADD CONSTRAINT "service_attribute_values_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_attribute_values" ADD CONSTRAINT "service_attribute_values_definition_id_service_attribute_definitions_id_fk" FOREIGN KEY ("definition_id") REFERENCES "public"."service_attribute_definitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_availability" ADD CONSTRAINT "service_availability_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_categories" ADD CONSTRAINT "service_categories_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_categories" ADD CONSTRAINT "service_categories_parent_id_service_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."service_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_category_links" ADD CONSTRAINT "service_category_links_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_category_links" ADD CONSTRAINT "service_category_links_category_id_service_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."service_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_category_translations" ADD CONSTRAINT "service_category_translations_category_id_service_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."service_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_category_translations" ADD CONSTRAINT "service_category_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_comments" ADD CONSTRAINT "service_comments_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_comments" ADD CONSTRAINT "service_comments_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_comments" ADD CONSTRAINT "service_comments_parent_id_service_comments_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."service_comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_favorites" ADD CONSTRAINT "service_favorites_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_favorites" ADD CONSTRAINT "service_favorites_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_locks" ADD CONSTRAINT "service_locks_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_locks" ADD CONSTRAINT "service_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_media" ADD CONSTRAINT "service_media_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_media" ADD CONSTRAINT "service_media_media_id_media_files_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_reactions" ADD CONSTRAINT "service_reactions_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_reactions" ADD CONSTRAINT "service_reactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_reviews" ADD CONSTRAINT "service_reviews_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_reviews" ADD CONSTRAINT "service_reviews_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_revisions" ADD CONSTRAINT "service_revisions_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_revisions" ADD CONSTRAINT "service_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_seo" ADD CONSTRAINT "service_seo_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_tag_links" ADD CONSTRAINT "service_tag_links_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_tag_links" ADD CONSTRAINT "service_tag_links_tag_id_service_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."service_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_tag_translations" ADD CONSTRAINT "service_tag_translations_tag_id_service_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."service_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_tag_translations" ADD CONSTRAINT "service_tag_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_tags" ADD CONSTRAINT "service_tags_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_translations" ADD CONSTRAINT "service_translations_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_translations" ADD CONSTRAINT "service_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_translations" ADD CONSTRAINT "service_translations_og_image_id_media_files_id_fk" FOREIGN KEY ("og_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_view_stats" ADD CONSTRAINT "service_view_stats_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_provider_id_user_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_cover_image_id_media_files_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_locked_by_user_id_fk" FOREIGN KEY ("locked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_review_helpful" ADD CONSTRAINT "service_review_helpful_review_id_service_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."service_reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_review_helpful" ADD CONSTRAINT "service_review_helpful_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_settings" ADD CONSTRAINT "payment_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_rate_settings" ADD CONSTRAINT "exchange_rate_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_entries" ADD CONSTRAINT "content_entries_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_entries" ADD CONSTRAINT "content_entries_type_id_content_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."content_types"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_entries" ADD CONSTRAINT "content_entries_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_entry_revisions" ADD CONSTRAINT "content_entry_revisions_entry_id_content_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."content_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_entry_revisions" ADD CONSTRAINT "content_entry_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_entry_translations" ADD CONSTRAINT "content_entry_translations_entry_id_content_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."content_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_types" ADD CONSTRAINT "content_types_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sites" ADD CONSTRAINT "sites_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_access" ADD CONSTRAINT "site_access_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_access" ADD CONSTRAINT "site_access_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_access" ADD CONSTRAINT "site_access_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_access" ADD CONSTRAINT "site_access_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_idempotency_keys" ADD CONSTRAINT "api_idempotency_keys_token_id_api_tokens_id_fk" FOREIGN KEY ("token_id") REFERENCES "public"."api_tokens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_rate_windows" ADD CONSTRAINT "api_rate_windows_token_id_api_tokens_id_fk" FOREIGN KEY ("token_id") REFERENCES "public"."api_tokens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_tokens" ADD CONSTRAINT "api_tokens_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_tokens" ADD CONSTRAINT "api_tokens_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_webhook_id_webhooks_id_fk" FOREIGN KEY ("webhook_id") REFERENCES "public"."webhooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhooks" ADD CONSTRAINT "webhooks_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhooks" ADD CONSTRAINT "webhooks_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_resolved_by_user_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "form_submissions" ADD CONSTRAINT "form_submissions_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forms" ADD CONSTRAINT "forms_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plugin_states" ADD CONSTRAINT "plugin_states_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_documents" ADD CONSTRAINT "search_documents_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_saved_views" ADD CONSTRAINT "admin_saved_views_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_saved_views" ADD CONSTRAINT "admin_saved_views_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_sequences" ADD CONSTRAINT "document_sequences_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_categories" ADD CONSTRAINT "event_categories_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_categories" ADD CONSTRAINT "event_categories_parent_id_event_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."event_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_category_links" ADD CONSTRAINT "event_category_links_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_category_links" ADD CONSTRAINT "event_category_links_category_id_event_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."event_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_category_translations" ADD CONSTRAINT "event_category_translations_category_id_event_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."event_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_category_translations" ADD CONSTRAINT "event_category_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_locks" ADD CONSTRAINT "event_locks_resource_id_events_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_locks" ADD CONSTRAINT "event_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_revisions" ADD CONSTRAINT "event_revisions_resource_id_events_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_revisions" ADD CONSTRAINT "event_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_translations" ADD CONSTRAINT "event_translations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_translations" ADD CONSTRAINT "event_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_cover_image_id_media_files_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_parent_id_product_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."product_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_category_links" ADD CONSTRAINT "product_category_links_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_category_links" ADD CONSTRAINT "product_category_links_category_id_product_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_category_translations" ADD CONSTRAINT "product_category_translations_category_id_product_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_category_translations" ADD CONSTRAINT "product_category_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_locks" ADD CONSTRAINT "product_locks_resource_id_products_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_locks" ADD CONSTRAINT "product_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_option_translations" ADD CONSTRAINT "product_option_translations_option_id_product_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."product_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_option_value_translations" ADD CONSTRAINT "product_option_value_translations_value_id_product_option_values_id_fk" FOREIGN KEY ("value_id") REFERENCES "public"."product_option_values"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_option_values" ADD CONSTRAINT "product_option_values_option_id_product_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."product_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_options" ADD CONSTRAINT "product_options_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_revisions" ADD CONSTRAINT "product_revisions_resource_id_products_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_revisions" ADD CONSTRAINT "product_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_translations" ADD CONSTRAINT "product_translations_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_translations" ADD CONSTRAINT "product_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant_option_values" ADD CONSTRAINT "product_variant_option_values_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant_option_values" ADD CONSTRAINT "product_variant_option_values_option_id_product_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."product_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant_option_values" ADD CONSTRAINT "product_variant_option_values_value_id_product_option_values_id_fk" FOREIGN KEY ("value_id") REFERENCES "public"."product_option_values"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_cover_image_id_media_files_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_rates" ADD CONSTRAINT "tax_rates_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_rate_locks" ADD CONSTRAINT "tax_rate_locks_resource_id_tax_rates_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."tax_rates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_rate_locks" ADD CONSTRAINT "tax_rate_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_rate_revisions" ADD CONSTRAINT "tax_rate_revisions_resource_id_tax_rates_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."tax_rates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_rate_revisions" ADD CONSTRAINT "tax_rate_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_categories" ADD CONSTRAINT "course_categories_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_categories" ADD CONSTRAINT "course_categories_parent_id_course_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."course_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_category_links" ADD CONSTRAINT "course_category_links_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_category_links" ADD CONSTRAINT "course_category_links_category_id_course_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."course_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_category_translations" ADD CONSTRAINT "course_category_translations_category_id_course_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."course_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_category_translations" ADD CONSTRAINT "course_category_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_lesson_translations" ADD CONSTRAINT "course_lesson_translations_lesson_id_course_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."course_lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_lessons" ADD CONSTRAINT "course_lessons_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_locks" ADD CONSTRAINT "course_locks_resource_id_courses_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_locks" ADD CONSTRAINT "course_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_revisions" ADD CONSTRAINT "course_revisions_resource_id_courses_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_revisions" ADD CONSTRAINT "course_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_translations" ADD CONSTRAINT "course_translations_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_translations" ADD CONSTRAINT "course_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_cover_image_id_media_files_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_courses" ADD CONSTRAINT "formation_courses_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_courses" ADD CONSTRAINT "formation_courses_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_categories" ADD CONSTRAINT "formation_categories_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_categories" ADD CONSTRAINT "formation_categories_parent_id_formation_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."formation_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_category_links" ADD CONSTRAINT "formation_category_links_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_category_links" ADD CONSTRAINT "formation_category_links_category_id_formation_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."formation_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_category_translations" ADD CONSTRAINT "formation_category_translations_category_id_formation_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."formation_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_category_translations" ADD CONSTRAINT "formation_category_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_locks" ADD CONSTRAINT "formation_locks_resource_id_formations_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."formations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_locks" ADD CONSTRAINT "formation_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_revisions" ADD CONSTRAINT "formation_revisions_resource_id_formations_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."formations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_revisions" ADD CONSTRAINT "formation_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_translations" ADD CONSTRAINT "formation_translations_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formation_translations" ADD CONSTRAINT "formation_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formations" ADD CONSTRAINT "formations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formations" ADD CONSTRAINT "formations_cover_image_id_media_files_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formations" ADD CONSTRAINT "formations_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_documents" ADD CONSTRAINT "sales_documents_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_documents" ADD CONSTRAINT "sales_documents_source_document_id_sales_documents_id_fk" FOREIGN KEY ("source_document_id") REFERENCES "public"."sales_documents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_documents" ADD CONSTRAINT "sales_documents_customer_user_id_user_id_fk" FOREIGN KEY ("customer_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_documents" ADD CONSTRAINT "sales_documents_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_document_lines" ADD CONSTRAINT "sales_document_lines_document_id_sales_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."sales_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_document_locks" ADD CONSTRAINT "sales_document_locks_resource_id_sales_documents_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."sales_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_document_locks" ADD CONSTRAINT "sales_document_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_document_revisions" ADD CONSTRAINT "sales_document_revisions_resource_id_sales_documents_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."sales_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_document_revisions" ADD CONSTRAINT "sales_document_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_fec_exports" ADD CONSTRAINT "sales_fec_exports_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_fec_exports" ADD CONSTRAINT "sales_fec_exports_generated_by_user_id_fk" FOREIGN KEY ("generated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_payments" ADD CONSTRAINT "sales_payments_document_id_sales_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."sales_documents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_payments" ADD CONSTRAINT "sales_payments_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_payments" ADD CONSTRAINT "sales_payments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_reminders" ADD CONSTRAINT "sales_reminders_document_id_sales_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."sales_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_reminders" ADD CONSTRAINT "sales_reminders_sent_by_user_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_seller_profiles" ADD CONSTRAINT "sales_seller_profiles_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_seller_profiles" ADD CONSTRAINT "sales_seller_profiles_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunities" ADD CONSTRAINT "crm_opportunities_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunities" ADD CONSTRAINT "crm_opportunities_company_id_crm_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."crm_companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunities" ADD CONSTRAINT "crm_opportunities_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunities" ADD CONSTRAINT "crm_opportunities_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunities" ADD CONSTRAINT "crm_opportunities_quote_id_sales_documents_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."sales_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunities" ADD CONSTRAINT "crm_opportunities_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_opportunity_id_crm_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."crm_opportunities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_company_id_crm_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."crm_companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_companies" ADD CONSTRAINT "crm_companies_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_companies" ADD CONSTRAINT "crm_companies_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_company_id_crm_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."crm_companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunity_locks" ADD CONSTRAINT "crm_opportunity_locks_resource_id_crm_opportunities_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."crm_opportunities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunity_locks" ADD CONSTRAINT "crm_opportunity_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunity_revisions" ADD CONSTRAINT "crm_opportunity_revisions_resource_id_crm_opportunities_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."crm_opportunities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_opportunity_revisions" ADD CONSTRAINT "crm_opportunity_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipments" ADD CONSTRAINT "logistics_shipments_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipments" ADD CONSTRAINT "logistics_shipments_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipments" ADD CONSTRAINT "logistics_shipments_sales_document_id_sales_documents_id_fk" FOREIGN KEY ("sales_document_id") REFERENCES "public"."sales_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipments" ADD CONSTRAINT "logistics_shipments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_inventory_count_lines" ADD CONSTRAINT "logistics_inventory_count_lines_count_id_logistics_inventory_counts_id_fk" FOREIGN KEY ("count_id") REFERENCES "public"."logistics_inventory_counts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_inventory_count_lines" ADD CONSTRAINT "logistics_inventory_count_lines_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_inventory_count_lines" ADD CONSTRAINT "logistics_inventory_count_lines_counted_by_user_id_fk" FOREIGN KEY ("counted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_inventory_counts" ADD CONSTRAINT "logistics_inventory_counts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_inventory_counts" ADD CONSTRAINT "logistics_inventory_counts_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_inventory_counts" ADD CONSTRAINT "logistics_inventory_counts_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_inventory_counts" ADD CONSTRAINT "logistics_inventory_counts_validated_by_user_id_fk" FOREIGN KEY ("validated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_items" ADD CONSTRAINT "logistics_items_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_items" ADD CONSTRAINT "logistics_items_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipment_lines" ADD CONSTRAINT "logistics_shipment_lines_shipment_id_logistics_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."logistics_shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipment_lines" ADD CONSTRAINT "logistics_shipment_lines_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipment_locks" ADD CONSTRAINT "logistics_shipment_locks_resource_id_logistics_shipments_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."logistics_shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipment_locks" ADD CONSTRAINT "logistics_shipment_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipment_revisions" ADD CONSTRAINT "logistics_shipment_revisions_resource_id_logistics_shipments_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."logistics_shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_shipment_revisions" ADD CONSTRAINT "logistics_shipment_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_movements" ADD CONSTRAINT "logistics_stock_movements_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_movements" ADD CONSTRAINT "logistics_stock_movements_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_movements" ADD CONSTRAINT "logistics_stock_movements_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_movements" ADD CONSTRAINT "logistics_stock_movements_shipment_id_logistics_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."logistics_shipments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_movements" ADD CONSTRAINT "logistics_stock_movements_inventory_count_id_logistics_inventory_counts_id_fk" FOREIGN KEY ("inventory_count_id") REFERENCES "public"."logistics_inventory_counts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_movements" ADD CONSTRAINT "logistics_stock_movements_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_reservations" ADD CONSTRAINT "logistics_stock_reservations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_reservations" ADD CONSTRAINT "logistics_stock_reservations_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_stock_reservations" ADD CONSTRAINT "logistics_stock_reservations_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logistics_warehouses" ADD CONSTRAINT "logistics_warehouses_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_lines" ADD CONSTRAINT "cart_lines_cart_id_carts_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_lines" ADD CONSTRAINT "cart_lines_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "carts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "carts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_sales_document_id_sales_documents_id_fk" FOREIGN KEY ("sales_document_id") REFERENCES "public"."sales_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_shipment_id_logistics_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."logistics_shipments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_return_lines" ADD CONSTRAINT "order_return_lines_return_id_order_returns_id_fk" FOREIGN KEY ("return_id") REFERENCES "public"."order_returns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_return_lines" ADD CONSTRAINT "order_return_lines_order_line_id_order_lines_id_fk" FOREIGN KEY ("order_line_id") REFERENCES "public"."order_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_refund_id_refunds_id_fk" FOREIGN KEY ("refund_id") REFERENCES "public"."refunds"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_received_by_user_id_fk" FOREIGN KEY ("received_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_inspected_by_user_id_fk" FOREIGN KEY ("inspected_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_bands" ADD CONSTRAINT "approval_bands_policy_id_approval_policies_id_fk" FOREIGN KEY ("policy_id") REFERENCES "public"."approval_policies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_policies" ADD CONSTRAINT "approval_policies_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_policy_id_approval_policies_id_fk" FOREIGN KEY ("policy_id") REFERENCES "public"."approval_policies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_steps" ADD CONSTRAINT "approval_steps_request_id_approval_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."approval_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_steps" ADD CONSTRAINT "approval_steps_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_orders" ADD CONSTRAINT "purchasing_orders_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_orders" ADD CONSTRAINT "purchasing_orders_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_orders" ADD CONSTRAINT "purchasing_orders_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_orders" ADD CONSTRAINT "purchasing_orders_approval_request_id_approval_requests_id_fk" FOREIGN KEY ("approval_request_id") REFERENCES "public"."approval_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_orders" ADD CONSTRAINT "purchasing_orders_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_order_lines" ADD CONSTRAINT "purchasing_order_lines_order_id_purchasing_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_order_lines" ADD CONSTRAINT "purchasing_order_lines_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_order_lines" ADD CONSTRAINT "purchasing_order_lines_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_order_locks" ADD CONSTRAINT "purchasing_order_locks_resource_id_purchasing_orders_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_order_locks" ADD CONSTRAINT "purchasing_order_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_order_revisions" ADD CONSTRAINT "purchasing_order_revisions_resource_id_purchasing_orders_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_order_revisions" ADD CONSTRAINT "purchasing_order_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_receipt_lines" ADD CONSTRAINT "purchasing_receipt_lines_receipt_id_purchasing_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."purchasing_receipts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_receipt_lines" ADD CONSTRAINT "purchasing_receipt_lines_order_line_id_purchasing_order_lines_id_fk" FOREIGN KEY ("order_line_id") REFERENCES "public"."purchasing_order_lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_receipt_lines" ADD CONSTRAINT "purchasing_receipt_lines_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_receipt_lines" ADD CONSTRAINT "purchasing_receipt_lines_movement_id_logistics_stock_movements_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."logistics_stock_movements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_receipts" ADD CONSTRAINT "purchasing_receipts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_receipts" ADD CONSTRAINT "purchasing_receipts_order_id_purchasing_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_receipts" ADD CONSTRAINT "purchasing_receipts_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_receipts" ADD CONSTRAINT "purchasing_receipts_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_suppliers" ADD CONSTRAINT "purchasing_suppliers_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_suppliers" ADD CONSTRAINT "purchasing_suppliers_crm_company_id_crm_companies_id_fk" FOREIGN KEY ("crm_company_id") REFERENCES "public"."crm_companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_suppliers" ADD CONSTRAINT "purchasing_suppliers_crm_contact_id_crm_contacts_id_fk" FOREIGN KEY ("crm_contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_einvoice_imports" ADD CONSTRAINT "purchasing_einvoice_imports_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_einvoice_imports" ADD CONSTRAINT "purchasing_einvoice_imports_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_einvoice_imports" ADD CONSTRAINT "purchasing_einvoice_imports_invoice_id_purchasing_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."purchasing_invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_einvoice_imports" ADD CONSTRAINT "purchasing_einvoice_imports_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_email_templates" ADD CONSTRAINT "purchasing_email_templates_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_lines" ADD CONSTRAINT "purchasing_invoice_lines_invoice_id_purchasing_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."purchasing_invoices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_lines" ADD CONSTRAINT "purchasing_invoice_lines_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_lines" ADD CONSTRAINT "purchasing_invoice_lines_order_line_id_purchasing_order_lines_id_fk" FOREIGN KEY ("order_line_id") REFERENCES "public"."purchasing_order_lines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_lines" ADD CONSTRAINT "purchasing_invoice_lines_receipt_line_id_purchasing_receipt_lines_id_fk" FOREIGN KEY ("receipt_line_id") REFERENCES "public"."purchasing_receipt_lines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_locks" ADD CONSTRAINT "purchasing_invoice_locks_resource_id_purchasing_invoices_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."purchasing_invoices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_locks" ADD CONSTRAINT "purchasing_invoice_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_revisions" ADD CONSTRAINT "purchasing_invoice_revisions_resource_id_purchasing_invoices_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."purchasing_invoices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoice_revisions" ADD CONSTRAINT "purchasing_invoice_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoices" ADD CONSTRAINT "purchasing_invoices_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoices" ADD CONSTRAINT "purchasing_invoices_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoices" ADD CONSTRAINT "purchasing_invoices_order_id_purchasing_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_invoices" ADD CONSTRAINT "purchasing_invoices_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_landed_cost_lines" ADD CONSTRAINT "purchasing_landed_cost_lines_landed_cost_id_purchasing_landed_costs_id_fk" FOREIGN KEY ("landed_cost_id") REFERENCES "public"."purchasing_landed_costs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_landed_cost_lines" ADD CONSTRAINT "purchasing_landed_cost_lines_order_line_id_purchasing_order_lines_id_fk" FOREIGN KEY ("order_line_id") REFERENCES "public"."purchasing_order_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_landed_costs" ADD CONSTRAINT "purchasing_landed_costs_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_landed_costs" ADD CONSTRAINT "purchasing_landed_costs_order_id_purchasing_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_landed_costs" ADD CONSTRAINT "purchasing_landed_costs_invoice_id_purchasing_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."purchasing_invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_landed_costs" ADD CONSTRAINT "purchasing_landed_costs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_payments" ADD CONSTRAINT "purchasing_payments_invoice_id_purchasing_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."purchasing_invoices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_payments" ADD CONSTRAINT "purchasing_payments_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_payments" ADD CONSTRAINT "purchasing_payments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_punchout_sessions" ADD CONSTRAINT "purchasing_punchout_sessions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_punchout_sessions" ADD CONSTRAINT "purchasing_punchout_sessions_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_punchout_sessions" ADD CONSTRAINT "purchasing_punchout_sessions_order_id_purchasing_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_punchout_sessions" ADD CONSTRAINT "purchasing_punchout_sessions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_quality_check_lines" ADD CONSTRAINT "purchasing_quality_check_lines_check_id_purchasing_quality_checks_id_fk" FOREIGN KEY ("check_id") REFERENCES "public"."purchasing_quality_checks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_quality_check_lines" ADD CONSTRAINT "purchasing_quality_check_lines_receipt_line_id_purchasing_receipt_lines_id_fk" FOREIGN KEY ("receipt_line_id") REFERENCES "public"."purchasing_receipt_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_quality_checks" ADD CONSTRAINT "purchasing_quality_checks_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_quality_checks" ADD CONSTRAINT "purchasing_quality_checks_receipt_id_purchasing_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."purchasing_receipts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_quality_checks" ADD CONSTRAINT "purchasing_quality_checks_checked_by_user_id_fk" FOREIGN KEY ("checked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_rules" ADD CONSTRAINT "purchasing_reorder_rules_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_rules" ADD CONSTRAINT "purchasing_reorder_rules_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_rules" ADD CONSTRAINT "purchasing_reorder_rules_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_rules" ADD CONSTRAINT "purchasing_reorder_rules_preferred_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("preferred_supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_suggestions" ADD CONSTRAINT "purchasing_reorder_suggestions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_suggestions" ADD CONSTRAINT "purchasing_reorder_suggestions_rule_id_purchasing_reorder_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."purchasing_reorder_rules"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_suggestions" ADD CONSTRAINT "purchasing_reorder_suggestions_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_suggestions" ADD CONSTRAINT "purchasing_reorder_suggestions_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_suggestions" ADD CONSTRAINT "purchasing_reorder_suggestions_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_reorder_suggestions" ADD CONSTRAINT "purchasing_reorder_suggestions_order_id_purchasing_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_return_lines" ADD CONSTRAINT "purchasing_return_lines_return_id_purchasing_returns_id_fk" FOREIGN KEY ("return_id") REFERENCES "public"."purchasing_returns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_return_lines" ADD CONSTRAINT "purchasing_return_lines_receipt_line_id_purchasing_receipt_lines_id_fk" FOREIGN KEY ("receipt_line_id") REFERENCES "public"."purchasing_receipt_lines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_return_lines" ADD CONSTRAINT "purchasing_return_lines_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_returns" ADD CONSTRAINT "purchasing_returns_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_returns" ADD CONSTRAINT "purchasing_returns_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_returns" ADD CONSTRAINT "purchasing_returns_warehouse_id_logistics_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."logistics_warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_returns" ADD CONSTRAINT "purchasing_returns_order_id_purchasing_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchasing_orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_returns" ADD CONSTRAINT "purchasing_returns_invoice_id_purchasing_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."purchasing_invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_returns" ADD CONSTRAINT "purchasing_returns_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_sepa_export_lines" ADD CONSTRAINT "purchasing_sepa_export_lines_export_id_purchasing_sepa_exports_id_fk" FOREIGN KEY ("export_id") REFERENCES "public"."purchasing_sepa_exports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_sepa_export_lines" ADD CONSTRAINT "purchasing_sepa_export_lines_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_sepa_export_lines" ADD CONSTRAINT "purchasing_sepa_export_lines_invoice_id_purchasing_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."purchasing_invoices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_sepa_exports" ADD CONSTRAINT "purchasing_sepa_exports_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_sepa_exports" ADD CONSTRAINT "purchasing_sepa_exports_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_settings" ADD CONSTRAINT "purchasing_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_settings" ADD CONSTRAINT "purchasing_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_supplier_contacts" ADD CONSTRAINT "purchasing_supplier_contacts_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_supplier_contacts" ADD CONSTRAINT "purchasing_supplier_contacts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_supplier_contacts" ADD CONSTRAINT "purchasing_supplier_contacts_crm_contact_id_crm_contacts_id_fk" FOREIGN KEY ("crm_contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_supplier_items" ADD CONSTRAINT "purchasing_supplier_items_supplier_id_purchasing_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."purchasing_suppliers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_supplier_items" ADD CONSTRAINT "purchasing_supplier_items_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchasing_supplier_items" ADD CONSTRAINT "purchasing_supplier_items_item_id_logistics_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."logistics_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_categories" ADD CONSTRAINT "subscription_categories_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_categories" ADD CONSTRAINT "subscription_categories_parent_id_subscription_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."subscription_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_category_links" ADD CONSTRAINT "subscription_category_links_plan_id_subscription_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_category_links" ADD CONSTRAINT "subscription_category_links_category_id_subscription_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."subscription_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_category_translations" ADD CONSTRAINT "subscription_category_translations_category_id_subscription_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."subscription_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_category_translations" ADD CONSTRAINT "subscription_category_translations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_plans" ADD CONSTRAINT "subscription_plans_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_plans" ADD CONSTRAINT "subscription_plans_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_prices" ADD CONSTRAINT "subscription_prices_plan_id_subscription_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_prices" ADD CONSTRAINT "subscription_prices_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_subscription_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_price_id_subscription_prices_id_fk" FOREIGN KEY ("price_id") REFERENCES "public"."subscription_prices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_customer_user_id_user_id_fk" FOREIGN KEY ("customer_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_resource_id_bookings_resources_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."bookings_resources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_customer_user_id_user_id_fk" FOREIGN KEY ("customer_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings_locks" ADD CONSTRAINT "bookings_locks_resource_id_bookings_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings_locks" ADD CONSTRAINT "bookings_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings_resources" ADD CONSTRAINT "bookings_resources_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings_revisions" ADD CONSTRAINT "bookings_revisions_resource_id_bookings_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings_revisions" ADD CONSTRAINT "bookings_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_blocks" ADD CONSTRAINT "messaging_blocks_blocker_id_user_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_blocks" ADD CONSTRAINT "messaging_blocks_blocked_id_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_conversation_states" ADD CONSTRAINT "messaging_conversation_states_conversation_id_messaging_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."messaging_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_conversation_states" ADD CONSTRAINT "messaging_conversation_states_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_conversations" ADD CONSTRAINT "messaging_conversations_user_lo_user_id_fk" FOREIGN KEY ("user_lo") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_conversations" ADD CONSTRAINT "messaging_conversations_user_hi_user_id_fk" FOREIGN KEY ("user_hi") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_messages" ADD CONSTRAINT "messaging_messages_conversation_id_messaging_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."messaging_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_messages" ADD CONSTRAINT "messaging_messages_sender_id_user_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_messages" ADD CONSTRAINT "messaging_messages_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_preferences" ADD CONSTRAINT "messaging_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "badge_awards" ADD CONSTRAINT "badge_awards_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_categories" ADD CONSTRAINT "forum_categories_forum_id_forums_id_fk" FOREIGN KEY ("forum_id") REFERENCES "public"."forums"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_locks" ADD CONSTRAINT "forum_locks_resource_id_forums_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."forums"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_locks" ADD CONSTRAINT "forum_locks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_poll_ballots" ADD CONSTRAINT "forum_poll_ballots_poll_id_forum_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."forum_polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_poll_ballots" ADD CONSTRAINT "forum_poll_ballots_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_poll_options" ADD CONSTRAINT "forum_poll_options_poll_id_forum_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."forum_polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_poll_votes" ADD CONSTRAINT "forum_poll_votes_poll_id_forum_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."forum_polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_poll_votes" ADD CONSTRAINT "forum_poll_votes_option_id_forum_poll_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."forum_poll_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_poll_votes" ADD CONSTRAINT "forum_poll_votes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_polls" ADD CONSTRAINT "forum_polls_topic_id_forum_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."forum_topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_posts" ADD CONSTRAINT "forum_posts_topic_id_forum_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."forum_topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_posts" ADD CONSTRAINT "forum_posts_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_posts" ADD CONSTRAINT "forum_posts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_posts" ADD CONSTRAINT "forum_posts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_reactions" ADD CONSTRAINT "forum_reactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_revisions" ADD CONSTRAINT "forum_revisions_resource_id_forums_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."forums"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_revisions" ADD CONSTRAINT "forum_revisions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_sanction_policies" ADD CONSTRAINT "forum_sanction_policies_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_sanction_policies" ADD CONSTRAINT "forum_sanction_policies_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_sanctions" ADD CONSTRAINT "forum_sanctions_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_sanctions" ADD CONSTRAINT "forum_sanctions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_sanctions" ADD CONSTRAINT "forum_sanctions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_sanctions" ADD CONSTRAINT "forum_sanctions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_sanctions" ADD CONSTRAINT "forum_sanctions_revoked_by_user_id_fk" FOREIGN KEY ("revoked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_tags" ADD CONSTRAINT "forum_tags_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topic_follows" ADD CONSTRAINT "forum_topic_follows_topic_id_forum_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."forum_topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topic_follows" ADD CONSTRAINT "forum_topic_follows_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topic_participants" ADD CONSTRAINT "forum_topic_participants_topic_id_forum_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."forum_topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topic_participants" ADD CONSTRAINT "forum_topic_participants_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topic_participants" ADD CONSTRAINT "forum_topic_participants_invited_by_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topic_tags" ADD CONSTRAINT "forum_topic_tags_topic_id_forum_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."forum_topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topic_tags" ADD CONSTRAINT "forum_topic_tags_tag_id_forum_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."forum_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topics" ADD CONSTRAINT "forum_topics_forum_id_forums_id_fk" FOREIGN KEY ("forum_id") REFERENCES "public"."forums"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topics" ADD CONSTRAINT "forum_topics_category_id_forum_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."forum_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topics" ADD CONSTRAINT "forum_topics_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topics" ADD CONSTRAINT "forum_topics_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_topics" ADD CONSTRAINT "forum_topics_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_user_stats" ADD CONSTRAINT "forum_user_stats_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_user_stats" ADD CONSTRAINT "forum_user_stats_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_votes" ADD CONSTRAINT "forum_votes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forums" ADD CONSTRAINT "forums_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forums" ADD CONSTRAINT "forums_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forums" ADD CONSTRAINT "forums_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attribute_definition_translations" ADD CONSTRAINT "attribute_definition_translations_definition_id_attribute_definitions_id_fk" FOREIGN KEY ("definition_id") REFERENCES "public"."attribute_definitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attribute_option_translations" ADD CONSTRAINT "attribute_option_translations_option_id_attribute_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."attribute_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attribute_options" ADD CONSTRAINT "attribute_options_definition_id_attribute_definitions_id_fk" FOREIGN KEY ("definition_id") REFERENCES "public"."attribute_definitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attribute_value_options" ADD CONSTRAINT "attribute_value_options_definition_id_attribute_definitions_id_fk" FOREIGN KEY ("definition_id") REFERENCES "public"."attribute_definitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attribute_value_options" ADD CONSTRAINT "attribute_value_options_option_id_attribute_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."attribute_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attribute_values" ADD CONSTRAINT "attribute_values_definition_id_attribute_definitions_id_fk" FOREIGN KEY ("definition_id") REFERENCES "public"."attribute_definitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attribute_values" ADD CONSTRAINT "attribute_values_option_id_attribute_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."attribute_options"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_ad_media" ADD CONSTRAINT "classified_ad_media_ad_id_classified_ads_id_fk" FOREIGN KEY ("ad_id") REFERENCES "public"."classified_ads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_ad_media" ADD CONSTRAINT "classified_ad_media_media_id_media_files_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_ads" ADD CONSTRAINT "classified_ads_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_ads" ADD CONSTRAINT "classified_ads_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_ads" ADD CONSTRAINT "classified_ads_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_ads" ADD CONSTRAINT "classified_ads_category_id_classified_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."classified_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_ads" ADD CONSTRAINT "classified_ads_cover_image_id_media_files_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_categories" ADD CONSTRAINT "classified_categories_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_categories" ADD CONSTRAINT "classified_categories_parent_id_classified_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."classified_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_category_translations" ADD CONSTRAINT "classified_category_translations_category_id_classified_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."classified_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_favorites" ADD CONSTRAINT "classified_favorites_ad_id_classified_ads_id_fk" FOREIGN KEY ("ad_id") REFERENCES "public"."classified_ads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_favorites" ADD CONSTRAINT "classified_favorites_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_inquiries" ADD CONSTRAINT "classified_inquiries_ad_id_classified_ads_id_fk" FOREIGN KEY ("ad_id") REFERENCES "public"."classified_ads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_inquiries" ADD CONSTRAINT "classified_inquiries_conversation_id_messaging_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."messaging_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_inquiries" ADD CONSTRAINT "classified_inquiries_buyer_id_user_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_inquiries" ADD CONSTRAINT "classified_inquiries_seller_id_user_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_saved_search_filters" ADD CONSTRAINT "classified_saved_search_filters_search_id_classified_saved_searches_id_fk" FOREIGN KEY ("search_id") REFERENCES "public"."classified_saved_searches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_saved_searches" ADD CONSTRAINT "classified_saved_searches_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_saved_searches" ADD CONSTRAINT "classified_saved_searches_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_saved_searches" ADD CONSTRAINT "classified_saved_searches_category_id_classified_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."classified_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_site_settings" ADD CONSTRAINT "classified_site_settings_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classified_site_settings" ADD CONSTRAINT "classified_site_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_accounts" ADD CONSTRAINT "accounting_accounts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_accounts" ADD CONSTRAINT "accounting_accounts_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_settings" ADD CONSTRAINT "accounting_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_settings" ADD CONSTRAINT "accounting_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_csv_profile_id_bank_csv_profiles_id_fk" FOREIGN KEY ("csv_profile_id") REFERENCES "public"."bank_csv_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_csv_profiles" ADD CONSTRAINT "bank_csv_profiles_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_csv_profiles" ADD CONSTRAINT "bank_csv_profiles_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_feed_connections" ADD CONSTRAINT "bank_feed_connections_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_feed_connections" ADD CONSTRAINT "bank_feed_connections_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_feed_connections" ADD CONSTRAINT "bank_feed_connections_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_imports" ADD CONSTRAINT "bank_imports_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_imports" ADD CONSTRAINT "bank_imports_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_imports" ADD CONSTRAINT "bank_imports_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_ledger_entries" ADD CONSTRAINT "bank_ledger_entries_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_ledger_entries" ADD CONSTRAINT "bank_ledger_entries_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_ledger_entries" ADD CONSTRAINT "bank_ledger_entries_reconciliation_id_bank_reconciliations_id_fk" FOREIGN KEY ("reconciliation_id") REFERENCES "public"."bank_reconciliations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_ledger_entries" ADD CONSTRAINT "bank_ledger_entries_transaction_id_bank_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."bank_transactions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_ledger_entries" ADD CONSTRAINT "bank_ledger_entries_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_ledger_lines" ADD CONSTRAINT "bank_ledger_lines_entry_id_bank_ledger_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."bank_ledger_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_payout_items" ADD CONSTRAINT "bank_payout_items_payout_id_bank_payouts_id_fk" FOREIGN KEY ("payout_id") REFERENCES "public"."bank_payouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_payouts" ADD CONSTRAINT "bank_payouts_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_payouts" ADD CONSTRAINT "bank_payouts_reconciliation_id_bank_reconciliations_id_fk" FOREIGN KEY ("reconciliation_id") REFERENCES "public"."bank_reconciliations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliation_allocations" ADD CONSTRAINT "bank_reconciliation_allocations_reconciliation_id_bank_reconciliations_id_fk" FOREIGN KEY ("reconciliation_id") REFERENCES "public"."bank_reconciliations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliation_lines" ADD CONSTRAINT "bank_reconciliation_lines_reconciliation_id_bank_reconciliations_id_fk" FOREIGN KEY ("reconciliation_id") REFERENCES "public"."bank_reconciliations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliation_lines" ADD CONSTRAINT "bank_reconciliation_lines_transaction_id_bank_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."bank_transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_approval_request_id_approval_requests_id_fk" FOREIGN KEY ("approval_request_id") REFERENCES "public"."approval_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_reversed_by_user_id_fk" FOREIGN KEY ("reversed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_rules" ADD CONSTRAINT "bank_rules_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_rules" ADD CONSTRAINT "bank_rules_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_settings" ADD CONSTRAINT "bank_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_settings" ADD CONSTRAINT "bank_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_import_id_bank_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."bank_imports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_statement_id_bank_statements_id_fk" FOREIGN KEY ("statement_id") REFERENCES "public"."bank_statements"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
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
ALTER TABLE "cookie_consents" ADD CONSTRAINT "cookie_consents_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "csp_reports" ADD CONSTRAINT "csp_reports_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ops_settings" ADD CONSTRAINT "ops_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ops_settings" ADD CONSTRAINT "ops_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_data_requests" ADD CONSTRAINT "personal_data_requests_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_governance" ADD CONSTRAINT "org_governance_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_governance" ADD CONSTRAINT "org_governance_owner_user_id_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_governance" ADD CONSTRAINT "org_governance_suspended_by_user_id_fk" FOREIGN KEY ("suspended_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_module_settings" ADD CONSTRAINT "org_module_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_module_settings" ADD CONSTRAINT "org_module_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_deployment_settings" ADD CONSTRAINT "platform_deployment_settings_default_solo_org_id_organization_id_fk" FOREIGN KEY ("default_solo_org_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_deployment_settings" ADD CONSTRAINT "platform_deployment_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_staff_profiles" ADD CONSTRAINT "org_staff_profiles_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_staff_profiles" ADD CONSTRAINT "org_staff_profiles_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_staff_profiles" ADD CONSTRAINT "org_staff_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_staff_profiles" ADD CONSTRAINT "org_staff_profiles_manager_staff_id_org_staff_profiles_id_fk" FOREIGN KEY ("manager_staff_id") REFERENCES "public"."org_staff_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_team_members" ADD CONSTRAINT "org_team_members_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_team_members" ADD CONSTRAINT "org_team_members_team_id_org_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."org_teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_team_members" ADD CONSTRAINT "org_team_members_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_teams" ADD CONSTRAINT "org_teams_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_teams" ADD CONSTRAINT "org_teams_parent_team_id_org_teams_id_fk" FOREIGN KEY ("parent_team_id") REFERENCES "public"."org_teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_teams" ADD CONSTRAINT "org_teams_lead_member_id_member_id_fk" FOREIGN KEY ("lead_member_id") REFERENCES "public"."member"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_legal_profiles" ADD CONSTRAINT "org_legal_profiles_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_withdrawals" ADD CONSTRAINT "contract_withdrawals_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_withdrawals" ADD CONSTRAINT "contract_withdrawals_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_directory_cache" ADD CONSTRAINT "einvoice_directory_cache_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_settings" ADD CONSTRAINT "einvoice_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_settings" ADD CONSTRAINT "einvoice_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_status_events" ADD CONSTRAINT "einvoice_status_events_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_status_events" ADD CONSTRAINT "einvoice_status_events_transmission_id_einvoice_transmissions_id_fk" FOREIGN KEY ("transmission_id") REFERENCES "public"."einvoice_transmissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_status_events" ADD CONSTRAINT "einvoice_status_events_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_transmissions" ADD CONSTRAINT "einvoice_transmissions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_transmissions" ADD CONSTRAINT "einvoice_transmissions_validated_by_user_id_fk" FOREIGN KEY ("validated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "einvoice_transmissions" ADD CONSTRAINT "einvoice_transmissions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ereporting_batches" ADD CONSTRAINT "ereporting_batches_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ereporting_batches" ADD CONSTRAINT "ereporting_batches_validated_by_user_id_fk" FOREIGN KEY ("validated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ereporting_batches" ADD CONSTRAINT "ereporting_batches_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_entries" ADD CONSTRAINT "accounting_entries_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_entries" ADD CONSTRAINT "accounting_entries_fiscal_year_id_fiscal_years_id_fk" FOREIGN KEY ("fiscal_year_id") REFERENCES "public"."fiscal_years"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_entries" ADD CONSTRAINT "accounting_entries_period_id_accounting_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."accounting_periods"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_entries" ADD CONSTRAINT "accounting_entries_validated_by_user_id_fk" FOREIGN KEY ("validated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_entries" ADD CONSTRAINT "accounting_entries_reversed_entry_id_accounting_entries_id_fk" FOREIGN KEY ("reversed_entry_id") REFERENCES "public"."accounting_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_entries" ADD CONSTRAINT "accounting_entries_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_lines" ADD CONSTRAINT "accounting_lines_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_lines" ADD CONSTRAINT "accounting_lines_entry_id_accounting_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."accounting_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_od_templates" ADD CONSTRAINT "accounting_od_templates_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_fiscal_year_id_fiscal_years_id_fk" FOREIGN KEY ("fiscal_year_id") REFERENCES "public"."fiscal_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_locked_by_user_id_fk" FOREIGN KEY ("locked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fec_exports" ADD CONSTRAINT "fec_exports_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fec_exports" ADD CONSTRAINT "fec_exports_fiscal_year_id_fiscal_years_id_fk" FOREIGN KEY ("fiscal_year_id") REFERENCES "public"."fiscal_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fec_exports" ADD CONSTRAINT "fec_exports_generated_by_user_id_fk" FOREIGN KEY ("generated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_closed_by_user_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vat_declarations" ADD CONSTRAINT "vat_declarations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vat_declarations" ADD CONSTRAINT "vat_declarations_fiscal_year_id_fiscal_years_id_fk" FOREIGN KEY ("fiscal_year_id") REFERENCES "public"."fiscal_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vat_declarations" ADD CONSTRAINT "vat_declarations_entry_id_accounting_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."accounting_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vat_declarations" ADD CONSTRAINT "vat_declarations_validated_by_user_id_fk" FOREIGN KEY ("validated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "account_issuer_account_id_uidx" ON "account" USING btree ("issuer","account_id");--> statement-breakpoint
CREATE INDEX "invitation_organizationId_idx" ON "invitation" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "invitation_email_idx" ON "invitation" USING btree ("email");--> statement-breakpoint
CREATE INDEX "invitation_inviterId_idx" ON "invitation" USING btree ("inviter_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_org_email_uidx" ON "invitation" USING btree ("organization_id","email");--> statement-breakpoint
CREATE INDEX "member_organizationId_idx" ON "member" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "member_userId_idx" ON "member" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "member_org_user_uidx" ON "member" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_slug_uidx" ON "organization" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "organizationRole_organizationId_idx" ON "organization_role" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "organizationRole_role_idx" ON "organization_role" USING btree ("role");--> statement-breakpoint
CREATE INDEX "passkey_user_id_idx" ON "passkey" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "passkey_credential_id_idx" ON "passkey" USING btree ("credential_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "two_factor_secret_idx" ON "two_factor" USING btree ("secret");--> statement-breakpoint
CREATE INDEX "two_factor_user_id_idx" ON "two_factor" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "audit_log_userId_idx" ON "audit_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_log_action_idx" ON "audit_log" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_log_createdAt_idx" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_log_resource_idx" ON "audit_log" USING btree ("resource","resource_id");--> statement-breakpoint
CREATE INDEX "audit_log_org_created_idx" ON "audit_log" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "contact_info_org_idx" ON "contact_info" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "opening_hours_tenant_day_uidx" ON "opening_hours" USING btree (coalesce("organization_id", ''),coalesce("site_id", ''),"day_of_week");--> statement-breakpoint
CREATE INDEX "opening_hours_org_idx" ON "opening_hours" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "site_settings_tenant_locale_uidx" ON "site_settings" USING btree (coalesce("organization_id", ''),coalesce("site_id", ''),"locale");--> statement-breakpoint
CREATE INDEX "site_settings_org_idx" ON "site_settings" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "social_links_tenant_platform_uidx" ON "social_links" USING btree (coalesce("organization_id", ''),coalesce("site_id", ''),"platform");--> statement-breakpoint
CREATE INDEX "social_links_org_idx" ON "social_links" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "social_links_sortOrder_idx" ON "social_links" USING btree ("sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "theme_settings_tenant_name_uidx" ON "theme_settings" USING btree (coalesce("organization_id", ''),coalesce("site_id", ''),"name");--> statement-breakpoint
CREATE INDEX "theme_settings_org_idx" ON "theme_settings" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "theme_settings_isActive_idx" ON "theme_settings" USING btree ("is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "theme_one_active_uidx" ON "theme_settings" USING btree (coalesce("organization_id", ''),coalesce("site_id", ''),"is_active") WHERE "theme_settings"."is_active" = true;--> statement-breakpoint
CREATE INDEX "nav_items_menuId_idx" ON "navigation_items" USING btree ("menu_id");--> statement-breakpoint
CREATE INDEX "nav_items_parentId_idx" ON "navigation_items" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "nav_items_menu_locale_idx" ON "navigation_items" USING btree ("menu_id","locale","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "navigation_menus_tenant_name_uidx" ON "navigation_menus" USING btree (coalesce("organization_id", ''),coalesce("site_id", ''),"name");--> statement-breakpoint
CREATE INDEX "navigation_menus_org_idx" ON "navigation_menus" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "page_locks_user_idx" ON "page_locks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "page_sections_pageId_idx" ON "page_sections" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "page_sections_pageId_visible_sort_idx" ON "page_sections" USING btree ("page_id","is_visible","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "pages_tenant_locale_slug_uidx" ON "pages" USING btree (coalesce("organization_id", ''),coalesce("site_id", ''),"locale","slug");--> statement-breakpoint
CREATE INDEX "pages_org_idx" ON "pages" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "pages_site_idx" ON "pages" USING btree ("site_id");--> statement-breakpoint
CREATE INDEX "pages_locale_idx" ON "pages" USING btree ("locale");--> statement-breakpoint
CREATE INDEX "pages_locale_published_idx" ON "pages" USING btree ("locale","is_published","sort_order");--> statement-breakpoint
CREATE INDEX "pages_deletedAt_idx" ON "pages" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "pages_scheduledAt_idx" ON "pages" USING btree ("scheduled_at");--> statement-breakpoint
CREATE INDEX "pages_scheduledUnpublishAt_idx" ON "pages" USING btree ("scheduled_unpublish_at");--> statement-breakpoint
CREATE UNIQUE INDEX "page_versions_pageId_versionNumber_uidx" ON "page_versions" USING btree ("page_id","version_number");--> statement-breakpoint
CREATE INDEX "page_versions_pageId_idx" ON "page_versions" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "page_versions_createdAt_idx" ON "page_versions" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "media_file_alts_fileId_locale_uidx" ON "media_file_alts" USING btree ("file_id","locale");--> statement-breakpoint
CREATE INDEX "media_file_alts_fileId_idx" ON "media_file_alts" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "media_files_folderId_idx" ON "media_files" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "media_files_organizationId_idx" ON "media_files" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "media_files_url_uidx" ON "media_files" USING btree ("url");--> statement-breakpoint
CREATE INDEX "media_folders_parentId_idx" ON "media_folders" USING btree ("parent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "media_folders_org_parent_name_uidx" ON "media_folders" USING btree ("organization_id","parent_id","name");--> statement-breakpoint
CREATE INDEX "media_folders_organizationId_idx" ON "media_folders" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "consent_settings_tenant_locale_uidx" ON "consent_settings" USING btree (coalesce("organization_id", ''),coalesce("site_id", ''),"locale");--> statement-breakpoint
CREATE INDEX "consent_settings_org_idx" ON "consent_settings" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_categories_org_slug_uidx" ON "blog_categories" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "blog_categories_org_idx" ON "blog_categories" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "blog_categories_parent_idx" ON "blog_categories" USING btree ("parent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_category_translations_category_locale_uidx" ON "blog_category_translations" USING btree ("category_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_category_translations_org_locale_slug_uidx" ON "blog_category_translations" USING btree ("organization_id","locale","slug") WHERE "blog_category_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "blog_category_translations_global_locale_slug_uidx" ON "blog_category_translations" USING btree ("locale","slug") WHERE "blog_category_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "blog_category_translations_locale_slug_idx" ON "blog_category_translations" USING btree ("locale","slug");--> statement-breakpoint
CREATE INDEX "blog_comments_post_idx" ON "blog_comments" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "blog_comments_parent_idx" ON "blog_comments" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "blog_comments_status_idx" ON "blog_comments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "blog_comments_author_idx" ON "blog_comments" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "blog_comments_created_idx" ON "blog_comments" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "blog_post_galleries_post_idx" ON "blog_post_galleries" USING btree ("post_id");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_post_links_unique_idx" ON "blog_post_links" USING btree ("source_post_id","target_post_id","link_type");--> statement-breakpoint
CREATE INDEX "blog_post_links_source_idx" ON "blog_post_links" USING btree ("source_post_id");--> statement-breakpoint
CREATE INDEX "blog_post_links_target_idx" ON "blog_post_links" USING btree ("target_post_id");--> statement-breakpoint
CREATE INDEX "blog_post_locks_expires_idx" ON "blog_post_locks" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "blog_post_reviews_post_idx" ON "blog_post_reviews" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "blog_post_reviews_author_idx" ON "blog_post_reviews" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "blog_post_reviews_rating_idx" ON "blog_post_reviews" USING btree ("rating");--> statement-breakpoint
CREATE INDEX "blog_post_reviews_status_idx" ON "blog_post_reviews" USING btree ("status");--> statement-breakpoint
CREATE INDEX "blog_post_revisions_post_idx" ON "blog_post_revisions" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "blog_post_revisions_author_idx" ON "blog_post_revisions" USING btree ("author_id");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_post_seo_post_locale_uidx" ON "blog_post_seo" USING btree ("post_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_post_translations_post_locale_uidx" ON "blog_post_translations" USING btree ("post_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_post_translations_org_locale_slug_uidx" ON "blog_post_translations" USING btree ("organization_id","locale","slug") WHERE "blog_post_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "blog_post_translations_global_locale_slug_uidx" ON "blog_post_translations" USING btree ("locale","slug") WHERE "blog_post_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "blog_post_translations_locale_slug_idx" ON "blog_post_translations" USING btree ("locale","slug");--> statement-breakpoint
CREATE INDEX "blog_post_view_stats_post_idx" ON "blog_post_view_stats" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "blog_post_view_stats_date_idx" ON "blog_post_view_stats" USING btree ("date");--> statement-breakpoint
CREATE INDEX "blog_post_view_stats_post_date_idx" ON "blog_post_view_stats" USING btree ("post_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_posts_org_slug_uidx" ON "blog_posts" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "blog_posts_org_idx" ON "blog_posts" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "blog_posts_author_idx" ON "blog_posts" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "blog_posts_status_idx" ON "blog_posts" USING btree ("status");--> statement-breakpoint
CREATE INDEX "blog_posts_published_at_idx" ON "blog_posts" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "blog_posts_featured_idx" ON "blog_posts" USING btree ("organization_id","is_featured","status");--> statement-breakpoint
CREATE INDEX "blog_posts_sticky_idx" ON "blog_posts" USING btree ("organization_id","is_sticky","status");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_subscribers_org_email_uidx" ON "blog_subscribers" USING btree ("organization_id","email");--> statement-breakpoint
CREATE INDEX "blog_subscribers_org_idx" ON "blog_subscribers" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "blog_subscribers_status_idx" ON "blog_subscribers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "blog_subscribers_token_idx" ON "blog_subscribers" USING btree ("token");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_subscribers_confirmation_token_hash_uidx" ON "blog_subscribers" USING btree ("confirmation_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_subscribers_unsubscribe_token_hash_uidx" ON "blog_subscribers" USING btree ("unsubscribe_token_hash");--> statement-breakpoint
CREATE INDEX "blog_subscribers_confirmation_expires_idx" ON "blog_subscribers" USING btree ("confirmation_token_expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_tag_translations_tag_locale_uidx" ON "blog_tag_translations" USING btree ("tag_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_tag_translations_org_locale_slug_uidx" ON "blog_tag_translations" USING btree ("organization_id","locale","slug") WHERE "blog_tag_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "blog_tag_translations_global_locale_slug_uidx" ON "blog_tag_translations" USING btree ("locale","slug") WHERE "blog_tag_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "blog_tag_translations_locale_slug_idx" ON "blog_tag_translations" USING btree ("locale","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_tags_org_slug_uidx" ON "blog_tags" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "blog_tags_org_idx" ON "blog_tags" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "service_attribute_definitions_org_key_uidx" ON "service_attribute_definitions" USING btree ("organization_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX "service_attribute_definitions_global_key_uidx" ON "service_attribute_definitions" USING btree ("key") WHERE "service_attribute_definitions"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "service_attribute_definitions_org_idx" ON "service_attribute_definitions" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "service_attribute_values_definition_idx" ON "service_attribute_values" USING btree ("definition_id");--> statement-breakpoint
CREATE INDEX "service_availability_service_idx" ON "service_availability" USING btree ("service_id");--> statement-breakpoint
CREATE UNIQUE INDEX "service_categories_org_slug_uidx" ON "service_categories" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "service_categories_org_idx" ON "service_categories" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "service_categories_parent_idx" ON "service_categories" USING btree ("parent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "service_category_translations_category_locale_uidx" ON "service_category_translations" USING btree ("category_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "service_category_translations_org_locale_slug_uidx" ON "service_category_translations" USING btree ("organization_id","locale","slug") WHERE "service_category_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "service_category_translations_global_locale_slug_uidx" ON "service_category_translations" USING btree ("locale","slug") WHERE "service_category_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "service_category_translations_locale_slug_idx" ON "service_category_translations" USING btree ("locale","slug");--> statement-breakpoint
CREATE INDEX "service_comments_service_idx" ON "service_comments" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "service_comments_parent_idx" ON "service_comments" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "service_comments_status_idx" ON "service_comments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "service_locks_user_idx" ON "service_locks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "service_media_service_idx" ON "service_media" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "service_reactions_type_idx" ON "service_reactions" USING btree ("service_id","reaction_type");--> statement-breakpoint
CREATE INDEX "service_reviews_service_idx" ON "service_reviews" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "service_reviews_status_idx" ON "service_reviews" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "service_reviews_service_author_uidx" ON "service_reviews" USING btree ("service_id","author_id");--> statement-breakpoint
CREATE INDEX "service_revisions_service_idx" ON "service_revisions" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "service_revisions_author_idx" ON "service_revisions" USING btree ("author_id");--> statement-breakpoint
CREATE UNIQUE INDEX "service_seo_service_locale_uidx" ON "service_seo" USING btree ("service_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "service_tag_translations_tag_locale_uidx" ON "service_tag_translations" USING btree ("tag_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "service_tag_translations_org_locale_slug_uidx" ON "service_tag_translations" USING btree ("organization_id","locale","slug") WHERE "service_tag_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "service_tag_translations_global_locale_slug_uidx" ON "service_tag_translations" USING btree ("locale","slug") WHERE "service_tag_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "service_tag_translations_locale_slug_idx" ON "service_tag_translations" USING btree ("locale","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "service_tags_org_slug_uidx" ON "service_tags" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "service_tags_org_idx" ON "service_tags" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "service_translations_service_locale_uidx" ON "service_translations" USING btree ("service_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "service_translations_org_locale_slug_uidx" ON "service_translations" USING btree ("organization_id","locale","slug") WHERE "service_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "service_translations_global_locale_slug_uidx" ON "service_translations" USING btree ("locale","slug") WHERE "service_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "service_translations_locale_slug_idx" ON "service_translations" USING btree ("locale","slug");--> statement-breakpoint
CREATE INDEX "service_translations_search_vector_gin_idx" ON "service_translations" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "service_view_stats_service_idx" ON "service_view_stats" USING btree ("service_id");--> statement-breakpoint
CREATE UNIQUE INDEX "services_org_slug_uidx" ON "services" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "services_org_idx" ON "services" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "services_provider_idx" ON "services" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "services_status_idx" ON "services" USING btree ("status");--> statement-breakpoint
CREATE INDEX "services_published_at_idx" ON "services" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "services_featured_idx" ON "services" USING btree ("organization_id","is_featured","status");--> statement-breakpoint
CREATE INDEX "service_review_helpful_user_idx" ON "service_review_helpful" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_events_provider_event_uidx" ON "payment_events" USING btree ("provider","event_id");--> statement-breakpoint
CREATE INDEX "payment_events_payment_idx" ON "payment_events" USING btree ("payment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_idempotency_uidx" ON "payments" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "payments_reference_idx" ON "payments" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "payments_status_idx" ON "payments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "payments_provider_payment_idx" ON "payments" USING btree ("provider_payment_id");--> statement-breakpoint
CREATE INDEX "payments_provider_session_idx" ON "payments" USING btree ("provider_session_id");--> statement-breakpoint
CREATE INDEX "payments_expiry_idx" ON "payments" USING btree ("status","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "refunds_idempotency_uidx" ON "refunds" USING btree ("idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "refunds_provider_refund_uidx" ON "refunds" USING btree ("provider","provider_refund_id");--> statement-breakpoint
CREATE INDEX "refunds_payment_idx" ON "refunds" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "refunds_reference_idx" ON "refunds" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "refunds_org_status_idx" ON "refunds" USING btree ("organization_id","status","created_at");--> statement-breakpoint
CREATE INDEX "exchange_rates_lookup_idx" ON "exchange_rates" USING btree ("base_currency","quote_currency","rate_date");--> statement-breakpoint
CREATE UNIQUE INDEX "content_entries_type_slug_uidx" ON "content_entries" USING btree ("type_id","slug");--> statement-breakpoint
CREATE INDEX "content_entries_site_status_idx" ON "content_entries" USING btree ("site_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "content_entry_revisions_entry_version_uidx" ON "content_entry_revisions" USING btree ("entry_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "content_entry_translations_entry_locale_uidx" ON "content_entry_translations" USING btree ("entry_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "content_types_site_slug_uidx" ON "content_types" USING btree ("site_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "sites_slug_uidx" ON "sites" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "sites_single_default_uidx" ON "sites" USING btree ("is_default") WHERE "sites"."is_default" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "site_access_site_user_uidx" ON "site_access" USING btree ("site_id","user_id");--> statement-breakpoint
CREATE INDEX "site_access_org_user_idx" ON "site_access" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "api_idempotency_created_idx" ON "api_idempotency_keys" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "api_rate_windows_start_idx" ON "api_rate_windows" USING btree ("window_start");--> statement-breakpoint
CREATE UNIQUE INDEX "api_tokens_hash_uidx" ON "api_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "api_tokens_site_idx" ON "api_tokens" USING btree ("site_id");--> statement-breakpoint
CREATE INDEX "webhook_deliveries_due_idx" ON "webhook_deliveries" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX "webhook_deliveries_hook_idx" ON "webhook_deliveries" USING btree ("webhook_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "webhook_deliveries_hook_event_uidx" ON "webhook_deliveries" USING btree ("webhook_id","event_id");--> statement-breakpoint
CREATE INDEX "webhooks_site_idx" ON "webhooks" USING btree ("site_id");--> statement-breakpoint
CREATE INDEX "event_outbox_pending_idx" ON "event_outbox" USING btree ("dispatched_at","occurred_at");--> statement-breakpoint
CREATE INDEX "event_outbox_status_next_idx" ON "event_outbox" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE UNIQUE INDEX "email_outbox_dedupe_uidx" ON "email_outbox" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "email_outbox_due_idx" ON "email_outbox" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX "notifications_user_unread_idx" ON "notifications" USING btree ("user_id","read_at","created_at");--> statement-breakpoint
CREATE INDEX "notifications_org_user_idx" ON "notifications" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "notifications_resource_idx" ON "notifications" USING btree ("module","resource_type","resource_id");--> statement-breakpoint
CREATE INDEX "notifications_created_idx" ON "notifications" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_dedupe_uidx" ON "notifications" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "moderation_actions_target_idx" ON "moderation_actions" USING btree ("module","target_type","target_id","created_at");--> statement-breakpoint
CREATE INDEX "moderation_actions_org_idx" ON "moderation_actions" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "moderation_actions_actor_idx" ON "moderation_actions" USING btree ("actor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "moderation_reports_open_dedupe_uidx" ON "moderation_reports" USING btree ("module","target_type","target_id","reporter_key") WHERE "moderation_reports"."status" = 'open';--> statement-breakpoint
CREATE INDEX "moderation_reports_queue_idx" ON "moderation_reports" USING btree ("organization_id","status","created_at");--> statement-breakpoint
CREATE INDEX "moderation_reports_target_idx" ON "moderation_reports" USING btree ("module","target_type","target_id");--> statement-breakpoint
CREATE INDEX "moderation_reports_reporter_idx" ON "moderation_reports" USING btree ("reporter_id");--> statement-breakpoint
CREATE INDEX "form_submissions_form_idx" ON "form_submissions" USING btree ("form_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "forms_site_slug_uidx" ON "forms" USING btree ("site_id","slug");--> statement-breakpoint
CREATE INDEX "search_documents_tsv_gin_idx" ON "search_documents" USING gin ("tsv");--> statement-breakpoint
CREATE INDEX "search_documents_site_locale_idx" ON "search_documents" USING btree ("site_id","locale");--> statement-breakpoint
CREATE INDEX "search_documents_entity_idx" ON "search_documents" USING btree ("kind","entity_id");--> statement-breakpoint
CREATE INDEX "search_documents_norm_trgm_idx" ON "search_documents" USING gin ("norm" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "search_documents_keys_gin_idx" ON "search_documents" USING gin ("keys");--> statement-breakpoint
CREATE INDEX "admin_saved_views_owner_idx" ON "admin_saved_views" USING btree ("user_id","resource");--> statement-breakpoint
CREATE UNIQUE INDEX "event_categories_org_slug_uidx" ON "event_categories" USING btree ("organization_id","slug") WHERE "event_categories"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "event_categories_global_slug_uidx" ON "event_categories" USING btree ("slug") WHERE "event_categories"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "event_categories_org_idx" ON "event_categories" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "event_categories_parent_idx" ON "event_categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "event_category_links_category_idx" ON "event_category_links" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_category_translations_category_locale_uidx" ON "event_category_translations" USING btree ("category_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "event_category_translations_org_locale_slug_uidx" ON "event_category_translations" USING btree ("organization_id","locale","slug") WHERE "event_category_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "event_category_translations_global_locale_slug_uidx" ON "event_category_translations" USING btree ("locale","slug") WHERE "event_category_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "event_revisions_resource_idx" ON "event_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_translations_event_locale_uidx" ON "event_translations" USING btree ("event_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "event_translations_org_locale_slug_uidx" ON "event_translations" USING btree ("organization_id","locale","slug") WHERE "event_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "event_translations_global_locale_slug_uidx" ON "event_translations" USING btree ("locale","slug") WHERE "event_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "events_org_slug_uidx" ON "events" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "events_org_idx" ON "events" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "events_status_starts_idx" ON "events" USING btree ("status","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "product_categories_org_slug_uidx" ON "product_categories" USING btree ("organization_id","slug") WHERE "product_categories"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "product_categories_global_slug_uidx" ON "product_categories" USING btree ("slug") WHERE "product_categories"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "product_categories_org_idx" ON "product_categories" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "product_categories_parent_idx" ON "product_categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "product_category_links_category_idx" ON "product_category_links" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_category_translations_category_locale_uidx" ON "product_category_translations" USING btree ("category_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "product_category_translations_org_locale_slug_uidx" ON "product_category_translations" USING btree ("organization_id","locale","slug") WHERE "product_category_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "product_category_translations_global_locale_slug_uidx" ON "product_category_translations" USING btree ("locale","slug") WHERE "product_category_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "product_option_translations_option_locale_uidx" ON "product_option_translations" USING btree ("option_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "product_option_value_translations_value_locale_uidx" ON "product_option_value_translations" USING btree ("value_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "product_option_values_option_code_uidx" ON "product_option_values" USING btree ("option_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "product_option_values_option_position_uidx" ON "product_option_values" USING btree ("option_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "product_options_product_code_uidx" ON "product_options" USING btree ("product_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "product_options_product_position_uidx" ON "product_options" USING btree ("product_id","position");--> statement-breakpoint
CREATE INDEX "product_revisions_resource_idx" ON "product_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_translations_product_locale_uidx" ON "product_translations" USING btree ("product_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "product_translations_org_locale_slug_uidx" ON "product_translations" USING btree ("organization_id","locale","slug") WHERE "product_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "product_translations_global_locale_slug_uidx" ON "product_translations" USING btree ("locale","slug") WHERE "product_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "product_variant_option_values_variant_option_uidx" ON "product_variant_option_values" USING btree ("variant_id","option_id");--> statement-breakpoint
CREATE INDEX "product_variant_option_values_value_idx" ON "product_variant_option_values" USING btree ("value_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_variants_sku_uidx" ON "product_variants" USING btree ("product_id","sku");--> statement-breakpoint
CREATE UNIQUE INDEX "product_variants_product_position_uidx" ON "product_variants" USING btree ("product_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "products_org_slug_uidx" ON "products" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "products_org_idx" ON "products" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "products_status_idx" ON "products" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "tax_rates_org_slug_uidx" ON "tax_rates" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "tax_rates_lookup_idx" ON "tax_rates" USING btree ("organization_id","country_code","category");--> statement-breakpoint
CREATE INDEX "tax_rate_revisions_resource_idx" ON "tax_rate_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "course_categories_org_slug_uidx" ON "course_categories" USING btree ("organization_id","slug") WHERE "course_categories"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "course_categories_global_slug_uidx" ON "course_categories" USING btree ("slug") WHERE "course_categories"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "course_categories_org_idx" ON "course_categories" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "course_categories_parent_idx" ON "course_categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "course_category_links_category_idx" ON "course_category_links" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "course_category_translations_category_locale_uidx" ON "course_category_translations" USING btree ("category_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "course_category_translations_org_locale_slug_uidx" ON "course_category_translations" USING btree ("organization_id","locale","slug") WHERE "course_category_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "course_category_translations_global_locale_slug_uidx" ON "course_category_translations" USING btree ("locale","slug") WHERE "course_category_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "course_lesson_translations_lesson_locale_uidx" ON "course_lesson_translations" USING btree ("lesson_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "course_lessons_course_position_uidx" ON "course_lessons" USING btree ("course_id","position");--> statement-breakpoint
CREATE INDEX "course_revisions_resource_idx" ON "course_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "course_translations_course_locale_uidx" ON "course_translations" USING btree ("course_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "course_translations_org_locale_slug_uidx" ON "course_translations" USING btree ("organization_id","locale","slug") WHERE "course_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "course_translations_global_locale_slug_uidx" ON "course_translations" USING btree ("locale","slug") WHERE "course_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "courses_org_slug_uidx" ON "courses" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "courses_org_idx" ON "courses" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "courses_status_idx" ON "courses" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "formation_courses_pair_uidx" ON "formation_courses" USING btree ("formation_id","course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "formation_courses_position_uidx" ON "formation_courses" USING btree ("formation_id","position");--> statement-breakpoint
CREATE INDEX "formation_courses_course_idx" ON "formation_courses" USING btree ("course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "formation_categories_org_slug_uidx" ON "formation_categories" USING btree ("organization_id","slug") WHERE "formation_categories"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "formation_categories_global_slug_uidx" ON "formation_categories" USING btree ("slug") WHERE "formation_categories"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "formation_categories_org_idx" ON "formation_categories" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "formation_categories_parent_idx" ON "formation_categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "formation_category_links_category_idx" ON "formation_category_links" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "formation_category_translations_category_locale_uidx" ON "formation_category_translations" USING btree ("category_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "formation_category_translations_org_locale_slug_uidx" ON "formation_category_translations" USING btree ("organization_id","locale","slug") WHERE "formation_category_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "formation_category_translations_global_locale_slug_uidx" ON "formation_category_translations" USING btree ("locale","slug") WHERE "formation_category_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "formation_revisions_resource_idx" ON "formation_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "formation_translations_formation_locale_uidx" ON "formation_translations" USING btree ("formation_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "formation_translations_org_locale_slug_uidx" ON "formation_translations" USING btree ("organization_id","locale","slug") WHERE "formation_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "formation_translations_global_locale_slug_uidx" ON "formation_translations" USING btree ("locale","slug") WHERE "formation_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "formations_org_slug_uidx" ON "formations" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "formations_org_idx" ON "formations" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "formations_status_idx" ON "formations" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_documents_org_slug_uidx" ON "sales_documents" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_documents_org_kind_number_uidx" ON "sales_documents" USING btree (coalesce("organization_id", ''),"kind","number") WHERE "sales_documents"."number" is not null;--> statement-breakpoint
CREATE INDEX "sales_documents_org_kind_status_idx" ON "sales_documents" USING btree ("organization_id","kind","status");--> statement-breakpoint
CREATE INDEX "sales_documents_source_idx" ON "sales_documents" USING btree ("source_document_id");--> statement-breakpoint
CREATE INDEX "sales_documents_customer_user_idx" ON "sales_documents" USING btree ("customer_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_documents_provider_invoice_uidx" ON "sales_documents" USING btree ("provider_invoice_id") WHERE "sales_documents"."provider_invoice_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "sales_document_lines_doc_pos_uidx" ON "sales_document_lines" USING btree ("document_id","position");--> statement-breakpoint
CREATE INDEX "sales_document_revisions_resource_idx" ON "sales_document_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_fec_exports_org_period_uidx" ON "sales_fec_exports" USING btree (coalesce("organization_id", ''),"period");--> statement-breakpoint
CREATE INDEX "sales_fec_exports_period_idx" ON "sales_fec_exports" USING btree ("period");--> statement-breakpoint
CREATE INDEX "sales_payments_document_idx" ON "sales_payments" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "sales_payments_reconciliation_idx" ON "sales_payments" USING btree ("reconciliation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_reminders_doc_level_uidx" ON "sales_reminders" USING btree ("document_id","level");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_seller_profiles_org_uidx" ON "sales_seller_profiles" USING btree (coalesce("organization_id", ''));--> statement-breakpoint
CREATE UNIQUE INDEX "crm_opportunities_org_slug_uidx" ON "crm_opportunities" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "crm_opportunities_org_status_idx" ON "crm_opportunities" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "crm_opportunities_company_idx" ON "crm_opportunities" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "crm_opportunities_contact_idx" ON "crm_opportunities" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "crm_activities_opportunity_idx" ON "crm_activities" USING btree ("opportunity_id");--> statement-breakpoint
CREATE INDEX "crm_activities_contact_idx" ON "crm_activities" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "crm_activities_company_idx" ON "crm_activities" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "crm_activities_org_due_idx" ON "crm_activities" USING btree ("organization_id","due_at");--> statement-breakpoint
CREATE INDEX "crm_companies_org_name_idx" ON "crm_companies" USING btree ("organization_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "crm_contacts_org_dedup_uidx" ON "crm_contacts" USING btree ("organization_id","dedup_key");--> statement-breakpoint
CREATE INDEX "crm_contacts_company_idx" ON "crm_contacts" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "crm_opportunity_revisions_resource_idx" ON "crm_opportunity_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "logistics_shipments_org_slug_uidx" ON "logistics_shipments" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "logistics_shipments_org_number_uidx" ON "logistics_shipments" USING btree ("organization_id","number");--> statement-breakpoint
CREATE INDEX "logistics_shipments_org_status_idx" ON "logistics_shipments" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "logistics_shipments_sales_idx" ON "logistics_shipments" USING btree ("sales_document_id");--> statement-breakpoint
CREATE UNIQUE INDEX "logistics_inventory_count_lines_item_uidx" ON "logistics_inventory_count_lines" USING btree ("count_id","item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "logistics_inventory_counts_org_number_uidx" ON "logistics_inventory_counts" USING btree ("organization_id","number");--> statement-breakpoint
CREATE UNIQUE INDEX "logistics_inventory_counts_open_uidx" ON "logistics_inventory_counts" USING btree ("warehouse_id") WHERE "logistics_inventory_counts"."status" = 'OPEN';--> statement-breakpoint
CREATE INDEX "logistics_inventory_counts_org_idx" ON "logistics_inventory_counts" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "logistics_items_org_sku_uidx" ON "logistics_items" USING btree ("organization_id","sku");--> statement-breakpoint
CREATE UNIQUE INDEX "logistics_shipment_lines_position_uidx" ON "logistics_shipment_lines" USING btree ("shipment_id","position");--> statement-breakpoint
CREATE INDEX "logistics_shipment_revisions_resource_idx" ON "logistics_shipment_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE INDEX "logistics_stock_movements_ledger_idx" ON "logistics_stock_movements" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "logistics_stock_movements_inventory_idx" ON "logistics_stock_movements" USING btree ("inventory_count_id");--> statement-breakpoint
CREATE INDEX "logistics_stock_movements_level_idx" ON "logistics_stock_movements" USING btree ("warehouse_id","item_id");--> statement-breakpoint
CREATE INDEX "logistics_stock_movements_shipment_idx" ON "logistics_stock_movements" USING btree ("shipment_id");--> statement-breakpoint
CREATE INDEX "logistics_stock_reservations_active_idx" ON "logistics_stock_reservations" USING btree ("warehouse_id","item_id") WHERE "logistics_stock_reservations"."status" = 'active';--> statement-breakpoint
CREATE INDEX "logistics_stock_reservations_reference_idx" ON "logistics_stock_reservations" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "logistics_stock_reservations_expiry_idx" ON "logistics_stock_reservations" USING btree ("expires_at") WHERE "logistics_stock_reservations"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "logistics_warehouses_org_code_uidx" ON "logistics_warehouses" USING btree ("organization_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "cart_lines_cart_variant_uidx" ON "cart_lines" USING btree ("cart_id","variant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "carts_org_user_uidx" ON "carts" USING btree (coalesce("organization_id", ''),"user_id") WHERE "carts"."user_id" is not null;--> statement-breakpoint
CREATE INDEX "carts_updated_idx" ON "carts" USING btree ("updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "order_lines_order_position_uidx" ON "order_lines" USING btree ("order_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_org_number_uidx" ON "orders" USING btree (coalesce("organization_id", ''),"number");--> statement-breakpoint
CREATE INDEX "orders_org_status_created_idx" ON "orders" USING btree ("organization_id","status","created_at");--> statement-breakpoint
CREATE INDEX "orders_user_idx" ON "orders" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "orders_email_idx" ON "orders" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "order_return_lines_return_line_uidx" ON "order_return_lines" USING btree ("return_id","order_line_id");--> statement-breakpoint
CREATE INDEX "order_return_lines_order_line_idx" ON "order_return_lines" USING btree ("order_line_id");--> statement-breakpoint
CREATE UNIQUE INDEX "order_returns_org_number_uidx" ON "order_returns" USING btree (coalesce("organization_id", ''),"number");--> statement-breakpoint
CREATE INDEX "order_returns_order_idx" ON "order_returns" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_returns_org_status_created_idx" ON "order_returns" USING btree ("organization_id","status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "approval_bands_policy_level_uidx" ON "approval_bands" USING btree ("policy_id","level");--> statement-breakpoint
CREATE UNIQUE INDEX "approval_policies_org_resource_uidx" ON "approval_policies" USING btree (coalesce("organization_id", ''),"module","resource_type");--> statement-breakpoint
CREATE INDEX "approval_requests_resource_idx" ON "approval_requests" USING btree ("module","resource_type","resource_id");--> statement-breakpoint
CREATE INDEX "approval_requests_org_status_idx" ON "approval_requests" USING btree ("organization_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "approval_steps_request_level_uidx" ON "approval_steps" USING btree ("request_id","level");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_orders_org_slug_uidx" ON "purchasing_orders" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_orders_org_number_uidx" ON "purchasing_orders" USING btree ("organization_id","number");--> statement-breakpoint
CREATE INDEX "purchasing_orders_org_status_idx" ON "purchasing_orders" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "purchasing_orders_supplier_idx" ON "purchasing_orders" USING btree ("supplier_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_order_lines_position_uidx" ON "purchasing_order_lines" USING btree ("order_id","position");--> statement-breakpoint
CREATE INDEX "purchasing_order_revisions_resource_idx" ON "purchasing_order_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE INDEX "purchasing_receipt_lines_receipt_idx" ON "purchasing_receipt_lines" USING btree ("receipt_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_receipts_org_number_uidx" ON "purchasing_receipts" USING btree ("organization_id","number");--> statement-breakpoint
CREATE INDEX "purchasing_receipts_order_idx" ON "purchasing_receipts" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_suppliers_org_code_uidx" ON "purchasing_suppliers" USING btree ("organization_id","code");--> statement-breakpoint
CREATE INDEX "purchasing_einvoice_imports_org_idx" ON "purchasing_einvoice_imports" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_email_templates_uidx" ON "purchasing_email_templates" USING btree (coalesce("organization_id", ''),"locale","purpose");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_invoice_lines_pos_uidx" ON "purchasing_invoice_lines" USING btree ("invoice_id","position");--> statement-breakpoint
CREATE INDEX "purchasing_invoice_revisions_resource_idx" ON "purchasing_invoice_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_invoices_org_slug_uidx" ON "purchasing_invoices" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_invoices_org_kind_number_uidx" ON "purchasing_invoices" USING btree (coalesce("organization_id", ''),"kind","number") WHERE "purchasing_invoices"."number" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_invoices_supplier_number_uidx" ON "purchasing_invoices" USING btree ("supplier_id","supplier_invoice_number") WHERE "purchasing_invoices"."supplier_invoice_number" is not null;--> statement-breakpoint
CREATE INDEX "purchasing_invoices_org_status_idx" ON "purchasing_invoices" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "purchasing_invoices_order_idx" ON "purchasing_invoices" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "purchasing_landed_costs_order_idx" ON "purchasing_landed_costs" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "purchasing_payments_invoice_idx" ON "purchasing_payments" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "purchasing_payments_reconciliation_idx" ON "purchasing_payments" USING btree ("reconciliation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_punchout_sessions_cookie_uidx" ON "purchasing_punchout_sessions" USING btree ("buyer_cookie");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_quality_checks_receipt_uidx" ON "purchasing_quality_checks" USING btree ("receipt_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_reorder_rules_item_wh_uidx" ON "purchasing_reorder_rules" USING btree (coalesce("organization_id", ''),"item_id","warehouse_id");--> statement-breakpoint
CREATE INDEX "purchasing_reorder_suggestions_org_idx" ON "purchasing_reorder_suggestions" USING btree ("organization_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_returns_org_slug_uidx" ON "purchasing_returns" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_returns_org_number_uidx" ON "purchasing_returns" USING btree ("organization_id","number");--> statement-breakpoint
CREATE INDEX "purchasing_sepa_export_lines_export_idx" ON "purchasing_sepa_export_lines" USING btree ("export_id");--> statement-breakpoint
CREATE INDEX "purchasing_sepa_export_lines_e2e_idx" ON "purchasing_sepa_export_lines" USING btree ("organization_id","end_to_end_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_sepa_exports_org_number_uidx" ON "purchasing_sepa_exports" USING btree (coalesce("organization_id", ''),"number");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_settings_org_uidx" ON "purchasing_settings" USING btree (coalesce("organization_id", ''));--> statement-breakpoint
CREATE INDEX "purchasing_supplier_contacts_supplier_idx" ON "purchasing_supplier_contacts" USING btree ("supplier_id");--> statement-breakpoint
CREATE INDEX "purchasing_supplier_items_supplier_idx" ON "purchasing_supplier_items" USING btree ("supplier_id","item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_categories_org_slug_uidx" ON "subscription_categories" USING btree ("organization_id","slug") WHERE "subscription_categories"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_categories_global_slug_uidx" ON "subscription_categories" USING btree ("slug") WHERE "subscription_categories"."organization_id" IS NULL;--> statement-breakpoint
CREATE INDEX "subscription_categories_org_idx" ON "subscription_categories" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "subscription_categories_parent_idx" ON "subscription_categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "subscription_category_links_category_idx" ON "subscription_category_links" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_category_translations_category_locale_uidx" ON "subscription_category_translations" USING btree ("category_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_category_translations_org_locale_slug_uidx" ON "subscription_category_translations" USING btree ("organization_id","locale","slug") WHERE "subscription_category_translations"."organization_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_category_translations_global_locale_slug_uidx" ON "subscription_category_translations" USING btree ("locale","slug") WHERE "subscription_category_translations"."organization_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_plans_org_slug_uidx" ON "subscription_plans" USING btree (coalesce("organization_id", ''),"slug");--> statement-breakpoint
CREATE INDEX "subscription_plans_org_active_idx" ON "subscription_plans" USING btree ("organization_id","active");--> statement-breakpoint
CREATE INDEX "subscription_prices_plan_idx" ON "subscription_prices" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subscriptions_provider_subscription_uidx" ON "subscriptions" USING btree ("provider","provider_subscription_id") WHERE "subscriptions"."provider_subscription_id" is not null;--> statement-breakpoint
CREATE INDEX "subscriptions_org_status_idx" ON "subscriptions" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "subscriptions_customer_user_idx" ON "subscriptions" USING btree ("customer_user_id");--> statement-breakpoint
CREATE INDEX "subscriptions_plan_idx" ON "subscriptions" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_org_slug_uidx" ON "bookings" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_org_number_uidx" ON "bookings" USING btree ("organization_id","number");--> statement-breakpoint
CREATE INDEX "bookings_org_status_idx" ON "bookings" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "bookings_resource_starts_idx" ON "bookings" USING btree ("resource_id","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_payment_due_idx" ON "bookings" USING btree ("status","payment_due_at");--> statement-breakpoint
CREATE INDEX "bookings_customer_user_idx" ON "bookings" USING btree ("customer_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_resources_org_code_uidx" ON "bookings_resources" USING btree ("organization_id","code");--> statement-breakpoint
CREATE INDEX "bookings_revisions_resource_idx" ON "bookings_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "messaging_blocks_pair_uidx" ON "messaging_blocks" USING btree ("blocker_id","blocked_id");--> statement-breakpoint
CREATE INDEX "messaging_blocks_blocked_idx" ON "messaging_blocks" USING btree ("blocked_id");--> statement-breakpoint
CREATE INDEX "messaging_conversation_states_user_idx" ON "messaging_conversation_states" USING btree ("user_id","deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "messaging_conversations_pair_uidx" ON "messaging_conversations" USING btree ("user_lo","user_hi");--> statement-breakpoint
CREATE INDEX "messaging_conversations_last_idx" ON "messaging_conversations" USING btree ("last_message_at");--> statement-breakpoint
CREATE INDEX "messaging_messages_conversation_idx" ON "messaging_messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE INDEX "messaging_messages_org_idx" ON "messaging_messages" USING btree ("organization_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "badge_awards_unique_uidx" ON "badge_awards" USING btree ("module","scope_id","user_id","badge");--> statement-breakpoint
CREATE INDEX "badge_awards_user_idx" ON "badge_awards" USING btree ("user_id","module","scope_id");--> statement-breakpoint
CREATE UNIQUE INDEX "forum_categories_forum_slug_uidx" ON "forum_categories" USING btree ("forum_id","slug");--> statement-breakpoint
CREATE INDEX "forum_categories_order_idx" ON "forum_categories" USING btree ("forum_id","position");--> statement-breakpoint
CREATE INDEX "forum_poll_options_poll_idx" ON "forum_poll_options" USING btree ("poll_id","position");--> statement-breakpoint
CREATE INDEX "forum_poll_votes_option_idx" ON "forum_poll_votes" USING btree ("option_id");--> statement-breakpoint
CREATE INDEX "forum_posts_topic_idx" ON "forum_posts" USING btree ("topic_id","status","created_at");--> statement-breakpoint
CREATE INDEX "forum_posts_author_idx" ON "forum_posts" USING btree ("author_id","site_id","moderated_at");--> statement-breakpoint
CREATE INDEX "forum_posts_search_idx" ON "forum_posts" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "forum_reactions_target_idx" ON "forum_reactions" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "forum_revisions_resource_idx" ON "forum_revisions" USING btree ("resource_id");--> statement-breakpoint
CREATE INDEX "forum_sanctions_active_idx" ON "forum_sanctions" USING btree ("site_id","user_id","ends_at");--> statement-breakpoint
CREATE UNIQUE INDEX "forum_tags_site_slug_uidx" ON "forum_tags" USING btree ("site_id","slug");--> statement-breakpoint
CREATE INDEX "forum_topic_follows_user_idx" ON "forum_topic_follows" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "forum_topic_participants_user_idx" ON "forum_topic_participants" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "forum_topic_tags_tag_idx" ON "forum_topic_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "forum_topics_list_idx" ON "forum_topics" USING btree ("forum_id","status","pinned","last_post_at");--> statement-breakpoint
CREATE INDEX "forum_topics_category_idx" ON "forum_topics" USING btree ("category_id","status","last_post_at");--> statement-breakpoint
CREATE INDEX "forum_topics_author_idx" ON "forum_topics" USING btree ("author_id","site_id","moderated_at");--> statement-breakpoint
CREATE INDEX "forum_topics_search_idx" ON "forum_topics" USING gin ("search_vector");--> statement-breakpoint
CREATE UNIQUE INDEX "forums_site_slug_uidx" ON "forums" USING btree ("site_id","slug");--> statement-breakpoint
CREATE INDEX "forums_org_idx" ON "forums" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attribute_definitions_owner_key_uidx" ON "attribute_definitions" USING btree ("module","owner_type","owner_id","key");--> statement-breakpoint
CREATE INDEX "attribute_definitions_owner_idx" ON "attribute_definitions" USING btree ("module","owner_type","owner_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "attribute_options_definition_key_uidx" ON "attribute_options" USING btree ("definition_id","key");--> statement-breakpoint
CREATE INDEX "attribute_options_order_idx" ON "attribute_options" USING btree ("definition_id","position");--> statement-breakpoint
CREATE INDEX "attribute_value_options_resource_idx" ON "attribute_value_options" USING btree ("resource_type","resource_id");--> statement-breakpoint
CREATE INDEX "attribute_values_resource_idx" ON "attribute_values" USING btree ("resource_type","resource_id");--> statement-breakpoint
CREATE INDEX "attribute_values_option_idx" ON "attribute_values" USING btree ("option_id");--> statement-breakpoint
CREATE INDEX "classified_ad_media_ad_idx" ON "classified_ad_media" USING btree ("ad_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "classified_ads_site_slug_uidx" ON "classified_ads" USING btree ("site_id","slug");--> statement-breakpoint
CREATE INDEX "classified_ads_list_idx" ON "classified_ads" USING btree ("site_id","lifecycle","moderation_status","published_at");--> statement-breakpoint
CREATE INDEX "classified_ads_category_idx" ON "classified_ads" USING btree ("category_id","lifecycle","moderation_status");--> statement-breakpoint
CREATE INDEX "classified_ads_author_idx" ON "classified_ads" USING btree ("author_id","site_id","lifecycle");--> statement-breakpoint
CREATE INDEX "classified_ads_expires_idx" ON "classified_ads" USING btree ("lifecycle","expires_at");--> statement-breakpoint
CREATE INDEX "classified_ads_search_idx" ON "classified_ads" USING gin ("search_vector");--> statement-breakpoint
CREATE UNIQUE INDEX "classified_categories_site_slug_uidx" ON "classified_categories" USING btree ("site_id","slug");--> statement-breakpoint
CREATE INDEX "classified_categories_parent_idx" ON "classified_categories" USING btree ("site_id","parent_id","position");--> statement-breakpoint
CREATE INDEX "classified_favorites_user_idx" ON "classified_favorites" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "classified_inquiries_ad_buyer_uidx" ON "classified_inquiries" USING btree ("ad_id","buyer_id");--> statement-breakpoint
CREATE INDEX "classified_inquiries_conversation_idx" ON "classified_inquiries" USING btree ("conversation_id");--> statement-breakpoint
CREATE INDEX "classified_saved_searches_user_idx" ON "classified_saved_searches" USING btree ("user_id","site_id");--> statement-breakpoint
CREATE UNIQUE INDEX "accounting_accounts_org_code_uidx" ON "accounting_accounts" USING btree (coalesce("organization_id", ''),"code");--> statement-breakpoint
CREATE UNIQUE INDEX "accounting_settings_org_uidx" ON "accounting_settings" USING btree (coalesce("organization_id", ''));--> statement-breakpoint
CREATE UNIQUE INDEX "bank_accounts_org_iban_uidx" ON "bank_accounts" USING btree (coalesce("organization_id", ''),"iban") WHERE "bank_accounts"."iban" is not null;--> statement-breakpoint
CREATE INDEX "bank_accounts_org_idx" ON "bank_accounts" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_csv_profiles_org_name_uidx" ON "bank_csv_profiles" USING btree (coalesce("organization_id", ''),"name");--> statement-breakpoint
CREATE INDEX "bank_feed_connections_org_idx" ON "bank_feed_connections" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_imports_account_sha_uidx" ON "bank_imports" USING btree ("bank_account_id","sha256");--> statement-breakpoint
CREATE INDEX "bank_imports_org_created_idx" ON "bank_imports" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "bank_ledger_entries_org_date_idx" ON "bank_ledger_entries" USING btree ("organization_id","date");--> statement-breakpoint
CREATE INDEX "bank_ledger_lines_entry_idx" ON "bank_ledger_lines" USING btree ("entry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_payout_items_payout_external_uidx" ON "bank_payout_items" USING btree ("payout_id","external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_payouts_org_external_uidx" ON "bank_payouts" USING btree (coalesce("organization_id", ''),"provider","external_id");--> statement-breakpoint
CREATE INDEX "bank_reconciliation_allocations_rec_idx" ON "bank_reconciliation_allocations" USING btree ("reconciliation_id");--> statement-breakpoint
CREATE INDEX "bank_reconciliation_allocations_target_idx" ON "bank_reconciliation_allocations" USING btree ("source","target_id");--> statement-breakpoint
CREATE INDEX "bank_reconciliation_lines_rec_idx" ON "bank_reconciliation_lines" USING btree ("reconciliation_id");--> statement-breakpoint
CREATE INDEX "bank_reconciliation_lines_tx_idx" ON "bank_reconciliation_lines" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "bank_reconciliations_org_status_idx" ON "bank_reconciliations" USING btree ("organization_id","status","created_at");--> statement-breakpoint
CREATE INDEX "bank_rules_org_position_idx" ON "bank_rules" USING btree ("organization_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_settings_org_uidx" ON "bank_settings" USING btree (coalesce("organization_id", ''));--> statement-breakpoint
CREATE INDEX "bank_statements_account_to_idx" ON "bank_statements" USING btree ("bank_account_id","to_date");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_transactions_account_fp_uidx" ON "bank_transactions" USING btree ("bank_account_id","fingerprint");--> statement-breakpoint
CREATE INDEX "bank_transactions_org_account_date_idx" ON "bank_transactions" USING btree ("organization_id","bank_account_id","booking_date");--> statement-breakpoint
CREATE INDEX "bank_transactions_org_status_idx" ON "bank_transactions" USING btree ("organization_id","status");--> statement-breakpoint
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
CREATE INDEX "org_governance_status_idx" ON "org_governance" USING btree ("status");--> statement-breakpoint
CREATE INDEX "org_governance_kind_idx" ON "org_governance" USING btree ("kind");--> statement-breakpoint
CREATE INDEX "org_governance_owner_idx" ON "org_governance" USING btree ("owner_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "org_module_settings_org_mod_uidx" ON "org_module_settings" USING btree ("organization_id","module_id");--> statement-breakpoint
CREATE INDEX "org_module_settings_org_idx" ON "org_module_settings" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "org_staff_profiles_org_member_uidx" ON "org_staff_profiles" USING btree ("organization_id","member_id");--> statement-breakpoint
CREATE INDEX "org_staff_profiles_org_idx" ON "org_staff_profiles" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "org_staff_profiles_user_idx" ON "org_staff_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "org_staff_profiles_status_idx" ON "org_staff_profiles" USING btree ("organization_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "org_team_members_team_member_uidx" ON "org_team_members" USING btree ("team_id","member_id");--> statement-breakpoint
CREATE INDEX "org_team_members_org_idx" ON "org_team_members" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "org_team_members_member_idx" ON "org_team_members" USING btree ("member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "org_teams_org_slug_uidx" ON "org_teams" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "org_teams_org_idx" ON "org_teams" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "org_teams_parent_idx" ON "org_teams" USING btree ("parent_team_id");--> statement-breakpoint
CREATE INDEX "org_legal_profiles_siren_idx" ON "org_legal_profiles" USING btree ("siren");--> statement-breakpoint
CREATE UNIQUE INDEX "contract_withdrawals_ref_uidx" ON "contract_withdrawals" USING btree ("reference_number");--> statement-breakpoint
CREATE INDEX "contract_withdrawals_org_idx" ON "contract_withdrawals" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "contract_withdrawals_user_idx" ON "contract_withdrawals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "contract_withdrawals_order_idx" ON "contract_withdrawals" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "contract_withdrawals_sub_idx" ON "contract_withdrawals" USING btree ("subscription_id");--> statement-breakpoint
CREATE UNIQUE INDEX "einvoice_dir_org_siren_uidx" ON "einvoice_directory_cache" USING btree (coalesce("organization_id", ''),"siren",coalesce("siret", ''));--> statement-breakpoint
CREATE UNIQUE INDEX "einvoice_settings_org_uidx" ON "einvoice_settings" USING btree (coalesce("organization_id", ''));--> statement-breakpoint
CREATE INDEX "einvoice_events_tx_idx" ON "einvoice_status_events" USING btree ("transmission_id","occurred_at");--> statement-breakpoint
CREATE INDEX "einvoice_events_org_idx" ON "einvoice_status_events" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "einvoice_tx_org_status_idx" ON "einvoice_transmissions" USING btree ("organization_id","lifecycle_status");--> statement-breakpoint
CREATE INDEX "einvoice_tx_org_dir_idx" ON "einvoice_transmissions" USING btree ("organization_id","direction");--> statement-breakpoint
CREATE INDEX "einvoice_tx_source_idx" ON "einvoice_transmissions" USING btree ("source_module","source_document_id");--> statement-breakpoint
CREATE UNIQUE INDEX "einvoice_tx_org_ext_uidx" ON "einvoice_transmissions" USING btree (coalesce("organization_id", ''),"provider","external_id") WHERE "einvoice_transmissions"."external_id" is not null;--> statement-breakpoint
CREATE INDEX "ereporting_org_period_idx" ON "ereporting_batches" USING btree ("organization_id","flow_type","period_start");--> statement-breakpoint
CREATE UNIQUE INDEX "accounting_entries_org_fy_j_num_uidx" ON "accounting_entries" USING btree (coalesce("organization_id", ''),"fiscal_year_id","journal_code","entry_number");--> statement-breakpoint
CREATE INDEX "accounting_entries_org_fy_date_idx" ON "accounting_entries" USING btree ("organization_id","fiscal_year_id","entry_date");--> statement-breakpoint
CREATE INDEX "accounting_entries_org_status_idx" ON "accounting_entries" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "accounting_entries_source_idx" ON "accounting_entries" USING btree ("organization_id","source_module","source_id");--> statement-breakpoint
CREATE INDEX "accounting_lines_entry_idx" ON "accounting_lines" USING btree ("entry_id","line_order");--> statement-breakpoint
CREATE INDEX "accounting_lines_org_account_idx" ON "accounting_lines" USING btree ("organization_id","account_code");--> statement-breakpoint
CREATE INDEX "accounting_lines_org_lettering_idx" ON "accounting_lines" USING btree ("organization_id","account_code","lettering_code");--> statement-breakpoint
CREATE UNIQUE INDEX "accounting_od_templates_org_code_uidx" ON "accounting_od_templates" USING btree (coalesce("organization_id", ''),"code");--> statement-breakpoint
CREATE UNIQUE INDEX "accounting_periods_fy_ym_uidx" ON "accounting_periods" USING btree ("fiscal_year_id","year","month");--> statement-breakpoint
CREATE INDEX "accounting_periods_org_idx" ON "accounting_periods" USING btree ("organization_id","fiscal_year_id");--> statement-breakpoint
CREATE INDEX "fec_exports_org_fy_idx" ON "fec_exports" USING btree ("organization_id","fiscal_year_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "fiscal_years_org_code_uidx" ON "fiscal_years" USING btree (coalesce("organization_id", ''),"code");--> statement-breakpoint
CREATE INDEX "fiscal_years_org_status_idx" ON "fiscal_years" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "vat_declarations_org_fy_idx" ON "vat_declarations" USING btree ("organization_id","fiscal_year_id","period_start");