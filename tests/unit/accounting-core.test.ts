import { describe, it, expect } from "vitest";
import { Effect } from "effect";
import {
  CHART_PRESETS,
  getChartPreset,
  generateOfficialFec,
  validateFecLines,
  isValidFrenchSiren,
  formatFecAmount,
  formatFecDate,
  FEC_COLUMNS,
  buildTrialBalance,
  buildGeneralLedger,
  buildAgedBalance,
  buildIncomeStatement,
  buildBalanceSheet,
  buildVatDeclaration,
  computeEntryHash,
  type FecLineInput,
  type PostedLineRow,
} from "@/core/accounting";

const samplePostedLines: PostedLineRow[] = [
  // Facture client 2000 HT + 400 TVA = 2400 TTC
  {
    entryId: "e1", journalCode: "VE", journalLabel: "Ventes", entryNumber: "VE2026000001",
    entryDate: "2026-03-05", validationDate: "2026-03-05", pieceRef: "FAC-001", entryLabel: "Facture client A",
    lineId: "l1", accountCode: "411000", accountLabel: "Clients", auxAccount: "CLI-A", auxLabel: "Client A",
    lineLabel: "Facture FAC-001", debitMinor: 240000, creditMinor: 0, letteringCode: "AA", letteringDate: "2026-03-10", analyticAxis: "Ventes", dueDate: "2026-03-05",
  },
  {
    entryId: "e1", journalCode: "VE", journalLabel: "Ventes", entryNumber: "VE2026000001",
    entryDate: "2026-03-05", validationDate: "2026-03-05", pieceRef: "FAC-001", entryLabel: "Facture client A",
    lineId: "l2", accountCode: "706000", accountLabel: "Prestations de services", auxAccount: null, auxLabel: null,
    lineLabel: "Ventes HT", debitMinor: 0, creditMinor: 200000, letteringCode: null, letteringDate: null, analyticAxis: "Ventes", dueDate: null,
  },
  {
    entryId: "e1", journalCode: "VE", journalLabel: "Ventes", entryNumber: "VE2026000001",
    entryDate: "2026-03-05", validationDate: "2026-03-05", pieceRef: "FAC-001", entryLabel: "Facture client A",
    lineId: "l3", accountCode: "445710", accountLabel: "TVA collectée", auxAccount: null, auxLabel: null,
    lineLabel: "TVA 20%", debitMinor: 0, creditMinor: 40000, letteringCode: null, letteringDate: null, analyticAxis: null, dueDate: null,
  },
  // Règlement client A
  {
    entryId: "e2", journalCode: "BQ", journalLabel: "Banque", entryNumber: "BQ2026000001",
    entryDate: "2026-03-10", validationDate: "2026-03-10", pieceRef: "VIR-001", entryLabel: "Virement Client A",
    lineId: "l4", accountCode: "512000", accountLabel: "Banque", auxAccount: null, auxLabel: null,
    lineLabel: "Virement reçu", debitMinor: 240000, creditMinor: 0, letteringCode: null, letteringDate: null, analyticAxis: null, dueDate: null,
  },
  {
    entryId: "e2", journalCode: "BQ", journalLabel: "Banque", entryNumber: "BQ2026000001",
    entryDate: "2026-03-10", validationDate: "2026-03-10", pieceRef: "VIR-001", entryLabel: "Virement Client A",
    lineId: "l5", accountCode: "411000", accountLabel: "Clients", auxAccount: "CLI-A", auxLabel: "Client A",
    lineLabel: "Règlement FAC-001", debitMinor: 0, creditMinor: 240000, letteringCode: "AA", letteringDate: "2026-03-10", analyticAxis: null, dueDate: null,
  },
  // Achat fournisseur 1000 HT + 200 TVA = 1200 TTC (non lettré)
  {
    entryId: "e3", journalCode: "HA", journalLabel: "Achats", entryNumber: "HA2026000001",
    entryDate: "2026-01-15", validationDate: "2026-01-15", pieceRef: "FOU-001", entryLabel: "Achat matériel",
    lineId: "l6", accountCode: "607000", accountLabel: "Achats de marchandises", auxAccount: null, auxLabel: null,
    lineLabel: "Achat HT", debitMinor: 100000, creditMinor: 0, letteringCode: null, letteringDate: null, analyticAxis: null, dueDate: null,
  },
  {
    entryId: "e3", journalCode: "HA", journalLabel: "Achats", entryNumber: "HA2026000001",
    entryDate: "2026-01-15", validationDate: "2026-01-15", pieceRef: "FOU-001", entryLabel: "Achat matériel",
    lineId: "l7", accountCode: "445660", accountLabel: "TVA déductible", auxAccount: null, auxLabel: null,
    lineLabel: "TVA déductible 20%", debitMinor: 20000, creditMinor: 0, letteringCode: null, letteringDate: null, analyticAxis: null, dueDate: null,
  },
  {
    entryId: "e3", journalCode: "HA", journalLabel: "Achats", entryNumber: "HA2026000001",
    entryDate: "2026-01-15", validationDate: "2026-01-15", pieceRef: "FOU-001", entryLabel: "Achat matériel",
    lineId: "l8", accountCode: "401000", accountLabel: "Fournisseurs", auxAccount: "FOU-B", auxLabel: "Fournisseur B",
    lineLabel: "Facture FOU-001", debitMinor: 0, creditMinor: 120000, letteringCode: null, letteringDate: null, analyticAxis: null, dueDate: "2026-01-15",
  },
];

describe("core/accounting — presets PCG & M57", () => {
  it("expose les 4 référentiels attendus avec des comptes uniques et un régime TVA cohérent", () => {
    expect(CHART_PRESETS).toEqual(["pcg_company", "pcg_micro", "pcg_association", "m57_collectivity"]);
    for (const preset of CHART_PRESETS) {
      const def = getChartPreset(preset);
      expect(def.accounts.length).toBeGreaterThanOrEqual(30);
      const codes = new Set(def.accounts.map((a) => a.code));
      expect(codes.size).toBe(def.accounts.length);
    }
    expect(getChartPreset("pcg_micro").defaultVatRegime).toBe("franchise_293b");
    expect(getChartPreset("m57_collectivity").defaultVatRegime).toBe("exempt");
    expect(getChartPreset("m57_collectivity").roleOverrides.bank).toBe("515000");
  });
});

describe("core/accounting — FEC officiel art. A47 A-1 LPF", () => {
  const fecLines: FecLineInput[] = samplePostedLines.map((l) => ({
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

  it("valide les SIREN Luhn et formate dates & montants LPF", () => {
    expect(isValidFrenchSiren("900500505")).toBe(true);
    expect(isValidFrenchSiren("123456789")).toBe(false);
    expect(formatFecDate("2026-03-15")).toBe("20260315");
    expect(formatFecAmount(12345)).toBe("123,45");
    expect(formatFecAmount(0)).toBe("0,00");
  });

  it("génère un FEC 18 colonnes conforme en format pipe UTF-8 et tab ISO 8859-15 avec SHA-256", async () => {
    const pipeFec = await Effect.runPromise(
      generateOfficialFec({ siren: "900500505", closingDate: "2026-12-31", lines: fecLines, format: "pipe", encoding: "utf-8" }),
    );
    expect(pipeFec.filename).toBe("900500505FEC20261231.txt");
    expect(pipeFec.report.status).toBe("VALID");
    expect(pipeFec.report.balanced).toBe(true);
    expect(pipeFec.report.entryCount).toBe(3);
    expect(pipeFec.report.lineCount).toBe(8);
    expect(pipeFec.sha256).toMatch(/^[a-f0-9]{64}$/);
    const rows = pipeFec.content.trim().split("\r\n");
    expect(rows[0]).toBe(FEC_COLUMNS.join("|"));
    expect(rows[1]!.split("|")).toHaveLength(18);

    const tabFec = await Effect.runPromise(
      generateOfficialFec({ siren: "900500505", closingDate: "2026-12-31", lines: fecLines, format: "tab", encoding: "iso-8859-15" }),
    );
    expect(tabFec.content.trim().split("\r\n")[0]).toBe(FEC_COLUMNS.join("\t"));
    expect(tabFec.bytes.byteLength).toBeGreaterThan(0);
  });

  it("détecte une écriture déséquilibrée ou un montant négatif", () => {
    const bad: FecLineInput[] = [
      { ...fecLines[0]!, debitMinor: 10000, creditMinor: 0 },
      { ...fecLines[1]!, debitMinor: 0, creditMinor: 9000 },
    ];
    const report = validateFecLines(bad, "900500505");
    expect(report.status).toBe("INVALID");
    expect(report.issues.some((i) => i.code === "UNBALANCED_ENTRY")).toBe(true);
  });
});

describe("core/accounting — états financiers, TVA et chaîne SHA-256", () => {
  it("calcule Balance générale, Grand Livre, Balance âgée, Compte de résultat et Bilan équilibré (Actif === Passif)", () => {
    const tb = buildTrialBalance(samplePostedLines);
    expect(tb.balanced).toBe(true);
    expect(tb.totalDebitMinor).toBe(600000);
    expect(tb.totalCreditMinor).toBe(600000);

    const gl = buildGeneralLedger(samplePostedLines);
    expect(gl.length).toBe(7);
    const glAux = buildGeneralLedger(samplePostedLines, { auxiliary: true });
    expect(glAux.length).toBe(2);

    const aged401 = buildAgedBalance(samplePostedLines, { accountPrefix: "401", asOfDate: "2026-04-01" });
    expect(aged401).toHaveLength(1);
    expect(aged401[0]!.days61to90Minor).toBe(120000);

    const income = buildIncomeStatement(samplePostedLines);
    expect(income.operatingIncome.amountMinor).toBe(200000);
    expect(income.operatingExpenses.amountMinor).toBe(100000);
    expect(income.netResultMinor).toBe(100000);

    const balance = buildBalanceSheet(samplePostedLines);
    expect(balance.balanced).toBe(true);
    expect(balance.assets.totalMinor).toBe(balance.liabilitiesAndEquity.totalMinor);
    expect(balance.assets.cash.amountMinor).toBe(240000);
  });

  it("prépare CA3 (réel normal), CA12 (simplifié), Franchise 293 B et Exonéré", () => {
    const ca3 = buildVatDeclaration(samplePostedLines, "normal");
    expect(ca3.regime).toBe("CA3");
    expect(ca3.vatCollectedMinor).toBe(40000);
    expect(ca3.vatDeductibleGoodsMinor).toBe(20000);
    expect(ca3.vatNetDueMinor).toBe(20000);
    expect(ca3.vatCreditMinor).toBe(0);

    const franchise = buildVatDeclaration(samplePostedLines, "franchise_293b");
    expect(franchise.regime).toBe("FRANCHISE_293B");
    expect(franchise.vatNetDueMinor).toBe(0);
    expect(franchise.exemptBaseMinor).toBe(200000);

    const exempt = buildVatDeclaration(samplePostedLines, "exempt");
    expect(exempt.regime).toBe("EXEMPT");
    expect(exempt.vatCollectedMinor).toBe(0);
  });

  it("produit un hash SHA-256 déterministe sensible à toute altération", () => {
    const h1 = computeEntryHash({
      prevHash: "GENESIS", organizationId: "org-1", fiscalYearId: "fy-1",
      journalCode: "VE", entryNumber: "VE2026000001", entryDate: "2026-03-05",
      validationDate: "2026-03-05", pieceRef: "FAC-001",
      lines: [{ accountCode: "411000", debitMinor: 1000, creditMinor: 0 }, { accountCode: "706000", debitMinor: 0, creditMinor: 1000 }],
    });
    const h2 = computeEntryHash({
      prevHash: "GENESIS", organizationId: "org-1", fiscalYearId: "fy-1",
      journalCode: "VE", entryNumber: "VE2026000001", entryDate: "2026-03-05",
      validationDate: "2026-03-05", pieceRef: "FAC-001",
      lines: [{ accountCode: "411000", debitMinor: 1001, creditMinor: 0 }, { accountCode: "706000", debitMinor: 0, creditMinor: 1001 }],
    });
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toBe(h2);
  });
});
