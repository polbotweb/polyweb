ALTER TABLE "org_governance" ADD COLUMN "kind" text DEFAULT 'organization' NOT NULL;--> statement-breakpoint
ALTER TABLE "org_governance" ADD COLUMN "owner_user_id" text;--> statement-breakpoint
ALTER TABLE "org_governance" ADD CONSTRAINT "org_governance_owner_user_id_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "org_governance_kind_idx" ON "org_governance" USING btree ("kind");--> statement-breakpoint
CREATE INDEX "org_governance_owner_idx" ON "org_governance" USING btree ("owner_user_id");

--> statement-breakpoint
-- Backfill idempotent : crée un espace personnel (Mode Solo, kind = 'personal') pour chaque utilisateur existant qui n'en a pas encore.
DO $$
DECLARE
  u record;
  v_slug text;
  v_org_id text;
  v_name text;
BEGIN
  FOR u IN
    SELECT usr.id, usr.name, usr.email
    FROM "user" usr
    WHERE NOT EXISTS (
      SELECT 1 FROM "org_governance" g
      WHERE g.owner_user_id = usr.id AND g.kind = 'personal'
    )
  LOOP
    v_slug := 'perso-' || left(md5(u.id), 12);
    v_name := coalesce(nullif(trim(u.name), ''), split_part(coalesce(u.email, ''), '@', 1), 'Mon espace');

    SELECT id INTO v_org_id FROM "organization" WHERE slug = v_slug LIMIT 1;
    IF v_org_id IS NULL THEN
      v_org_id := gen_random_uuid()::text;
      INSERT INTO "organization" ("id", "name", "slug", "created_at")
      VALUES (v_org_id, v_name, v_slug, now())
      ON CONFLICT ("slug") DO NOTHING;
      SELECT id INTO v_org_id FROM "organization" WHERE slug = v_slug LIMIT 1;
    END IF;

    IF v_org_id IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM "member" WHERE organization_id = v_org_id AND user_id = u.id) THEN
        INSERT INTO "member" ("id", "organization_id", "user_id", "role", "created_at")
        VALUES (gen_random_uuid()::text, v_org_id, u.id, 'owner', now());
      END IF;
      INSERT INTO "org_governance" ("organization_id", "kind", "owner_user_id", "status", "plan", "created_at", "updated_at")
      VALUES (v_org_id, 'personal', u.id, 'active', 'standard', now(), now())
      ON CONFLICT ("organization_id") DO NOTHING;
    END IF;
  END LOOP;
END
$$;
