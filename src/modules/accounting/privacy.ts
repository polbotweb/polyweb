/**
 * Données personnelles du module Comptabilité générale (registre core `privacy/registry`).
 * Les pièces et écritures comptables relèvent de la conservation légale 10 ans (C. com. art. L123-22, LPF art. L102 B).
 */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { accountingEntries, accountingLines, accountingOdTemplates, accountingPeriods, fecExports, fiscalYears, vatDeclarations } from "@/modules/accounting/schema";

export const accountingPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "accounting", table: fiscalYears, erase: "retain", reason: "Exercices comptables : conservation légale 10 ans (C. com. art. L123-22)." },
  { module: "accounting", table: accountingPeriods, erase: "retain", reason: "Périodes comptables : piste d'audit fiable 10 ans." },
  { module: "accounting", table: accountingEntries, erase: "retain", reason: "Écritures comptables inaltérables : conservation légale 10 ans (LPF art. A47 A-1)." },
  { module: "accounting", table: accountingLines, erase: "retain", reason: "Lignes comptables (Grand Livre / FEC) : conservation légale 10 ans." },
  { module: "accounting", table: vatDeclarations, erase: "retain", reason: "Déclarations fiscales TVA (CA3/CA12) : conservation légale 10 ans." },
  { module: "accounting", table: fecExports, erase: "retain", reason: "Archives FEC probantes (SHA-256) : conservation légale 10 ans." },
  { module: "accounting", table: accountingOdTemplates, erase: "anonymize" },
];
