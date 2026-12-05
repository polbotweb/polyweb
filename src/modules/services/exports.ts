/** Exports services (E12) — services, catégories, avis, commentaires. */
import { L } from "@/core/exports/labels";
import { tableExport, translatedField, viaParent } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { serviceCategories, serviceComments, serviceReviews, services } from "@database/schemas/services.schema";
import { serviceImport, serviceCategoryImport } from "@/modules/services/imports";

const permission = { namespace: "service", action: "export" } as const;
const viaService = (fk: typeof serviceReviews.serviceId | typeof serviceComments.serviceId) => viaParent(fk, services, services.id, services.organizationId);

export const servicesExports = [
  tableExport({ id: "services.services", label: L("Services", "Services", "Servicios", "الخدمات"), permission, table: services, list: ADMIN_LISTS.service!.definition, computed: { title: { sql: translatedField("service_translations", "service_id", services.id, "title") } }, searchColumns: ["slug"], import: serviceImport }),
  tableExport({ id: "services.categories", label: L("Catégories de services", "Service categories", "Categorías de servicios", "فئات الخدمات"), permission, table: serviceCategories, computed: { name: { sql: translatedField("service_category_translations", "category_id", serviceCategories.id, "name") } }, import: serviceCategoryImport }),
  tableExport({ id: "services.reviews", label: L("Avis sur les services", "Service reviews", "Reseñas de servicios", "تقييمات الخدمات"), permission, table: serviceReviews, tenant: viaService(serviceReviews.serviceId), searchColumns: ["title", "content"] }),
  tableExport({ id: "services.comments", label: L("Commentaires de services", "Service comments", "Comentarios de servicios", "تعليقات الخدمات"), permission, table: serviceComments, tenant: viaService(serviceComments.serviceId), searchColumns: ["content"] }),
];
