/**
 * Agrégat des exports déclarés par les modules (registre core `exports/registry`) — serveur
 * uniquement. `pnpm module:new` ajoute automatiquement le module généré entre les marqueurs.
 * `ensureExportsRegistered()` est idempotent (appelé par les routes, le worker et les tests).
 */
import { listExports, registerExports } from "@/core/exports/registry";
import type { ExportDefinition } from "@/core/exports/registry";
import { coreExports } from "@/core/exports/core-exports";
import { blogExports } from "@/modules/blog/exports";
import { servicesExports } from "@/modules/services/exports";
import { eventsExports } from "@/modules/events/exports";
import { formationsExports } from "@/modules/formations/exports";
import { coursesExports } from "@/modules/courses/exports";
import { shopExports } from "@/modules/shop/exports";
import { taxExports } from "@/modules/tax/exports";
import { salesExports } from "@/modules/sales/exports";
import { crmExports } from "@/modules/crm/exports";
import { logisticsExports } from "@/modules/logistics/exports";
import { purchasingExports } from "@/modules/purchasing/exports";
import { subscriptionsExports } from "@/modules/subscriptions/exports";
import { bookingsExports } from "@/modules/bookings/exports";
import { forumsExports } from "@/modules/forums/exports";
import { classifiedsExports } from "@/modules/classifieds/exports";
import { bankingExports } from "@/modules/banking/exports";
import { einvoicingExports } from "@/modules/einvoicing/exports";
import { accountingExports } from "@/modules/accounting/exports";
// @module-exports:imports

export const MODULE_EXPORTS: readonly (readonly ExportDefinition[])[] = [
  coreExports,
  blogExports,
  servicesExports,
  eventsExports,
  formationsExports,
  coursesExports,
  shopExports,
  taxExports,
  salesExports,
  crmExports,
  logisticsExports,
  purchasingExports,
  subscriptionsExports,
  bookingsExports,
  forumsExports,
  classifiedsExports,
  bankingExports,
  einvoicingExports,
  accountingExports,
  // @module-exports:list
];

let registered = false;
export const ensureExportsRegistered = (): void => {
  if (registered && listExports().length) return;
  for (const list of MODULE_EXPORTS) registerExports(list);
  registered = true;
};
