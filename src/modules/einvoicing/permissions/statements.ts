/**
 * Permissions du module einvoicing (registre core `permissions/registry`). Sans import serveur.
 */
import { defineModulePermissions } from "@/core/permissions/registry";

export const EINVOICING_ACTIONS = ["read", "create", "emit", "manage", "export"] as const;

const all = { einvoicing: EINVOICING_ACTIONS } as const;

export const einvoicingPermissions = defineModulePermissions({
  module: "einvoicing",
  label: "Facturation électronique",
  statements: all,
  grants: {
    admin: all,
    orgOwner: all,
    orgAdmin: all,
    orgMember: { einvoicing: ["read"] },
  },
});
