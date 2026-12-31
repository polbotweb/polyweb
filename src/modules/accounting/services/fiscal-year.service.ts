/**
 * Service des exercices comptables, périodes mensuelles verrouillables et clôture annuelle (Effect) :
 * - Création d'exercice avec génération automatique des périodes mensuelles
 * - Verrouillage / déverrouillage de périodes mensuelles
 * - Clôture annuelle complète : contrôle 0 brouillon, équilibre de la balance, verrouillage des périodes,
 *   écriture de résultat (`CL` 120/129), création de l'exercice N+1 + À-Nouveaux (`AN` classes 1–5),
 *   génération et archivage SHA-256 du FEC officiel art. A47 A-1 LPF.
 */
import { Effect } from "effect";
import { and, asc, desc, eq, isNull, type SQL } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { auditLog } from "@database/schemas/audit-log.schema";
import { dbTry } from "@/lib/effect/run";
import { dbTransaction, type DbTransaction } from "@/lib/effect/transaction";
import { fail } from "@/lib/effect/failure";
import { emitEventEffect } from "@/core/events";
import { accountingConfig, resolveOrganizationSiren } from "@/core/accounting/service";
import { buildIncomeStatement, buildTrialBalance, type PostedLineRow } from "@/core/accounting/reports";
import { generateOfficialFec, type FecLineInput } from "@/core/accounting/fec";
import {
  accountingEntries, accountingLines, accountingPeriods, fecExports, fiscalYears,
  type AccountingPeriodStatus,
} from "../schema";
import { createEntryInTx } from "./entry.service";

const tenantEq = (col: Parameters<typeof eq>[0], orgId: string | null): SQL =>
  orgId === null ? isNull(col) : eq(col, orgId);

function buildMonthlyPeriods(startDate: string, endDate: string): { year: number; month: number; startDate: string; endDate: string }[] {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const periods: { year: number; month: number; startDate: string; endDate: string }[] = [];
  let y = start.getUTCFullYear();
  let m = start.getUTCMonth() + 1;
  while (periods.length < 24) {
    const pStart = new Date(Date.UTC(y, m - 1, 1));
    const pEnd = new Date(Date.UTC(y, m, 0));
    if (pStart > end) break;
    const effStart = pStart < start ? start : pStart;
    const effEnd = pEnd > end ? end : pEnd;
    periods.push({
      year: y,
      month: m,
      startDate: effStart.toISOString().slice(0, 10),
      endDate: effEnd.toISOString().slice(0, 10),
    });
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return periods;
}

export const createFiscalYearInTx = (
  tx: DbTransaction,
  organizationId: string | null,
  input: { readonly code: string; readonly label: string; readonly startDate: string; readonly endDate: string },
  actorId: string | null,
) =>
  Effect.gen(function* () {
    if (input.startDate >= input.endDate) {
      return yield* fail("BAD_REQUEST", "La date de fin d'exercice doit être postérieure à la date de début.");
    }
    const code = input.code.trim();
    const [existing] = yield* dbTry("accounting.fy.exists", () =>
      tx.select({ id: fiscalYears.id }).from(fiscalYears)
        .where(and(tenantEq(fiscalYears.organizationId, organizationId), eq(fiscalYears.code, code)))
        .limit(1),
    );
    if (existing) return yield* fail("CONFLICT", `Un exercice avec le code "${code}" existe déjà.`);

    const [fy] = yield* dbTry("accounting.fy.insert", () =>
      tx.insert(fiscalYears).values({
        organizationId,
        code,
        label: input.label.trim() || `Exercice ${code}`,
        startDate: input.startDate,
        endDate: input.endDate,
        status: "OPEN",
      }).returning(),
    );

    const periods = buildMonthlyPeriods(input.startDate, input.endDate);
    if (periods.length > 0) {
      yield* dbTry("accounting.fy.insertPeriods", () =>
        tx.insert(accountingPeriods).values(
          periods.map((p) => ({
            organizationId,
            fiscalYearId: fy!.id,
            year: p.year,
            month: p.month,
            startDate: p.startDate,
            endDate: p.endDate,
            status: "OPEN" as const,
          })),
        ),
      );
    }

    yield* dbTry("accounting.fy.audit", () =>
      tx.insert(auditLog).values({
        userId: actorId, action: "accounting.fiscal_year.create", resource: "fiscal_years",
        resourceId: fy!.id, organizationId, module: "accounting", outcome: "success",
        metadata: { code, startDate: input.startDate, endDate: input.endDate, periods: periods.length },
      }),
    );

    return fy!;
  });

export const fiscalYearService = {
  list: (organizationId: string | null) =>
    dbTry("accounting.fy.list", () =>
      getDrizzle().select().from(fiscalYears)
        .where(tenantEq(fiscalYears.organizationId, organizationId))
        .orderBy(desc(fiscalYears.startDate)),
    ),

  get: (organizationId: string | null, fiscalYearId: string) =>
    dbTry("accounting.fy.get", () =>
      getDrizzle().select().from(fiscalYears)
        .where(and(tenantEq(fiscalYears.organizationId, organizationId), eq(fiscalYears.id, fiscalYearId)))
        .limit(1)
        .then((rows) => rows[0] ?? null),
    ),

  getActive: (organizationId: string | null) =>
    Effect.gen(function* () {
      const list = yield* fiscalYearService.list(organizationId);
      return list.find((fy) => fy.status === "OPEN") ?? list[0] ?? null;
    }),

  listPeriods: (organizationId: string | null, fiscalYearId: string) =>
    dbTry("accounting.periods.list", () =>
      getDrizzle().select().from(accountingPeriods)
        .where(and(tenantEq(accountingPeriods.organizationId, organizationId), eq(accountingPeriods.fiscalYearId, fiscalYearId)))
        .orderBy(asc(accountingPeriods.year), asc(accountingPeriods.month)),
    ),

  create: (
    organizationId: string | null,
    input: { readonly code: string; readonly label: string; readonly startDate: string; readonly endDate: string },
    actorId: string | null,
  ) => dbTransaction("accounting.fy.create", (tx) => createFiscalYearInTx(tx, organizationId, input, actorId)),

  setPeriodStatus: (organizationId: string | null, periodId: string, status: AccountingPeriodStatus, actorId: string | null) =>
    dbTransaction("accounting.period.status", (tx) =>
      Effect.gen(function* () {
        const [period] = yield* dbTry("accounting.period.find", () =>
          tx.select().from(accountingPeriods)
            .where(and(tenantEq(accountingPeriods.organizationId, organizationId), eq(accountingPeriods.id, periodId)))
            .limit(1).for("update"),
        );
        if (!period) return yield* fail("NOT_FOUND", "Période comptable introuvable.");
        const [fy] = yield* dbTry("accounting.period.fy", () =>
          tx.select().from(fiscalYears).where(eq(fiscalYears.id, period.fiscalYearId)).limit(1),
        );
        if (fy?.status === "CLOSED") return yield* fail("BAD_REQUEST", "Impossible de modifier une période d'un exercice clôturé.");
        const [updated] = yield* dbTry("accounting.period.update", () =>
          tx.update(accountingPeriods)
            .set({ status, lockedAt: status === "LOCKED" ? new Date() : null, lockedBy: status === "LOCKED" ? actorId : null })
            .where(eq(accountingPeriods.id, period.id))
            .returning(),
        );
        yield* dbTry("accounting.period.audit", () =>
          tx.insert(auditLog).values({
            userId: actorId, action: `accounting.period.${status.toLowerCase()}`, resource: "accounting_periods",
            resourceId: period.id, organizationId, module: "accounting", outcome: "success",
            metadata: { year: period.year, month: period.month, status },
          }),
        );
        return updated!;
      }),
    ),

  /** Clôture définitive d'un exercice : 0 brouillon, balance équilibrée, écriture CL, À-Nouveaux N+1, FEC officiel SHA-256. */
  close: (organizationId: string | null, fiscalYearId: string, actorId: string | null) =>
    Effect.gen(function* () {
      const result = yield* dbTransaction("accounting.fy.close", (tx) =>
        Effect.gen(function* () {
          const [fy] = yield* dbTry("accounting.close.findFy", () =>
            tx.select().from(fiscalYears)
              .where(and(tenantEq(fiscalYears.organizationId, organizationId), eq(fiscalYears.id, fiscalYearId)))
              .limit(1).for("update"),
          );
          if (!fy) return yield* fail("NOT_FOUND", "Exercice comptable introuvable.");
          if (fy.status === "CLOSED") return yield* fail("BAD_REQUEST", "Cet exercice est déjà clôturé.");

          // 1. Vérifier qu'aucun brouillon ne subsiste
          const drafts = yield* dbTry("accounting.close.drafts", () =>
            tx.select({ id: accountingEntries.id }).from(accountingEntries)
              .where(and(
                tenantEq(accountingEntries.organizationId, organizationId),
                eq(accountingEntries.fiscalYearId, fy.id),
                eq(accountingEntries.status, "DRAFT"),
              )),
          );
          if (drafts.length > 0) {
            return yield* fail("BAD_REQUEST", `Clôture impossible : ${drafts.length} écriture(s) en brouillon doivent être validées ou supprimées.`);
          }

          // 2. Charger toutes les lignes validées de l'exercice
          const postedEntries = yield* dbTry("accounting.close.entries", () =>
            tx.select().from(accountingEntries)
              .where(and(
                tenantEq(accountingEntries.organizationId, organizationId),
                eq(accountingEntries.fiscalYearId, fy.id),
                eq(accountingEntries.status, "POSTED"),
              )),
          );
          const entryMap = new Map(postedEntries.map((e) => [e.id, e]));
          const allLines = postedEntries.length === 0
            ? []
            : yield* dbTry("accounting.close.lines", () =>
                tx.select().from(accountingLines).where(tenantEq(accountingLines.organizationId, organizationId)),
              );
          const fyLines: PostedLineRow[] = allLines
            .filter((l) => entryMap.has(l.entryId))
            .map((l) => {
              const e = entryMap.get(l.entryId)!;
              return {
                entryId: e.id,
                journalCode: e.journalCode,
                journalLabel: e.journalLabel,
                entryNumber: e.entryNumber,
                entryDate: e.entryDate,
                validationDate: e.validationDate ?? e.entryDate,
                pieceRef: e.pieceRef,
                entryLabel: e.label,
                lineId: l.id,
                accountCode: l.accountCode,
                accountLabel: l.accountLabel,
                auxAccount: l.auxAccount,
                auxLabel: l.auxLabel,
                lineLabel: l.label,
                debitMinor: l.debitMinor,
                creditMinor: l.creditMinor,
                letteringCode: l.letteringCode,
                letteringDate: l.letteringDate,
                analyticAxis: l.analyticAxis,
                dueDate: l.dueDate,
              };
            });

          const tb = buildTrialBalance(fyLines);
          if (!tb.balanced) {
            return yield* fail("BAD_REQUEST", "Balance générale déséquilibrée : clôture impossible.");
          }

          // 3. Générer l'écriture de clôture (solde classes 6 & 7 -> 120000 bénéfice / 129000 perte)
          const cfg = yield* accountingConfig(organizationId, tx);
          const income = buildIncomeStatement(fyLines);
          let closingEntryId: string | null = null;
          const clLines: { accountCode: string; accountLabel: string; debitMinor: number; creditMinor: number; label: string }[] = [];
          for (const row of tb.rows) {
            if (!row.accountCode.startsWith("6") && !row.accountCode.startsWith("7")) continue;
            const net = row.debitMinor - row.creditMinor;
            if (net === 0) continue;
            clLines.push({
              accountCode: row.accountCode,
              accountLabel: row.accountLabel,
              debitMinor: net < 0 ? -net : 0,
              creditMinor: net > 0 ? net : 0,
              label: `Clôture exercice ${fy.code} — ${row.accountLabel}`,
            });
          }
          if (clLines.length > 0 && income.netResultMinor !== 0) {
            const isProfit = income.netResultMinor > 0;
            clLines.push({
              accountCode: isProfit ? "120000" : "129000",
              accountLabel: isProfit ? "Résultat de l'exercice (bénéfice)" : "Résultat de l'exercice (perte)",
              debitMinor: isProfit ? 0 : Math.abs(income.netResultMinor),
              creditMinor: isProfit ? income.netResultMinor : 0,
              label: `Résultat net exercice ${fy.code}`,
            });
            const clEntry = yield* createEntryInTx(tx, organizationId, {
              fiscalYearId: fy.id,
              journalCode: cfg.journals.closing.code,
              journalLabel: cfg.journals.closing.label,
              entryDate: fy.endDate,
              pieceRef: `CL-${fy.code}`,
              label: `Clôture des comptes de gestion — Exercice ${fy.code}`,
              sourceModule: "closing",
              sourceId: `closing:${fy.id}`,
              postImmediately: true,
              lines: clLines,
            }, actorId);
            closingEntryId = clEntry.id;
          }

          // 4. Verrouiller toutes les périodes de l'exercice
          yield* dbTry("accounting.close.lockPeriods", () =>
            tx.update(accountingPeriods)
              .set({ status: "LOCKED", lockedAt: new Date(), lockedBy: actorId })
              .where(eq(accountingPeriods.fiscalYearId, fy.id)),
          );

          // 5. Créer / trouver l'exercice N+1 et générer les À-Nouveaux (AN) sur classes 1–5
          const nextStart = new Date(`${fy.endDate}T00:00:00Z`);
          nextStart.setUTCDate(nextStart.getUTCDate() + 1);
          const nextEnd = new Date(Date.UTC(nextStart.getUTCFullYear() + 1, nextStart.getUTCMonth(), nextStart.getUTCDate() - 1));
          const nextCode = String(nextStart.getUTCFullYear());
          let [nextFy] = yield* dbTry("accounting.close.findNextFy", () =>
            tx.select().from(fiscalYears)
              .where(and(tenantEq(fiscalYears.organizationId, organizationId), eq(fiscalYears.code, nextCode)))
              .limit(1),
          );
          if (!nextFy) {
            nextFy = yield* createFiscalYearInTx(tx, organizationId, {
              code: nextCode,
              label: `Exercice ${nextCode}`,
              startDate: nextStart.toISOString().slice(0, 10),
              endDate: nextEnd.toISOString().slice(0, 10),
            }, actorId);
          }

          // Calculer les soldes de bilan (classes 1–5 + résultat net 120000/129000)
          const anLines: { accountCode: string; accountLabel: string; debitMinor: number; creditMinor: number; label: string }[] = [];
          for (const row of tb.rows) {
            if (!/^[1-5]/.test(row.accountCode)) continue;
            const net = row.debitMinor - row.creditMinor;
            if (net === 0) continue;
            anLines.push({
              accountCode: row.accountCode,
              accountLabel: row.accountLabel,
              debitMinor: net > 0 ? net : 0,
              creditMinor: net < 0 ? -net : 0,
              label: `À-Nouveaux ${fy.code} — ${row.accountLabel}`,
            });
          }
          if (income.netResultMinor !== 0) {
            const isProfit = income.netResultMinor > 0;
            anLines.push({
              accountCode: isProfit ? "120000" : "129000",
              accountLabel: isProfit ? "Résultat de l'exercice (bénéfice)" : "Résultat de l'exercice (perte)",
              debitMinor: isProfit ? 0 : Math.abs(income.netResultMinor),
              creditMinor: isProfit ? income.netResultMinor : 0,
              label: `À-Nouveaux résultat ${fy.code}`,
            });
          }

          let openingEntryId: string | null = null;
          if (anLines.length >= 2 && nextFy.status === "OPEN") {
            const anEntry = yield* createEntryInTx(tx, organizationId, {
              fiscalYearId: nextFy.id,
              journalCode: cfg.journals.opening.code,
              journalLabel: cfg.journals.opening.label,
              entryDate: nextFy.startDate,
              pieceRef: `AN-${nextFy.code}`,
              label: `À-Nouveaux d'ouverture — Exercice ${nextFy.code}`,
              sourceModule: "opening",
              sourceId: `opening:${fy.id}`,
              postImmediately: true,
              lines: anLines,
            }, actorId);
            openingEntryId = anEntry.id;
            yield* dbTry("accounting.close.setNextOpening", () =>
              tx.update(fiscalYears).set({ openingEntryId }).where(eq(fiscalYears.id, nextFy!.id)),
            );
          }

          // 6. Générer le FEC officiel de clôture + SHA-256
          const siren = yield* resolveOrganizationSiren(organizationId, tx);
          const fecInput: FecLineInput[] = fyLines.map((l) => ({
            journalCode: l.journalCode,
            journalLabel: l.journalLabel,
            entryNumber: l.entryNumber,
            entryDate: l.entryDate,
            accountCode: l.accountCode,
            accountLabel: l.accountLabel,
            auxAccount: l.auxAccount,
            auxLabel: l.auxLabel,
            pieceRef: l.pieceRef,
            pieceDate: l.entryDate,
            label: l.lineLabel,
            debitMinor: l.debitMinor,
            creditMinor: l.creditMinor,
            letteringCode: l.letteringCode,
            letteringDate: l.letteringDate,
            validationDate: l.validationDate,
          }));
          const generatedFec = yield* generateOfficialFec({
            siren,
            closingDate: fy.endDate,
            lines: fecInput,
            format: "pipe",
            encoding: "utf-8",
          }).pipe(Effect.catch((e) => fail("BAD_REQUEST", e.message)));

          yield* dbTry("accounting.close.insertFec", () =>
            tx.insert(fecExports).values({
              organizationId,
              fiscalYearId: fy.id,
              filename: generatedFec.filename,
              format: generatedFec.format,
              encoding: generatedFec.encoding,
              entryCount: generatedFec.report.entryCount,
              lineCount: generatedFec.report.lineCount,
              totalDebitMinor: generatedFec.report.totalDebitMinor,
              totalCreditMinor: generatedFec.report.totalCreditMinor,
              sha256: generatedFec.sha256,
              validationStatus: generatedFec.report.status,
              validationReport: generatedFec.report as unknown as Record<string, unknown>,
              generatedBy: actorId,
            }),
          );

          // 7. Marquer l'exercice CLOSED définitivement
          const [closedFy] = yield* dbTry("accounting.close.updateFy", () =>
            tx.update(fiscalYears)
              .set({
                status: "CLOSED",
                closedAt: new Date(),
                closedBy: actorId,
                closingEntryId,
                fecSha256: generatedFec.sha256,
                fecGeneratedAt: new Date(),
              })
              .where(eq(fiscalYears.id, fy.id))
              .returning(),
          );

          yield* dbTry("accounting.close.audit", () =>
            tx.insert(auditLog).values({
              userId: actorId, action: "accounting.fiscal_year.close", resource: "fiscal_years",
              resourceId: fy.id, organizationId, module: "accounting", outcome: "success",
              metadata: { code: fy.code, netResultMinor: income.netResultMinor, closingEntryId, openingEntryId, fecSha256: generatedFec.sha256 },
            }),
          );

          return { fiscalYear: closedFy!, nextFiscalYear: nextFy, closingEntryId, openingEntryId, fecSha256: generatedFec.sha256, netResultMinor: income.netResultMinor };
        }),
      );

      yield* emitEventEffect("accounting.fiscal_year_closed", { fiscalYearId, code: result.fiscalYear.code, fecSha256: result.fecSha256 }, { organizationId });
      return result;
    }),
};
