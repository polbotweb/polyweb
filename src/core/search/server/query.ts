/**
 * Moteur de requête de la recherche globale ADMIN (S3–S10).
 *
 * Correspondance (OU) : identifiant exact (`keys`, poids fort) | plein texte pondéré par langue avec
 * préfixe et synonymes | sous-chaîne sans accents | similarité trigramme mot à mot (fautes de frappe).
 * Score = identifiant exact ×10 + ts_rank_cd ×4 + similarité + début de titre, × boost d'entité
 * (réglage) × fraîcheur (demi-vie réglable). Filtrage STRICT : tenant de la session, entités dont
 * l'utilisateur a la permission (cache 60 s), entités désactivées exclues, PII masquées sans
 * `exports:pii`. « Meilleurs résultats » (épinglés / masqués) appliqués avant pagination.
 */
import { and, eq, isNull, sql, type SQL } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import { labelOf } from "@/core/exports/types";
import { userCanCached, type AccessUser } from "@/core/exports/server/access";
import { escapeLike, normalizeQuery } from "../match";
import { highlight, maskPii, queryTerms, snippet } from "../highlight";
import { buildPrefixTsQuery, tokenize, type SynonymRule } from "../query-parse";
import { searchCurations, searchSynonyms } from "../schema";
import { listSearchables } from "../searchable";
import { searchSettingsService } from "./settings";
import type { SearchSettings } from "../settings";

export interface AdminSearchInput {
  readonly user: AccessUser;
  readonly organizationId: string | null;
  /** Préfixe des liens : `/fr` (plateforme) ou `/fr/organizations/<slug>`. */
  readonly basePath: string;
  readonly locale: string;
  readonly q: string;
  readonly entities?: readonly string[];
  readonly modules?: readonly string[];
  readonly status?: string;
  readonly from?: string;
  readonly to?: string;
  readonly limit?: number;
  readonly offset?: number;
  /** Palette : moins de champs, pas de facettes. */
  readonly compact?: boolean;
}

export interface AdminSearchHit {
  readonly id: string;
  readonly entity: string;
  readonly entityLabel: string;
  readonly module: string;
  readonly title: string;
  readonly titleHtml: string;
  readonly subtitleHtml: string | null;
  readonly snippetHtml: string | null;
  readonly status: string | null;
  readonly url: string;
  readonly updatedAt: string | null;
  readonly pinned: boolean;
  readonly score: number;
}

export interface AdminSearchResult {
  readonly q: string;
  readonly total: number;
  readonly hits: readonly AdminSearchHit[];
  readonly facets: { readonly entities: readonly { readonly value: string; readonly label: string; readonly count: number }[]; readonly statuses: readonly { readonly value: string; readonly count: number }[] };
  readonly tookMs: number;
}

const arr = (values: readonly string[]) => sql`array[${sql.join(values.map((v) => sql`${v}`), sql`, `)}]::text[]`;
const tenantOf = (organizationId: string | null) => (organizationId === null ? sql`organization_id is null` : sql`organization_id = ${organizationId}`);

/** Entités visibles : permission de lecture + activées + chemin disponible dans ce contexte. */
export const allowedEntities = (user: AccessUser, organizationId: string | null, settings: SearchSettings) =>
  Effect.gen(function* () {
    const candidates = listSearchables().filter((d) => !settings.disabledEntities.includes(d.entity) && (organizationId === null || d.orgPath));
    const checks = yield* Effect.forEach(candidates, (d) => userCanCached(user, organizationId, { [d.permission.namespace]: [d.permission.action] }).pipe(Effect.map((ok) => (ok ? d : null))), { concurrency: 8 });
    return checks.filter((d): d is NonNullable<typeof d> => d !== null);
  });

const loadRules = (organizationId: string | null, surface: "admin" | "public", locale: string) =>
  dbTry("search.synonyms", () => getDrizzle().select({ term: searchSynonyms.term, synonyms: searchSynonyms.synonyms, mode: searchSynonyms.mode, locale: searchSynonyms.locale }).from(searchSynonyms)
    .where(and(organizationId === null ? isNull(searchSynonyms.organizationId) : eq(searchSynonyms.organizationId, organizationId), eq(searchSynonyms.surface, surface))).limit(500)).pipe(
    Effect.map((rows) => rows.filter((r) => !r.locale || r.locale === locale).map((r) => ({ term: r.term, synonyms: r.synonyms, mode: r.mode === "oneway" ? "oneway" : "equivalent" }) as SynonymRule)),
    Effect.orElseSucceed(() => [] as SynonymRule[]),
  );

export const loadCuration = (organizationId: string | null, surface: "admin" | "public", q: string) =>
  dbTry("search.curation", () => getDrizzle().select({ pinned: searchCurations.pinned, hidden: searchCurations.hidden }).from(searchCurations)
    .where(and(organizationId === null ? isNull(searchCurations.organizationId) : eq(searchCurations.organizationId, organizationId), eq(searchCurations.surface, surface), eq(searchCurations.query, normalizeQuery(q)))).limit(1)).pipe(
    Effect.map(([row]) => ({ pinned: (row?.pinned ?? []).slice(0, 10), hidden: row?.hidden ?? [] })),
    Effect.orElseSucceed(() => ({ pinned: [] as string[], hidden: [] as string[] })),
  );

const LOCALE_CONFIGS = [["fr", "french"], ["en", "english"], ["es", "spanish"]] as const;

/** Condition plein texte par langue (BitmapOr sur l'index GIN `tsv`). */
const fullText = (tsq: string, stemming: SearchSettings["stemming"]): SQL => {
  const parts = LOCALE_CONFIGS.filter(([l]) => stemming[l]).map(([l, cfg]) => sql`(locale = ${l} and tsv @@ to_tsquery(${sql.raw(`'${cfg}'`)}, ${tsq}))`);
  parts.push(sql`(tsv @@ to_tsquery('simple', ${tsq}))`);
  return sql`(${sql.join(parts, sql` or `)})`;
};

export const adminSearch = (input: AdminSearchInput) =>
  Effect.gen(function* () {
    const started = Date.now();
    const settings = yield* searchSettingsService.get(input.organizationId);
    const q = input.q.trim().slice(0, 200);
    const empty: AdminSearchResult = { q, total: 0, hits: [], facets: { entities: [], statuses: [] }, tookMs: 0 };
    if (normalizeQuery(q).length < settings.minQueryLength || !tokenize(q).length) return empty;
    const allowed = yield* allowedEntities(input.user, input.organizationId, settings);
    let entities = allowed.map((d) => d.entity);
    if (input.entities?.length) entities = entities.filter((e) => input.entities!.includes(e));
    if (input.modules?.length) entities = entities.filter((e) => input.modules!.includes(e.split(".")[0]!));
    if (!entities.length) return empty;
    const canPii = yield* userCanCached(input.user, input.organizationId, { exports: ["pii"] });

    const rules = yield* loadRules(input.organizationId, "admin", input.locale);
    const curation = yield* loadCuration(input.organizationId, "admin", q);
    const nq = normalizeQuery(q);
    const tsq = buildPrefixTsQuery(q, rules);
    const keyTerms = [nq, ...tokenize(q)].filter((v, i, a) => v && a.indexOf(v) === i);
    const typos = nq.length >= 3;
    const anyStem = Object.values(settings.stemming).some(Boolean);
    const match = sql.join([
      sql`keys && ${arr(keyTerms)}`,
      ...(tsq ? [anyStem ? fullText(tsq, settings.stemming) : sql`tsv @@ to_tsquery('simple', ${tsq})`] : []),
      sql`norm like ${"%" + escapeLike(nq) + "%"} escape '\\'`,
      ...(typos ? [sql`${nq} <% norm`] : []),
    ], sql` or `);
    const base: SQL[] = [tenantOf(input.organizationId), sql`entity = any(${arr(entities)})`, sql`(${match})`];
    if (curation.hidden.length) base.push(sql`id <> all(${arr(curation.hidden)})`);
    if (input.status) base.push(sql`status = ${input.status}`);
    if (input.from) base.push(sql`source_updated_at >= ${input.from}::date`);
    if (input.to) base.push(sql`source_updated_at < (${input.to}::date + 1)`);
    const where = sql.join(base, sql` and `);
    const boosts = Object.entries(settings.boosts).filter(([e]) => entities.includes(e));
    const boost = boosts.length ? sql`(case entity ${sql.join(boosts.map(([e, b]) => sql`when ${e} then ${b}::float8`), sql` `)} else 1 end)` : sql`1`;
    const rank = tsq ? sql`greatest(ts_rank_cd(tsv, to_tsquery(search_regconfig(locale), ${tsq})), ts_rank_cd(tsv, to_tsquery('simple', ${tsq})))` : sql`0`;
    const score = sql`((case when keys && ${arr(keyTerms)} then 10 else 0 end) + ${rank} * 4 + word_similarity(${nq}, norm) + (case when norm like ${escapeLike(nq) + "%"} escape '\\' then 1 else 0 end))
      * ${boost} * (1 + 0.5 * exp(-greatest(extract(epoch from now() - coalesce(source_updated_at, indexed_at)), 0) / 86400.0 / ${settings.recencyHalfLifeDays}))`;
    const limit = Math.min(Math.max(input.limit ?? settings.pageSize, 1), 50);
    const offset = Math.min(Math.max(input.offset ?? 0, 0), 1000);

    type Row = { id: string; entity: string; module: string; title: string; subtitle: string | null; body: string; status: string | null; url: string; source_updated_at: Date | string | null; sensitive: boolean; score: number; pinned: boolean };
    const out = yield* dbTry("search.admin.query", () => getDrizzle().transaction(async (tx) => {
      await tx.execute(sql`select set_config('pg_trgm.word_similarity_threshold', ${String(settings.typoThreshold)}, true)`);
      const pinned = curation.pinned.length && offset === 0
        ? await tx.execute<Row>(sql`select id, entity, module, title, subtitle, left(body, 2000) as body, status, url, source_updated_at, sensitive, 1000::float8 as score, true as pinned
            from search_entries where ${tenantOf(input.organizationId)} and entity = any(${arr(entities)}) and id = any(${arr(curation.pinned)})`)
        : { rows: [] as Row[] };
      const pinnedIds = pinned.rows.map((r) => r.id);
      const notPinned = pinnedIds.length ? sql` and id <> all(${arr(pinnedIds)})` : sql``;
      const rows = await tx.execute<Row>(sql`select id, entity, module, title, subtitle, left(body, 2000) as body, status, url, source_updated_at, sensitive, ${score} as score, false as pinned
          from search_entries where ${where}${notPinned} order by score desc, source_updated_at desc nulls last, id limit ${Math.max(limit - pinnedIds.length, 0)} offset ${offset}`);
      const total = await tx.execute<{ n: number }>(sql`select count(*)::int as n from (select 1 from search_entries where ${where} limit 1000) s`);
      const entityFacets = input.compact ? { rows: [] } : await tx.execute<{ entity: string; n: number }>(sql`select entity, count(*)::int as n from (select entity from search_entries where ${where} limit 5000) s group by entity order by n desc`);
      const statusFacets = input.compact ? { rows: [] } : await tx.execute<{ status: string; n: number }>(sql`select status, count(*)::int as n from (select status from search_entries where ${where} and status is not null limit 5000) s group by status order by n desc limit 20`);
      return { rows: [...pinned.rows, ...rows.rows], total: total.rows[0]?.n ?? 0, entityFacets: entityFacets.rows, statusFacets: statusFacets.rows };
    }));

    const terms = queryTerms(q);
    const labelOfEntity = new Map(allowed.map((d) => [d.entity, labelOf(d.label, input.locale)]));
    const hits: AdminSearchHit[] = out.rows.map((r) => {
      const subtitle = r.sensitive && !canPii ? maskPii(r.subtitle) : r.subtitle;
      const body = r.sensitive && !canPii ? maskPii(r.body) : r.body;
      return {
        id: r.id,
        entity: r.entity,
        entityLabel: labelOfEntity.get(r.entity) ?? r.entity,
        module: r.module,
        title: r.title,
        titleHtml: highlight(r.title, terms),
        subtitleHtml: subtitle ? highlight(subtitle, terms) : null,
        snippetHtml: !input.compact && body ? snippet(body, terms, settings.snippetLength) : null,
        status: r.status,
        url: `${input.basePath}${r.url.startsWith("/") ? r.url : `/${r.url}`}`,
        updatedAt: r.source_updated_at ? new Date(r.source_updated_at).toISOString() : null,
        pinned: !!r.pinned,
        score: Number(r.score),
      };
    });
    return {
      q,
      total: out.total + hits.filter((h) => h.pinned).length,
      hits,
      facets: {
        entities: out.entityFacets.map((f) => ({ value: f.entity, label: labelOfEntity.get(f.entity) ?? f.entity, count: f.n })),
        statuses: out.statusFacets.map((f) => ({ value: f.status, count: f.n })),
      },
      tookMs: Date.now() - started,
    } satisfies AdminSearchResult;
  }).pipe(Effect.withSpan("search.admin"));
