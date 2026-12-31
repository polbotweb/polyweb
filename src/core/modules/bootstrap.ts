import { registerModule } from "./module-registry";
import { blogModule } from "@/modules/blog/module";
import { servicesModule } from "@/modules/services/module";
import { paymentsModule } from "@/modules/payments/module";
import { contentModule } from "@/modules/content/module";
import { eventsModule } from "@/modules/events/module";
import { shopModule } from "@/modules/shop/module";
import { taxModule } from "@/modules/tax/module";
import { salesModule } from "@/modules/sales/module";
import { crmModule } from "@/modules/crm/module";
import { logisticsModule } from "@/modules/logistics/module";
import { purchasingModule } from "@/modules/purchasing/module";
import { subscriptionsModule } from "@/modules/subscriptions/module";
import { registerSubscriptions } from "@/modules/subscriptions/register";
import { bookingsModule } from "@/modules/bookings/module";
import { coursesModule } from "@/modules/courses/module";
import { formationsModule } from "@/modules/formations/module";
import { classifiedsModule } from "@/modules/classifieds/module";
import { bankingModule } from "@/modules/banking/module";
import { einvoicingModule } from "@/modules/einvoicing/module";
import { accountingModule } from "@/modules/accounting/module";
import { bankingApi } from "@/modules/banking/api/public-api";
import { einvoicingApi } from "@/modules/einvoicing/api/public-api";
import { accountingApi } from "@/modules/accounting/api/public-api";
import { registerAccountingEventHandlers } from "@/modules/accounting/services/imputation.service";
import { registerBankingReconciliation } from "@/modules/banking/reconciliation";
import { registerSalesReconciliation } from "@/modules/sales/reconciliation";
import { registerPurchasingReconciliation } from "@/modules/purchasing/reconciliation";
import { registerInternalLinkResolver } from "@/lib/content/internal-link-resolver";
import { blogInternalLinkResolver } from "@/lib/blog/blog-internal-link";
import { serviceInternalLinkResolver } from "@/lib/services/services-internal-link";
import { registerSearchResource } from "@/core/search/registry";
import { registerWebhookDispatcher } from "@/modules/webhooks/subscribe";
import { registerModuleNotifications } from "@/modules/notifications";
import { registerModerationTargets } from "@/modules/moderation";
import { registerNotificationSubscriber } from "@/core/notifications/subscriber";
import { registerSearchIndexer } from "@/lib/search/indexer";
import { registerBookingPayments } from "@/modules/bookings/payments";
import { registerSalesPayments } from "@/modules/sales/payments";
import { registerShopPayments } from "@/modules/shop/payments";
import { registerRefundsCore } from "@/core/refunds";
import { registerBookingRefunds } from "@/modules/bookings/refunds";
import { registerSalesRefunds } from "@/modules/sales/refunds";
import { registerShopRefunds } from "@/modules/shop/refunds";
import { registerModuleApi } from "@/core/api/registry";
import { bookingsApi } from "@/modules/bookings/api/public-api";
import { crmApi } from "@/modules/crm/api/public-api";
import { logisticsApi } from "@/modules/logistics/api/public-api";
import { salesApi } from "@/modules/sales/api/public-api";
import { shopApi } from "@/modules/shop/api/public-api";
import { subscriptionsApi } from "@/modules/subscriptions/api/public-api";

let bootstrapped = false;

export function bootstrapModules(): void {
  if (bootstrapped) return;
  registerModule(blogModule);
  registerModule(servicesModule);
  registerModule(contentModule);
  registerModule(eventsModule);
  registerModule(shopModule);
  registerModule(taxModule);
  registerModule(salesModule);
  registerModule(crmModule);
  registerModule(logisticsModule);
  registerModule(purchasingModule);
  registerModule(subscriptionsModule);
  registerModule(bookingsModule);
  registerModule(coursesModule);
  registerModule(formationsModule);
  registerModule(classifiedsModule);
  registerModule(bankingModule);
  registerModule(einvoicingModule);
  registerModule(accountingModule);
  // Modules optionnels, activés par variable d'environnement
  if (process.env.PAYMENTS_ENABLED === "true") registerModule(paymentsModule);
  if (blogModule.searchDefinition) registerSearchResource(blogModule.searchDefinition);
  if (servicesModule.searchDefinition) registerSearchResource(servicesModule.searchDefinition);
  if (classifiedsModule.searchDefinition) registerSearchResource(classifiedsModule.searchDefinition);
  registerInternalLinkResolver(blogInternalLinkResolver);
  registerInternalLinkResolver(serviceInternalLinkResolver);
  // API publique v1 + événements webhooks : chaque module déclare ses ressources, scopes et événements.
  for (const api of [salesApi, shopApi, logisticsApi, crmApi, bookingsApi, subscriptionsApi, bankingApi, einvoicingApi, accountingApi]) registerModuleApi(api);
  registerAccountingEventHandlers();
  // Rapprochement bancaire : sources de pièces déclarées par chaque module propriétaire (core/reconciliation).
  registerSalesReconciliation();
  registerPurchasingReconciliation();
  registerBankingReconciliation();
  registerWebhookDispatcher();
  // Notifications : types déclarés par module + abonné du bus (event_outbox → notifications).
  // Modération générique : cibles déclarées par module (registre core/moderation).
  registerModerationTargets();
  registerModuleNotifications();
  registerNotificationSubscriber();
  registerSearchIndexer();
  // Objets payables en ligne (core/payments) : sans effet tant que PAYMENTS_ENABLED est faux.
  registerBookingPayments();
  registerSalesPayments();
  registerShopPayments();
  // Remboursements (core/refunds) : webhooks fournisseur + réactions par objet.
  registerRefundsCore();
  registerBookingRefunds();
  registerSalesRefunds();
  registerShopRefunds();
  // Abonnements : événements fournisseur `kind = subscription` (core/payments subscription-sink).
  registerSubscriptions();
  bootstrapped = true;
}