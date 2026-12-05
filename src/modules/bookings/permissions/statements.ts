/** Permissions du module bookings (registre core `permissions/registry`). Sans import serveur : chargé côté client. */
import { defineModulePermissions } from "@/core/permissions/registry";

export const bookingsPermissions = defineModulePermissions({
  module: "bookings",
  label: "Réservations",
  statements: { bookings: ["create", "read", "update", "delete", "export"] },
  grants: {
    admin: { bookings: ["create", "read", "update", "delete", "export"] },
    orgOwner: { bookings: ["create", "read", "update", "delete", "export"] },
    orgAdmin: { bookings: ["create", "read", "update", "delete", "export"] },
    orgMember: { bookings: ["read"] },
  },
});
