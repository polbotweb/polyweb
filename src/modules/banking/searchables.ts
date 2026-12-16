/** Recherche globale admin — banque (S2) : transactions (libellé, contrepartie, référence, IBAN). */
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { bankTransactions } from "@/modules/banking/schema";

export const bankingSearchables = [
  defineSearchable({
    entity: "banking.transaction", label: L("Transactions bancaires", "Bank transactions", "Movimientos bancarios", "المعاملات المصرفية"), table: bankTransactions, permission: "banking:read",
    title: bankTransactions.label, subtitle: bankTransactions.counterpartyName, keys: [bankTransactions.bankReference, bankTransactions.endToEndId, bankTransactions.counterpartyIban],
    status: bankTransactions.status, path: adminPath("/admin/banking/transactions/", bankTransactions.id), sensitive: true, icon: "landmark",
  }),
];
