/** Données personnelles du module « logistics » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { logistics, logisticsInventoryCountLines, logisticsInventoryCounts, logisticsShipmentLocks, logisticsShipmentRevisions, logisticsStockMovements } from "@/modules/logistics/schema";

export const logisticsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "logistics", table: logisticsInventoryCountLines, erase: "anonymize" },
  { module: "logistics", table: logisticsInventoryCounts, erase: "anonymize" },
  { module: "logistics", table: logisticsShipmentLocks, erase: "delete", export: false },
  { module: "logistics", table: logisticsShipmentRevisions, erase: "anonymize" },
  { module: "logistics", table: logistics, erase: "anonymize" },
  { module: "logistics", table: logisticsStockMovements, erase: "anonymize" },
];
