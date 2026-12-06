/** Données personnelles du module « banking » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { bankAccounts, bankCsvProfiles, bankFeedConnections, bankImports, bankLedgerEntries, bankReconciliations, bankRules, bankSettings } from "@/modules/banking/schema";

export const bankingPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "banking", table: bankAccounts, erase: "anonymize" },
  { module: "banking", table: bankCsvProfiles, erase: "anonymize" },
  { module: "banking", table: bankFeedConnections, erase: "anonymize" },
  { module: "banking", table: bankImports, erase: "anonymize" },
  { module: "banking", table: bankLedgerEntries, erase: "retain", reason: "Écriture bancaire : conservation 10 ans." },
  { module: "banking", table: bankReconciliations, erase: "retain", reason: "Rapprochement bancaire : pièce comptable, conservation 10 ans." },
  { module: "banking", table: bankRules, erase: "anonymize" },
  { module: "banking", table: bankSettings, erase: "anonymize" },
];
