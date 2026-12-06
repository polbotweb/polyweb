/** Données personnelles du module « accounting » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { accountingAccounts, accountingSettings } from "@/core/accounting/schema";

export const accountingPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "accounting", table: accountingAccounts, erase: "anonymize" },
  { module: "accounting", table: accountingSettings, erase: "anonymize" },
];
