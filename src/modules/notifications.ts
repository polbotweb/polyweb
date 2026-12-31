/**
 * Agrégat des notifications déclarées par les modules (registre core `notifications/registry`).
 * `pnpm module:new` ajoute automatiquement le module généré entre les marqueurs.
 */
import { registerNotificationDefinitions } from "@/core/notifications/registry";
import { messagingNotifications } from "@/core/messaging/notifications";
import { moderationNotifications } from "@/core/moderation/notifications";
import { exportsNotifications } from "@/core/exports/notifications";
import { opsNotifications } from "@/core/ops/notifications";
import { blogNotifications } from "@/modules/blog/notifications/definitions";
import { servicesNotifications } from "@/modules/services/notifications/definitions";
import { salesNotifications } from "@/modules/sales/notifications/definitions";
import { forumsNotifications } from "@/modules/forums/notifications/definitions";
import { classifiedsNotifications } from "@/modules/classifieds/notifications/definitions";
import { purchasingNotifications } from "@/modules/purchasing/notifications/definitions";
import { bankingNotifications } from "@/modules/banking/notifications/definitions";
import { einvoicingNotifications } from "@/modules/einvoicing/notifications/definitions";
import { accountingNotifications } from "@/modules/accounting/notifications/definitions";
// @module-notifications:imports

export const MODULE_NOTIFICATIONS = [
  moderationNotifications,
  messagingNotifications,
  exportsNotifications,
  opsNotifications,
  blogNotifications,
  servicesNotifications,
  salesNotifications,
  forumsNotifications,
  classifiedsNotifications,
  purchasingNotifications,
  bankingNotifications,
  einvoicingNotifications,
  accountingNotifications,
  // @module-notifications:list
] as const;

export function registerModuleNotifications(): void {
  for (const entry of MODULE_NOTIFICATIONS) registerNotificationDefinitions(entry);
}
