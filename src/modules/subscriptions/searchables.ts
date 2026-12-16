/** Recherche globale admin — abonnements (S2) : abonnements (client), formules. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { subscriptionPlans, subscriptions } from "@/modules/subscriptions/schema";

export const subscriptionsSearchables = [
  defineSearchable({
    entity: "subscriptions.subscription", label: L("Abonnements", "Subscriptions", "Suscripciones", "الاشتراكات"), table: subscriptions, permission: "subscriptions:read",
    title: subscriptions.customerName, subtitle: sql`(select p.name from subscription_plans p where p.id = ${subscriptions.planId})`, keys: [subscriptions.customerEmail, subscriptions.providerSubscriptionId],
    status: subscriptions.status, path: adminPath("/admin/subscriptions/", subscriptions.id), sensitive: true, icon: "repeat",
  }),
  defineSearchable({
    entity: "subscriptions.plan", label: L("Formules", "Plans", "Planes", "الخطط"), table: subscriptionPlans, permission: "subscriptions:read",
    title: subscriptionPlans.name, subtitle: subscriptionPlans.slug, keys: [subscriptionPlans.slug], body: subscriptionPlans.description,
    path: adminPath("/admin/subscriptions/plans/", subscriptionPlans.id), icon: "layers",
  }),
];
