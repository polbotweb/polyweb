/** Recherche globale admin — réservations (S2) : réservations (n°, client), ressources. */
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { bookings, bookingsResources } from "@/modules/bookings/schema";

export const bookingsSearchables = [
  defineSearchable({
    entity: "bookings.booking", label: L("Réservations", "Bookings", "Reservas", "الحجوزات"), table: bookings, permission: "bookings:read",
    title: bookings.title, subtitle: bookings.customerName, keys: [bookings.number, bookings.customerEmail, bookings.customerPhone, bookings.slug], body: bookings.notes,
    status: bookings.status, path: adminPath("/admin/bookings/", bookings.id), sensitive: true, icon: "calendar-check",
  }),
  defineSearchable({
    entity: "bookings.resource", label: L("Ressources réservables", "Bookable resources", "Recursos reservables", "الموارد القابلة للحجز"), table: bookingsResources, permission: "bookings:read",
    title: bookingsResources.name, subtitle: bookingsResources.code, keys: [bookingsResources.code], tags: bookingsResources.kind, path: adminPath("/admin/bookings/resources/", bookingsResources.id), icon: "door-open",
  }),
];
