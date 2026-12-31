/**
 * Service d'états financiers et tableau de bord comptable (Effect) :
 * Journal, Grand Livre général & auxiliaire, Balance générale, Balance âgée 411/401,
 * Compte de résultat, Bilan et indicateurs clés (KPIs).
 */
import { Effect } from "effect";
import { and, asc, eq, gte, isNull, lte, type SQL } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import {
  buildAgedBalance, buildBalanceSheet, buildGeneralLedger, buildIncomeStatement, buildTrialBalance,
  type PostedLineRow,
} from "@/core/accounting/reports";
import { accountingEntries, accountingLines } from "../schema";

const tenantEq = (col: Parameters<typeof eq>[0], orgId: string | null): SQL =>
  orgId === null ? isNull(col) : eq(col, orgId);

export const loadPostedLines = (
  organizationId: string | null,
  filters: { readonly fiscalYearId: string; readonly from?: string; readonly to?: string; readonly journalCode?: string },
): Effect.Effect<readonly PostedLineRow[], unknown> =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const conds: SQL[] = [
      tenantEq(accountingEntries.organizationId, organizationId),
      eq(accountingEntries.fiscalYearId, filters.fiscalYearId),
      eq(accountingEntries.status, "POSTED"),
    ];
    if (filters.from) conds.push(gte(accountingEntries.entryDate, filters.from));
    if (filters.to) conds.push(lte(accountingEntries.entryDate, filters.to));
    if (filters.journalCode) conds.push(eq(accountingEntries.journalCode, filters.journalCode.toUpperCase()));

    const rows = yield* dbTry("accounting.reports.postedLines", () =>
      db.select({
        entryId: accountingEntries.id,
        journalCode: accountingEntries.journalCode,
        journalLabel: accountingEntries.journalLabel,
        entryNumber: accountingEntries.entryNumber,
        entryDate: accountingEntries.entryDate,
        validationDate: accountingEntries.validationDate,
        pieceRef: accountingEntries.pieceRef,
        entryLabel: accountingEntries.label,
        lineId: accountingLines.id,
        accountCode: accountingLines.accountCode,
        accountLabel: accountingLines.accountLabel,
        auxAccount: accountingLines.auxAccount,
        auxLabel: accountingLines.auxLabel,
        lineLabel: accountingLines.label,
        debitMinor: accountingLines.debitMinor,
        creditMinor: accountingLines.creditMinor,
        letteringCode: accountingLines.letteringCode,
        letteringDate: accountingLines.letteringDate,
        analyticAxis: accountingLines.analyticAxis,
        dueDate: accountingLines.dueDate,
      })
        .from(accountingLines)
        .innerJoin(accountingEntries, eq(accountingLines.entryId, accountingEntries.id))
        .where(and(...conds))
        .orderBy(asc(accountingEntries.entryDate), asc(accountingEntries.entryNumber), asc(accountingLines.lineOrder)),
    );

    return rows.map((r) => ({ ...r, validationDate: r.validationDate ?? r.entryDate }));
  });

export const reportsService = {
  trialBalance: (organizationId: string | null, fiscalYearId: string, range?: { from?: string; to?: string }) =>
    loadPostedLines(organizationId, { fiscalYearId, ...range }).pipe(Effect.map(buildTrialBalance)),

  generalLedger: (
    organizationId: string | null,
    fiscalYearId: string,
    options?: { auxiliary?: boolean; accountPrefix?: string; onlyUnlettered?: boolean; from?: string; to?: string },
  ) =>
    loadPostedLines(organizationId, { fiscalYearId, from: options?.from, to: options?.to }).pipe(
      Effect.map((lines) => buildGeneralLedger(lines, options)),
    ),

  agedBalance: (organizationId: string | null, fiscalYearId: string, accountPrefix: "411" | "401", asOfDate: string) =>
    loadPostedLines(organizationId, { fiscalYearId }).pipe(
      Effect.map((lines) => buildAgedBalance(lines, { accountPrefix, asOfDate })),
    ),

  incomeStatement: (organizationId: string | null, fiscalYearId: string, range?: { from?: string; to?: string }) =>
    loadPostedLines(organizationId, { fiscalYearId, ...range }).pipe(Effect.map(buildIncomeStatement)),

  balanceSheet: (organizationId: string | null, fiscalYearId: string) =>
    loadPostedLines(organizationId, { fiscalYearId }).pipe(Effect.map(buildBalanceSheet)),

  dashboardKpis: (organizationId: string | null, fiscalYearId: string) =>
    Effect.gen(function* () {
      const lines = yield* loadPostedLines(organizationId, { fiscalYearId });
      const tb = buildTrialBalance(lines);
      const income = buildIncomeStatement(lines);
      const balance = buildBalanceSheet(lines);

      const sumNet = (prefix: string) =>
        tb.rows.filter((r) => r.accountCode.startsWith(prefix)).reduce((s, r) => s + (r.debitMinor - r.creditMinor), 0);

      const cashMinor = sumNet("51") + sumNet("53");
      const receivablesMinor = Math.max(0, sumNet("411"));
      const payablesMinor = Math.max(0, -sumNet("401"));
      const thirdPartyLines = lines.filter((l) => l.accountCode.startsWith("411") || l.accountCode.startsWith("401"));
      const letteredCount = thirdPartyLines.filter((l) => Boolean(l.letteringCode)).length;
      const letteringRatePercent = thirdPartyLines.length > 0 ? Math.round((letteredCount / thirdPartyLines.length) * 100) : 100;

      const db = getDrizzle();
      const draftEntries = yield* dbTry("accounting.kpi.drafts", () =>
        db.select({ id: accountingEntries.id }).from(accountingEntries)
          .where(and(
            tenantEq(accountingEntries.organizationId, organizationId),
            eq(accountingEntries.fiscalYearId, fiscalYearId),
            eq(accountingEntries.status, "DRAFT"),
          )),
      );
      const postedEntryIds = new Set(lines.map((l) => l.entryId));

      return {
        revenueMinor: income.operatingIncome.amountMinor,
        expensesMinor: income.totalExpensesMinor,
        netResultMinor: income.netResultMinor,
        cashMinor,
        receivablesMinor,
        payablesMinor,
        letteringRatePercent,
        postedEntryCount: postedEntryIds.size,
        draftEntryCount: draftEntries.length,
        trialBalanceBalanced: tb.balanced,
        balanceSheetBalanced: balance.balanced,
      };
    }),
};
