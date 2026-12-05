/** Import fournisseurs (E14) — clé naturelle : code fournisseur. */
import { tableImport } from "@/core/imports/table";
import { purchasingSuppliers } from "@/modules/purchasing/schema";

export const supplierImport = tableImport({
  table: purchasingSuppliers, permission: { namespace: "purchasing", action: "create" },
  columns: ["code", "name", "email", "country", "vatNumber", "address", "paymentTermDays", "active", "iban", "bic", "sepaName"], required: ["code", "name"], naturalKey: ["code"],
});
