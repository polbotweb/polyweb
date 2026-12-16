/** Permissions du module logistics (registre core `permissions/registry`). Sans import serveur : chargé côté client. */
import { defineModulePermissions } from "@/core/permissions/registry";

export const logisticsPermissions = defineModulePermissions({
  module: "logistics",
  label: "Logistique",
  statements: { logistics: ["create", "read", "update", "delete", "export"] },
  grants: {
    admin: { logistics: ["create", "read", "update", "delete", "export"] },
    orgOwner: { logistics: ["create", "read", "update", "delete", "export"] },
    orgAdmin: { logistics: ["create", "read", "update", "delete", "export"] },
    orgMember: { logistics: ["read"] },
  },
});
