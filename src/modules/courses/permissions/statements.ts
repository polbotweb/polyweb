/** Permissions du module courses (registre core `permissions/registry`). Sans import serveur : chargé côté client. */
import { defineModulePermissions } from "@/core/permissions/registry";

export const coursesPermissions = defineModulePermissions({
  module: "courses",
  label: "Cours",
  statements: { courses: ["create", "read", "update", "delete", "publish", "export"] },
  grants: {
    admin: { courses: ["create", "read", "update", "delete", "publish", "export"] },
    editor: { courses: ["create", "read", "update", "delete", "publish"] },
    user: { courses: ["read"] },
    orgOwner: { courses: ["create", "read", "update", "delete", "publish", "export"] },
    orgAdmin: { courses: ["create", "read", "update", "delete", "publish", "export"] },
    orgMember: { courses: ["read"] },
  },
});
