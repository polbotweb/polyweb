/**
 * Moteur pur d'états financiers, de préparation TVA (CA3 / CA12 / Franchise 293 B)
 * et de chaîne cryptographique d'inaltérabilité (SHA-256) pour la comptabilité générale.
 */
import { createHash } from "node:crypto";
import type { VatRegime } from "@/core/tenancy/legal.schema";

export interface PostedLineRow {
  readonly entryId: string;
  readonly journalCode: string;
  readonly journalLabel: string;
  readonly entryNumber: string;
  readonly entryDate: string;
  readonly validationDate: string;
  readonly pieceRef: string;
  readonly entryLabel: string;
  readonly lineId: string;
  readonly accountCode: string;
  readonly accountLabel: string;
  readonly auxAccount: string | null;
  readonly auxLabel: string | null;
  readonly lineLabel: string;
  readonly debitMinor: number;
  readonly creditMinor: number;
  readonly letteringCode: string | null;
  readonly letteringDate: string | null;
  readonly analyticAxis: string | null;
  readonly dueDate: string | null;
}

// ── Chaîne d'inaltérabilité SHA-256 (LPF) ──────────────────────────────────

export interface EntryHashInput {
  readonly prevHash: string;
  readonly organizationId: string | null;
  readonly fiscalYearId: string;
  readonly journalCode: string;
  readonly entryNumber: string;
  readonly entryDate: string;
  readonly validationDate: string;
  readonly pieceRef: string;
  readonly lines: readonly {
    readonly accountCode: string;
    readonly auxAccount?: string | null;
    readonly debitMinor: number;
    readonly creditMinor: number;
  }[];
}

export function computeEntryHash(input: EntryHashInput): string {
  const canonical = JSON.stringify({
    prev: input.prevHash,
    org: input.organizationId ?? "platform",
    fy: input.fiscalYearId,
    j: input.journalCode,
    n: input.entryNumber,
    d: input.entryDate,
    v: input.validationDate,
    p: input.pieceRef,
    l: input.lines.map((l) => [l.accountCode, l.auxAccount ?? "", l.debitMinor, l.creditMinor]),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

// ── Balance générale ───────────────────────────────────────────────────────

export interface TrialBalanceRow {
  readonly accountCode: string;
  readonly accountLabel: string;
  readonly classDigit: string;
  readonly debitMinor: number;
  readonly creditMinor: number;
  /** Solde débiteur (>= 0). */
  readonly balanceDebitMinor: number;
  /** Solde créditeur (>= 0). */
  readonly balanceCreditMinor: number;
}

export interface TrialBalanceReport {
  readonly rows: readonly TrialBalanceRow[];
  readonly totalDebitMinor: number;
  readonly totalCreditMinor: number;
  readonly totalBalanceDebitMinor: number;
  readonly totalBalanceCreditMinor: number;
  readonly balanced: boolean;
}

export function buildTrialBalance(lines: readonly PostedLineRow[]): TrialBalanceReport {
  const byAccount = new Map<string, { label: string; debit: number; credit: number }>();
  for (const line of lines) {
    const cur = byAccount.get(line.accountCode) ?? { label: line.accountLabel, debit: 0, credit: 0 };
    cur.debit += line.debitMinor;
    cur.credit += line.creditMinor;
    byAccount.set(line.accountCode, cur);
  }
  const rows: TrialBalanceRow[] = [...byAccount.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, agg]) => {
      const net = agg.debit - agg.credit;
      return {
        accountCode: code,
        accountLabel: agg.label,
        classDigit: code.charAt(0),
        debitMinor: agg.debit,
        creditMinor: agg.credit,
        balanceDebitMinor: net > 0 ? net : 0,
        balanceCreditMinor: net < 0 ? -net : 0,
      };
    });

  let totalDebitMinor = 0;
  let totalCreditMinor = 0;
  let totalBalanceDebitMinor = 0;
  let totalBalanceCreditMinor = 0;
  for (const r of rows) {
    totalDebitMinor += r.debitMinor;
    totalCreditMinor += r.creditMinor;
    totalBalanceDebitMinor += r.balanceDebitMinor;
    totalBalanceCreditMinor += r.balanceCreditMinor;
  }
  return {
    rows,
    totalDebitMinor,
    totalCreditMinor,
    totalBalanceDebitMinor,
    totalBalanceCreditMinor,
    balanced: totalDebitMinor === totalCreditMinor && totalBalanceDebitMinor === totalBalanceCreditMinor,
  };
}

// ── Grand Livre (général & auxiliaire) ─────────────────────────────────────

export interface LedgerMovement {
  readonly entryId: string;
  readonly lineId: string;
  readonly entryDate: string;
  readonly journalCode: string;
  readonly entryNumber: string;
  readonly pieceRef: string;
  readonly label: string;
  readonly auxAccount: string | null;
  readonly auxLabel: string | null;
  readonly letteringCode: string | null;
  readonly debitMinor: number;
  readonly creditMinor: number;
  /** Solde cumulé (débit - crédit). */
  readonly runningBalanceMinor: number;
}

export interface LedgerAccountSection {
  readonly accountCode: string;
  readonly accountLabel: string;
  readonly auxAccount: string | null;
  readonly auxLabel: string | null;
  readonly totalDebitMinor: number;
  readonly totalCreditMinor: number;
  readonly closingBalanceMinor: number;
  readonly movements: readonly LedgerMovement[];
}

export function buildGeneralLedger(
  lines: readonly PostedLineRow[],
  options: { readonly auxiliary?: boolean; readonly accountPrefix?: string; readonly onlyUnlettered?: boolean } = {},
): readonly LedgerAccountSection[] {
  const filtered = lines.filter((l) => {
    if (options.accountPrefix && !l.accountCode.startsWith(options.accountPrefix)) return false;
    if (options.onlyUnlettered && l.letteringCode) return false;
    if (options.auxiliary && !l.auxAccount) return false;
    return true;
  });

  const groups = new Map<string, { code: string; label: string; aux: string | null; auxLabel: string | null; rows: PostedLineRow[] }>();
  for (const line of filtered) {
    const key = options.auxiliary ? `${line.accountCode}::${line.auxAccount ?? ""}` : line.accountCode;
    const g = groups.get(key) ?? {
      code: line.accountCode,
      label: line.accountLabel,
      aux: options.auxiliary ? line.auxAccount : null,
      auxLabel: options.auxiliary ? line.auxLabel : null,
      rows: [],
    };
    g.rows.push(line);
    groups.set(key, g);
  }

  return [...groups.values()]
    .sort((a, b) => a.code.localeCompare(b.code) || (a.aux ?? "").localeCompare(b.aux ?? ""))
    .map((g) => {
      const sorted = [...g.rows].sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.entryNumber.localeCompare(b.entryNumber));
      let running = 0;
      let totalDebitMinor = 0;
      let totalCreditMinor = 0;
      const movements: LedgerMovement[] = sorted.map((l) => {
        running += l.debitMinor - l.creditMinor;
        totalDebitMinor += l.debitMinor;
        totalCreditMinor += l.creditMinor;
        return {
          entryId: l.entryId,
          lineId: l.lineId,
          entryDate: l.entryDate,
          journalCode: l.journalCode,
          entryNumber: l.entryNumber,
          pieceRef: l.pieceRef,
          label: l.lineLabel || l.entryLabel,
          auxAccount: l.auxAccount,
          auxLabel: l.auxLabel,
          letteringCode: l.letteringCode,
          debitMinor: l.debitMinor,
          creditMinor: l.creditMinor,
          runningBalanceMinor: running,
        };
      });
      return {
        accountCode: g.code,
        accountLabel: g.label,
        auxAccount: g.aux,
        auxLabel: g.auxLabel,
        totalDebitMinor,
        totalCreditMinor,
        closingBalanceMinor: running,
        movements,
      };
    });
}

// ── Balance âgée (tiers 411 clients / 401 fournisseurs) ────────────────────

export interface AgedBalanceRow {
  readonly accountCode: string;
  readonly auxAccount: string;
  readonly auxLabel: string;
  readonly currentMinor: number;   // 0-30j
  readonly days31to60Minor: number;
  readonly days61to90Minor: number;
  readonly over90Minor: number;
  readonly totalMinor: number;
}

export function buildAgedBalance(
  lines: readonly PostedLineRow[],
  options: { readonly accountPrefix: "411" | "401"; readonly asOfDate: string },
): readonly AgedBalanceRow[] {
  const asOfMs = Date.parse(options.asOfDate);
  const byAux = new Map<string, { accountCode: string; auxAccount: string; auxLabel: string; d0: number; d31: number; d61: number; d90: number }>();

  for (const line of lines) {
    if (!line.accountCode.startsWith(options.accountPrefix)) continue;
    if (line.letteringCode) continue; // déjà lettré = soldé
    const aux = line.auxAccount || line.accountCode;
    const auxLabel = line.auxLabel || line.accountLabel;
    // Pour 411 (clients), solde dû = débit - crédit ; pour 401 (fournisseurs), solde dû = crédit - débit
    const delta = options.accountPrefix === "411" ? line.debitMinor - line.creditMinor : line.creditMinor - line.debitMinor;
    const refDate = line.dueDate || line.entryDate;
    const ageDays = Number.isFinite(asOfMs) ? Math.max(0, Math.floor((asOfMs - Date.parse(refDate)) / 86_400_000)) : 0;

    const cur = byAux.get(aux) ?? { accountCode: line.accountCode, auxAccount: aux, auxLabel, d0: 0, d31: 0, d61: 0, d90: 0 };
    if (ageDays <= 30) cur.d0 += delta;
    else if (ageDays <= 60) cur.d31 += delta;
    else if (ageDays <= 90) cur.d61 += delta;
    else cur.d90 += delta;
    byAux.set(aux, cur);
  }

  return [...byAux.values()]
    .map((r) => ({
      accountCode: r.accountCode,
      auxAccount: r.auxAccount,
      auxLabel: r.auxLabel,
      currentMinor: r.d0,
      days31to60Minor: r.d31,
      days61to90Minor: r.d61,
      over90Minor: r.d90,
      totalMinor: r.d0 + r.d31 + r.d61 + r.d90,
    }))
    .filter((r) => r.totalMinor !== 0)
    .sort((a, b) => Math.abs(b.totalMinor) - Math.abs(a.totalMinor));
}

// ── Compte de résultat (Classes 6 & 7) ─────────────────────────────────────

export interface StatementSection {
  readonly code: string;
  readonly label: string;
  readonly amountMinor: number;
  readonly accounts: readonly { readonly code: string; readonly label: string; readonly amountMinor: number }[];
}

export interface IncomeStatementReport {
  readonly operatingIncome: StatementSection;
  readonly operatingExpenses: StatementSection;
  readonly operatingResultMinor: number;
  readonly financialIncome: StatementSection;
  readonly financialExpenses: StatementSection;
  readonly financialResultMinor: number;
  readonly exceptionalIncome: StatementSection;
  readonly exceptionalExpenses: StatementSection;
  readonly exceptionalResultMinor: number;
  readonly incomeTaxMinor: number;
  readonly totalIncomeMinor: number;
  readonly totalExpensesMinor: number;
  /** Résultat net (> 0 bénéfice, < 0 perte). */
  readonly netResultMinor: number;
}

export function buildIncomeStatement(lines: readonly PostedLineRow[]): IncomeStatementReport {
  const tb = buildTrialBalance(lines);

  const pick = (predicate: (code: string) => boolean, isIncome: boolean, code: string, label: string): StatementSection => {
    const accounts = tb.rows
      .filter((r) => predicate(r.accountCode))
      .map((r) => ({
        code: r.accountCode,
        label: r.accountLabel,
        amountMinor: isIncome ? r.creditMinor - r.debitMinor : r.debitMinor - r.creditMinor,
      }))
      .filter((a) => a.amountMinor !== 0);
    return {
      code,
      label,
      amountMinor: accounts.reduce((s, a) => s + a.amountMinor, 0),
      accounts,
    };
  };

  const operatingIncome = pick((c) => /^7[0-589]/.test(c), true, "PROD_EXP", "Produits d'exploitation");
  const operatingExpenses = pick((c) => /^6[0-58]/.test(c), false, "CHAR_EXP", "Charges d'exploitation");
  const financialIncome = pick((c) => c.startsWith("76"), true, "PROD_FIN", "Produits financiers");
  const financialExpenses = pick((c) => c.startsWith("66"), false, "CHAR_FIN", "Charges financières");
  const exceptionalIncome = pick((c) => c.startsWith("77"), true, "PROD_EXC", "Produits exceptionnels");
  const exceptionalExpenses = pick((c) => c.startsWith("67"), false, "CHAR_EXC", "Charges exceptionnelles");
  const taxSection = pick((c) => c.startsWith("69"), false, "IS", "Impôts sur les bénéfices");

  const totalIncomeMinor = operatingIncome.amountMinor + financialIncome.amountMinor + exceptionalIncome.amountMinor;
  const totalExpensesMinor = operatingExpenses.amountMinor + financialExpenses.amountMinor + exceptionalExpenses.amountMinor + taxSection.amountMinor;

  return {
    operatingIncome,
    operatingExpenses,
    operatingResultMinor: operatingIncome.amountMinor - operatingExpenses.amountMinor,
    financialIncome,
    financialExpenses,
    financialResultMinor: financialIncome.amountMinor - financialExpenses.amountMinor,
    exceptionalIncome,
    exceptionalExpenses,
    exceptionalResultMinor: exceptionalIncome.amountMinor - exceptionalExpenses.amountMinor,
    incomeTaxMinor: taxSection.amountMinor,
    totalIncomeMinor,
    totalExpensesMinor,
    netResultMinor: totalIncomeMinor - totalExpensesMinor,
  };
}

// ── Bilan (Classes 1 à 5 + Résultat net) ───────────────────────────────────

export interface BalanceSheetReport {
  readonly assets: {
    readonly fixedAssets: StatementSection;
    readonly inventory: StatementSection;
    readonly receivables: StatementSection;
    readonly cash: StatementSection;
    readonly totalMinor: number;
  };
  readonly liabilitiesAndEquity: {
    readonly equity: StatementSection;
    readonly netResultMinor: number;
    readonly provisionsAndLoans: StatementSection;
    readonly payables: StatementSection;
    readonly totalMinor: number;
  };
  readonly balanced: boolean;
}

export function buildBalanceSheet(lines: readonly PostedLineRow[]): BalanceSheetReport {
  const tb = buildTrialBalance(lines);
  const income = buildIncomeStatement(lines);

  const assetFixed: { code: string; label: string; amountMinor: number }[] = [];
  const assetInventory: { code: string; label: string; amountMinor: number }[] = [];
  const assetReceivables: { code: string; label: string; amountMinor: number }[] = [];
  const assetCash: { code: string; label: string; amountMinor: number }[] = [];

  const eqAccounts: { code: string; label: string; amountMinor: number }[] = [];
  const provLoans: { code: string; label: string; amountMinor: number }[] = [];
  const payables: { code: string; label: string; amountMinor: number }[] = [];

  for (const r of tb.rows) {
    const netDebit = r.debitMinor - r.creditMinor;
    if (netDebit === 0) continue;
    const c = r.accountCode;
    if (c.startsWith("2")) {
      // Immobilisations et amortissements (28x en négatif à l'actif)
      assetFixed.push({ code: c, label: r.accountLabel, amountMinor: netDebit });
    } else if (c.startsWith("3")) {
      assetInventory.push({ code: c, label: r.accountLabel, amountMinor: netDebit });
    } else if (c.startsWith("1")) {
      if (/^1[0-4]/.test(c)) {
        eqAccounts.push({ code: c, label: r.accountLabel, amountMinor: -netDebit });
      } else {
        provLoans.push({ code: c, label: r.accountLabel, amountMinor: -netDebit });
      }
    } else if (c.startsWith("5")) {
      if (netDebit >= 0) {
        assetCash.push({ code: c, label: r.accountLabel, amountMinor: netDebit });
      } else {
        payables.push({ code: c, label: r.accountLabel, amountMinor: -netDebit });
      }
    } else if (c.startsWith("4")) {
      if (netDebit > 0) {
        assetReceivables.push({ code: c, label: r.accountLabel, amountMinor: netDebit });
      } else {
        payables.push({ code: c, label: r.accountLabel, amountMinor: -netDebit });
      }
    }
  }

  const sec = (code: string, label: string, accounts: { code: string; label: string; amountMinor: number }[]): StatementSection => ({
    code,
    label,
    amountMinor: accounts.reduce((s, a) => s + a.amountMinor, 0),
    accounts,
  });

  const fixedAssets = sec("ACTIF_IMMO", "Actif immobilisé", assetFixed);
  const inventory = sec("ACTIF_STOCK", "Stocks et en-cours", assetInventory);
  const receivables = sec("ACTIF_CREANCES", "Créances et comptes de régularisation", assetReceivables);
  const cash = sec("ACTIF_TRESO", "Disponibilités et trésorerie", assetCash);
  const totalAssets = fixedAssets.amountMinor + inventory.amountMinor + receivables.amountMinor + cash.amountMinor;

  const equity = sec("PASSIF_CP", "Capitaux propres", eqAccounts);
  const provisionsAndLoans = sec("PASSIF_PROV_EMP", "Provisions et emprunts", provLoans);
  const payablesSec = sec("PASSIF_DETTES", "Dettes fournisseurs, fiscales et sociales", payables);
  const totalLiabilities = equity.amountMinor + income.netResultMinor + provisionsAndLoans.amountMinor + payablesSec.amountMinor;

  return {
    assets: { fixedAssets, inventory, receivables, cash, totalMinor: totalAssets },
    liabilitiesAndEquity: {
      equity,
      netResultMinor: income.netResultMinor,
      provisionsAndLoans,
      payables: payablesSec,
      totalMinor: totalLiabilities,
    },
    balanced: totalAssets === totalLiabilities,
  };
}

// ── Préparation déclaration TVA (CA3 / CA12 / Franchise 293 B / Exonéré) ───

export interface VatPreparationResult {
  readonly regime: "CA3" | "CA12" | "FRANCHISE_293B" | "EXEMPT";
  readonly taxableBaseMinor: number;
  readonly exemptBaseMinor: number;
  readonly vatCollectedMinor: number;
  readonly vatDeductibleGoodsMinor: number;
  readonly vatDeductibleAssetsMinor: number;
  readonly vatNetDueMinor: number;
  readonly vatCreditMinor: number;
  readonly boxes: Readonly<Record<string, number>>;
  readonly notes: readonly string[];
}

export function buildVatDeclaration(
  lines: readonly PostedLineRow[],
  vatRegime: VatRegime,
): VatPreparationResult {
  let revenueTotal = 0;
  let vatCollected = 0;
  let vatDeductibleGoods = 0;
  let vatDeductibleAssets = 0;

  for (const line of lines) {
    const c = line.accountCode;
    if (c.startsWith("70")) {
      revenueTotal += line.creditMinor - line.debitMinor;
    } else if (c.startsWith("4457")) {
      vatCollected += line.creditMinor - line.debitMinor;
    } else if (c.startsWith("44562")) {
      vatDeductibleAssets += line.debitMinor - line.creditMinor;
    } else if (c.startsWith("44566")) {
      vatDeductibleGoods += line.debitMinor - line.creditMinor;
    }
  }

  if (vatRegime === "franchise_293b") {
    return {
      regime: "FRANCHISE_293B",
      taxableBaseMinor: 0,
      exemptBaseMinor: Math.max(0, revenueTotal),
      vatCollectedMinor: 0,
      vatDeductibleGoodsMinor: 0,
      vatDeductibleAssetsMinor: 0,
      vatNetDueMinor: 0,
      vatCreditMinor: 0,
      boxes: { E2_FRANCHISE_293B: Math.max(0, revenueTotal) },
      notes: [
        "Franchise en base de TVA (art. 293 B du CGI — code CEF VATEX-FR-FRANCHISE) : aucune déclaration CA3/CA12 due tant que les seuils ne sont pas dépassés.",
      ],
    };
  }

  if (vatRegime === "exempt") {
    return {
      regime: "EXEMPT",
      taxableBaseMinor: 0,
      exemptBaseMinor: Math.max(0, revenueTotal),
      vatCollectedMinor: 0,
      vatDeductibleGoodsMinor: 0,
      vatDeductibleAssetsMinor: 0,
      vatNetDueMinor: 0,
      vatCreditMinor: 0,
      boxes: { E1_EXEMPT_261: Math.max(0, revenueTotal) },
      notes: [
        "Activité exonérée de TVA (art. 261 du CGI — collectivité / association non lucrative) : TVA non collectée et non déductible.",
      ],
    };
  }

  const regime: "CA3" | "CA12" = vatRegime === "simplified" ? "CA12" : "CA3";
  const totalDeductible = Math.max(0, vatDeductibleGoods) + Math.max(0, vatDeductibleAssets);
  const net = Math.max(0, vatCollected) - totalDeductible;
  const vatNetDueMinor = net > 0 ? net : 0;
  const vatCreditMinor = net < 0 ? -net : 0;
  const taxableBaseMinor = vatCollected > 0 ? Math.max(0, revenueTotal) : 0;
  const exemptBaseMinor = vatCollected === 0 ? Math.max(0, revenueTotal) : 0;

  return {
    regime,
    taxableBaseMinor,
    exemptBaseMinor,
    vatCollectedMinor: Math.max(0, vatCollected),
    vatDeductibleGoodsMinor: Math.max(0, vatDeductibleGoods),
    vatDeductibleAssetsMinor: Math.max(0, vatDeductibleAssets),
    vatNetDueMinor,
    vatCreditMinor,
    boxes: {
      A1_VENTES_PRESTATIONS: taxableBaseMinor,
      E1_OPERATIONS_NON_IMPOSABLES: exemptBaseMinor,
      L16_TOTAL_TVA_BRUTE: Math.max(0, vatCollected),
      L19_TVA_DEDUCTIBLE_IMMO: Math.max(0, vatDeductibleAssets),
      L20_TVA_DEDUCTIBLE_ABS: Math.max(0, vatDeductibleGoods),
      L23_TOTAL_TVA_DEDUCTIBLE: totalDeductible,
      L25_CREDIT_TVA: vatCreditMinor,
      L28_TVA_NETTE_DUE: vatNetDueMinor,
    },
    notes: [
      regime === "CA3"
        ? "Préparation CA3 (régime réel normal) calculée à partir des écritures validées des comptes 70x, 4457x, 44562x et 44566x."
        : "Préparation CA12 (régime réel simplifié annuel) calculée à partir des écritures validées des comptes 70x, 4457x, 44562x et 44566x.",
    ],
  };
}
