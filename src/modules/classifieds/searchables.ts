/**
 * Recherche globale admin — petites annonces (S2) : annonces (titre, ville). Pas de page de détail
 * admin : le lien ouvre la liste de modération filtrée sur l'annonce.
 */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { defineSearchable } from "@/core/search/searchable";
import { classifiedAds } from "@/modules/classifieds/schema";
import { CLASSIFIEDS_AD_PUBLISHED_EVENT } from "@/modules/classifieds/domain/events";

export const classifiedsSearchables = [
  defineSearchable({
    entity: "classifieds.ad", label: L("Annonces", "Ads", "Anuncios", "الإعلانات"), table: classifiedAds, permission: "classifieds:read",
    title: classifiedAds.title, subtitle: sql`concat_ws(' · ', ${classifiedAds.city}, ${classifiedAds.postalCode})`, keys: [classifiedAds.slug], body: sql`left(${classifiedAds.body}, 4000)`,
    status: classifiedAds.lifecycle, tags: classifiedAds.kind, path: sql`'/admin/classifieds/ads?q=' || ${classifiedAds.slug}`, icon: "megaphone",
    events: [CLASSIFIEDS_AD_PUBLISHED_EVENT], eventIdField: "adId",
  }),
];
