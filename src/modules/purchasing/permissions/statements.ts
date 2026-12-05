/** Permissions du module purchasing (registre core `permissions/registry`). Sans import serveur : chargé côté client. */
import { defineModulePermissions } from "@/core/permissions/registry";

export const purchasingPermissions = defineModulePermissions({
  module: "purchasing",
  label: "Achats",
  statements: { purchasing: ["create", "read", "update", "delete", "send", "approve", "invoice", "payment", "export"] },
  grants: {
    admin: { purchasing: ["create", "read", "update", "delete", "send", "approve", "invoice", "payment", "export"] },
    orgOwner: { purchasing: ["create", "read", "update", "delete", "send", "approve", "invoice", "payment", "export"] },
    orgAdmin: { purchasing: ["create", "read", "update", "delete", "send", "approve", "invoice", "payment", "export"] },
    orgMember: { purchasing: ["read"] },
  },
});
