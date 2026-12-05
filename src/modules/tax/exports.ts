/** Exports fiscalité (E12) — taux de TVA, récapitulatif de TVA (ventes et achats par taux). */
import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { L } from "@/core/exports/labels";
import type { ExportContext, ExportDefinition } from "@/core/exports/registry";
import type { ValidFilters } from "@/core/exports/filters";
import { inspectSql, minorToMoney, tableExport } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { dbTry } from "@/lib/effect/run";
import { tax as taxRates } from "@/modules/tax/schema";
import { taxRateImport } from "@/modules/tax/imports";

const permission = { namespace: "tax", action: "export" } as const;

const vatSql = (ctx: ExportContext, filters: ValidFilters, cursor: string | null, limit: number) => sql`
      select to_char(d.issue_date, 'YYYY-MM') as period, d.currency, l.rate_percent::text as rate,
        sum(case when d.kind = 'credit_note' then -l.net_minor else l.net_minor end)::bigint as net,
        sum(case when d.kind = 'credit_note' then -1 else 1 end * round(l.net_minor * l.rate_percent / 100))::bigint as tax,
        count(distinct d.id)::int as documents
      from sales_document_lines l join sales_documents d on d.id = l.document_id
      where d.kind in ('invoice', 'credit_note') and d.status not in ('DRAFT', 'CANCELLED')
        and ${ctx.organizationId === null ? sql`d.organization_id is null` : sql`d.organization_id = ${ctx.organizationId}`}
        ${typeof filters.from === "string" ? sql`and d.issue_date >= ${filters.from}::date` : sql``}
        ${typeof filters.to === "string" ? sql`and d.issue_date <= ${filters.to}::date` : sql``}
      group by 1, 2, 3 order by 1, 2, 3
      offset ${cursor ? Number(cursor) : 0} limit ${limit + 1}`;

/** Récapitulatif de TVA collectée (factures − avoirs émis) par mois, devise et taux. */
const vatSummary: ExportDefinition<Record<string, unknown>> = {
  id: "tax.vatSummary",
  module: "tax",
  label: L("Récapitulatif de TVA", "VAT summary", "Resumen de IVA", "ملخص ضريبة القيمة المضافة"),
  permission,
  dateFilter: true,
  columns: [
    { key: "period", label: L("Période", "Period", "Periodo", "الفترة"), type: "text", value: (r) => r.period as string },
    { key: "ratePercent", label: L("Taux", "Rate", "Tipo", "النسبة"), type: "percent", value: (r) => r.rate as string },
    { key: "net", label: L("Base HT", "Net amount", "Base imponible", "المبلغ الصافي"), type: "money", value: (r) => minorToMoney(r.net, r.currency) },
    { key: "tax", label: L("TVA", "VAT", "IVA", "الضريبة"), type: "money", value: (r) => minorToMoney(r.tax, r.currency) },
    { key: "documents", label: L("Documents", "Documents", "Documentos", "المستندات"), type: "int", value: (r) => Number(r.documents) },
  ],
  source: (ctx, filters, cursor, limit) =>
    dbTry("exports.tax.vatSummary", () => getDrizzle().execute(vatSql(ctx, filters, cursor, limit))).pipe(Effect.map((result) => {
      const rows = result.rows as Record<string, unknown>[];
      const offset = cursor ? Number(cursor) : 0;
      return { rows: rows.slice(0, limit), next: rows.length > limit ? String(offset + limit) : null };
    })),
  count: () => Effect.succeed(100),
  inspect: (ctx, filters) => inspectSql(vatSql(ctx, filters, null, 10)),
};

export const taxExports: ExportDefinition[] = [
  tableExport({ id: "tax.rates", label: L("Taux de TVA", "VAT rates", "Tipos de IVA", "نسب ضريبة القيمة المضافة"), permission, table: taxRates, list: ADMIN_LISTS["tax-rate"]!.definition, import: taxRateImport }),
  vatSummary,
];
