/** Import des taux de TVA (E14) — clé : slug. */
import { tableImport } from "@/core/imports/table";
import { tax as taxRates } from "@/modules/tax/schema";

export const taxRateImport = tableImport({
  table: taxRates, permission: { namespace: "tax", action: "update" },
  columns: ["slug", "title", "status", "countryCode", "category", "customerType", "ratePercent", "validFrom", "validTo"], required: ["slug", "title", "countryCode", "category", "ratePercent"], naturalKey: ["slug"],
  defaults: () => ({ status: "DRAFT" }),
  check: (v) => (v.ratePercent !== null && (Number(v.ratePercent) < 0 || Number(v.ratePercent) > 100) ? [{ column: "ratePercent", message: "taux entre 0 et 100" }] : []),
});
