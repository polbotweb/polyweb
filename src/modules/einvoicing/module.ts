import type { PolywebModuleCapabilityProviders, PolywebModuleDefinition } from "@/core/modules/module-contract";
import { assertModuleCapabilityProviders, defineModuleCapabilities, defineModuleCapabilityProviders, defineModulePresentations } from "@/core/modules/module-contract";
import { einvoicingCapabilityProviders } from "./capabilities";

/**
 * Module Facturation électronique France 2026 (Factur-X, UBL 2.1, CII, PA/PDP, Chorus Pro, Peppol,
 * Annuaire PPF, cycle de vie AFNOR XP Z12-012, e-reporting B2C/international/encaissements,
 * archivage probant 10 ans SHA-256). Pages strictement admin ; aucune page publique.
 */
export const einvoicingModule: PolywebModuleDefinition = {
  id: "einvoicing",
  entity: "transmission",
  capabilities: defineModuleCapabilities({
    content: true, localization: false, media: false, seo: false, taxonomy: false, attributes: false, search: false,
    publication: false, revisions: false, locks: false, engagement: false, moderation: false, notifications: true, audit: true, cache: false,
  }),
  capabilityProviders: defineModuleCapabilityProviders(einvoicingCapabilityProviders satisfies PolywebModuleCapabilityProviders),
  presentations: defineModulePresentations({ card: [], list: ["default"], single: ["default"], ui: [] }),
};

assertModuleCapabilityProviders(einvoicingModule);
