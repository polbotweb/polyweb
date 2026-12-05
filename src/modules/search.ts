/**
 * Registre agrégé de la recherche globale admin (S1) : cœur + modules. Les marqueurs
 * `@module-search:*` sont utilisés par `pnpm module:new` pour inscrire un nouveau module.
 */
import { coreSearchables } from "@/core/search/core-searchables";
import { listSearchables, registerSearchables, type SearchableDefinition } from "@/core/search/searchable";
import { bankingSearchables } from "@/modules/banking/searchables";
import { blogSearchables } from "@/modules/blog/searchables";
import { bookingsSearchables } from "@/modules/bookings/searchables";
import { classifiedsSearchables } from "@/modules/classifieds/searchables";
import { crmSearchables } from "@/modules/crm/searchables";
import { logisticsSearchables } from "@/modules/logistics/searchables";
import { purchasingSearchables } from "@/modules/purchasing/searchables";
import { salesSearchables } from "@/modules/sales/searchables";
import { servicesSearchables } from "@/modules/services/searchables";
import { shopSearchables } from "@/modules/shop/searchables";
import { subscriptionsSearchables } from "@/modules/subscriptions/searchables";
import { taxSearchables } from "@/modules/tax/searchables";
// @module-search:imports

export const MODULE_SEARCHABLES: readonly (readonly SearchableDefinition[])[] = [
  coreSearchables,
  salesSearchables,
  crmSearchables,
  purchasingSearchables,
  logisticsSearchables,
  bookingsSearchables,
  bankingSearchables,
  shopSearchables,
  subscriptionsSearchables,
  taxSearchables,
  blogSearchables,
  servicesSearchables,
  classifiedsSearchables,
  // @module-search:list
];

/** Inscrit toutes les entités (idempotent). */
export function ensureSearchRegistered(): void {
  if (listSearchables().length) return;
  registerSearchables(MODULE_SEARCHABLES.flat());
}
