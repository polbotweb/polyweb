/** Imports services (E14) — services et catégories (clé : slug). */
import { tableImport } from "@/core/imports/table";
import { serviceCategories, services } from "@database/schemas/services.schema";

export const serviceImport = tableImport({
  table: services, permission: { namespace: "service", action: "update" },
  columns: ["slug", "status", "price", "currency", "durationMinutes", "maxParticipants", "isMobile"], required: ["slug"], naturalKey: ["slug"],
  defaults: (ctx) => ({ status: "DRAFT", providerId: ctx.userId }),
});

export const serviceCategoryImport = tableImport({
  table: serviceCategories, permission: { namespace: "serviceCategory", action: "create" },
  columns: ["slug", "parentId", "icon", "color", "sortOrder"], required: ["slug"], naturalKey: ["slug"],
});
