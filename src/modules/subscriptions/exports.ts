/** Exports abonnements (E12) — abonnements, formules, prix. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { tableExport } from "@/core/exports/table";
import { subscriptionPlans, subscriptionPrices, subscriptions } from "@/modules/subscriptions/schema";

const permission = { namespace: "subscriptions", action: "export" } as const;

export const subscriptionsExports = [
  tableExport({ id: "subscriptions.subscriptions", label: L("Abonnements", "Subscriptions", "Suscripciones", "الاشتراكات"), permission, table: subscriptions, computed: { planName: { sql: sql`(select p.name from subscription_plans p where p.id = ${subscriptions.planId})` } }, searchColumns: ["customerName", "customerEmail"] }),
  tableExport({ id: "subscriptions.plans", label: L("Formules", "Plans", "Planes", "الخطط"), permission, table: subscriptionPlans }),
  tableExport({ id: "subscriptions.prices", label: L("Prix des formules", "Plan prices", "Precios de los planes", "أسعار الخطط"), permission, table: subscriptionPrices, computed: { planName: { sql: sql`(select p.name from subscription_plans p where p.id = ${subscriptionPrices.planId})` } } }),
];
