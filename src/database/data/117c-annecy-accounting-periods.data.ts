// Seed Cité d'Annecy — périodes mensuelles 2026 par exercice.
const fys: { id: string; orgId: string | null }[] = [
  { id: "acc-fy-platform-2026", orgId: null },
  { id: "acc-fy-mairie-2026", orgId: "a0000001-0000-4000-8000-000000000001" },
  { id: "acc-fy-rameurs-2026", orgId: "a0000003-0000-4000-8000-000000000003" },
  { id: "acc-fy-librairie-2026", orgId: "a0000005-0000-4000-8000-000000000005" },
  { id: "acc-fy-boulangerie-2026", orgId: "a0000007-0000-4000-8000-000000000007" },
];

const rows = fys.flatMap((fy) =>
  Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const mm = String(month).padStart(2, "0");
    const lastDay = new Date(Date.UTC(2026, month, 0)).getUTCDate();
    return {
      id: `${fy.id}-m${mm}`,
      organizationId: fy.orgId,
      fiscalYearId: fy.id,
      year: 2026,
      month,
      startDate: `2026-${mm}-01`,
      endDate: `2026-${mm}-${String(lastDay).padStart(2, "0")}`,
      status: (month <= 2 ? "LOCKED" : "OPEN") as "LOCKED" | "OPEN",
      lockedAt: month <= 2 ? new Date("2026-03-05T09:00:00.000Z") : null,
      lockedBy: null,
    };
  }),
);

export default rows;
