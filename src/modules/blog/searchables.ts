/** Recherche globale admin — blog (S2) : articles (titres et extraits de toutes les traductions). */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { blogPosts } from "@database/schemas/blog.schema";

const ORDER = sql.raw(`array_position(array['fr','en','es','ar']::text[], t.locale::text)`);

export const blogSearchables = [
  defineSearchable({
    entity: "blog.post", label: L("Articles", "Posts", "Artículos", "المقالات"), table: blogPosts, permission: "blog:read",
    title: sql`coalesce((select t.title from blog_post_translations t where t.post_id = ${blogPosts.id} order by ${ORDER} limit 1), ${blogPosts.slug})`,
    subtitle: blogPosts.slug, keys: [blogPosts.slug],
    body: sql`(select string_agg(t.title || ' ' || coalesce(t.excerpt, ''), ' ') from blog_post_translations t where t.post_id = ${blogPosts.id})`,
    status: blogPosts.status, where: sql`${blogPosts.status} <> 'DELETED'`, path: adminPath("/admin/blog/", blogPosts.id, "/edit"), orgPath: true, icon: "newspaper",
  }),
];
