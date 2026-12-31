/**
 * Données personnelles du module einvoicing (registre core `privacy/registry`).
 * Les transmissions et lots e-reporting relèvent de l'archivage probant légal 10 ans (retain).
 */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { einvoiceSettings, einvoiceStatusEvents, einvoiceTransmissions, ereportingBatches } from "@/modules/einvoicing/schema";

export const einvoicingPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "einvoicing", table: einvoiceSettings, erase: "anonymize" },
  { module: "einvoicing", table: einvoiceTransmissions, erase: "retain", reason: "Facturation électronique : archivage probant légal 10 ans (CGI art. L102 B)." },
  { module: "einvoicing", table: einvoiceStatusEvents, erase: "retain", reason: "Journal de cycle de vie AFNOR XP Z12-012 : piste d'audit fiable 10 ans." },
  { module: "einvoicing", table: ereportingBatches, erase: "retain", reason: "Déclaration e-reporting DGFiP : conservation légale 10 ans." },
];
