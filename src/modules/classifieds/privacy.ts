/** Données personnelles du module « classifieds » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { classifiedAds, classifiedFavorites, classifiedInquiries, classifiedSavedSearches, classifiedSiteSettings } from "@/modules/classifieds/schema";

export const classifiedsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "classifieds", table: classifiedAds, erase: "anonymize" },
  { module: "classifieds", table: classifiedFavorites, erase: "delete" },
  { module: "classifieds", table: classifiedInquiries, erase: "delete" },
  { module: "classifieds", table: classifiedSavedSearches, erase: "delete" },
  { module: "classifieds", table: classifiedSiteSettings, erase: "anonymize" },
];
