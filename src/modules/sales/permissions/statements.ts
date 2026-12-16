/** Permissions du module sales (registre core `permissions/registry`). Sans import serveur : chargé côté client. */
import { defineModulePermissions } from "@/core/permissions/registry";

export const salesPermissions = defineModulePermissions({
  module: "sales",
  label: "Ventes",
  statements: { sales: ["create", "read", "update", "delete", "issue", "payment", "export"] },
  grants: {
    admin: { sales: ["create", "read", "update", "delete", "issue", "payment", "export"] },
    orgOwner: { sales: ["create", "read", "update", "delete", "issue", "payment", "export"] },
    orgAdmin: { sales: ["create", "read", "update", "delete", "issue", "payment", "export"] },
    orgMember: { sales: ["read"] },
  },
});
