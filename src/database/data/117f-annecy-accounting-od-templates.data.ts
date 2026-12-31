// Seed Cité d'Annecy — modèles d'Opérations Diverses (paie, amortissement mensuel).
export default [
  {
    id: "acc-tpl-lib-amort",
    organizationId: "a0000005-0000-4000-8000-000000000005",
    code: "AMORT-MENS",
    name: "Dotation mensuelle aux amortissements (matériel)",
    description: "Constatation mensuelle des amortissements d'exploitation.",
    journalCode: "OD",
    lines: [
      { accountCode: "681100", label: "Dotation aux amortissements", side: "debit" as const, ratioPercent: 100 },
      { accountCode: "281800", label: "Amortissements matériel", side: "credit" as const, ratioPercent: 100 },
    ],
    active: true,
  },
  {
    id: "acc-tpl-lib-paie",
    organizationId: "a0000005-0000-4000-8000-000000000005",
    code: "PAIE-SALAIRE",
    name: "Centralisation mensuelle de la paie (brut + charges)",
    description: "Modèle simplifié : 78 % net à payer (421) + 22 % cotisations salariales (431).",
    journalCode: "OD",
    lines: [
      { accountCode: "641000", label: "Rémunérations brutes du personnel", side: "debit" as const, ratioPercent: 100 },
      { accountCode: "421000", label: "Personnel — Rémunérations dues", side: "credit" as const, ratioPercent: 78 },
      { accountCode: "431000", label: "URSSAF — Cotisations sociales", side: "credit" as const, ratioPercent: 22 },
    ],
    active: true,
  },
];
