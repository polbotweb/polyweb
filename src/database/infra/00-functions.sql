-- Triggers/functions shared by Polyweb DB.
CREATE OR REPLACE FUNCTION current_user_id()
RETURNS text
LANGUAGE sql STABLE PARALLEL SAFE
SECURITY INVOKER
AS $$
    SELECT nullif(current_setting('app.current_user_id', true), '');
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql STABLE PARALLEL SAFE
SECURITY INVOKER
AS $$
    SELECT coalesce(current_setting('app.is_admin', true)::boolean, false);
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION locale_to_regconfig(loc text) RETURNS regconfig AS $$
  SELECT CASE loc
    WHEN 'fr' THEN 'french'::regconfig
    WHEN 'en' THEN 'english'::regconfig
    WHEN 'es' THEN 'spanish'::regconfig
    ELSE 'simple'::regconfig
  END
$$ LANGUAGE sql IMMUTABLE STRICT;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION extract_jsonb_text(data jsonb) RETURNS text AS $$
  SELECT coalesce(string_agg(val #>> '{}', ' '), '')
  FROM jsonb_path_query(data, 'strict $.** ? (@.type() == "string")') AS val
$$ LANGUAGE sql IMMUTABLE STRICT;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION refresh_page_search_vector() RETURNS trigger AS $$
DECLARE
  target_page_id text;
  target_locale text;
  target_title text;
  target_meta_t text;
  target_meta_d text;
  target_slug text;
  section_text text;
  cfg regconfig;
BEGIN
  IF TG_TABLE_NAME = 'page_sections' THEN target_page_id := coalesce(NEW.page_id, OLD.page_id); ELSE target_page_id := coalesce(NEW.id, OLD.id); END IF;
  SELECT locale, title, meta_title, meta_description, slug INTO target_locale, target_title, target_meta_t, target_meta_d, target_slug FROM pages WHERE id = target_page_id;
  IF target_locale IS NULL THEN RETURN NULL; END IF;
  cfg := locale_to_regconfig(target_locale);
  SELECT regexp_replace(coalesce(string_agg(extract_jsonb_text(ps.content), ' '), ''), '<[^>]+>', ' ', 'g') INTO section_text FROM page_sections ps WHERE ps.page_id = target_page_id AND ps.is_visible = true;
  UPDATE pages SET search_vector =
    setweight(to_tsvector(cfg, coalesce(target_title, '')), 'A') ||
    setweight(to_tsvector(cfg, coalesce(target_meta_t, '')), 'B') ||
    setweight(to_tsvector(cfg, coalesce(target_meta_d, '')), 'B') ||
    setweight(to_tsvector(cfg, regexp_replace(coalesce(target_slug, ''), '-', ' ', 'g')), 'C') ||
    setweight(to_tsvector(cfg, coalesce(section_text, '')), 'D')
  WHERE id = target_page_id;
  RETURN NULL;
END
$$ LANGUAGE plpgsql;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION refresh_blog_post_search_vector() RETURNS trigger AS $$
DECLARE cfg regconfig;
BEGIN
  cfg := locale_to_regconfig(NEW.locale);
  NEW.search_vector :=
    setweight(to_tsvector(cfg, coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector(cfg, coalesce(NEW.meta_title, '') || ' ' || coalesce(NEW.meta_description, '') || ' ' || coalesce(NEW.excerpt, '')), 'B') ||
    setweight(to_tsvector(cfg, regexp_replace(coalesce(NEW.slug, ''), '-', ' ', 'g')), 'C') ||
    setweight(to_tsvector(cfg, regexp_replace(coalesce(NEW.content, ''), '<[^>]+>', ' ', 'g')), 'D');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION refresh_service_search_vector() RETURNS trigger AS $$
DECLARE cfg regconfig;
BEGIN
  cfg := locale_to_regconfig(NEW.locale);
  NEW.search_vector :=
    setweight(to_tsvector(cfg, coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector(cfg, coalesce(NEW.meta_title, '') || ' ' || coalesce(NEW.meta_description, '') || ' ' || coalesce(NEW.excerpt, '')), 'B') ||
    setweight(to_tsvector(cfg, regexp_replace(coalesce(NEW.slug, ''), '-', ' ', 'g')), 'C') ||
    setweight(to_tsvector(cfg, regexp_replace(coalesce(NEW.content, ''), '<[^>]+>', ' ', 'g')), 'D');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

-- ── Fonctions métier, recherche plein texte, cascades et audit append-only ──
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE OR REPLACE FUNCTION public.audit_log_append_only()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF coalesce(current_setting('polyweb.audit_purge', true), '') = 'on' THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'audit_log est en ajout seul (DELETE interdit hors purge de rétention)' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.user_id IS NULL AND OLD.user_id IS NOT NULL
     AND (to_jsonb(NEW) - 'user_id') = (to_jsonb(OLD) - 'user_id') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'audit_log est en ajout seul (UPDATE interdit)' USING ERRCODE = 'insufficient_privilege';
END;
$function$;

CREATE OR REPLACE FUNCTION public.audit_log_no_truncate()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF coalesce(current_setting('polyweb.audit_purge', true), '') = 'on' THEN RETURN NULL; END IF;
  RAISE EXCEPTION 'audit_log est en ajout seul (TRUNCATE interdit)' USING ERRCODE = 'insufficient_privilege';
END;
$function$;

CREATE OR REPLACE FUNCTION public.classifieds_cascade_ad()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  DELETE FROM attribute_value_options WHERE resource_type = 'classifieds.ad' AND resource_id = OLD.id;
  DELETE FROM attribute_values WHERE resource_type = 'classifieds.ad' AND resource_id = OLD.id;
  DELETE FROM moderation_reports WHERE module = 'classifieds' AND target_type = 'ad' AND target_id = OLD.id;
  DELETE FROM moderation_actions WHERE module = 'classifieds' AND target_type = 'ad' AND target_id = OLD.id;
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.classifieds_cascade_category()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  DELETE FROM attribute_definitions WHERE module = 'classifieds' AND owner_type = 'category' AND owner_id = OLD.id;
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_blog_translation_organization_scope()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  parent_organization_id text;
BEGIN
  IF TG_TABLE_NAME = 'blog_post_translations' THEN
    SELECT "organization_id" INTO parent_organization_id FROM "blog_posts" WHERE "id" = NEW."post_id";
  ELSIF TG_TABLE_NAME = 'blog_category_translations' THEN
    SELECT "organization_id" INTO parent_organization_id FROM "blog_categories" WHERE "id" = NEW."category_id";
  ELSIF TG_TABLE_NAME = 'blog_tag_translations' THEN
    SELECT "organization_id" INTO parent_organization_id FROM "blog_tags" WHERE "id" = NEW."tag_id";
  END IF;
  IF NEW."organization_id" IS DISTINCT FROM parent_organization_id THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = format('%s organization_id must match its parent tenant', TG_TABLE_NAME);
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.forums_cascade_target()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE kind text := TG_ARGV[0];
BEGIN
  DELETE FROM forum_votes WHERE target_type = kind AND target_id = OLD.id;
  DELETE FROM forum_reactions WHERE target_type = kind AND target_id = OLD.id;
  DELETE FROM moderation_reports WHERE module = 'forums' AND target_type = kind AND target_id = OLD.id;
  DELETE FROM moderation_actions WHERE module = 'forums' AND target_type = kind AND target_id = OLD.id;
  IF kind = 'post' THEN
    UPDATE forum_topics SET accepted_post_id = NULL WHERE accepted_post_id = OLD.id;
  END IF;
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.immutable_unaccent(input text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE STRICT
AS $function$
  SELECT public.unaccent('public.unaccent'::regdictionary, input)
$function$;

CREATE OR REPLACE FUNCTION public.messaging_cascade_message()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  DELETE FROM moderation_reports WHERE module = 'messaging' AND target_type = 'message' AND target_id = OLD.id;
  DELETE FROM moderation_actions WHERE module = 'messaging' AND target_type = 'message' AND target_id = OLD.id;
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.moderation_cascade_target()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  DELETE FROM "moderation_reports" WHERE "module" = TG_ARGV[0] AND "target_type" = TG_ARGV[1] AND "target_id" = OLD."id";
  DELETE FROM "moderation_actions" WHERE "module" = TG_ARGV[0] AND "target_type" = TG_ARGV[1] AND "target_id" = OLD."id";
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notifications_cascade_resource()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_ARGV[2] = 'resource' THEN
    DELETE FROM "notifications" WHERE "module" = TG_ARGV[0] AND "resource_type" = TG_ARGV[1] AND "resource_id" = OLD."id";
  ELSE
    DELETE FROM "notifications" WHERE "module" = TG_ARGV[0] AND "data" ->> TG_ARGV[2] = OLD."id";
  END IF;
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.polyweb_service_locale_regconfig(locale text)
 RETURNS regconfig
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  SELECT CASE locale
    WHEN 'fr' THEN 'french'::regconfig
    WHEN 'en' THEN 'english'::regconfig
    WHEN 'es' THEN 'spanish'::regconfig
    ELSE 'simple'::regconfig
  END;
$function$;

CREATE OR REPLACE FUNCTION public.polyweb_service_translation_search_vector()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW."search_vector" :=
    setweight(to_tsvector("polyweb_service_locale_regconfig"(NEW."locale"), coalesce(NEW."title", '')), 'A') ||
    setweight(to_tsvector("polyweb_service_locale_regconfig"(NEW."locale"), coalesce(NEW."excerpt", '')), 'B') ||
    setweight(to_tsvector("polyweb_service_locale_regconfig"(NEW."locale"), coalesce(NEW."content", '')), 'C');
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.search_norm(input text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  SELECT translate(lower(immutable_unaccent(coalesce(input, ''))), 'أإآٱىةًٌٍَُِّْـ', 'اااايه')
$function$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_ts_config WHERE cfgname = 'arabic') THEN
    EXECUTE $f$
      CREATE OR REPLACE FUNCTION public.search_regconfig(loc text) RETURNS regconfig LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $b$
        SELECT CASE loc WHEN 'fr' THEN 'french'::regconfig WHEN 'en' THEN 'english'::regconfig WHEN 'es' THEN 'spanish'::regconfig WHEN 'ar' THEN 'arabic'::regconfig ELSE 'simple'::regconfig END
      $b$;
    $f$;
  ELSE
    EXECUTE $f$
      CREATE OR REPLACE FUNCTION public.search_regconfig(loc text) RETURNS regconfig LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $b$
        SELECT CASE loc WHEN 'fr' THEN 'french'::regconfig WHEN 'en' THEN 'english'::regconfig WHEN 'es' THEN 'spanish'::regconfig ELSE 'simple'::regconfig END
      $b$;
    $f$;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.search_tsv(cfg regconfig, a text, b text, c text, d text)
 RETURNS tsvector
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  SELECT setweight(to_tsvector(cfg, immutable_unaccent(coalesce(a, ''))), 'A')
      || setweight(to_tsvector(cfg, immutable_unaccent(coalesce(b, ''))), 'B')
      || setweight(to_tsvector(cfg, immutable_unaccent(coalesce(c, ''))), 'C')
      || setweight(to_tsvector(cfg, immutable_unaccent(coalesce(d, ''))), 'D')
$function$;
