/** Pilote Postgres (brique k) : table search_documents + tsvector pondéré. */
import { Effect } from 'effect';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { schema } from '@database/drizzle';
import type { DbShape } from '@/lib/effect/db';
import { getRegconfig } from '@/core/search/postgres';
import { escapeLike, normalizeQuery } from '@/core/search/match';
import { highlight, queryTerms, snippet } from '@/core/search/highlight';
import { buildPrefixTsQuery, tokenize, type SynonymRule } from '@/core/search/query-parse';
import { SearchError, type SearchDocument, type SearchIndexShape, type SearchKind } from './search';

const REGCONFIGS = new Set(['french', 'english', 'spanish', 'simple']);
const cfg = (locale: string) => {
  const c = getRegconfig(locale);
  return sql.raw(`'${REGCONFIGS.has(c) ? c : 'simple'}'::regconfig`);
};

export function makePostgresSearch(db: DbShape): SearchIndexShape {
  const fail = (operation: string) => (cause: unknown) => new SearchError({ driver: 'postgres', operation, cause });

  const upsert = (docs: readonly SearchDocument[]) =>
    Effect.forEach(
      chunk(docs, 200),
      (batch) =>
        db
          .query('search.upsert', (d) =>
            d
              .insert(schema.searchDocuments)
              .values(
                batch.map((doc) => ({
                  id: doc.id,
                  siteId: doc.siteId,
                  kind: doc.kind,
                  type: doc.type,
                  entityId: doc.entityId,
                  locale: doc.locale,
                  title: doc.title,
                  excerpt: doc.excerpt,
                  body: doc.body.slice(0, 200_000),
                  url: doc.url,
                  publishedAt: doc.publishedAt ? new Date(doc.publishedAt) : null,
                  tsv: sql`search_tsv(${cfg(doc.locale)}, ${doc.title}, ${doc.excerpt ?? ''}, ${doc.body.slice(0, 200_000)}, ${doc.type ?? ''})` as unknown as string,
                  norm: sql`search_norm(${doc.title} || ' ' || ${doc.excerpt ?? ''})` as unknown as string,
                  keys: sql`array[search_norm(${doc.entityId})]` as unknown as string[],
                  updatedAt: new Date(),
                })),
              )
              .onConflictDoUpdate({
                target: schema.searchDocuments.id,
                set: {
                  siteId: sql`excluded.site_id`,
                  kind: sql`excluded.kind`,
                  type: sql`excluded.type`,
                  entityId: sql`excluded.entity_id`,
                  locale: sql`excluded.locale`,
                  title: sql`excluded.title`,
                  excerpt: sql`excluded.excerpt`,
                  body: sql`excluded.body`,
                  url: sql`excluded.url`,
                  publishedAt: sql`excluded.published_at`,
                  tsv: sql`excluded.tsv`,
                  norm: sql`excluded.norm`,
                  keys: sql`excluded.keys`,
                  updatedAt: sql`excluded.updated_at`,
                },
              }),
          )
          .pipe(Effect.mapError(fail('upsert'))),
      { discard: true },
    );

  return {
    driver: 'postgres',
    upsert,
    remove: (ids) =>
      ids.length === 0
        ? Effect.void
        : db.query('search.remove', (d) => d.delete(schema.searchDocuments).where(inArray(schema.searchDocuments.id, [...ids]))).pipe(Effect.asVoid, Effect.mapError(fail('remove'))),
    clear: (siteId, kind?: SearchKind) =>
      db
        .query('search.clear', (d) =>
          d.delete(schema.searchDocuments).where(kind ? and(eq(schema.searchDocuments.siteId, siteId), eq(schema.searchDocuments.kind, kind)) : eq(schema.searchDocuments.siteId, siteId)),
        )
        .pipe(Effect.asVoid, Effect.mapError(fail('clear'))),
    search: (q) =>
      Effect.gen(function* () {
        const nq = normalizeQuery(q.q);
        if (!tokenize(q.q).length) return { total: 0, hits: [] };
        const scope = sql`(select coalesce(organization_id, '') from sites where id = ${q.siteId})`;
        const [rulesRows, curationRows] = yield* Effect.all([
          db.query('search.public.synonyms', (d) => d.execute<{ term: string; synonyms: string[]; mode: string; locale: string | null }>(sql`
            select term, synonyms, mode, locale from search_synonyms where surface = 'public' and coalesce(organization_id, '') = ${scope} limit 500`)),
          db.query('search.public.curation', (d) => d.execute<{ pinned: string[]; hidden: string[] }>(sql`
            select pinned, hidden from search_curations where surface = 'public' and coalesce(organization_id, '') = ${scope} and query = ${nq} limit 1`)),
        ]).pipe(Effect.mapError(fail('search')));
        const rules: SynonymRule[] = rulesRows.rows.filter((r) => !r.locale || r.locale === q.locale).map((r) => ({ term: r.term, synonyms: r.synonyms, mode: r.mode === 'oneway' ? 'oneway' : 'equivalent' }));
        const pinned = (curationRows.rows[0]?.pinned ?? []).slice(0, 10);
        const hidden = curationRows.rows[0]?.hidden ?? [];
        const tsq = buildPrefixTsQuery(q.q, rules);
        const c = cfg(q.locale);
        const arr = (v: readonly string[]) => sql`array[${sql.join(v.map((x) => sql`${x}`), sql`, `)}]::text[]`;
        const match = sql.join([
          ...(tsq ? [sql`tsv @@ to_tsquery(${c}, ${tsq})`, sql`tsv @@ to_tsquery('simple', ${tsq})`] : []),
          sql`norm like ${'%' + escapeLike(nq) + '%'} escape '\\'`,
          ...(nq.length >= 3 ? [sql`word_similarity(${nq}, norm) >= 0.45`] : []),
        ], sql` or `);
        const filters = [sql`site_id = ${q.siteId}`, sql`locale = ${q.locale}`, sql`(${match})`];
        if (q.kinds?.length) filters.push(sql`kind IN (${sql.join(q.kinds.map((k) => sql`${k}`), sql`, `)})`);
        if (q.type) filters.push(sql`type = ${q.type}`);
        if (hidden.length) filters.push(sql`id <> all(${arr(hidden)})`);
        const where = sql.join(filters, sql` AND `);
        const rank = tsq ? sql`greatest(ts_rank_cd(tsv, to_tsquery(${c}, ${tsq})), ts_rank_cd(tsv, to_tsquery('simple', ${tsq})))` : sql`0`;
        const pinFirst = pinned.length ? sql`(case when id = any(${arr(pinned)}) then 1 else 0 end) desc,` : sql``;
        type Row = { id: string; kind: SearchKind; type: string | null; entity_id: string; title: string; excerpt: string | null; body: string; url: string; published_at: Date | string | null; rank: number };
        const [rows, count, facets] = yield* Effect.all(
          [
            db.query('search.query', (d) =>
              d.execute<Row>(sql`
                SELECT id, kind, type, entity_id, title, excerpt, left(body, 4000) AS body, url, published_at,
                  (${rank} * 4 + word_similarity(${nq}, norm) + (case when norm like ${escapeLike(nq) + '%'} escape '\\' then 1 else 0 end)) AS rank
                FROM search_documents WHERE ${where}
                ORDER BY ${pinFirst} rank DESC, published_at DESC NULLS LAST
                LIMIT ${q.limit ?? 20} OFFSET ${q.offset ?? 0}`),
            ),
            db.query('search.count', (d) => d.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM search_documents WHERE ${where}`)),
            db.query('search.facets', (d) => d.execute<{ kind: string; n: number }>(sql`SELECT kind, count(*)::int AS n FROM search_documents WHERE ${where} GROUP BY kind ORDER BY n DESC`)),
          ],
          { concurrency: 3 },
        ).pipe(Effect.mapError(fail('search')));
        const terms = queryTerms(q.q);
        return {
          total: count.rows[0]?.n ?? 0,
          facets: facets.rows.map((f) => ({ kind: f.kind, count: f.n })),
          hits: rows.rows.map((r) => ({
            id: r.id,
            kind: r.kind,
            type: r.type,
            entityId: r.entity_id,
            title: r.title,
            excerpt: r.excerpt,
            highlight: bestSnippet(r, terms),
            url: r.url,
            publishedAt: r.published_at ? new Date(r.published_at).toISOString() : null,
            score: Number(r.rank),
          })),
        };
      }).pipe(Effect.withSpan('search.postgres')),
  };
}

/** Extrait du résumé / corps ; à défaut de terme trouvé, titre surligné (accents et casse ignorés). */
function bestSnippet(r: { title: string; excerpt: string | null; body: string }, terms: readonly string[]): string {
  const text = snippet([r.excerpt, r.body].filter(Boolean).join(' — '), terms, 200);
  return text.includes('<mark>') || !text ? (text || highlight(r.title, terms)) : (highlight(r.title, terms).includes('<mark>') ? `${highlight(r.title, terms)} — ${text}` : text);
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
