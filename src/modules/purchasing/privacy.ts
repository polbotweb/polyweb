/** Données personnelles du module « purchasing » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { purchasing, purchasingOrderLocks, purchasingOrderRevisions, purchasingReceipts } from "@/modules/purchasing/schema";
import { purchasingEinvoiceImports, purchasingInvoiceLocks, purchasingInvoiceRevisions, purchasingInvoices, purchasingLandedCosts, purchasingPayments, purchasingPunchoutSessions, purchasingQualityChecks, purchasingReturns, purchasingSepaExports, purchasingSettings } from "@/modules/purchasing/schema/extended";

export const purchasingPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "purchasing", table: purchasingEinvoiceImports, erase: "anonymize" },
  { module: "purchasing", table: purchasingInvoiceLocks, erase: "delete", export: false },
  { module: "purchasing", table: purchasingInvoiceRevisions, erase: "anonymize" },
  { module: "purchasing", table: purchasingInvoices, erase: "retain", reason: "Facture fournisseur : conservation 10 ans." },
  { module: "purchasing", table: purchasingLandedCosts, erase: "anonymize" },
  { module: "purchasing", table: purchasingOrderLocks, erase: "delete", export: false },
  { module: "purchasing", table: purchasingOrderRevisions, erase: "anonymize" },
  { module: "purchasing", table: purchasing, erase: "anonymize" },
  { module: "purchasing", table: purchasingPayments, erase: "retain", reason: "Paiement fournisseur : conservation 10 ans." },
  { module: "purchasing", table: purchasingPunchoutSessions, erase: "anonymize" },
  { module: "purchasing", table: purchasingQualityChecks, erase: "anonymize" },
  { module: "purchasing", table: purchasingReceipts, erase: "anonymize" },
  { module: "purchasing", table: purchasingReturns, erase: "anonymize" },
  { module: "purchasing", table: purchasingSepaExports, erase: "anonymize" },
  { module: "purchasing", table: purchasingSettings, erase: "anonymize" },
];
