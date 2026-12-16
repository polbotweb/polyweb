/** Exports réservations (E12) — réservations et ressources. */
import { L } from "@/core/exports/labels";
import { tableExport } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { bookings, bookingsResources } from "@/modules/bookings/schema";

const permission = { namespace: "bookings", action: "export" } as const;

export const bookingsExports = [
  tableExport({ id: "bookings.bookings", label: L("Réservations", "Bookings", "Reservas", "الحجوزات"), permission, table: bookings, list: ADMIN_LISTS["bookings-booking"]!.definition, dateColumn: "startsAt", searchColumns: ["title", "number", "customerName", "customerEmail"] }),
  tableExport({ id: "bookings.resources", label: L("Ressources réservables", "Bookable resources", "Recursos reservables", "الموارد القابلة للحجز"), permission, table: bookingsResources, include: ["id", "code", "name", "kind", "capacity", "timezone", "slotMinutes", "active", "depositMinor", "depositCurrency", "createdAt", "updatedAt"] }),
];
