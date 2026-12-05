/** Recherche globale admin — services (S2) : services (titres et extraits de toutes les traductions). */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { services } from "@database/schemas/services.schema";

const ORDER = sql.raw(`array_position(array['fr','en','es','ar']::text[], t.locale::text)`);

export const servicesSearchables = [
  defineSearchable({
    entity: "services.service", label: L("Services", "Services", "Servicios", "الخدمات"), table: services, permission: "service:read",
    title: sql`coalesce((select t.title from service_translations t where t.service_id = ${services.id} order by ${ORDER} limit 1), ${services.slug})`,
    subtitle: services.slug, keys: [services.slug],
    body: sql`(select string_agg(t.title || ' ' || coalesce(t.excerpt, '') || ' ' || coalesce(t.location_label, ''), ' ') from service_translations t where t.service_id = ${services.id})`,
    status: services.status, where: sql`${services.status} <> 'DELETED'`, path: adminPath("/admin/services/", services.id, "/edit"), orgPath: true, icon: "briefcase",
  }),
];
