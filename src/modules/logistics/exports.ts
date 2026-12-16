/** Exports logistique (E12) — expéditions, entrepôts, articles, mouvements de stock. */
import { L } from "@/core/exports/labels";
import { tableExport } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { logisticsItems, logisticsShipments, logisticsStockMovements, logisticsWarehouses } from "@/modules/logistics/schema";

const permission = { namespace: "logistics", action: "export" } as const;

export const logisticsExports = [
  tableExport({ id: "logistics.shipments", label: L("Expéditions", "Shipments", "Envíos", "الشحنات"), permission, table: logisticsShipments, list: ADMIN_LISTS["logistics-shipment"]!.definition }),
  tableExport({ id: "logistics.warehouses", label: L("Entrepôts", "Warehouses", "Almacenes", "المستودعات"), permission, table: logisticsWarehouses }),
  tableExport({ id: "logistics.items", label: L("Articles", "Items", "Artículos", "الأصناف"), permission, table: logisticsItems }),
  tableExport({ id: "logistics.movements", label: L("Mouvements de stock", "Stock movements", "Movimientos de existencias", "حركات المخزون"), permission, table: logisticsStockMovements, searchColumns: ["reference"] }),
];
