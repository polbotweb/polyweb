-- Retour arrière de 0062 (Mode Solo : kind et owner_user_id sur org_governance).
DROP INDEX IF EXISTS "org_governance_owner_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "org_governance_kind_idx";--> statement-breakpoint
ALTER TABLE "org_governance" DROP CONSTRAINT IF EXISTS "org_governance_owner_user_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "org_governance" DROP COLUMN IF EXISTS "owner_user_id";--> statement-breakpoint
ALTER TABLE "org_governance" DROP COLUMN IF EXISTS "kind";
