/**
 * Service de lettrage manuel et automatique des comptes de tiers (411 Clients / 401 Fournisseurs).
 * Invariant : un groupe lettré a toujours `sum(debit) === sum(credit)`.
 */
import { Effect } from "effect";
import { and, asc, eq, inArray, isNull, like, type SQL } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { auditLog } from "@database/schemas/audit-log.schema";
import { dbTry } from "@/lib/effect/run";
import { dbTransaction } from "@/lib/effect/transaction";
import { fail } from "@/lib/effect/failure";
import { nextLetteringCode } from "@/core/accounting/service";
import { accountingEntries, accountingLines, fiscalYears } from "../schema";

const tenantEq = (col: Parameters<typeof eq>[0], orgId: string | null): SQL =>
  orgId === null ? isNull(col) : eq(col, orgId);

const todayIso = () => new Date().toISOString().slice(0, 10);

export const lettrageService = {
  listLines: (organizationId: string | null, fiscalYearId: string, accountPrefix = "411") =>
    Effect.gen(function* () {
      const db = getDrizzle();
      const rows = yield* dbTry("accounting.lettrage.list", () =>
        db.select({
          lineId: accountingLines.id,
          entryId: accountingEntries.id,
          entryNumber: accountingEntries.entryNumber,
          entryDate: accountingEntries.entryDate,
          journalCode: accountingEntries.journalCode,
          pieceRef: accountingEntries.pieceRef,
          accountCode: accountingLines.accountCode,
          accountLabel: accountingLines.accountLabel,
          auxAccount: accountingLines.auxAccount,
          auxLabel: accountingLines.auxLabel,
          label: accountingLines.label,
          debitMinor: accountingLines.debitMinor,
          creditMinor: accountingLines.creditMinor,
          letteringCode: accountingLines.letteringCode,
          letteringDate: accountingLines.letteringDate,
          dueDate: accountingLines.dueDate,
        })
          .from(accountingLines)
          .innerJoin(accountingEntries, eq(accountingLines.entryId, accountingEntries.id))
          .where(and(
            tenantEq(accountingLines.organizationId, organizationId),
            eq(accountingEntries.fiscalYearId, fiscalYearId),
            eq(accountingEntries.status, "POSTED"),
            like(accountingLines.accountCode, `${accountPrefix}%`),
          ))
          .orderBy(asc(accountingLines.accountCode), asc(accountingEntries.entryDate), asc(accountingEntries.entryNumber)),
      );
      return rows;
    }),

  letterLines: (organizationId: string | null, lineIds: readonly string[], actorId: string | null) =>
    dbTransaction("accounting.lettrage.manual", (tx) =>
      Effect.gen(function* () {
        if (lineIds.length < 2) return yield* fail("BAD_REQUEST", "Sélectionnez au moins 2 lignes pour lettrer.");
        const rows = yield* dbTry("accounting.lettrage.fetch", () =>
          tx.select({
            line: accountingLines,
            entryStatus: accountingEntries.status,
            fyStatus: fiscalYears.status,
          })
            .from(accountingLines)
            .innerJoin(accountingEntries, eq(accountingLines.entryId, accountingEntries.id))
            .innerJoin(fiscalYears, eq(accountingEntries.fiscalYearId, fiscalYears.id))
            .where(and(tenantEq(accountingLines.organizationId, organizationId), inArray(accountingLines.id, [...lineIds]))),
        );
        if (rows.length !== lineIds.length) return yield* fail("NOT_FOUND", "Certaines lignes sont introuvables.");
        const accounts = new Set(rows.map((r) => r.line.accountCode));
        if (accounts.size !== 1) return yield* fail("BAD_REQUEST", "Toutes les lignes lettrées doivent appartenir au même compte.");
        if (rows.some((r) => r.entryStatus !== "POSTED")) return yield* fail("BAD_REQUEST", "Seules des écritures validées peuvent être lettrées.");
        if (rows.some((r) => r.fyStatus === "CLOSED")) return yield* fail("BAD_REQUEST", "Impossible de lettrer sur un exercice clôturé.");
        if (rows.some((r) => r.line.letteringCode)) return yield* fail("BAD_REQUEST", "Une des lignes sélectionnées est déjà lettrée.");

        const totalDebit = rows.reduce((s, r) => s + r.line.debitMinor, 0);
        const totalCredit = rows.reduce((s, r) => s + r.line.creditMinor, 0);
        if (totalDebit !== totalCredit) {
          return yield* fail("BAD_REQUEST", `Lettrage déséquilibré : débit (${totalDebit}) ≠ crédit (${totalCredit}).`);
        }

        const code = yield* nextLetteringCode(tx, organizationId);
        const date = todayIso();
        yield* dbTry("accounting.lettrage.update", () =>
          tx.update(accountingLines)
            .set({ letteringCode: code, letteringDate: date })
            .where(inArray(accountingLines.id, [...lineIds])),
        );
        yield* dbTry("accounting.lettrage.audit", () =>
          tx.insert(auditLog).values({
            userId: actorId, action: "accounting.lettrage.letter", resource: "accounting_lines",
            resourceId: code, organizationId, module: "accounting", outcome: "success",
            metadata: { code, accountCode: rows[0]!.line.accountCode, lineCount: rows.length, amountMinor: totalDebit },
          }),
        );
        return { letteringCode: code, letteringDate: date, lineCount: rows.length, amountMinor: totalDebit };
      }),
    ),

  autoLetter: (organizationId: string | null, fiscalYearId: string, accountPrefix: "411" | "401", actorId: string | null) =>
    dbTransaction("accounting.lettrage.auto", (tx) =>
      Effect.gen(function* () {
        const [fy] = yield* dbTry("accounting.autoLetter.fy", () =>
          tx.select().from(fiscalYears).where(and(tenantEq(fiscalYears.organizationId, organizationId), eq(fiscalYears.id, fiscalYearId))).limit(1),
        );
        if (!fy) return yield* fail("NOT_FOUND", "Exercice introuvable.");
        if (fy.status === "CLOSED") return yield* fail("BAD_REQUEST", "Exercice clôturé.");

        const lines = yield* dbTry("accounting.autoLetter.lines", () =>
          tx.select({ line: accountingLines })
            .from(accountingLines)
            .innerJoin(accountingEntries, eq(accountingLines.entryId, accountingEntries.id))
            .where(and(
              tenantEq(accountingLines.organizationId, organizationId),
              eq(accountingEntries.fiscalYearId, fiscalYearId),
              eq(accountingEntries.status, "POSTED"),
              like(accountingLines.accountCode, `${accountPrefix}%`),
              isNull(accountingLines.letteringCode),
            ))
            .orderBy(asc(accountingEntries.entryDate)),
        );

        // Regrouper par (accountCode, auxAccount) et matcher paires exactes débit = crédit puis groupes soldés
        const groups = new Map<string, (typeof lines)[number]["line"][]>();
        for (const r of lines) {
          const key = `${r.line.accountCode}::${r.line.auxAccount ?? ""}`;
          const arr = groups.get(key) ?? [];
          arr.push(r.line);
          groups.set(key, arr);
        }

        const matchedGroups: { code: string; lineIds: string[]; amountMinor: number }[] = [];
        const date = todayIso();

        for (const groupLines of groups.values()) {
          const used = new Set<string>();
          const debits = groupLines.filter((l) => l.debitMinor > 0);
          const credits = groupLines.filter((l) => l.creditMinor > 0);

          // 1. Paires exactes 1-à-1
          for (const d of debits) {
            if (used.has(d.id)) continue;
            const match = credits.find((c) => !used.has(c.id) && c.creditMinor === d.debitMinor);
            if (match) {
              used.add(d.id);
              used.add(match.id);
              const code = yield* nextLetteringCode(tx, organizationId);
              yield* dbTry("accounting.autoLetter.pair", () =>
                tx.update(accountingLines).set({ letteringCode: code, letteringDate: date }).where(inArray(accountingLines.id, [d.id, match.id])),
              );
              matchedGroups.push({ code, lineIds: [d.id, match.id], amountMinor: d.debitMinor });
            }
          }

          // 2. Solde global restant du tiers == 0 (ex. 1 facture + 2 paiements partiels)
          const remaining = groupLines.filter((l) => !used.has(l.id));
          if (remaining.length >= 2) {
            const sumD = remaining.reduce((s, l) => s + l.debitMinor, 0);
            const sumC = remaining.reduce((s, l) => s + l.creditMinor, 0);
            if (sumD > 0 && sumD === sumC) {
              const ids = remaining.map((l) => l.id);
              const code = yield* nextLetteringCode(tx, organizationId);
              yield* dbTry("accounting.autoLetter.group", () =>
                tx.update(accountingLines).set({ letteringCode: code, letteringDate: date }).where(inArray(accountingLines.id, ids)),
              );
              matchedGroups.push({ code, lineIds: ids, amountMinor: sumD });
            }
          }
        }

        if (matchedGroups.length > 0) {
          yield* dbTry("accounting.autoLetter.audit", () =>
            tx.insert(auditLog).values({
              userId: actorId, action: "accounting.lettrage.auto", resource: "accounting_lines",
              resourceId: fiscalYearId, organizationId, module: "accounting", outcome: "success",
              metadata: { accountPrefix, groupsMatched: matchedGroups.length },
            }),
          );
        }

        return { groupsMatched: matchedGroups.length, matchedGroups };
      }),
    ),

  unletter: (organizationId: string | null, accountCode: string, letteringCode: string, actorId: string | null) =>
    dbTransaction("accounting.lettrage.unletter", (tx) =>
      Effect.gen(function* () {
        const rows = yield* dbTry("accounting.unletter.find", () =>
          tx.select({ id: accountingLines.id, fyStatus: fiscalYears.status })
            .from(accountingLines)
            .innerJoin(accountingEntries, eq(accountingLines.entryId, accountingEntries.id))
            .innerJoin(fiscalYears, eq(accountingEntries.fiscalYearId, fiscalYears.id))
            .where(and(
              tenantEq(accountingLines.organizationId, organizationId),
              eq(accountingLines.accountCode, accountCode),
              eq(accountingLines.letteringCode, letteringCode),
            )),
        );
        if (rows.length === 0) return yield* fail("NOT_FOUND", "Code de lettrage introuvable.");
        if (rows.some((r) => r.fyStatus === "CLOSED")) return yield* fail("BAD_REQUEST", "Impossible de délettrer sur un exercice clôturé.");
        const ids = rows.map((r) => r.id);
        yield* dbTry("accounting.unletter.exec", () =>
          tx.update(accountingLines).set({ letteringCode: null, letteringDate: null }).where(inArray(accountingLines.id, ids)),
        );
        yield* dbTry("accounting.unletter.audit", () =>
          tx.insert(auditLog).values({
            userId: actorId, action: "accounting.lettrage.unletter", resource: "accounting_lines",
            resourceId: letteringCode, organizationId, module: "accounting", outcome: "success",
            metadata: { accountCode, letteringCode, lineCount: ids.length },
          }),
        );
        return { unlettered: ids.length };
      }),
    ),
};
