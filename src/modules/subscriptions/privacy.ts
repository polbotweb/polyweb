/** Données personnelles du module « subscriptions » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { subscriptionPlans, subscriptions } from "@/modules/subscriptions/schema";

export const subscriptionsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "subscriptions", table: subscriptionPlans, erase: "anonymize" },
  { module: "subscriptions", table: subscriptions, erase: "retain", reason: "Contrat et facturation d’abonnement : conservation 10 ans." },
];
