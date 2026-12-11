/** Données personnelles du module « search » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { searchCurations, searchSettings, searchSynonyms } from "@/core/search/schema";

export const searchPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "search", table: searchCurations, erase: "anonymize" },
  { module: "search", table: searchSettings, erase: "anonymize" },
  { module: "search", table: searchSynonyms, erase: "anonymize" },
];
