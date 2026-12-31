/**
 * Service de préparation et validation des déclarations de TVA (CA3, CA12, Franchise 293 B, Exonéré).
 * Intégré avec le régime TVA de l'organisation et les exonérations CEF VATEX de `einvoicing`.
 */
import { Effect } from "effect";
import { and, desc, eq, isNull, type SQL } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { auditLog } from "@database/schemas/audit-log.schema";
import { orgLegalProfiles } from "@/core/tenancy/legal.schema";
import { dbTry } from "@/lib/effect/run";
import { dbTransaction } from "@/lib/effect/transaction";
import { fail } from "@/lib/effect/failure";
import { emitEventEffect } from "@/core/events";
import { accountingConfig } from "@/core/accounting/service";
import { buildVatDeclaration } from "@/core/accounting/reports";
import { fiscalYears, vatDeclarations } from "../schema";
import { loadPostedLines } from "./reports.service";
import { createEntryInTx } from "./entry.service";

const tenantEq = (col: Parameters<typeof eq>[0], orgId: string | null): SQL =>
  orgId === null ? isNull(col) : eq(col, orgId);

export const vatService = {
  list: (organizationId: string | null, fiscalYearId?: string) =>
    dbTry("accounting.vat.list", () => {
      const conds: SQL[] = [tenantEq(vatDeclarations.organizationId, organizationId)];
      if (fiscalYearId) conds.push(eq(vatDeclarations.fiscalYearId, fiscalYearId));
      return getDrizzle().select().from(vatDeclarations).where(and(...conds)).orderBy(desc(vatDeclarations.periodStart));
    }),

  prepare: (
    organizationId: string | null,
    input: { readonly fiscalYearId: string; readonly periodStart: string; readonly periodEnd: string },
    actorId: string | null,
  ) =>
    Effect.gen(function* () {
      if (input.periodStart > input.periodEnd) {
        return yield* fail("BAD_REQUEST", "La date de fin de période TVA doit être postérieure ou égale au début.");
      }
      const cfg = yield* accountingConfig(organizationId);
      let vatRegime = cfg.general.vatRegime;
      if (organizationId) {
        const [legal] = yield* dbTry("accounting.vat.legal", () =>
          getDrizzle().select({ vatRegime: orgLegalProfiles.vatRegime }).from(orgLegalProfiles)
            .where(eq(orgLegalProfiles.organizationId, organizationId)).limit(1),
        );
        if (legal?.vatRegime) vatRegime = legal.vatRegime;
      }

      const lines = yield* loadPostedLines(organizationId, {
        fiscalYearId: input.fiscalYearId,
        from: input.periodStart,
        to: input.periodEnd,
      });
      const calc = buildVatDeclaration(lines, vatRegime);

      return yield* dbTransaction("accounting.vat.prepare", (tx) =>
        Effect.gen(function* () {
          const [row] = yield* dbTry("accounting.vat.insert", () =>
            tx.insert(vatDeclarations).values({
              organizationId,
              fiscalYearId: input.fiscalYearId,
              regime: calc.regime,
              periodStart: input.periodStart,
              periodEnd: input.periodEnd,
              status: "DRAFT",
              taxableBaseMinor: calc.taxableBaseMinor,
              exemptBaseMinor: calc.exemptBaseMinor,
              vatCollectedMinor: calc.vatCollectedMinor,
              vatDeductibleGoodsMinor: calc.vatDeductibleGoodsMinor,
              vatDeductibleAssetsMinor: calc.vatDeductibleAssetsMinor,
              vatNetDueMinor: calc.vatNetDueMinor,
              vatCreditMinor: calc.vatCreditMinor,
              breakdown: { boxes: calc.boxes, notes: calc.notes },
            }).returning(),
          );
          yield* dbTry("accounting.vat.audit", () =>
            tx.insert(auditLog).values({
              userId: actorId, action: "accounting.vat.prepare", resource: "vat_declarations",
              resourceId: row!.id, organizationId, module: "accounting", outcome: "success",
              metadata: { regime: calc.regime, periodStart: input.periodStart, periodEnd: input.periodEnd, vatNetDueMinor: calc.vatNetDueMinor },
            }),
          );
          return row!;
        }),
      );
    }),

  validate: (organizationId: string | null, declarationId: string, generateOdEntry: boolean, actorId: string | null) =>
    Effect.gen(function* () {
      const updated = yield* dbTransaction("accounting.vat.validate", (tx) =>
        Effect.gen(function* () {
          const [decl] = yield* dbTry("accounting.vat.find", () =>
            tx.select().from(vatDeclarations)
              .where(and(tenantEq(vatDeclarations.organizationId, organizationId), eq(vatDeclarations.id, declarationId)))
              .limit(1).for("update"),
          );
          if (!decl) return yield* fail("NOT_FOUND", "Déclaration de TVA introuvable.");
          if (decl.status !== "DRAFT") return yield* fail("BAD_REQUEST", "Cette déclaration est déjà validée.");

          let entryId: string | null = decl.entryId;
          const totalDed = decl.vatDeductibleGoodsMinor + decl.vatDeductibleAssetsMinor;
          if (generateOdEntry && (decl.vatCollectedMinor > 0 || totalDed > 0)) {
            const [fy] = yield* dbTry("accounting.vat.fy", () =>
              tx.select().from(fiscalYears).where(eq(fiscalYears.id, decl.fiscalYearId)).limit(1),
            );
            if (fy && fy.status !== "CLOSED") {
              const cfg = yield* accountingConfig(organizationId, tx);
              const odLines: { accountCode: string; accountLabel: string; debitMinor: number; creditMinor: number; label: string }[] = [];
              if (decl.vatCollectedMinor > 0) {
                odLines.push({ accountCode: cfg.roles.vatCollected.code, accountLabel: cfg.roles.vatCollected.label, debitMinor: decl.vatCollectedMinor, creditMinor: 0, label: `Liquidation TVA collectée ${decl.periodStart}→${decl.periodEnd}` });
              }
              if (decl.vatDeductibleGoodsMinor > 0) {
                odLines.push({ accountCode: cfg.roles.vatDeductible.code, accountLabel: cfg.roles.vatDeductible.label, debitMinor: 0, creditMinor: decl.vatDeductibleGoodsMinor, label: `Liquidation TVA déductible ABS ${decl.periodStart}→${decl.periodEnd}` });
              }
              if (decl.vatDeductibleAssetsMinor > 0) {
                odLines.push({ accountCode: "445620", accountLabel: "TVA déductible sur immobilisations", debitMinor: 0, creditMinor: decl.vatDeductibleAssetsMinor, label: `Liquidation TVA déductible immo ${decl.periodStart}→${decl.periodEnd}` });
              }
              if (decl.vatNetDueMinor > 0) {
                odLines.push({ accountCode: "445510", accountLabel: "TVA à décaisser", debitMinor: 0, creditMinor: decl.vatNetDueMinor, label: `TVA à décaisser ${decl.regime} ${decl.periodStart}→${decl.periodEnd}` });
              } else if (decl.vatCreditMinor > 0) {
                odLines.push({ accountCode: "445670", accountLabel: "Crédit de TVA à reporter", debitMinor: decl.vatCreditMinor, creditMinor: 0, label: `Crédit de TVA ${decl.regime} ${decl.periodStart}→${decl.periodEnd}` });
              }
              if (odLines.length >= 2) {
                const entry = yield* createEntryInTx(tx, organizationId, {
                  fiscalYearId: decl.fiscalYearId,
                  journalCode: cfg.journals.misc.code,
                  journalLabel: cfg.journals.misc.label,
                  entryDate: decl.periodEnd,
                  pieceRef: `TVA-${decl.regime}-${decl.periodEnd.slice(0, 7)}`,
                  label: `OD Liquidation TVA ${decl.regime} (${decl.periodStart} → ${decl.periodEnd})`,
                  sourceModule: "vat",
                  sourceId: `vat:${decl.id}`,
                  postImmediately: true,
                  lines: odLines,
                }, actorId);
                entryId = entry.id;
              }
            }
          }

          const [row] = yield* dbTry("accounting.vat.update", () =>
            tx.update(vatDeclarations)
              .set({ status: "VALIDATED", entryId, validatedAt: new Date(), validatedBy: actorId })
              .where(eq(vatDeclarations.id, decl.id))
              .returning(),
          );
          yield* dbTry("accounting.vat.auditValidate", () =>
            tx.insert(auditLog).values({
              userId: actorId, action: "accounting.vat.validate", resource: "vat_declarations",
              resourceId: decl.id, organizationId, module: "accounting", outcome: "success",
              metadata: { regime: decl.regime, entryId, vatNetDueMinor: decl.vatNetDueMinor },
            }),
          );
          return row!;
        }),
      );
      yield* emitEventEffect("accounting.vat_validated", { declarationId: updated.id, regime: updated.regime }, { organizationId });
      return updated;
    }),

  markFiled: (organizationId: string | null, declarationId: string, actorId: string | null) =>
    dbTransaction("accounting.vat.file", (tx) =>
      Effect.gen(function* () {
        const [row] = yield* dbTry("accounting.vat.markFiled", () =>
          tx.update(vatDeclarations)
            .set({ status: "FILED", filedAt: new Date() })
            .where(and(tenantEq(vatDeclarations.organizationId, organizationId), eq(vatDeclarations.id, declarationId)))
            .returning(),
        );
        if (!row) return yield* fail("NOT_FOUND", "Déclaration introuvable.");
        yield* dbTry("accounting.vat.auditFile", () =>
          tx.insert(auditLog).values({
            userId: actorId, action: "accounting.vat.file", resource: "vat_declarations",
            resourceId: row.id, organizationId, module: "accounting", outcome: "success", metadata: { regime: row.regime },
          }),
        );
        return row;
      }),
    ),
};
