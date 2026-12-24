-- ═══════════════════════════════════════════════════════════════════════════════
-- 04-rls.sql : Défense en profondeur PostgreSQL Row-Level Security (Phase 0A, D1)
-- Idempotent : peut être rejoué librement via pnpm db:infra.
-- ═══════════════════════════════════════════════════════════════════════════════

-- 1. Rôle applicatif sans privilège BYPASSRLS (utilisable via SET LOCAL ROLE dans withTenantTransaction)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'polyweb_tenant') THEN
    CREATE ROLE polyweb_tenant NOLOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
  ELSE
    ALTER ROLE polyweb_tenant NOLOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO polyweb_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO polyweb_tenant;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO polyweb_tenant;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO polyweb_tenant;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO polyweb_tenant;

-- 2. Fonctions de contexte RLS (lues uniquement depuis les GUC locaux de la transaction)
CREATE OR REPLACE FUNCTION public.app_current_org_id()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT nullif(current_setting('app.current_org_id', true), '')
$$;

CREATE OR REPLACE FUNCTION public.app_rls_enforced()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT coalesce(nullif(current_setting('app.rls_enforced', true), ''), 'false') = 'true'
$$;

CREATE OR REPLACE FUNCTION public.app_tenant_matches(row_org_id text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    NOT public.app_rls_enforced()
    OR (
      CASE
        WHEN public.app_current_org_id() = '__platform__' THEN row_org_id IS NULL
        WHEN public.app_current_org_id() IS NOT NULL THEN row_org_id = public.app_current_org_id()
        ELSE false
      END
    )
$$;

GRANT EXECUTE ON FUNCTION public.app_current_org_id() TO polyweb_tenant;
GRANT EXECUTE ON FUNCTION public.app_rls_enforced() TO polyweb_tenant;
GRANT EXECUTE ON FUNCTION public.app_tenant_matches(text) TO polyweb_tenant;

-- 3. Activation RLS + FORCE RLS + politique uniforme sur TOUTES les tables métier
--    portant une colonne organization_id (hors tables internes Drizzle / Better Auth).
DO $$
DECLARE
  rec record;
BEGIN
  FOR rec IN
    SELECT DISTINCT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema AND t.table_name = c.table_name
    WHERE c.table_schema = 'public'
      AND t.table_type = 'BASE TABLE'
      AND c.column_name = 'organization_id'
      AND c.table_name NOT IN ('__drizzle_migrations')
    ORDER BY c.table_name
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', rec.table_name);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', rec.table_name);
    EXECUTE format('DROP POLICY IF EXISTS polyweb_tenant_isolation ON public.%I', rec.table_name);
    EXECUTE format(
      'CREATE POLICY polyweb_tenant_isolation ON public.%I FOR ALL USING (public.app_tenant_matches(organization_id)) WITH CHECK (public.app_tenant_matches(organization_id))',
      rec.table_name
    );
  END LOOP;
END
$$;
