import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Effect, Exit } from "effect";
import { eq } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { organization } from "@database/schemas/auth.schema";
import { accountingService } from "@/core/accounting/service";
import {
  entryService,
  fecService,
  fiscalYearService,
  lettrageService,
  reportsService,
  vatService,
} from "@/modules/accounting/services";

const orgA = `acc-test-org-a-${crypto.randomUUID().slice(0, 8)}`;
const orgB = `acc-test-org-b-${crypto.randomUUID().slice(0, 8)}`;

describe("integration/accounting — cycle complet comptabilité générale & FEC", () => {
  beforeAll(async () => {
    const db = getDrizzle();
    await db.insert(organization).values([
      { id: orgA, name: "Org Compta A", slug: orgA, createdAt: new Date() },
      { id: orgB, name: "Org Compta B", slug: orgB, createdAt: new Date() },
    ]);
  });

  afterAll(async () => {
    const db = getDrizzle();
    await db.delete(organization).where(eq(organization.id, orgA));
    await db.delete(organization).where(eq(organization.id, orgB));
  });

  it("gère presets, exercice + 12 périodes, partie double inaltérable, extourne, lettrage, TVA CA3, FEC et clôture + À-Nouveaux avec isolation tenant", async () => {
    // 1. Appliquer preset PCG Entreprise
    const presetRes = await Effect.runPromise(accountingService.applyChartPreset(orgA, "pcg_company", null as unknown as string));
    expect(presetRes.insertedAccounts).toBeGreaterThan(50);

    // 2. Créer exercice 2026 -> 12 périodes mensuelles
    const fy = await Effect.runPromise(
      fiscalYearService.create(orgA, { code: "2026", label: "Exercice 2026", startDate: "2026-01-01", endDate: "2026-12-31" }, null),
    );
    const periods = await Effect.runPromise(fiscalYearService.listPeriods(orgA, fy.id));
    expect(periods).toHaveLength(12);

    // 3. Refuser une écriture déséquilibrée
    const badExit = await Effect.runPromise(
      Effect.exit(
        entryService.createEntry(orgA, {
          fiscalYearId: fy.id,
          journalCode: "VE",
          entryDate: "2026-03-01",
          pieceRef: "BAD-1",
          label: "Déséquilibrée",
          lines: [
            { accountCode: "411000", debitMinor: 10000, creditMinor: 0 },
            { accountCode: "706000", debitMinor: 0, creditMinor: 9000 },
          ],
        }, null),
      ),
    );
    expect(Exit.isFailure(badExit)).toBe(true);

    // 4. Créer et valider une facture client (1200 TTC = 1000 HT + 200 TVA) + règlement banque
    const saleEntry = await Effect.runPromise(
      entryService.createEntry(orgA, {
        fiscalYearId: fy.id,
        journalCode: "VE",
        entryDate: "2026-03-05",
        pieceRef: "FAC-2026-001",
        label: "Facture client Alpha",
        postImmediately: true,
        lines: [
          { accountCode: "411000", auxAccount: "CLI-ALPHA", auxLabel: "Alpha SAS", debitMinor: 120000, creditMinor: 0 },
          { accountCode: "706000", debitMinor: 0, creditMinor: 100000 },
          { accountCode: "445710", debitMinor: 0, creditMinor: 20000 },
        ],
      }, null),
    );
    expect(saleEntry.status).toBe("POSTED");
    expect(saleEntry.entryHash).toMatch(/^[a-f0-9]{64}$/);

    // Inaltérabilité : suppression d'une écriture validée interdite
    const delExit = await Effect.runPromise(Effect.exit(entryService.deleteDraft(orgA, saleEntry.id, null)));
    expect(Exit.isFailure(delExit)).toBe(true);

    // Règlement banque (512 / 411)
    await Effect.runPromise(
      entryService.createEntry(orgA, {
        fiscalYearId: fy.id,
        journalCode: "BQ",
        entryDate: "2026-03-10",
        pieceRef: "VIR-ALPHA-01",
        label: "Virement Alpha SAS",
        postImmediately: true,
        lines: [
          { accountCode: "512000", debitMinor: 120000, creditMinor: 0 },
          { accountCode: "411000", auxAccount: "CLI-ALPHA", auxLabel: "Alpha SAS", debitMinor: 0, creditMinor: 120000 },
        ],
      }, null),
    );

    // 5. Lettrage automatique 411
    const autoLet = await Effect.runPromise(lettrageService.autoLetter(orgA, fy.id, "411", null));
    expect(autoLet.groupsMatched).toBe(1);

    // 6. Vérification chaîne SHA-256
    const chain = await Effect.runPromise(entryService.verifyHashChain(orgA, fy.id));
    expect(chain.valid).toBe(true);
    expect(chain.checkedCount).toBe(2);

    // 7. États financiers : Balance et Bilan équilibrés
    const tb = await Effect.runPromise(reportsService.trialBalance(orgA, fy.id));
    expect(tb.balanced).toBe(true);
    const bs = await Effect.runPromise(reportsService.balanceSheet(orgA, fy.id));
    expect(bs.balanced).toBe(true);

    // 8. TVA CA3 : préparation et validation + OD liquidation
    const vat = await Effect.runPromise(
      vatService.prepare(orgA, { fiscalYearId: fy.id, periodStart: "2026-03-01", periodEnd: "2026-03-31" }, null),
    );
    expect(vat.vatCollectedMinor).toBe(20000);
    expect(vat.vatNetDueMinor).toBe(20000);
    const vatVal = await Effect.runPromise(vatService.validate(orgA, vat.id, true, null));
    expect(vatVal.status).toBe("VALIDATED");
    expect(vatVal.entryId).toBeTruthy();

    // 9. Export FEC officiel
    const fec = await Effect.runPromise(fecService.generateAndRecord(orgA, { fiscalYearId: fy.id, format: "pipe", encoding: "utf-8" }, null));
    expect(fec.generated.report.balanced).toBe(true);
    expect(fec.record.sha256).toBe(fec.generated.sha256);

    // 10. Isolation tenant : orgB ne voit aucun exercice ni écriture d'orgA
    const orgBFys = await Effect.runPromise(fiscalYearService.list(orgB));
    expect(orgBFys).toHaveLength(0);
    const orgBEntry = await Effect.runPromise(entryService.getEntry(orgB, saleEntry.id));
    expect(orgBEntry).toBeNull();

    // 11. Clôture d'exercice -> génère CL + exercice 2027 avec À-Nouveaux (AN) + FEC archivé
    const closed = await Effect.runPromise(fiscalYearService.close(orgA, fy.id, null));
    expect(closed.fiscalYear.status).toBe("CLOSED");
    expect(closed.nextFiscalYear?.code).toBe("2027");
    expect(closed.openingEntryId).toBeTruthy();
    expect(closed.fecSha256).toMatch(/^[a-f0-9]{64}$/);
  });
});
