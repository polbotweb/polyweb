/**
 * Permissions du module Comptabilité générale (registre core `permissions/registry`).
 * Sans import serveur : chargé côté client.
 */
import { defineModulePermissions } from "@/core/permissions/registry";

export const ACCOUNTING_ACTIONS = ["read", "manage", "post", "close", "export", "settings"] as const;

const all = { accounting: ACCOUNTING_ACTIONS } as const;

export const accountingPermissions = defineModulePermissions({
  module: "accounting",
  label: "Comptabilité",
  statements: all,
  grants: {
    admin: all,
    orgOwner: all,
    orgAdmin: all,
    orgMember: { accounting: ["read"] },
  },
});
