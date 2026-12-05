/** Exports événements (E12) — événements et catégories. Les inscriptions passent par les réservations. */
import { L } from "@/core/exports/labels";
import { tableExport, translatedField } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { eventCategories, events } from "@/modules/events/schema";

const permission = { namespace: "events", action: "export" } as const;

export const eventsExports = [
  tableExport({ id: "events.events", label: L("Événements", "Events", "Eventos", "الفعاليات"), permission, table: events, list: ADMIN_LISTS.event!.definition, dateColumn: "startsAt" }),
  tableExport({ id: "events.categories", label: L("Catégories d'événements", "Event categories", "Categorías de eventos", "فئات الفعاليات"), permission, table: eventCategories, computed: { name: { sql: translatedField("event_category_translations", "category_id", eventCategories.id, "name") } } }),
];
