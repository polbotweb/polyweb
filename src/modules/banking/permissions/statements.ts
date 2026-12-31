/**
 * Permissions du module banking (registre core `permissions/registry`). Sans import
 * serveur : chargé côté client. Les permissions `accounting` sont déclarées dans le module `accounting`.
 */
import { defineModulePermissions } from "@/core/permissions/registry";

export const BANKING_ACTIONS = ["read", "import", "reconcile", "unreconcile", "approve", "rules", "accounts", "settings", "export"] as const;
export { ACCOUNTING_ACTIONS } from "@/modules/accounting/permissions/statements";

const all = { banking: BANKING_ACTIONS } as const;

export const bankingPermissions = defineModulePermissions({
  module: "banking",
  label: "Banque",
  statements: all,
  grants: { admin: all, orgOwner: all, orgAdmin: all, orgMember: { banking: ["read"] } },
});
