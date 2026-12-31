/**
 * Agrégat des déclarations de données personnelles (H18) — registre core `privacy/registry`.
 * Chaque module déclare ses tables dans `src/modules/<module>/privacy.ts` ; `pnpm module:new`
 * ajoute automatiquement le module généré entre les marqueurs. Idempotent.
 */
import { registerPersonalData } from "@/core/privacy/registry";
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { accountingPersonalData } from "@/core/privacy/declarations/accounting";
import { approvalsPersonalData } from "@/core/privacy/declarations/approvals";
import { corePersonalData } from "@/core/privacy/declarations/core";
import { exportsPersonalData } from "@/core/privacy/declarations/exports";
import { opsPersonalData } from "@/core/privacy/declarations/ops";
import { searchPersonalData } from "@/core/privacy/declarations/search";
import { tenancyPersonalData } from "@/core/privacy/declarations/tenancy";
import { bankingPersonalData } from "@/modules/banking/privacy";
import { blogPersonalData } from "@/modules/blog/privacy";
import { bookingsPersonalData } from "@/modules/bookings/privacy";
import { classifiedsPersonalData } from "@/modules/classifieds/privacy";
import { coursesPersonalData } from "@/modules/courses/privacy";
import { crmPersonalData } from "@/modules/crm/privacy";
import { eventsPersonalData } from "@/modules/events/privacy";
import { formationsPersonalData } from "@/modules/formations/privacy";
import { forumsPersonalData } from "@/modules/forums/privacy";
import { logisticsPersonalData } from "@/modules/logistics/privacy";
import { messagingPersonalData } from "@/modules/messaging/privacy";
import { purchasingPersonalData } from "@/modules/purchasing/privacy";
import { salesPersonalData } from "@/modules/sales/privacy";
import { servicesPersonalData } from "@/modules/services/privacy";
import { shopPersonalData } from "@/modules/shop/privacy";
import { subscriptionsPersonalData } from "@/modules/subscriptions/privacy";
import { taxPersonalData } from "@/modules/tax/privacy";
import { einvoicingPersonalData } from "@/modules/einvoicing/privacy";
import { accountingPersonalData as accountingModulePersonalData } from "@/modules/accounting/privacy";
// @module-privacy:imports

export const MODULE_PERSONAL_DATA: readonly (readonly PersonalDataDeclaration[])[] = [
  accountingPersonalData,
  approvalsPersonalData,
  corePersonalData,
  exportsPersonalData,
  opsPersonalData,
  searchPersonalData,
  tenancyPersonalData,
  bankingPersonalData,
  blogPersonalData,
  bookingsPersonalData,
  classifiedsPersonalData,
  coursesPersonalData,
  crmPersonalData,
  eventsPersonalData,
  formationsPersonalData,
  forumsPersonalData,
  logisticsPersonalData,
  messagingPersonalData,
  purchasingPersonalData,
  salesPersonalData,
  servicesPersonalData,
  shopPersonalData,
  subscriptionsPersonalData,
  taxPersonalData,
  einvoicingPersonalData,
    accountingModulePersonalData,
  // @module-privacy:list
];

let registered = false;
export function ensurePersonalDataRegistered(): void {
  if (registered) return;
  registered = true;
  for (const declarations of MODULE_PERSONAL_DATA) registerPersonalData(...declarations);
}
