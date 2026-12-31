/**
 * Registre agrégé de la recherche globale admin (S1) : cœur + modules. Les marqueurs
 * `@module-search:*` sont utilisés par `pnpm module:new` pour inscrire un nouveau module.
 */
import { coreSearchables } from "@/core/search/core-searchables";
import { listSearchables, registerSearchables, type SearchableDefinition } from "@/core/search/searchable";
import { installSearchSubscriber } from "@/core/search/server/indexer";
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
import { einvoicingSearchables } from "@/modules/einvoicing/searchables";
import { accountingSearchables } from "@/modules/accounting/searchables";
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
  einvoicingSearchables,
  accountingSearchables,
  // @module-search:list
];

/** Inscrit toutes les entités et l'abonné temps réel (idempotent, appelé par les routes). */
export function ensureSearchRegistered(): void {
  if (!listSearchables().length) registerSearchables(MODULE_SEARCHABLES.flat());
  installSearchSubscriber();
}
