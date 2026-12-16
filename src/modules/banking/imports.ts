/** Import du plan de comptes (E14) — clé : numéro de compte. */
import { accountingAccounts } from "@/core/accounting/schema";
import { tableImport } from "@/core/imports/table";

export const accountImport = tableImport({
  table: accountingAccounts, permission: { namespace: "accounting", action: "manage" },
  columns: ["code", "label", "kind", "active"], required: ["code", "label", "kind"], naturalKey: ["code"],
  check: (v) => (typeof v.code === "string" && !/^\d{1,12}[A-Z0-9]*$/.test(v.code) ? [{ column: "code", message: "numéro de compte invalide" }] : []),
});
