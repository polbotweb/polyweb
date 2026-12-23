-- Triggers updated_at automatiques.
DO $$
DECLARE
    r record;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('"user"', 'trigger_user_updated_at'),
            ('organization', 'trigger_organization_updated_at'),
            ('navigation_menus', 'trigger_navigation_menus_updated_at'),
            ('navigation_items', 'trigger_navigation_items_updated_at'),
            ('pages', 'trigger_pages_updated_at'),
            ('page_sections', 'trigger_page_sections_updated_at'),
            ('site_settings', 'trigger_site_settings_updated_at'),
            ('social_links', 'trigger_social_links_updated_at'),
            ('contact_info', 'trigger_contact_info_updated_at'),
            ('opening_hours', 'trigger_opening_hours_updated_at'),
            ('theme_settings', 'trigger_theme_settings_updated_at')
        ) AS t(tbl, trig)
    LOOP
        IF to_regclass(r.tbl) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = r.trig) THEN
            EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', r.trig, r.tbl);
        END IF;
    END LOOP;
END $$;
--> statement-breakpoint

DO $$
BEGIN
    IF to_regclass('pages') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'pages_search_vector_update') THEN
        CREATE TRIGGER pages_search_vector_update AFTER INSERT OR UPDATE OF title, meta_title, meta_description, slug, locale ON pages FOR EACH ROW EXECUTE FUNCTION refresh_page_search_vector();
    END IF;
    IF to_regclass('page_sections') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'page_sections_search_vector_update') THEN
        CREATE TRIGGER page_sections_search_vector_update AFTER INSERT OR UPDATE OR DELETE ON page_sections FOR EACH ROW EXECUTE FUNCTION refresh_page_search_vector();
    END IF;
    IF to_regclass('blog_post_translations') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'blog_post_translations_search_vector_update') THEN
        CREATE TRIGGER blog_post_translations_search_vector_update BEFORE INSERT OR UPDATE OF title, slug, excerpt, meta_title, meta_description, content, locale ON blog_post_translations FOR EACH ROW EXECUTE FUNCTION refresh_blog_post_search_vector();
    END IF;
    IF to_regclass('service_translations') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'service_translations_search_vector_update') THEN
        CREATE TRIGGER service_translations_search_vector_update BEFORE INSERT OR UPDATE OF title, slug, excerpt, meta_title, meta_description, content, locale ON service_translations FOR EACH ROW EXECUTE FUNCTION refresh_service_search_vector();
    END IF;
END $$;

-- ── Triggers métier, cascades, recherche plein texte et audit append-only ──
DROP TRIGGER IF EXISTS audit_log_append_only_trg ON public.audit_log;
CREATE TRIGGER audit_log_append_only_trg BEFORE DELETE OR UPDATE ON public.audit_log FOR EACH ROW EXECUTE FUNCTION public.audit_log_append_only();

DROP TRIGGER IF EXISTS audit_log_no_truncate_trg ON public.audit_log;
CREATE TRIGGER audit_log_no_truncate_trg BEFORE TRUNCATE ON public.audit_log FOR EACH STATEMENT EXECUTE FUNCTION public.audit_log_no_truncate();

DROP TRIGGER IF EXISTS blog_category_translations_tenant_check ON public.blog_category_translations;
CREATE TRIGGER blog_category_translations_tenant_check BEFORE INSERT OR UPDATE OF category_id, organization_id ON public.blog_category_translations FOR EACH ROW EXECUTE FUNCTION public.enforce_blog_translation_organization_scope();

DROP TRIGGER IF EXISTS blog_comments_moderation_cascade ON public.blog_comments;
CREATE TRIGGER blog_comments_moderation_cascade AFTER DELETE ON public.blog_comments FOR EACH ROW EXECUTE FUNCTION public.moderation_cascade_target('blog', 'comment');

DROP TRIGGER IF EXISTS blog_comments_notifications_cascade ON public.blog_comments;
CREATE TRIGGER blog_comments_notifications_cascade AFTER DELETE ON public.blog_comments FOR EACH ROW EXECUTE FUNCTION public.notifications_cascade_resource('blog', 'post', 'commentId');

DROP TRIGGER IF EXISTS blog_post_reviews_moderation_cascade ON public.blog_post_reviews;
CREATE TRIGGER blog_post_reviews_moderation_cascade AFTER DELETE ON public.blog_post_reviews FOR EACH ROW EXECUTE FUNCTION public.moderation_cascade_target('blog', 'review');

DROP TRIGGER IF EXISTS blog_post_reviews_notifications_cascade ON public.blog_post_reviews;
CREATE TRIGGER blog_post_reviews_notifications_cascade AFTER DELETE ON public.blog_post_reviews FOR EACH ROW EXECUTE FUNCTION public.notifications_cascade_resource('blog', 'post', 'reviewId');

DROP TRIGGER IF EXISTS blog_post_translations_tenant_check ON public.blog_post_translations;
CREATE TRIGGER blog_post_translations_tenant_check BEFORE INSERT OR UPDATE OF post_id, organization_id ON public.blog_post_translations FOR EACH ROW EXECUTE FUNCTION public.enforce_blog_translation_organization_scope();

DROP TRIGGER IF EXISTS blog_posts_moderation_cascade ON public.blog_posts;
CREATE TRIGGER blog_posts_moderation_cascade AFTER DELETE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION public.moderation_cascade_target('blog', 'post');

DROP TRIGGER IF EXISTS blog_posts_notifications_cascade ON public.blog_posts;
CREATE TRIGGER blog_posts_notifications_cascade AFTER DELETE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION public.notifications_cascade_resource('blog', 'post', 'resource');

DROP TRIGGER IF EXISTS blog_tag_translations_tenant_check ON public.blog_tag_translations;
CREATE TRIGGER blog_tag_translations_tenant_check BEFORE INSERT OR UPDATE OF tag_id, organization_id ON public.blog_tag_translations FOR EACH ROW EXECUTE FUNCTION public.enforce_blog_translation_organization_scope();

DROP TRIGGER IF EXISTS classified_ads_cascade ON public.classified_ads;
CREATE TRIGGER classified_ads_cascade AFTER DELETE ON public.classified_ads FOR EACH ROW EXECUTE FUNCTION public.classifieds_cascade_ad();

DROP TRIGGER IF EXISTS classified_categories_cascade ON public.classified_categories;
CREATE TRIGGER classified_categories_cascade AFTER DELETE ON public.classified_categories FOR EACH ROW EXECUTE FUNCTION public.classifieds_cascade_category();

DROP TRIGGER IF EXISTS forum_posts_cascade ON public.forum_posts;
CREATE TRIGGER forum_posts_cascade AFTER DELETE ON public.forum_posts FOR EACH ROW EXECUTE FUNCTION public.forums_cascade_target('post');

DROP TRIGGER IF EXISTS forum_topics_cascade ON public.forum_topics;
CREATE TRIGGER forum_topics_cascade AFTER DELETE ON public.forum_topics FOR EACH ROW EXECUTE FUNCTION public.forums_cascade_target('topic');

DROP TRIGGER IF EXISTS messaging_messages_moderation_cascade ON public.messaging_messages;
CREATE TRIGGER messaging_messages_moderation_cascade AFTER DELETE ON public.messaging_messages FOR EACH ROW EXECUTE FUNCTION public.messaging_cascade_message();

DROP TRIGGER IF EXISTS service_comments_moderation_cascade ON public.service_comments;
CREATE TRIGGER service_comments_moderation_cascade AFTER DELETE ON public.service_comments FOR EACH ROW EXECUTE FUNCTION public.moderation_cascade_target('services', 'comment');

DROP TRIGGER IF EXISTS service_comments_notifications_cascade ON public.service_comments;
CREATE TRIGGER service_comments_notifications_cascade AFTER DELETE ON public.service_comments FOR EACH ROW EXECUTE FUNCTION public.notifications_cascade_resource('services', 'service', 'commentId');

DROP TRIGGER IF EXISTS service_reviews_moderation_cascade ON public.service_reviews;
CREATE TRIGGER service_reviews_moderation_cascade AFTER DELETE ON public.service_reviews FOR EACH ROW EXECUTE FUNCTION public.moderation_cascade_target('services', 'review');

DROP TRIGGER IF EXISTS service_reviews_notifications_cascade ON public.service_reviews;
CREATE TRIGGER service_reviews_notifications_cascade AFTER DELETE ON public.service_reviews FOR EACH ROW EXECUTE FUNCTION public.notifications_cascade_resource('services', 'service', 'reviewId');

DROP TRIGGER IF EXISTS polyweb_service_translation_search_vector_trg ON public.service_translations;
CREATE TRIGGER polyweb_service_translation_search_vector_trg BEFORE INSERT OR UPDATE OF locale, title, excerpt, content ON public.service_translations FOR EACH ROW EXECUTE FUNCTION public.polyweb_service_translation_search_vector();

DROP TRIGGER IF EXISTS services_moderation_cascade ON public.services;
CREATE TRIGGER services_moderation_cascade AFTER DELETE ON public.services FOR EACH ROW EXECUTE FUNCTION public.moderation_cascade_target('services', 'service');

DROP TRIGGER IF EXISTS services_notifications_cascade ON public.services;
CREATE TRIGGER services_notifications_cascade AFTER DELETE ON public.services FOR EACH ROW EXECUTE FUNCTION public.notifications_cascade_resource('services', 'service', 'resource');
