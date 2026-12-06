/** Données personnelles du module « ops » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { cookieConsents, opsSettings, personalDataRequests } from "@/core/ops/schema";

export const opsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "ops", table: cookieConsents, erase: "delete" },
  { module: "ops", table: opsSettings, erase: "anonymize" },
  { module: "ops", table: personalDataRequests, erase: "delete" },
];
