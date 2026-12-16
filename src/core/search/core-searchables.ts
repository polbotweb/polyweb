/**
 * Entités du cœur dans la recherche globale admin (S2) : contenus, formulaires, sites, utilisateurs
 * (plateforme uniquement). Les soumissions de formulaires (données libres) et la messagerie privée
 * ne sont pas indexées.
 */
import { sql } from "drizzle-orm";
import { user } from "@database/schemas/auth.schema";
import { contentEntries, sites } from "@database/schemas/content.schema";
import { forms } from "@database/schemas/forms.schema";
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "./searchable";

const siteOrg = (siteId: typeof contentEntries.siteId | typeof forms.siteId) => sql`(select s.organization_id from sites s where s.id = ${siteId})`;
const ORDER = sql.raw(`array_position(array['fr','en','es','ar']::text[], t.locale::text)`);

export const coreSearchables = [
  defineSearchable({
    entity: "core.content", label: L("Contenus", "Content", "Contenidos", "المحتوى"), table: contentEntries, permission: "contentEntry:read", organization: siteOrg(contentEntries.siteId),
    title: sql`coalesce((select t.title from content_entry_translations t where t.entry_id = ${contentEntries.id} order by ${ORDER} limit 1), ${contentEntries.slug})`,
    subtitle: sql`(select ct.name from content_types ct where ct.id = ${contentEntries.typeId})`, keys: [contentEntries.slug],
    body: sql`(select string_agg(t.title, ' ') from content_entry_translations t where t.entry_id = ${contentEntries.id})`, status: contentEntries.status,
    path: sql`'/admin/platform/content/' || (select ct.slug from content_types ct where ct.id = ${contentEntries.typeId}) || '/' || ${contentEntries.id}`, icon: "file-text",
  }),
  defineSearchable({
    entity: "core.form", label: L("Formulaires", "Forms", "Formularios", "النماذج"), table: forms, permission: "form:read", organization: siteOrg(forms.siteId),
    title: forms.name, subtitle: forms.slug, keys: [forms.slug], body: forms.description, status: forms.status, path: adminPath("/admin/platform/forms/", forms.id), icon: "clipboard",
  }),
  defineSearchable({
    entity: "core.site", label: L("Sites", "Sites", "Sitios", "المواقع"), table: sites, permission: "site:read",
    title: sites.name, subtitle: sites.slug, keys: [sites.slug, sql`${sites.domains}::text`], path: adminPath("/admin/platform/sites/", sites.id), icon: "globe",
  }),
  defineSearchable({
    entity: "core.user", label: L("Utilisateurs", "Users", "Usuarios", "المستخدمون"), table: user, permission: "user:list", organization: sql`null`,
    title: user.name, subtitle: user.email, keys: [user.email, user.username], path: sql`'/admin/users#user-' || ${user.id}`, sensitive: true, icon: "users",
  }),
];
