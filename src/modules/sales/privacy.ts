/** Données personnelles du module « sales » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { sales, salesDocumentLocks, salesDocumentRevisions, salesFecExports, salesPayments, salesReminders, salesSellerProfiles } from "@/modules/sales/schema";

export const salesPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "sales", table: salesDocumentLocks, erase: "delete", export: false },
  { module: "sales", table: salesDocumentRevisions, erase: "anonymize" },
  { module: "sales", table: sales, erase: "retain", reason: "Facture / pièce de vente : conservation 10 ans (Code de commerce, art. L123-22 ; LPF art. L102 B)." },
  { module: "sales", table: salesFecExports, erase: "retain", reason: "Fichier des écritures comptables : conservation 10 ans." },
  { module: "sales", table: salesPayments, erase: "retain", reason: "Encaissement comptable : conservation 10 ans." },
  { module: "sales", table: salesReminders, erase: "anonymize" },
  { module: "sales", table: salesSellerProfiles, erase: "anonymize" },
];
