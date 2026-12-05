/**
 * Exports banque et comptabilité (E12) — transactions, imports, rapprochements, comptes, règles,
 * grand livre (lignes d'écritures ; l'export historique `exportLedger` garde sa sortie exacte),
 * plan de comptes, journaux, balance. Le FEC reste un format réglementaire à part (ventes).
 */
import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { accountingAccounts, accountingSettings } from "@/core/accounting/schema";
import { L } from "@/core/exports/labels";
import { inspectSql, minorToMoney, tableExport, viaParent } from "@/core/exports/table";
import type { ExportContext, ExportDefinition } from "@/core/exports/registry";
import type { ValidFilters } from "@/core/exports/filters";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import { bankAccounts, bankImports, bankLedgerEntries, bankLedgerLines, bankReconciliations, bankRules, bankStatements, bankTransactions } from "@/modules/banking/schema";
import { accountImport } from "@/modules/banking/imports";

const permission = { namespace: "banking", action: "export" } as const;
const accounting = { namespace: "accounting", action: "export" } as const;
const entryField = (field: string) => sql.raw(`(select e.${field} from bank_ledger_entries e where e.id = "bank_ledger_lines"."entry_id")`);

const trialBalanceSql = (ctx: ExportContext, filters: ValidFilters, cursor: string | null, limit: number) => sql`
  select l.account, max(l.account_label) as "accountLabel", sum(l.debit_minor)::bigint as debit, sum(l.credit_minor)::bigint as credit
  from bank_ledger_lines l join bank_ledger_entries e on e.id = l.entry_id
  where ${ctx.organizationId === null ? sql`e.organization_id is null` : sql`e.organization_id = ${ctx.organizationId}`}
    ${typeof filters.from === "string" ? sql`and e.date >= ${filters.from}::date` : sql``}
    ${typeof filters.to === "string" ? sql`and e.date <= ${filters.to}::date` : sql``}
    ${cursor ? sql`and l.account > ${cursor}` : sql``}
  group by l.account order by l.account limit ${limit + 1}`;

/** Balance générale : sommes débit / crédit par compte (lignes du grand livre de l'org). */
const trialBalance: ExportDefinition<Record<string, unknown>> = {
  id: "banking.trialBalance",
  module: "banking",
  label: L("Balance générale", "Trial balance", "Balance de comprobación", "ميزان المراجعة"),
  permission: accounting,
  dateFilter: true,
  columns: [
    { key: "account", label: L("Compte", "Account", "Cuenta", "الحساب"), type: "text", value: (r) => r.account as string },
    { key: "accountLabel", label: L("Libellé du compte", "Account label", "Nombre de la cuenta", "اسم الحساب"), type: "text", value: (r) => r.accountLabel as string },
    { key: "debit", label: L("Débit", "Debit", "Debe", "مدين"), type: "money", value: (r) => minorToMoney(r.debit, "EUR") },
    { key: "credit", label: L("Crédit", "Credit", "Haber", "دائن"), type: "money", value: (r) => minorToMoney(r.credit, "EUR") },
    { key: "balance", label: L("Solde", "Balance", "Saldo", "الرصيد"), type: "money", value: (r) => minorToMoney(Number(r.debit) - Number(r.credit), "EUR") },
  ],
  source: (ctx, filters, cursor, limit) =>
    dbTry("exports.banking.trialBalance", () => getDrizzle().execute(trialBalanceSql(ctx, filters, cursor, limit))).pipe(Effect.map((result) => {
      const rows = result.rows as Record<string, unknown>[];
      const page = rows.slice(0, limit);
      return { rows: page, next: rows.length > limit ? String(page[page.length - 1]!.account) : null };
    })),
  count: (ctx, _filters, cap) =>
    dbTry("exports.banking.trialBalance.count", () => getDrizzle().execute(sql`select count(distinct l.account)::int as n from bank_ledger_lines l join bank_ledger_entries e on e.id = l.entry_id where ${ctx.organizationId === null ? sql`e.organization_id is null` : sql`e.organization_id = ${ctx.organizationId}`}`)).pipe(
      Effect.map((r) => Math.min(Number((r.rows[0] as { n?: number })?.n ?? 0), cap)),
    ),
  inspect: (ctx, filters) => inspectSql(trialBalanceSql(ctx, filters, null, 10)),
};

/** Journaux comptables (réglages comptables de l'org, codes et libellés). */
const journalsQuery = (ctx: ExportContext) => getDrizzle().select({ journals: accountingSettings.journals }).from(accountingSettings)
  .where(ctx.organizationId === null ? sql`${accountingSettings.organizationId} is null` : sql`${accountingSettings.organizationId} = ${ctx.organizationId}`).limit(1);

const journals: ExportDefinition<Record<string, unknown>> = {
  id: "banking.journals",
  module: "banking",
  label: L("Journaux comptables", "Accounting journals", "Diarios contables", "اليوميات المحاسبية"),
  permission: accounting,
  dateFilter: false,
  columns: [
    { key: "code", label: L("Code", "Code", "Código", "الرمز"), type: "text", value: (r) => r.code as string },
    { key: "label", label: L("Libellé", "Label", "Etiqueta", "التسمية"), type: "text", value: (r) => r.label as string },
    { key: "role", label: L("Rôle", "Role", "Función", "الدور"), type: "text", value: (r) => r.role as string },
  ],
  source: (ctx) =>
    dbTry("exports.banking.journals", () => journalsQuery(ctx)).pipe(
      Effect.map(([row]) => {
        const raw = (row?.journals ?? {}) as Record<string, unknown>;
        const rows = Object.entries(raw).map(([role, value]) => {
          const v = (value ?? {}) as { code?: string; label?: string };
          return { role, code: typeof value === "string" ? value : v.code ?? "", label: v.label ?? "" };
        });
        return { rows, next: null };
      }),
    ),
  count: () => Effect.succeed(20),
  inspect: (ctx) => journalsQuery(ctx).toSQL(),
};

export const bankingExports: ExportDefinition[] = [
  tableExport({ id: "banking.transactions", label: L("Transactions bancaires", "Bank transactions", "Movimientos bancarios", "المعاملات المصرفية"), permission, table: bankTransactions, dateColumn: "bookingDate", searchColumns: ["label", "counterpartyName", "bankReference", "endToEndId"] }),
  tableExport({ id: "banking.imports", label: L("Imports de relevés", "Statement imports", "Importaciones de extractos", "استيراد الكشوف"), permission, table: bankImports, searchColumns: ["fileName"] }),
  tableExport({ id: "banking.statements", label: L("Relevés", "Statements", "Extractos", "الكشوف"), permission, table: bankStatements, dateColumn: "toDate" }),
  tableExport({ id: "banking.reconciliations", label: L("Rapprochements", "Reconciliations", "Conciliaciones", "التسويات"), permission, table: bankReconciliations, dateColumn: "date", searchColumns: ["letteringCode", "note"] }),
  tableExport({ id: "banking.accounts", label: L("Comptes bancaires", "Bank accounts", "Cuentas bancarias", "الحسابات المصرفية"), permission, table: bankAccounts, searchColumns: ["label", "bankName"] }),
  tableExport({ id: "banking.rules", label: L("Règles d'affectation", "Matching rules", "Reglas de asignación", "قواعد المطابقة"), permission, table: bankRules, include: ["id", "name", "position", "active", "conditions", "actions", "hitCount", "lastHitAt", "createdAt", "updatedAt"] }),
  tableExport({
    id: "banking.ledger", label: L("Grand livre (écritures)", "General ledger (entries)", "Libro mayor (asientos)", "دفتر الأستاذ العام (القيود)"), permission: accounting, table: bankLedgerLines,
    tenant: viaParent(bankLedgerLines.entryId, bankLedgerEntries, bankLedgerEntries.id, bankLedgerEntries.organizationId), dateColumn: false,
    computed: {
      date: { sql: entryField("date"), type: "date" },
      journalCode: { sql: entryField("journal_code") },
      pieceRef: { sql: entryField("piece_ref") },
      kind: { sql: entryField("kind") },
    },
    overrides: { foreign: { default: true } },
    templates: [{ id: "legacy", label: L("Format historique (« ; » + BOM)", "Legacy format (\";\" + BOM)", "Formato histórico («;» + BOM)", "الصيغة السابقة (« ; » + BOM)"), columns: ["date", "journalCode", "pieceRef", "kind", "account", "accountLabel", "auxAccount", "label", "debit", "credit", "foreign", "foreignCurrency", "lettering"], format: "csv", options: { delimiter: ";", encoding: "utf8bom", eol: "crlf", decimal: ",", dateFormat: "iso", money: "single" } }],
  }),
  tableExport({ id: "banking.chartOfAccounts", label: L("Plan de comptes", "Chart of accounts", "Plan de cuentas", "دليل الحسابات"), permission: accounting, table: accountingAccounts, searchColumns: ["code", "label"], import: accountImport }),
  journals,
  trialBalance,
];
