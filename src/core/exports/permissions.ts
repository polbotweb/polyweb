/**
 * Permissions des briques core exports / imports / recherche (registre `permissions/registry`).
 * Sans import serveur : chargé côté client (grille des rôles). Chaque entité exige EN PLUS la
 * permission `<namespace>:export` de son module. `exports:pii` (colonnes personnelles / financières)
 * est séparée : accordée par défaut aux administrateurs plateforme et propriétaires d'organisation
 * seulement (réglable dans l'UI des rôles).
 */
import { defineModulePermissions } from "@/core/permissions/registry";

/** read : tout l'historique de l'org · run : lancer · template : modèles partagés · schedule : planifier ·
 *  settings : réglages · pii : colonnes sensibles · api : jetons d'API · core : exports core (audit, membres…). */
export const EXPORTS_ACTIONS = ["read", "run", "template", "schedule", "settings", "pii", "api", "core"] as const;
export const IMPORTS_ACTIONS = ["read", "run", "approve", "settings"] as const;
export const SEARCH_ACTIONS = ["read", "settings", "reindex", "analytics"] as const;

const all = { exports: EXPORTS_ACTIONS, imports: IMPORTS_ACTIONS, search: SEARCH_ACTIONS } as const;
const orgAdmin = {
  exports: ["read", "run", "template", "schedule", "settings", "api", "core"],
  imports: ["read", "run", "settings"],
  search: SEARCH_ACTIONS,
} as const;
const editor = { exports: ["run", "template"], imports: [], search: ["read"] } as const;
const member = { exports: ["run"], imports: [], search: ["read"] } as const;

export const exportsSearchPermissions = defineModulePermissions({
  module: "exports",
  label: "Exports, imports et recherche",
  statements: all,
  grants: { admin: all, orgOwner: all, orgAdmin, editor, user: { exports: [], imports: [], search: [] }, orgMember: member },
});
