/** Données personnelles du module « services » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { serviceComments, serviceFavorites, serviceLocks, serviceReactions, serviceReviewHelpful, serviceReviews, serviceRevisions, services } from "@database/schemas";

export const servicesPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "services", table: serviceComments, erase: "anonymize" },
  { module: "services", table: serviceFavorites, erase: "delete" },
  { module: "services", table: serviceLocks, erase: "delete", export: false },
  { module: "services", table: serviceReactions, erase: "delete" },
  { module: "services", table: serviceReviewHelpful, erase: "delete" },
  { module: "services", table: serviceReviews, erase: "anonymize" },
  { module: "services", table: serviceRevisions, erase: "delete" },
  { module: "services", table: services, erase: "anonymize" },
];
