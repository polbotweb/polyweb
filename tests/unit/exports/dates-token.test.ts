/** core/exports — dates relatives, planification (changements d'heure Europe/Paris), jetons signés, filtres. */
import { describe, it, expect } from "vitest";
import { Effect } from "effect";
import { nextRunAt, resolveRelativeRange, signDownloadToken, validateFilters, verifyDownloadToken, zonedTimeToUtc } from "@/core/exports";

const TZ = "Europe/Paris";

describe("dates relatives", () => {
  const now = new Date("2026-01-01T00:30:00Z"); // 01:30 à Paris le 1er janvier
  it("résolues dans le fuseau de l'org", () => {
    expect(resolveRelativeRange("lastMonth", now, TZ)).toEqual({ from: "2025-12-01", to: "2025-12-31" });
    expect(resolveRelativeRange("yesterday", now, TZ)).toEqual({ from: "2025-12-31", to: "2025-12-31" });
    expect(resolveRelativeRange("last7days", now, TZ)).toEqual({ from: "2025-12-26", to: "2026-01-01" });
    expect(resolveRelativeRange("lastQuarter", now, TZ)).toEqual({ from: "2025-10-01", to: "2025-12-31" });
    expect(resolveRelativeRange("yearToDate", now, TZ)).toEqual({ from: "2026-01-01", to: "2026-01-01" });
    expect(resolveRelativeRange("lastWeek", now, TZ)).toEqual({ from: "2025-12-22", to: "2025-12-28" });
    expect(resolveRelativeRange("none", now, TZ)).toBeNull();
  });
});

describe("planification", () => {
  it("heure inexistante au printemps (02:30 le 29/03/2026) → 03:30 locale", () => {
    expect(zonedTimeToUtc({ y: 2026, m: 3, d: 29 }, 2, 30, TZ).toISOString()).toBe("2026-03-29T01:30:00.000Z");
  });
  it("heure ambiguë en automne (02:30 le 25/10/2026) → première occurrence", () => {
    expect(zonedTimeToUtc({ y: 2026, m: 10, d: 25 }, 2, 30, TZ).toISOString()).toBe("2026-10-25T00:30:00.000Z");
  });
  it("quotidien à 6 h locale, avant et après le changement d'heure", () => {
    expect(nextRunAt({ frequency: "daily", hour: 6, timeZone: TZ }, new Date("2026-03-28T06:00:00Z")).toISOString()).toBe("2026-03-29T04:00:00.000Z");
    expect(nextRunAt({ frequency: "daily", hour: 6, timeZone: TZ }, new Date("2026-03-27T12:00:00Z")).toISOString()).toBe("2026-03-28T05:00:00.000Z");
  });
  it("hebdo (lundi), mensuel (31 → dernier jour), fin de mois, 1er jour ouvré (fériés exclus)", () => {
    expect(nextRunAt({ frequency: "weekly", weekday: 1, hour: 8, timeZone: TZ }, new Date("2026-12-05T10:00:00Z")).toISOString()).toBe("2026-12-07T07:00:00.000Z");
    expect(nextRunAt({ frequency: "monthly", monthDay: 31, hour: 8, timeZone: TZ }, new Date("2027-02-01T10:00:00Z")).toISOString()).toBe("2027-02-28T07:00:00.000Z");
    expect(nextRunAt({ frequency: "endOfMonth", hour: 23, timeZone: TZ }, new Date("2026-12-05T10:00:00Z")).toISOString()).toBe("2026-12-31T22:00:00.000Z");
    expect(nextRunAt({ frequency: "firstBusinessDay", hour: 7, timeZone: TZ, holidays: ["2027-01-01"] }, new Date("2026-12-05T10:00:00Z")).toISOString()).toBe("2027-01-04T06:00:00.000Z");
    expect(nextRunAt({ frequency: "firstBusinessDay", hour: 7, timeZone: TZ }, new Date("2027-04-30T10:00:00Z")).toISOString()).toBe("2027-05-03T05:00:00.000Z");
  });
});

describe("jetons de téléchargement", () => {
  const secret = "s".repeat(40);
  const token = signDownloadToken(secret, { j: "job1", u: "user1", x: 2_000 });
  const verify = (t: string, jobId = "job1", userId = "user1", nowSeconds = 1_000, domain?: string) => Effect.runPromiseExit(verifyDownloadToken(secret, t, { jobId, userId, nowSeconds }, domain));
  it("valide", async () => expect((await verify(token))._tag).toBe("Success"));
  it("altération, expiration, mauvais job / utilisateur / domaine", async () => {
    expect((await verify(`${token}x`))._tag).toBe("Failure");
    expect((await verify(token.replace(/^./, "A")))._tag).toBe("Failure");
    expect((await verify(token, "job1", "user1", 3_000))._tag).toBe("Failure");
    expect((await verify(token, "job2"))._tag).toBe("Failure");
    expect((await verify(token, "job1", "user2"))._tag).toBe("Failure");
    expect((await verify(token, "job1", "user1", 1_000, "polyweb:draft-preview"))._tag).toBe("Failure");
    expect((await verify("a".repeat(600)))._tag).toBe("Failure");
  });
});

describe("revalidation des filtres", () => {
  const list = {
    filters: [
      { id: "status", kind: "select" as const, queryParam: "status", options: ["draft", "issued"] },
      { id: "tags", kind: "multi-select" as const, queryParam: "tags", options: ["a", "b"] },
      { id: "q", kind: "search" as const, queryParam: "q" },
      { id: "paid", kind: "boolean" as const, queryParam: "paid" },
      { id: "amount", kind: "number-range" as const, queryParam: "amount", min: 0, max: 100 },
    ],
  };
  it("ignore toute valeur ou clé inconnue, borne les valeurs", () => {
    const params = new URLSearchParams("status=hacked&tags=a,z&q=" + "x".repeat(500) + "&paid=1&amount=-5..500&from=2026-01-01&to=bad&ids=abc,../x&evil=1");
    expect(validateFilters(list, params)).toEqual({ tags: ["a"], q: "x".repeat(200), paid: true, amount: { min: 0, max: 100 }, from: "2026-01-01", ids: ["abc"] });
    expect(validateFilters(list, { status: "issued" })).toEqual({ status: "issued" });
  });
});
