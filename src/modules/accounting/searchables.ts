import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { accountingEntries } from "@/modules/accounting/schema";

export const accountingSearchables = [
  defineSearchable({
    entity: "accounting.journal-entry",
    label: L("Écritures comptables", "Journal entries", "Asientos contables", "القيود المحاسبية"),
    table: accountingEntries,
    permission: "accounting:read",
    title: accountingEntries.entryNumber,
    subtitle: accountingEntries.label,
    keys: [accountingEntries.pieceRef, accountingEntries.journalCode, accountingEntries.entryHash],
    status: accountingEntries.status,
    path: adminPath("/admin/accounting/entries/", accountingEntries.id),
    sensitive: true,
    icon: "book-2",
  }),
];
