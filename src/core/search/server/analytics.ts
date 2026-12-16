/**
 * Analytique de recherche (S13) : requête normalisée, surface, nombre de résultats, clic.
 * Jamais d'IP ni d'identifiant d'utilisateur ; DNT / GPC respectés ; rétention réglable (90 j).
 */
import { and, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import { normalizeQuery } from "../match";
import { searchQueries, searchSettings } from "../schema";
import { resolveSearchSettings } from "../settings";
import { searchSettingsService } from "./settings";

const tenantOf = (organizationId: string | null) => (organizationId === null ? isNull(searchQueries.organizationId) : eq(searchQueries.organizationId, organizationId));

/** Vrai si le navigateur demande à ne pas être suivi (DNT ou Global Privacy Control). */
export const doNotTrack = (headers: Headers) => headers.get("dnt") === "1" || headers.get("sec-gpc") === "1";

export const recordSearch = (input: { readonly organizationId: string | null; readonly siteId?: string | null; readonly surface: "admin" | "public"; readonly query: string; readonly locale: string; readonly results: number; readonly headers: Headers }) =>
  Effect.gen(function* () {
    const settings = yield* searchSettingsService.get(input.organizationId);
    if (!settings.analytics.enabled || (settings.analytics.respectDnt && doNotTrack(input.headers))) return null;
    const query = normalizeQuery(input.query).slice(0, 120);
    if (query.length < 2) return null;
    const [row] = yield* dbTry("search.analytics.insert", () => getDrizzle().insert(searchQueries).values({ organizationId: input.organizationId, siteId: input.siteId ?? null, surface: input.surface, query, locale: input.locale.slice(0, 8), results: input.results }).returning({ id: searchQueries.id }));
    return row?.id ?? null;
  }).pipe(Effect.orElseSucceed(() => null));

/** Clic sur un résultat (identifiant de requête opaque, sans donnée personnelle). */
export const recordClick = (queryId: string, resultId: string, position: number) =>
  dbTry("search.analytics.click", () => getDrizzle().update(searchQueries).set({ clickedId: resultId.slice(0, 240), clickedPosition: Math.max(0, Math.min(position, 1000)) })
    .where(and(eq(searchQueries.id, queryId), isNull(searchQueries.clickedId)))).pipe(Effect.asVoid, Effect.orElseSucceed(() => undefined));

/** Tableau : les plus cherchées, sans résultat, taux de clic (fenêtre de N jours). */
export const searchAnalytics = (organizationId: string | null, surface: "admin" | "public", days = 30) =>
  Effect.gen(function* () {
    const since = new Date(Date.now() - days * 86_400_000);
    const base = and(tenantOf(organizationId), eq(searchQueries.surface, surface), gte(searchQueries.createdAt, since));
    const top = yield* dbTry("search.analytics.top", () => getDrizzle().select({ query: searchQueries.query, n: sql<number>`count(*)::int`, clicks: sql<number>`count(${searchQueries.clickedId})::int`, avgResults: sql<number>`round(avg(${searchQueries.results}))::int` })
      .from(searchQueries).where(base).groupBy(searchQueries.query).orderBy(desc(sql`count(*)`)).limit(20));
    const zero = yield* dbTry("search.analytics.zero", () => getDrizzle().select({ query: searchQueries.query, n: sql<number>`count(*)::int` })
      .from(searchQueries).where(and(base, eq(searchQueries.results, 0))).groupBy(searchQueries.query).orderBy(desc(sql`count(*)`)).limit(20));
    const [totals] = yield* dbTry("search.analytics.totals", () => getDrizzle().select({ n: sql<number>`count(*)::int`, clicks: sql<number>`count(${searchQueries.clickedId})::int`, zero: sql<number>`count(*) filter (where ${searchQueries.results} = 0)::int` }).from(searchQueries).where(base));
    const n = totals?.n ?? 0;
    return { top, zero, total: n, clickRate: n ? (totals!.clicks / n) : 0, zeroRate: n ? (totals!.zero / n) : 0 };
  });

/** Rétention : supprime au-delà du réglage de chaque organisation (et de la plateforme). */
export const purgeSearchAnalytics = (now = new Date()) =>
  Effect.gen(function* () {
    const configs = yield* dbTry("search.analytics.configs", () => getDrizzle().select({ organizationId: searchSettings.organizationId, config: searchSettings.config }).from(searchSettings));
    let removed = 0;
    const custom = new Set<string>();
    for (const row of configs) {
      const days = resolveSearchSettings(row.config).analytics.retentionDays;
      custom.add(row.organizationId ?? "");
      const rows = yield* dbTry("search.analytics.purge", () => getDrizzle().delete(searchQueries).where(and(tenantOf(row.organizationId), lt(searchQueries.createdAt, new Date(now.getTime() - days * 86_400_000)))).returning({ id: searchQueries.id }));
      removed += rows.length;
    }
    // Défaut 90 jours pour les organisations sans réglage.
    const defaults = yield* dbTry("search.analytics.purge.default", () => getDrizzle().execute(sql`delete from search_queries where created_at < ${new Date(now.getTime() - 90 * 86_400_000)} and coalesce(organization_id, '') not in (select coalesce(organization_id, '') from search_settings)`));
    removed += Number((defaults as { rowCount?: number }).rowCount ?? 0);
    return { removed };
  });
