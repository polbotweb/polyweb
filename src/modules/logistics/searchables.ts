/** Recherche globale admin — logistique (S2) : expéditions (n° de suivi), articles (SKU), entrepôts. */
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { logisticsItems, logisticsShipments, logisticsWarehouses } from "@/modules/logistics/schema";

export const logisticsSearchables = [
  defineSearchable({
    entity: "logistics.shipment", label: L("Expéditions", "Shipments", "Envíos", "الشحنات"), table: logisticsShipments, permission: "logistics:read",
    title: logisticsShipments.title, subtitle: logisticsShipments.recipientName, keys: [logisticsShipments.number, logisticsShipments.trackingNumber, logisticsShipments.slug],
    body: logisticsShipments.notes, status: logisticsShipments.status, tags: logisticsShipments.carrier, path: adminPath("/admin/logistics/", logisticsShipments.id), sensitive: true, icon: "package",
  }),
  defineSearchable({
    entity: "logistics.item", label: L("Articles", "Items", "Artículos", "الأصناف"), table: logisticsItems, permission: "logistics:read",
    title: logisticsItems.name, subtitle: logisticsItems.sku, keys: [logisticsItems.sku], path: adminPath("/admin/logistics/items/", logisticsItems.id), icon: "boxes",
  }),
  defineSearchable({
    entity: "logistics.warehouse", label: L("Entrepôts", "Warehouses", "Almacenes", "المستودعات"), table: logisticsWarehouses, permission: "logistics:read",
    title: logisticsWarehouses.name, subtitle: logisticsWarehouses.code, keys: [logisticsWarehouses.code], path: adminPath("/admin/logistics/warehouses/", logisticsWarehouses.id), icon: "warehouse",
  }),
];
