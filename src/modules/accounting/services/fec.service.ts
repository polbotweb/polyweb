/**
 * Service d'export FEC officiel (art. A47 A-1 LPF) : génération, contrôle de conformité,
 * archivage de l'historique probant (SHA-256) et téléchargement sécurisé par organisation.
 */
import { Effect } from "effect";
import { and, desc, eq, isNull, type SQL } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { auditLog } from "@database/schemas/audit-log.schema";
import { dbTry } from "@/lib/effect/run";
import { dbTransaction } from "@/lib/effect/transaction";
import { fail } from "@/lib/effect/failure";
import { emitEventEffect } from "@/core/events";
import { resolveOrganizationSiren } from "@/core/accounting/service";
import { generateOfficialFec, type FecEncoding, type FecFormat, type FecLineInput } from "@/core/accounting/fec";
import { fecExports, fiscalYears } from "../schema";
import { loadPostedLines } from "./reports.service";

const tenantEq = (col: Parameters<typeof eq>[0], orgId: string | null): SQL =>
  orgId === null ? isNull(col) : eq(col, orgId);

export const fecService = {
  listExports: (organizationId: string | null, fiscalYearId?: string) =>
    dbTry("accounting.fec.list", () => {
      const conds: SQL[] = [tenantEq(fecExports.organizationId, organizationId)];
      if (fiscalYearId) conds.push(eq(fecExports.fiscalYearId, fiscalYearId));
      return getDrizzle().select().from(fecExports).where(and(...conds)).orderBy(desc(fecExports.createdAt));
    }),

  buildForFiscalYear: (
    organizationId: string | null,
    input: { readonly fiscalYearId: string; readonly format?: FecFormat; readonly encoding?: FecEncoding },
  ) =>
    Effect.gen(function* () {
      const db = getDrizzle();
      const [fy] = yield* dbTry("accounting.fec.fy", () =>
        db.select().from(fiscalYears)
          .where(and(tenantEq(fiscalYears.organizationId, organizationId), eq(fiscalYears.id, input.fiscalYearId)))
          .limit(1),
      );
      if (!fy) return yield* fail("NOT_FOUND", "Exercice comptable introuvable.");
      const siren = yield* resolveOrganizationSiren(organizationId);
      const posted = yield* loadPostedLines(organizationId, { fiscalYearId: fy.id });
      const lines: FecLineInput[] = posted.map((l) => ({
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
      return yield* generateOfficialFec({
        siren,
        closingDate: fy.endDate,
        lines,
        format: input.format ?? "pipe",
        encoding: input.encoding ?? "utf-8",
      }).pipe(Effect.catch((e) => fail("BAD_REQUEST", e.message)));
    }),

  generateAndRecord: (
    organizationId: string | null,
    input: { readonly fiscalYearId: string; readonly format?: FecFormat; readonly encoding?: FecEncoding },
    actorId: string | null,
  ) =>
    Effect.gen(function* () {
      const generated = yield* fecService.buildForFiscalYear(organizationId, input);
      const record = yield* dbTransaction("accounting.fec.record", (tx) =>
        Effect.gen(function* () {
          const [row] = yield* dbTry("accounting.fec.insert", () =>
            tx.insert(fecExports).values({
              organizationId,
              fiscalYearId: input.fiscalYearId,
              filename: generated.filename,
              format: generated.format,
              encoding: generated.encoding,
              entryCount: generated.report.entryCount,
              lineCount: generated.report.lineCount,
              totalDebitMinor: generated.report.totalDebitMinor,
              totalCreditMinor: generated.report.totalCreditMinor,
              sha256: generated.sha256,
              validationStatus: generated.report.status,
              validationReport: generated.report as unknown as Record<string, unknown>,
              generatedBy: actorId,
            }).returning(),
          );
          yield* dbTry("accounting.fec.updateFy", () =>
            tx.update(fiscalYears)
              .set({ fecSha256: generated.sha256, fecGeneratedAt: new Date() })
              .where(eq(fiscalYears.id, input.fiscalYearId)),
          );
          yield* dbTry("accounting.fec.audit", () =>
            tx.insert(auditLog).values({
              userId: actorId, action: "accounting.fec.generate", resource: "fec_exports",
              resourceId: row!.id, organizationId, module: "accounting", outcome: "success",
              metadata: { filename: generated.filename, sha256: generated.sha256, status: generated.report.status, lineCount: generated.report.lineCount },
            }),
          );
          return row!;
        }),
      );
      yield* emitEventEffect("accounting.fec_generated", { exportId: record.id, filename: record.filename, sha256: record.sha256 }, { organizationId });
      return { record, generated };
    }),

  downloadById: (organizationId: string | null, exportId: string) =>
    Effect.gen(function* () {
      const [row] = yield* dbTry("accounting.fec.getById", () =>
        getDrizzle().select().from(fecExports)
          .where(and(tenantEq(fecExports.organizationId, organizationId), eq(fecExports.id, exportId)))
          .limit(1),
      );
      if (!row) return yield* fail("NOT_FOUND", "Export FEC introuvable.");
      const generated = yield* fecService.buildForFiscalYear(organizationId, {
        fiscalYearId: row.fiscalYearId,
        format: (row.format === "tab" ? "tab" : "pipe"),
        encoding: (row.encoding === "iso-8859-15" ? "iso-8859-15" : "utf-8"),
      });
      return { record: row, generated };
    }),
};
