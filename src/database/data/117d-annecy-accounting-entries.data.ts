// Seed Cité d'Annecy — écritures comptables équilibrées avec chaîne cryptographique SHA-256 valide.
import { computeEntryHash } from "@/core/accounting/reports";

interface SeedEntryDef {
  id: string;
  organizationId: string | null;
  fiscalYearId: string;
  periodId: string;
  journalCode: string;
  journalLabel: string;
  entryNumber: string;
  entryDate: string;
  validationDate: string;
  pieceRef: string;
  label: string;
  sourceModule: "manual" | "sales" | "shop" | "purchasing" | "banking" | "opening";
  sourceId: string | null;
  lines: {
    id: string;
    accountCode: string;
    accountLabel: string;
    auxAccount?: string | null;
    auxLabel?: string | null;
    label: string;
    debitMinor: number;
    creditMinor: number;
    letteringCode?: string | null;
    letteringDate?: string | null;
    analyticAxis?: string | null;
  }[];
}

const DEFS: SeedEntryDef[] = [
  // ── Mairie d'Annecy (M57, exonérée art. 261) ──
  {
    id: "acc-ent-mairie-an-2026",
    organizationId: "a0000001-0000-4000-8000-000000000001",
    fiscalYearId: "acc-fy-mairie-2026",
    periodId: "acc-fy-mairie-2026-m01",
    journalCode: "AN",
    journalLabel: "À-Nouveaux",
    entryNumber: "AN2026000001",
    entryDate: "2026-01-01",
    validationDate: "2026-01-02",
    pieceRef: "AN-2026",
    label: "À-Nouveaux d'ouverture M57 — Mairie d'Annecy",
    sourceModule: "opening",
    sourceId: "opening:acc-fy-mairie-2025",
    lines: [
      { id: "acc-ln-mairie-an-1", accountCode: "515000", accountLabel: "Compte au Trésor public", label: "Report trésorerie 2025", debitMinor: 45000000, creditMinor: 0 },
      { id: "acc-ln-mairie-an-2", accountCode: "102100", accountLabel: "Dotation (Fonds propres de la collectivité)", label: "Report dotation M57", debitMinor: 0, creditMinor: 45000000 },
    ],
  },
  {
    id: "acc-ent-mairie-ve-1",
    organizationId: "a0000001-0000-4000-8000-000000000001",
    fiscalYearId: "acc-fy-mairie-2026",
    periodId: "acc-fy-mairie-2026-m03",
    journalCode: "VE",
    journalLabel: "Ventes",
    entryNumber: "VE2026000001",
    entryDate: "2026-03-10",
    validationDate: "2026-03-10",
    pieceRef: "TITRE-2026-001",
    label: "Redevance location Salle Pierre Lamy (exonéré art. 261)",
    sourceModule: "sales",
    sourceId: "seed-mairie-ve-1",
    lines: [
      { id: "acc-ln-mairie-ve-1", accountCode: "411000", accountLabel: "Redevables et usagers", auxAccount: "CLI-RAMEURS", auxLabel: "Association Les Rameurs du Thiou", label: "Titre location salle", debitMinor: 120000, creditMinor: 0, letteringCode: "AA", letteringDate: "2026-03-12", analyticAxis: "Culture" },
      { id: "acc-ln-mairie-ve-2", accountCode: "706000", accountLabel: "Prestations de services (salles)", label: "Location Salle Pierre Lamy", debitMinor: 0, creditMinor: 120000, analyticAxis: "Culture" },
    ],
  },
  {
    id: "acc-ent-mairie-bq-1",
    organizationId: "a0000001-0000-4000-8000-000000000001",
    fiscalYearId: "acc-fy-mairie-2026",
    periodId: "acc-fy-mairie-2026-m03",
    journalCode: "BQ",
    journalLabel: "Banque",
    entryNumber: "BQ2026000001",
    entryDate: "2026-03-12",
    validationDate: "2026-03-12",
    pieceRef: "PAYFIP-2026-012",
    label: "Encaissement Trésor — Location Salle Pierre Lamy",
    sourceModule: "banking",
    sourceId: "seed-mairie-bq-1",
    lines: [
      { id: "acc-ln-mairie-bq-1", accountCode: "515000", accountLabel: "Compte au Trésor public", label: "Encaissement PayFiP", debitMinor: 120000, creditMinor: 0 },
      { id: "acc-ln-mairie-bq-2", accountCode: "411000", accountLabel: "Redevables et usagers", auxAccount: "CLI-RAMEURS", auxLabel: "Association Les Rameurs du Thiou", label: "Règlement titre", debitMinor: 0, creditMinor: 120000, letteringCode: "AA", letteringDate: "2026-03-12" },
    ],
  },
  {
    id: "acc-ent-mairie-ha-1",
    organizationId: "a0000001-0000-4000-8000-000000000001",
    fiscalYearId: "acc-fy-mairie-2026",
    periodId: "acc-fy-mairie-2026-m03",
    journalCode: "HA",
    journalLabel: "Achats",
    entryNumber: "HA2026000001",
    entryDate: "2026-03-18",
    validationDate: "2026-03-18",
    pieceRef: "MANDAT-2026-042",
    label: "Mandat subvention de fonctionnement — Les Rameurs du Thiou",
    sourceModule: "purchasing",
    sourceId: "seed-mairie-ha-1",
    lines: [
      { id: "acc-ln-mairie-ha-1", accountCode: "657400", accountLabel: "Subventions de fonctionnement aux associations", label: "Subvention annuelle 2026", debitMinor: 350000, creditMinor: 0, analyticAxis: "Vie Associative" },
      { id: "acc-ln-mairie-ha-2", accountCode: "401000", accountLabel: "Fournisseurs (mandats à payer)", auxAccount: "FOU-RAMEURS", auxLabel: "Association Les Rameurs du Thiou", label: "Mandat 2026-042", debitMinor: 0, creditMinor: 350000 },
    ],
  },

  // ── Boulangerie Solitaire de Meythet (Solo Micro-entrepreneur, Franchise en base TVA art. 293 B) ──
  {
    id: "acc-ent-boul-ve-1",
    organizationId: "a0000007-0000-4000-8000-000000000007",
    fiscalYearId: "acc-fy-boulangerie-2026",
    periodId: "acc-fy-boulangerie-2026-m03",
    journalCode: "VE",
    journalLabel: "Ventes",
    entryNumber: "VE2026000001",
    entryDate: "2026-03-08",
    validationDate: "2026-03-08",
    pieceRef: "FAC-BOUL-2026-014",
    label: "Ventes pains & viennoiseries — TVA non applicable, art. 293 B du CGI",
    sourceModule: "sales",
    sourceId: "seed-boul-ve-1",
    lines: [
      { id: "acc-ln-boul-ve-1", accountCode: "411000", accountLabel: "Clients", auxAccount: "CLI-CAFEPAQUIER", auxLabel: "Café du Pâquier", label: "Livraison pains spéciaux", debitMinor: 84500, creditMinor: 0, letteringCode: "AA", letteringDate: "2026-03-10", analyticAxis: "Boulangerie" },
      { id: "acc-ln-boul-ve-2", accountCode: "701000", accountLabel: "Ventes de produits fabriqués", label: "Ventes pains (franchise 293 B)", debitMinor: 0, creditMinor: 84500, analyticAxis: "Boulangerie" },
    ],
  },
  {
    id: "acc-ent-boul-bq-1",
    organizationId: "a0000007-0000-4000-8000-000000000007",
    fiscalYearId: "acc-fy-boulangerie-2026",
    periodId: "acc-fy-boulangerie-2026-m03",
    journalCode: "BQ",
    journalLabel: "Banque",
    entryNumber: "BQ2026000001",
    entryDate: "2026-03-10",
    validationDate: "2026-03-10",
    pieceRef: "VIR-PAQUIER-03",
    label: "Virement reçu Café du Pâquier",
    sourceModule: "banking",
    sourceId: "seed-boul-bq-1",
    lines: [
      { id: "acc-ln-boul-bq-1", accountCode: "512000", accountLabel: "Banque professionnelle", label: "Virement Café du Pâquier", debitMinor: 84500, creditMinor: 0 },
      { id: "acc-ln-boul-bq-2", accountCode: "411000", accountLabel: "Clients", auxAccount: "CLI-CAFEPAQUIER", auxLabel: "Café du Pâquier", label: "Règlement FAC-BOUL-2026-014", debitMinor: 0, creditMinor: 84500, letteringCode: "AA", letteringDate: "2026-03-10" },
    ],
  },
  {
    id: "acc-ent-boul-ha-1",
    organizationId: "a0000007-0000-4000-8000-000000000007",
    fiscalYearId: "acc-fy-boulangerie-2026",
    periodId: "acc-fy-boulangerie-2026-m03",
    journalCode: "HA",
    journalLabel: "Achats",
    entryNumber: "HA2026000001",
    entryDate: "2026-03-14",
    validationDate: "2026-03-14",
    pieceRef: "MOULIN-2026-109",
    label: "Achat farine bio Haute-Savoie (TTC en charge — franchise 293 B)",
    sourceModule: "purchasing",
    sourceId: "seed-boul-ha-1",
    lines: [
      { id: "acc-ln-boul-ha-1", accountCode: "601000", accountLabel: "Achats de matières premières", label: "Farine T65 & T80 bio", debitMinor: 31200, creditMinor: 0, analyticAxis: "Boulangerie" },
      { id: "acc-ln-boul-ha-2", accountCode: "401000", accountLabel: "Fournisseurs", auxAccount: "FOU-MOULIN74", auxLabel: "Minoterie des Aravis", label: "Facture MOULIN-2026-109", debitMinor: 0, creditMinor: 31200 },
    ],
  },

  // ── Librairie des Arcades Sainte-Claire (PCG Entreprise, TVA normale 20 %) ──
  {
    id: "acc-ent-lib-ve-1",
    organizationId: "a0000005-0000-4000-8000-000000000005",
    fiscalYearId: "acc-fy-librairie-2026",
    periodId: "acc-fy-librairie-2026-m03",
    journalCode: "VE",
    journalLabel: "Ventes",
    entryNumber: "VE2026000001",
    entryDate: "2026-03-05",
    validationDate: "2026-03-05",
    pieceRef: "FAC-LIB-2026-001",
    label: "Facture fournitures & papeterie — Mairie d'Annecy (TVA 20 %)",
    sourceModule: "sales",
    sourceId: "seed-lib-ve-1",
    lines: [
      { id: "acc-ln-lib-ve-1", accountCode: "411000", accountLabel: "Clients", auxAccount: "CLI-MAIRIE", auxLabel: "Mairie d'Annecy", label: "Facture FAC-LIB-2026-001", debitMinor: 240000, creditMinor: 0, letteringCode: "AA", letteringDate: "2026-03-15", analyticAxis: "Papeterie" },
      { id: "acc-ln-lib-ve-2", accountCode: "707000", accountLabel: "Ventes de marchandises", label: "Ventes HT 20 %", debitMinor: 0, creditMinor: 200000, analyticAxis: "Papeterie" },
      { id: "acc-ln-lib-ve-3", accountCode: "445710", accountLabel: "TVA collectée", label: "TVA collectée 20 %", debitMinor: 0, creditMinor: 40000 },
    ],
  },
  {
    id: "acc-ent-lib-bq-1",
    organizationId: "a0000005-0000-4000-8000-000000000005",
    fiscalYearId: "acc-fy-librairie-2026",
    periodId: "acc-fy-librairie-2026-m03",
    journalCode: "BQ",
    journalLabel: "Banque",
    entryNumber: "BQ2026000001",
    entryDate: "2026-03-15",
    validationDate: "2026-03-15",
    pieceRef: "VIR-CHORUS-001",
    label: "Règlement Mairie d'Annecy — FAC-LIB-2026-001",
    sourceModule: "banking",
    sourceId: "seed-lib-bq-1",
    lines: [
      { id: "acc-ln-lib-bq-1", accountCode: "512000", accountLabel: "Banque", label: "Virement Trésor public", debitMinor: 240000, creditMinor: 0 },
      { id: "acc-ln-lib-bq-2", accountCode: "411000", accountLabel: "Clients", auxAccount: "CLI-MAIRIE", auxLabel: "Mairie d'Annecy", label: "Règlement FAC-LIB-2026-001", debitMinor: 0, creditMinor: 240000, letteringCode: "AA", letteringDate: "2026-03-15" },
    ],
  },
  {
    id: "acc-ent-lib-ha-1",
    organizationId: "a0000005-0000-4000-8000-000000000005",
    fiscalYearId: "acc-fy-librairie-2026",
    periodId: "acc-fy-librairie-2026-m03",
    journalCode: "HA",
    journalLabel: "Achats",
    entryNumber: "HA2026000001",
    entryDate: "2026-03-11",
    validationDate: "2026-03-11",
    pieceRef: "DISTRI-2026-884",
    label: "Achat stock papeterie (TVA déductible 20 %)",
    sourceModule: "purchasing",
    sourceId: "seed-lib-ha-1",
    lines: [
      { id: "acc-ln-lib-ha-1", accountCode: "607000", accountLabel: "Achats de marchandises", label: "Stock papeterie HT", debitMinor: 90000, creditMinor: 0, analyticAxis: "Papeterie" },
      { id: "acc-ln-lib-ha-2", accountCode: "445660", accountLabel: "TVA déductible sur autres biens et services", label: "TVA déductible 20 %", debitMinor: 18000, creditMinor: 0 },
      { id: "acc-ln-lib-ha-3", accountCode: "401000", accountLabel: "Fournisseurs", auxAccount: "FOU-DISTRI", auxLabel: "Distri-Livres Rhône-Alpes", label: "Facture DISTRI-2026-884", debitMinor: 0, creditMinor: 108000 },
    ],
  },

  // ── Association Les Rameurs du Thiou (ANC 2018-06, exonérée) ──
  {
    id: "acc-ent-ram-ve-1",
    organizationId: "a0000003-0000-4000-8000-000000000003",
    fiscalYearId: "acc-fy-rameurs-2026",
    periodId: "acc-fy-rameurs-2026-m03",
    journalCode: "VE",
    journalLabel: "Ventes",
    entryNumber: "VE2026000001",
    entryDate: "2026-03-06",
    validationDate: "2026-03-06",
    pieceRef: "COTIS-2026-LOT1",
    label: "Cotisations annuelles des adhérents 2026",
    sourceModule: "manual",
    sourceId: "seed-ram-ve-1",
    lines: [
      { id: "acc-ln-ram-ve-1", accountCode: "512000", accountLabel: "Banque de l'association", label: "Encaissement cotisations", debitMinor: 420000, creditMinor: 0 },
      { id: "acc-ln-ram-ve-2", accountCode: "756000", accountLabel: "Cotisations des adhérents", label: "Cotisations 2026 (28 membres)", debitMinor: 0, creditMinor: 420000, analyticAxis: "Régates" },
    ],
  },
  {
    id: "acc-ent-ram-od-1",
    organizationId: "a0000003-0000-4000-8000-000000000003",
    fiscalYearId: "acc-fy-rameurs-2026",
    periodId: "acc-fy-rameurs-2026-m03",
    journalCode: "OD",
    journalLabel: "Opérations diverses",
    entryNumber: "OD2026000001",
    entryDate: "2026-03-19",
    validationDate: "2026-03-19",
    pieceRef: "SUBV-MAIRIE-2026",
    label: "Subvention d'exploitation notifiée — Mairie d'Annecy",
    sourceModule: "manual",
    sourceId: "seed-ram-od-1",
    lines: [
      { id: "acc-ln-ram-od-1", accountCode: "441000", accountLabel: "État et collectivités — Subventions à recevoir", label: "Subvention Mairie d'Annecy", debitMinor: 350000, creditMinor: 0 },
      { id: "acc-ln-ram-od-2", accountCode: "740000", accountLabel: "Subventions d'exploitation", label: "Subvention 2026 Vie Associative", debitMinor: 0, creditMinor: 350000, analyticAxis: "Jeunes" },
    ],
  },
];

// Calcul déterministe de la chaîne SHA-256 par exercice
const prevByFy = new Map<string, string>();
export const seedEntries = DEFS.map((d) => {
  const prevHash = prevByFy.get(d.fiscalYearId) ?? "GENESIS";
  const entryHash = computeEntryHash({
    prevHash,
    organizationId: d.organizationId,
    fiscalYearId: d.fiscalYearId,
    journalCode: d.journalCode,
    entryNumber: d.entryNumber,
    entryDate: d.entryDate,
    validationDate: d.validationDate,
    pieceRef: d.pieceRef,
    lines: d.lines,
  });
  prevByFy.set(d.fiscalYearId, entryHash);
  return {
    id: d.id,
    organizationId: d.organizationId,
    fiscalYearId: d.fiscalYearId,
    periodId: d.periodId,
    journalCode: d.journalCode,
    journalLabel: d.journalLabel,
    entryNumber: d.entryNumber,
    entryDate: d.entryDate,
    pieceRef: d.pieceRef,
    pieceDate: d.entryDate,
    label: d.label,
    status: "POSTED" as const,
    validationDate: d.validationDate,
    validatedBy: null,
    sourceModule: d.sourceModule,
    sourceId: d.sourceId,
    currency: "EUR",
    reversedEntryId: null,
    prevHash,
    entryHash,
    createdBy: null,
  };
});

export const seedLines = DEFS.flatMap((d) =>
  d.lines.map((l, idx) => ({
    id: l.id,
    organizationId: d.organizationId,
    entryId: d.id,
    lineOrder: idx,
    accountCode: l.accountCode,
    accountLabel: l.accountLabel,
    auxAccount: l.auxAccount ?? null,
    auxLabel: l.auxLabel ?? null,
    label: l.label,
    debitMinor: l.debitMinor,
    creditMinor: l.creditMinor,
    currencyAmountMinor: null,
    currencyCode: null,
    letteringCode: l.letteringCode ?? null,
    letteringDate: l.letteringDate ?? null,
    analyticAxis: l.analyticAxis ?? null,
    dueDate: null,
  })),
);

export default seedEntries;
