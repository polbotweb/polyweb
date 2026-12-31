import type { PolywebModuleCapabilityProviders, PolywebModuleDefinition } from "@/core/modules/module-contract";
import { assertModuleCapabilityProviders, defineModuleCapabilities, defineModuleCapabilityProviders, defineModulePresentations } from "@/core/modules/module-contract";
import { accountingCapabilityProviders } from "./capabilities";

/**
 * Module Comptabilité générale (PCG France, Micro, Association ANC 2018-06, Collectivité M57,
 * partie double, inaltérabilité SHA-256, lettrage 411/401, exercices & clôture + À-Nouveaux,
 * TVA CA3/CA12/Franchise 293 B, états financiers, export FEC art. A47 A-1 LPF).
 * Pages strictement admin / admin d'organisation ; aucune page publique.
 */
export const accountingModule: PolywebModuleDefinition = {
  id: "accounting",
  entity: "journal-entry",
  capabilities: defineModuleCapabilities({
    content: true, localization: false, media: false, seo: false, taxonomy: false, attributes: false, search: false,
    publication: false, revisions: false, locks: false, engagement: false, moderation: false, notifications: true, audit: true, cache: false,
  }),
  capabilityProviders: defineModuleCapabilityProviders(accountingCapabilityProviders satisfies PolywebModuleCapabilityProviders),
  presentations: defineModulePresentations({ card: [], list: ["default"], single: ["default"], ui: [] }),
};

assertModuleCapabilityProviders(accountingModule);
