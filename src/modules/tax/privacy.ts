/** Données personnelles du module « tax » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { tax, taxRateLocks, taxRateRevisions } from "@/modules/tax/schema";

export const taxPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "tax", table: taxRateLocks, erase: "delete", export: false },
  { module: "tax", table: taxRateRevisions, erase: "anonymize" },
  { module: "tax", table: tax, erase: "anonymize" },
];
