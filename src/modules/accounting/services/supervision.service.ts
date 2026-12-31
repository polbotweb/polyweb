/**
 * Service de supervision Super-Admin : synthèse multi-organisations de la santé comptable
 * (exercices, écritures validées/brouillons, régime TVA, preset PCG, dernier FEC et conformité).
 */
import { Effect } from "effect";
import { desc } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { organization } from "@database/schemas/auth.schema";
import { orgLegalProfiles } from "@/core/tenancy/legal.schema";
import { accountingSettings } from "@/core/accounting/schema";
import { dbTry } from "@/lib/effect/run";
import { accountingEntries, fecExports, fiscalYears } from "../schema";

export const supervisionService = {
  overview: () =>
    Effect.gen(function* () {
      const db = getDrizzle();
      const [orgs, legals, settings, fys, entries, fecs] = yield* Effect.all([
        dbTry("acc.sup.orgs", () => db.select().from(organization)),
        dbTry("acc.sup.legals", () => db.select().from(orgLegalProfiles)),
        dbTry("acc.sup.settings", () => db.select().from(accountingSettings)),
        dbTry("acc.sup.fys", () => db.select().from(fiscalYears).orderBy(desc(fiscalYears.startDate))),
        dbTry("acc.sup.entries", () => db.select({ id: accountingEntries.id, organizationId: accountingEntries.organizationId, status: accountingEntries.status }).from(accountingEntries)),
        dbTry("acc.sup.fecs", () => db.select().from(fecExports).orderBy(desc(fecExports.createdAt))),
      ], { concurrency: "unbounded" });

      const legalByOrg = new Map(legals.map((l) => [l.organizationId, l]));
      const settingByOrg = new Map(settings.map((s) => [s.organizationId ?? "", s]));

      return orgs.map((org) => {
        const orgFys = fys.filter((f) => f.organizationId === org.id);
        const orgEntries = entries.filter((e) => e.organizationId === org.id);
        const orgFecs = fecs.filter((f) => f.organizationId === org.id);
        const st = settingByOrg.get(org.id);
        const legal = legalByOrg.get(org.id);
        return {
          organizationId: org.id,
          name: org.name,
          slug: org.slug,
          siren: st?.sirenOverride ?? legal?.siren ?? null,
          chartPreset: st?.chartPreset ?? "pcg_company",
          vatRegime: st?.vatRegime ?? legal?.vatRegime ?? "normal",
          openFiscalYears: orgFys.filter((f) => f.status === "OPEN").length,
          closedFiscalYears: orgFys.filter((f) => f.status === "CLOSED").length,
          postedEntries: orgEntries.filter((e) => e.status === "POSTED").length,
          draftEntries: orgEntries.filter((e) => e.status === "DRAFT").length,
          lastFec: orgFecs[0] ?? null,
        };
      });
    }),
};
