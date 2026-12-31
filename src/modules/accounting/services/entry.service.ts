/**
 * Service des écritures comptables en partie double (Effect) :
 * - Création / modification / suppression uniquement en statut `DRAFT`
 * - Validation (`POSTED`) : équilibre strict `sum(débit) === sum(crédit) > 0`, exercice et période ouverts,
 *   numérotation continue sans trou via `core/numbering`, chaîne cryptographique SHA-256 (`prev_hash` / `entry_hash`)
 * - Inaltérabilité absolue des écritures validées : seule l'extourne (écriture miroir) est autorisée
 * - Modèles d'Opérations Diverses (OD) et vérification d'intégrité de la chaîne SHA-256
 */
import { Effect } from "effect";
import { and, asc, desc, eq, gte, isNull, lte, type SQL } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { auditLog } from "@database/schemas/audit-log.schema";
import { dbTry } from "@/lib/effect/run";
import { dbTransaction, type DbTransaction } from "@/lib/effect/transaction";
import { fail } from "@/lib/effect/failure";
import { nextSequenceValue } from "@/core/numbering";
import { emitEventEffect } from "@/core/events";
import { accountingConfig } from "@/core/accounting/service";
import { computeEntryHash } from "@/core/accounting/reports";
import {
  accountingEntries, accountingLines, accountingOdTemplates, accountingPeriods, fiscalYears,
  type EntrySourceModule, type EntryStatus, type OdTemplateLine,
} from "../schema";

const tenantEq = (col: Parameters<typeof eq>[0], orgId: string | null): SQL =>
  orgId === null ? isNull(col) : eq(col, orgId);

const todayIso = () => new Date().toISOString().slice(0, 10);

export interface EntryLineInput {
  readonly accountCode: string;
  readonly accountLabel?: string;
  readonly auxAccount?: string | null;
  readonly auxLabel?: string | null;
  readonly label?: string;
  readonly debitMinor: number;
  readonly creditMinor: number;
  readonly currencyAmountMinor?: number | null;
  readonly currencyCode?: string | null;
  readonly analyticAxis?: string | null;
  readonly dueDate?: string | null;
}

export interface CreateEntryInput {
  readonly fiscalYearId: string;
  readonly journalCode: string;
  readonly journalLabel?: string;
  readonly entryDate: string;
  readonly pieceRef: string;
  readonly pieceDate?: string;
  readonly label: string;
  readonly currency?: string;
  readonly sourceModule?: EntrySourceModule;
  readonly sourceId?: string | null;
  readonly reversedEntryId?: string | null;
  readonly lines: readonly EntryLineInput[];
  readonly postImmediately?: boolean;
}

function validateLines(lines: readonly EntryLineInput[]): { totalDebit: number; totalCredit: number } | { error: string } {
  if (lines.length < 2) return { error: "Une écriture comptable nécessite au moins 2 lignes." };
  let totalDebit = 0;
  let totalCredit = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (!l.accountCode?.trim()) return { error: `Ligne ${i + 1} : numéro de compte obligatoire.` };
    if (!Number.isInteger(l.debitMinor) || !Number.isInteger(l.creditMinor)) return { error: `Ligne ${i + 1} : montants entiers (centimes) requis.` };
    if (l.debitMinor < 0 || l.creditMinor < 0) return { error: `Ligne ${i + 1} : débit/crédit négatif interdit.` };
    if (l.debitMinor > 0 && l.creditMinor > 0) return { error: `Ligne ${i + 1} : débit et crédit simultanés interdits.` };
    if (l.debitMinor === 0 && l.creditMinor === 0) return { error: `Ligne ${i + 1} : montant nul interdit.` };
    totalDebit += l.debitMinor;
    totalCredit += l.creditMinor;
  }
  if (totalDebit !== totalCredit) {
    return { error: `Écriture déséquilibrée : débit (${totalDebit}) ≠ crédit (${totalCredit}).` };
  }
  if (totalDebit <= 0) return { error: "Le total de l'écriture doit être strictement positif." };
  return { totalDebit, totalCredit };
}

/** Valide et scelle une écriture dans la transaction courante (numéro sans trou + chaîne SHA-256). */
export const postEntryInTx = (
  tx: DbTransaction,
  organizationId: string | null,
  entryId: string,
  actorId: string | null,
) =>
  Effect.gen(function* () {
    const [entry] = yield* dbTry("accounting.post.findEntry", () =>
      tx.select().from(accountingEntries)
        .where(and(tenantEq(accountingEntries.organizationId, organizationId), eq(accountingEntries.id, entryId)))
        .limit(1).for("update"),
    );
    if (!entry) return yield* fail("NOT_FOUND", "Écriture comptable introuvable.");
    if (entry.status === "POSTED") return yield* fail("BAD_REQUEST", "Cette écriture est déjà validée et verrouillée.");

    const [fy] = yield* dbTry("accounting.post.findFy", () =>
      tx.select().from(fiscalYears).where(eq(fiscalYears.id, entry.fiscalYearId)).limit(1),
    );
    if (!fy) return yield* fail("NOT_FOUND", "Exercice comptable introuvable.");
    if (fy.status === "CLOSED") return yield* fail("BAD_REQUEST", "Impossible de valider une écriture sur un exercice clôturé.");

    if (entry.periodId) {
      const [period] = yield* dbTry("accounting.post.findPeriod", () =>
        tx.select().from(accountingPeriods).where(eq(accountingPeriods.id, entry.periodId!)).limit(1),
      );
      if (period && period.status === "LOCKED" && entry.sourceModule !== "closing") {
        return yield* fail("BAD_REQUEST", "La période mensuelle est verrouillée.");
      }
    }

    const lines = yield* dbTry("accounting.post.lines", () =>
      tx.select().from(accountingLines).where(eq(accountingLines.entryId, entry.id)).orderBy(asc(accountingLines.lineOrder)),
    );
    const check = validateLines(lines);
    if ("error" in check) return yield* fail("BAD_REQUEST", check.error);

    // Numérotation continue sans trou par organisation + exercice + journal
    const seq = yield* nextSequenceValue(tx, {
      organizationId,
      key: `accounting.entry.${entry.journalCode}`,
      period: fy.code,
    });
    const entryNumber = `${entry.journalCode}${fy.code}${String(seq).padStart(6, "0")}`;
    const validationDate = todayIso();

    // Dernier hash de l'exercice pour la chaîne d'inaltérabilité SHA-256
    const [lastPosted] = yield* dbTry("accounting.post.lastHash", () =>
      tx.select({ entryHash: accountingEntries.entryHash })
        .from(accountingEntries)
        .where(and(
          tenantEq(accountingEntries.organizationId, organizationId),
          eq(accountingEntries.fiscalYearId, entry.fiscalYearId),
          eq(accountingEntries.status, "POSTED"),
        ))
        .orderBy(desc(accountingEntries.validationDate), desc(accountingEntries.updatedAt), desc(accountingEntries.id))
        .limit(1),
    );
    const prevHash = lastPosted?.entryHash ?? "GENESIS";
    const entryHash = computeEntryHash({
      prevHash,
      organizationId,
      fiscalYearId: entry.fiscalYearId,
      journalCode: entry.journalCode,
      entryNumber,
      entryDate: entry.entryDate,
      validationDate,
      pieceRef: entry.pieceRef,
      lines,
    });

    const [updated] = yield* dbTry("accounting.post.update", () =>
      tx.update(accountingEntries)
        .set({
          entryNumber,
          status: "POSTED",
          validationDate,
          validatedBy: actorId,
          prevHash,
          entryHash,
        })
        .where(eq(accountingEntries.id, entry.id))
        .returning(),
    );

    yield* dbTry("accounting.post.audit", () =>
      tx.insert(auditLog).values({
        userId: actorId,
        action: "accounting.entry.post",
        resource: "accounting_entries",
        resourceId: entry.id,
        organizationId,
        module: "accounting",
        outcome: "success",
        metadata: { entryNumber, journalCode: entry.journalCode, totalMinor: check.totalDebit, entryHash },
      }),
    );

    return updated!;
  });

/** Crée une écriture dans la transaction courante (brouillon ou validée immédiatement). */
export const createEntryInTx = (
  tx: DbTransaction,
  organizationId: string | null,
  input: CreateEntryInput,
  actorId: string | null,
) =>
  Effect.gen(function* () {
    const check = validateLines(input.lines);
    if ("error" in check) return yield* fail("BAD_REQUEST", check.error);

    const [fy] = yield* dbTry("accounting.entry.findFy", () =>
      tx.select().from(fiscalYears)
        .where(and(tenantEq(fiscalYears.organizationId, organizationId), eq(fiscalYears.id, input.fiscalYearId)))
        .limit(1),
    );
    if (!fy) return yield* fail("NOT_FOUND", "Exercice comptable introuvable.");
    if (fy.status === "CLOSED") return yield* fail("BAD_REQUEST", "Impossible de créer une écriture sur un exercice clôturé.");
    if (input.entryDate < fy.startDate || input.entryDate > fy.endDate) {
      return yield* fail("BAD_REQUEST", `La date d'écriture (${input.entryDate}) est hors de l'exercice (${fy.startDate} → ${fy.endDate}).`);
    }

    // Trouver la période mensuelle correspondante
    const [period] = yield* dbTry("accounting.entry.findPeriod", () =>
      tx.select().from(accountingPeriods)
        .where(and(
          eq(accountingPeriods.fiscalYearId, fy.id),
          lte(accountingPeriods.startDate, input.entryDate),
          gte(accountingPeriods.endDate, input.entryDate),
        ))
        .limit(1),
    );
    if (period && period.status === "LOCKED" && input.sourceModule !== "closing") {
      return yield* fail("BAD_REQUEST", `La période ${period.year}-${String(period.month).padStart(2, "0")} est verrouillée.`);
    }

    const cfg = yield* accountingConfig(organizationId, tx);
    const accountLabelByCode = new Map(cfg.accounts.map((a) => [a.code, a.label]));
    const journalCode = input.journalCode.trim().toUpperCase();
    const matchedJournal = Object.values(cfg.journals).find((j) => j.code === journalCode);
    const journalLabel = input.journalLabel?.trim() || matchedJournal?.label || journalCode;
    const draftNum = `DRAFT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const [created] = yield* dbTry("accounting.entry.insert", () =>
      tx.insert(accountingEntries).values({
        organizationId,
        fiscalYearId: fy.id,
        periodId: period?.id ?? null,
        journalCode,
        journalLabel,
        entryNumber: draftNum,
        entryDate: input.entryDate,
        pieceRef: input.pieceRef.trim() || draftNum,
        pieceDate: input.pieceDate ?? input.entryDate,
        label: input.label.trim(),
        status: "DRAFT",
        sourceModule: input.sourceModule ?? "manual",
        sourceId: input.sourceId ?? null,
        currency: (input.currency ?? cfg.general.defaultCurrency ?? "EUR").toUpperCase(),
        reversedEntryId: input.reversedEntryId ?? null,
        createdBy: actorId,
      }).returning(),
    );

    yield* dbTry("accounting.entry.insertLines", () =>
      tx.insert(accountingLines).values(
        input.lines.map((l, idx) => ({
          organizationId,
          entryId: created!.id,
          lineOrder: idx,
          accountCode: l.accountCode.trim(),
          accountLabel: l.accountLabel?.trim() || accountLabelByCode.get(l.accountCode.trim()) || `Compte ${l.accountCode.trim()}`,
          auxAccount: l.auxAccount?.trim() || null,
          auxLabel: l.auxLabel?.trim() || null,
          label: (l.label?.trim() || input.label.trim()),
          debitMinor: l.debitMinor,
          creditMinor: l.creditMinor,
          currencyAmountMinor: l.currencyAmountMinor ?? null,
          currencyCode: l.currencyCode ?? null,
          analyticAxis: l.analyticAxis?.trim() || null,
          dueDate: l.dueDate ?? null,
        })),
      ),
    );

    if (input.postImmediately) {
      return yield* postEntryInTx(tx, organizationId, created!.id, actorId);
    }
    return created!;
  });

export const entryService = {
  listEntries: (
    organizationId: string | null,
    filters: {
      readonly fiscalYearId?: string;
      readonly journalCode?: string;
      readonly status?: EntryStatus;
      readonly from?: string;
      readonly to?: string;
      readonly limit?: number;
    } = {},
  ) =>
    Effect.gen(function* () {
      const db = getDrizzle();
      const conds: SQL[] = [tenantEq(accountingEntries.organizationId, organizationId)];
      if (filters.fiscalYearId) conds.push(eq(accountingEntries.fiscalYearId, filters.fiscalYearId));
      if (filters.journalCode) conds.push(eq(accountingEntries.journalCode, filters.journalCode.toUpperCase()));
      if (filters.status) conds.push(eq(accountingEntries.status, filters.status));
      if (filters.from) conds.push(gte(accountingEntries.entryDate, filters.from));
      if (filters.to) conds.push(lte(accountingEntries.entryDate, filters.to));

      const entries = yield* dbTry("accounting.entries.list", () =>
        db.select().from(accountingEntries)
          .where(and(...conds))
          .orderBy(desc(accountingEntries.entryDate), desc(accountingEntries.createdAt))
          .limit(filters.limit ?? 200),
      );
      if (entries.length === 0) return [];
      const lines = yield* dbTry("accounting.entries.listLines", () =>
        db.select().from(accountingLines)
          .where(tenantEq(accountingLines.organizationId, organizationId))
          .orderBy(asc(accountingLines.lineOrder)),
      );
      const linesByEntry = new Map<string, typeof lines>();
      for (const l of lines) {
        const arr = linesByEntry.get(l.entryId) ?? [];
        arr.push(l);
        linesByEntry.set(l.entryId, arr);
      }
      return entries.map((e) => {
        const eLines = linesByEntry.get(e.id) ?? [];
        const totalDebitMinor = eLines.reduce((s, l) => s + l.debitMinor, 0);
        const totalCreditMinor = eLines.reduce((s, l) => s + l.creditMinor, 0);
        return { ...e, lines: eLines, totalDebitMinor, totalCreditMinor };
      });
    }),

  getEntry: (organizationId: string | null, entryId: string) =>
    Effect.gen(function* () {
      const db = getDrizzle();
      const [entry] = yield* dbTry("accounting.entry.get", () =>
        db.select().from(accountingEntries)
          .where(and(tenantEq(accountingEntries.organizationId, organizationId), eq(accountingEntries.id, entryId)))
          .limit(1),
      );
      if (!entry) return null;
      const lines = yield* dbTry("accounting.entry.getLines", () =>
        db.select().from(accountingLines).where(eq(accountingLines.entryId, entry.id)).orderBy(asc(accountingLines.lineOrder)),
      );
      return {
        ...entry,
        lines,
        totalDebitMinor: lines.reduce((s, l) => s + l.debitMinor, 0),
        totalCreditMinor: lines.reduce((s, l) => s + l.creditMinor, 0),
      };
    }),

  createEntry: (organizationId: string | null, input: CreateEntryInput, actorId: string | null) =>
    Effect.gen(function* () {
      const entry = yield* dbTransaction("accounting.entry.create", (tx) =>
        createEntryInTx(tx, organizationId, input, actorId),
      );
      if (entry.status === "POSTED") {
        yield* emitEventEffect("accounting.entry_posted", { entryId: entry.id, entryNumber: entry.entryNumber, journalCode: entry.journalCode }, { organizationId });
      }
      return entry;
    }),

  postEntry: (organizationId: string | null, entryId: string, actorId: string | null) =>
    Effect.gen(function* () {
      const entry = yield* dbTransaction("accounting.entry.post", (tx) =>
        postEntryInTx(tx, organizationId, entryId, actorId),
      );
      yield* emitEventEffect("accounting.entry_posted", { entryId: entry.id, entryNumber: entry.entryNumber, journalCode: entry.journalCode }, { organizationId });
      return entry;
    }),

  deleteDraft: (organizationId: string | null, entryId: string, actorId: string | null) =>
    dbTransaction("accounting.entry.deleteDraft", (tx) =>
      Effect.gen(function* () {
        const [entry] = yield* dbTry("accounting.delete.find", () =>
          tx.select().from(accountingEntries)
            .where(and(tenantEq(accountingEntries.organizationId, organizationId), eq(accountingEntries.id, entryId)))
            .limit(1).for("update"),
        );
        if (!entry) return yield* fail("NOT_FOUND", "Écriture introuvable.");
        if (entry.status === "POSTED") {
          return yield* fail("BAD_REQUEST", "Inaltérabilité comptable : une écriture validée ne peut pas être supprimée. Utilisez l'extourne.");
        }
        yield* dbTry("accounting.delete.exec", () => tx.delete(accountingEntries).where(eq(accountingEntries.id, entry.id)));
        yield* dbTry("accounting.delete.audit", () =>
          tx.insert(auditLog).values({
            userId: actorId, action: "accounting.entry.delete_draft", resource: "accounting_entries",
            resourceId: entry.id, organizationId, module: "accounting", outcome: "success",
            metadata: { entryNumber: entry.entryNumber, label: entry.label },
          }),
        );
        return { deleted: true };
      }),
    ),

  reverseEntry: (
    organizationId: string | null,
    entryId: string,
    input: { readonly entryDate?: string; readonly label?: string },
    actorId: string | null,
  ) =>
    Effect.gen(function* () {
      const reversed = yield* dbTransaction("accounting.entry.reverse", (tx) =>
        Effect.gen(function* () {
          const [orig] = yield* dbTry("accounting.reverse.find", () =>
            tx.select().from(accountingEntries)
              .where(and(tenantEq(accountingEntries.organizationId, organizationId), eq(accountingEntries.id, entryId)))
              .limit(1),
          );
          if (!orig) return yield* fail("NOT_FOUND", "Écriture d'origine introuvable.");
          if (orig.status !== "POSTED") return yield* fail("BAD_REQUEST", "Seule une écriture validée peut être extournée.");
          const origLines = yield* dbTry("accounting.reverse.lines", () =>
            tx.select().from(accountingLines).where(eq(accountingLines.entryId, orig.id)).orderBy(asc(accountingLines.lineOrder)),
          );
          return yield* createEntryInTx(tx, organizationId, {
            fiscalYearId: orig.fiscalYearId,
            journalCode: orig.journalCode,
            journalLabel: orig.journalLabel,
            entryDate: input.entryDate ?? orig.entryDate,
            pieceRef: `EXT-${orig.pieceRef}`,
            pieceDate: input.entryDate ?? orig.entryDate,
            label: input.label?.trim() || `Extourne ${orig.entryNumber} — ${orig.label}`,
            currency: orig.currency,
            sourceModule: "reversal",
            sourceId: `reversal:${orig.id}`,
            reversedEntryId: orig.id,
            postImmediately: true,
            lines: origLines.map((l) => ({
              accountCode: l.accountCode,
              accountLabel: l.accountLabel,
              auxAccount: l.auxAccount,
              auxLabel: l.auxLabel,
              label: `Extourne — ${l.label}`,
              debitMinor: l.creditMinor,
              creditMinor: l.debitMinor,
              currencyAmountMinor: l.currencyAmountMinor,
              currencyCode: l.currencyCode,
              analyticAxis: l.analyticAxis,
            })),
          }, actorId);
        }),
      );
      yield* emitEventEffect("accounting.entry_posted", { entryId: reversed.id, entryNumber: reversed.entryNumber, journalCode: reversed.journalCode }, { organizationId });
      return reversed;
    }),

  verifyHashChain: (organizationId: string | null, fiscalYearId: string) =>
    Effect.gen(function* () {
      const db = getDrizzle();
      const entries = yield* dbTry("accounting.hash.entries", () =>
        db.select().from(accountingEntries)
          .where(and(
            tenantEq(accountingEntries.organizationId, organizationId),
            eq(accountingEntries.fiscalYearId, fiscalYearId),
            eq(accountingEntries.status, "POSTED"),
          ))
          .orderBy(asc(accountingEntries.validationDate), asc(accountingEntries.updatedAt), asc(accountingEntries.id)),
      );
      const brokenEntryIds: string[] = [];
      for (const entry of entries) {
        if (!entry.entryHash || !entry.prevHash || !entry.validationDate) {
          brokenEntryIds.push(entry.id);
          continue;
        }
        const lines = yield* dbTry("accounting.hash.lines", () =>
          db.select().from(accountingLines).where(eq(accountingLines.entryId, entry.id)).orderBy(asc(accountingLines.lineOrder)),
        );
        const expected = computeEntryHash({
          prevHash: entry.prevHash,
          organizationId,
          fiscalYearId: entry.fiscalYearId,
          journalCode: entry.journalCode,
          entryNumber: entry.entryNumber,
          entryDate: entry.entryDate,
          validationDate: entry.validationDate,
          pieceRef: entry.pieceRef,
          lines,
        });
        if (expected !== entry.entryHash) brokenEntryIds.push(entry.id);
      }
      return { valid: brokenEntryIds.length === 0, checkedCount: entries.length, brokenEntryIds };
    }),

  listOdTemplates: (organizationId: string | null) =>
    dbTry("accounting.odTemplates.list", () =>
      getDrizzle().select().from(accountingOdTemplates)
        .where(and(tenantEq(accountingOdTemplates.organizationId, organizationId), eq(accountingOdTemplates.active, true)))
        .orderBy(asc(accountingOdTemplates.code)),
    ),

  createOdTemplate: (
    organizationId: string | null,
    input: { readonly code: string; readonly name: string; readonly description?: string; readonly journalCode?: string; readonly lines: readonly OdTemplateLine[] },
    actorId: string | null,
  ) =>
    dbTransaction("accounting.odTemplate.create", (tx) =>
      Effect.gen(function* () {
        const debitRatio = input.lines.filter((l) => l.side === "debit").reduce((s, l) => s + l.ratioPercent, 0);
        const creditRatio = input.lines.filter((l) => l.side === "credit").reduce((s, l) => s + l.ratioPercent, 0);
        if (debitRatio !== creditRatio || debitRatio <= 0) {
          return yield* fail("BAD_REQUEST", "Le modèle d'OD doit avoir un total de ratios débit égal au total crédit (> 0).");
        }
        const [row] = yield* dbTry("accounting.odTemplate.insert", () =>
          tx.insert(accountingOdTemplates).values({
            organizationId,
            code: input.code.trim().toUpperCase(),
            name: input.name.trim(),
            description: input.description?.trim() || null,
            journalCode: (input.journalCode ?? "OD").trim().toUpperCase(),
            lines: [...input.lines],
            active: true,
          }).returning(),
        );
        yield* dbTry("accounting.odTemplate.audit", () =>
          tx.insert(auditLog).values({
            userId: actorId, action: "accounting.od_template.create", resource: "accounting_od_templates",
            resourceId: row!.id, organizationId, module: "accounting", outcome: "success", metadata: { code: row!.code },
          }),
        );
        return row!;
      }),
    ),

  applyOdTemplate: (
    organizationId: string | null,
    input: { readonly templateId: string; readonly fiscalYearId: string; readonly entryDate: string; readonly pieceRef: string; readonly baseAmountMinor: number; readonly label?: string; readonly postImmediately?: boolean },
    actorId: string | null,
  ) =>
    Effect.gen(function* () {
      const db = getDrizzle();
      const [tpl] = yield* dbTry("accounting.odTemplate.find", () =>
        db.select().from(accountingOdTemplates)
          .where(and(tenantEq(accountingOdTemplates.organizationId, organizationId), eq(accountingOdTemplates.id, input.templateId)))
          .limit(1),
      );
      if (!tpl) return yield* fail("NOT_FOUND", "Modèle d'OD introuvable.");
      const lines: EntryLineInput[] = tpl.lines.map((l) => {
        const amt = Math.round((input.baseAmountMinor * l.ratioPercent) / 100);
        return {
          accountCode: l.accountCode,
          label: l.label,
          debitMinor: l.side === "debit" ? amt : 0,
          creditMinor: l.side === "credit" ? amt : 0,
        };
      });
      return yield* entryService.createEntry(organizationId, {
        fiscalYearId: input.fiscalYearId,
        journalCode: tpl.journalCode,
        entryDate: input.entryDate,
        pieceRef: input.pieceRef,
        label: input.label?.trim() || tpl.name,
        sourceModule: "manual",
        lines,
        postImmediately: input.postImmediately,
      }, actorId);
    }),
};
