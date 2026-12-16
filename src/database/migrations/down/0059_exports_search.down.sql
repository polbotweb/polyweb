-- Retour arrière de 0059 (exports + recherche globale). Les extensions unaccent / pg_trgm restent
-- installées : d'autres objets peuvent en dépendre et elles sont sans effet si inutilisées.
DROP TABLE IF EXISTS "export_jobs";--> statement-breakpoint
DROP TABLE IF EXISTS "export_schedules";--> statement-breakpoint
DROP TABLE IF EXISTS "export_templates";--> statement-breakpoint
DROP TABLE IF EXISTS "export_settings";--> statement-breakpoint
DROP TABLE IF EXISTS "import_jobs";--> statement-breakpoint
DROP TABLE IF EXISTS "import_mappings";--> statement-breakpoint
DROP TABLE IF EXISTS "search_entries";--> statement-breakpoint
DROP TABLE IF EXISTS "search_synonyms";--> statement-breakpoint
DROP TABLE IF EXISTS "search_curations";--> statement-breakpoint
DROP TABLE IF EXISTS "search_queries";--> statement-breakpoint
DROP TABLE IF EXISTS "search_index_state";--> statement-breakpoint
DROP TABLE IF EXISTS "search_settings";--> statement-breakpoint
DROP INDEX IF EXISTS "search_documents_norm_trgm_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "search_documents_keys_gin_idx";--> statement-breakpoint
ALTER TABLE "search_documents" DROP COLUMN IF EXISTS "norm";--> statement-breakpoint
ALTER TABLE "search_documents" DROP COLUMN IF EXISTS "keys";--> statement-breakpoint
ALTER TABLE "search_documents" DROP COLUMN IF EXISTS "facets";--> statement-breakpoint
DROP FUNCTION IF EXISTS search_tsv(regconfig, text, text, text, text);--> statement-breakpoint
DROP FUNCTION IF EXISTS search_regconfig(text);--> statement-breakpoint
DROP FUNCTION IF EXISTS search_norm(text);--> statement-breakpoint
DROP FUNCTION IF EXISTS immutable_unaccent(text);
