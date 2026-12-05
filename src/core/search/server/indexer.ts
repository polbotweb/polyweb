/**
 * Indexeur de la projection admin `search_entries` (décision D3).
 *
 * - **Rattrapage** (`catchUp`) : par entité, lecture keyset sur `(updated_at, id)` depuis le point de
 *   contrôle (`search_index_state`), projection en SQL pur `INSERT … SELECT … ON CONFLICT` (aucune
 *   ligne ne transite par Node). Lancé chaque minute par le cron et au démarrage d'une réindexation.
 * - **Temps réel** : abonnement au bus d'événements (alimenté par l'outbox transactionnelle) → la
 *   ligne citée est réindexée ou retirée immédiatement.
 * - **Balayage** (`sweep`) : retire les entrées dont la source a disparu ou n'est plus éligible.
 * - **Réindexation** (`requestReindex`) : remet le point de contrôle à zéro (complète, idempotente).
 */
import { eq, inArray, sql, type SQL } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { onEvent } from "@/core/events";
import { logAuditEventEffect } from "@/lib/audit";
import { dbTry } from "@/lib/effect/run";
import { searchEntries, searchIndexState } from "../schema";
import { getSearchable, listSearchables, type SearchableDefinition } from "../searchable";

const BATCH = 500;

const projection = (d: SearchableDefinition, filter: SQL) => {
  const s = d.select;
  const updated = d.updatedColumn ? sql`${d.updatedColumn}` : sql`null::timestamptz`;
  const where = d.where ? sql`(${d.where}) and ${filter}` : filter;
  const order = d.updatedColumn ? sql`${d.updatedColumn}, ${d.idColumn}::text` : sql`${d.idColumn}::text`;
  return sql`
    with batch as (
      select ${d.idColumn}::text as entity_id, ${s.organization} as organization_id, coalesce(${s.title}, '') as title, ${s.subtitle} as subtitle,
        coalesce(${s.body}, '') as body, ${s.keys} as raw_keys, ${s.tags} as tags, ${s.status} as status, ${s.path} as url, ${s.locale} as locale, ${updated} as updated_at
      from ${d.table} where ${where} order by ${order} limit ${BATCH}
    ), ins as (
      insert into search_entries (id, organization_id, module, entity, entity_id, locale, title, subtitle, body, url, status, keys, facets, permission, visibility, sensitive, norm, tsv, source_updated_at, indexed_at)
      select ${d.entity}::text || ':' || entity_id, organization_id, ${d.module}::text, ${d.entity}::text, entity_id, left(locale, 8), left(title, 500), left(subtitle, 500), left(body, 20000), url, left(status, 40),
        array(select search_norm(k) from unnest(raw_keys) k where k is not null and k <> ''),
        jsonb_build_object('module', ${d.module}::text), ${d.permission.key}::text, 'org', ${d.sensitive}::boolean,
        search_norm(title || ' ' || coalesce(subtitle, '') || ' ' || array_to_string(raw_keys, ' ')),
        search_tsv(search_regconfig(locale), title, coalesce(subtitle, '') || ' ' || array_to_string(raw_keys, ' '), left(body, 20000), coalesce(tags, '')),
        updated_at, now()
      from batch
      on conflict (id) do update set organization_id = excluded.organization_id, locale = excluded.locale, title = excluded.title, subtitle = excluded.subtitle,
        body = excluded.body, url = excluded.url, status = excluded.status, keys = excluded.keys, facets = excluded.facets, permission = excluded.permission,
        sensitive = excluded.sensitive, norm = excluded.norm, tsv = excluded.tsv, source_updated_at = excluded.source_updated_at, indexed_at = now()
      returning 1
    )
    select (select count(*)::int from ins) as n,
      (select updated_at from batch order by updated_at desc nulls last, entity_id desc limit 1) as last_at,
      (select entity_id from batch order by updated_at desc nulls last, entity_id desc limit 1) as last_id,
      (select count(*)::int from batch) as read`;
};

type BatchRow = { n: number; last_at: Date | string | null; last_id: string | null; read: number };

/** Indexe le lot suivant d'une entité ; renvoie le nombre de lignes projetées (0 = à jour). */
export const indexNextBatch = (d: SearchableDefinition) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [state] = yield* dbTry("search.index.state", () => db.select().from(searchIndexState).where(eq(searchIndexState.entity, d.entity)).limit(1));
    const cpAt = state?.checkpointAt ?? null;
    const cpId = state?.checkpointId ?? null;
    const filter = !cpId
      ? sql`true`
      : d.updatedColumn && cpAt
        ? sql`(${d.updatedColumn}, ${d.idColumn}::text) > (${cpAt.toISOString()}::timestamptz, ${cpId})`
        : sql`${d.idColumn}::text > ${cpId}`;
    const result = yield* dbTry("search.index.batch", () => db.execute<BatchRow>(projection(d, filter))).pipe(
      Effect.catch((error) => dbTry("search.index.error", () => db.insert(searchIndexState).values({ entity: d.entity, errors: 1, lastError: String(error.message).slice(0, 500), lastRunAt: new Date() })
        .onConflictDoUpdate({ target: searchIndexState.entity, set: { errors: sql`${searchIndexState.errors} + 1`, lastError: String(error.message).slice(0, 500), lastRunAt: new Date() } })).pipe(Effect.andThen(Effect.fail(error)))),
    );
    const row = result.rows[0];
    const read = row?.read ?? 0;
    const values = {
      checkpointAt: read && row?.last_at ? new Date(row.last_at) : cpAt,
      checkpointId: read ? row?.last_id ?? cpId : cpId,
      lastRunAt: new Date(),
    };
    yield* dbTry("search.index.checkpoint", () => db.insert(searchIndexState).values({ entity: d.entity, ...values, indexed: row?.n ?? 0 })
      .onConflictDoUpdate({ target: searchIndexState.entity, set: { ...values, indexed: sql`${searchIndexState.indexed} + ${row?.n ?? 0}`, reindexRequestedAt: read < BATCH ? null : searchIndexState.reindexRequestedAt } }));
    return read;
  });

/** Rattrapage borné de toutes les entités (cron, 1 min). */
export const catchUp = (maxBatchesPerEntity = 4) =>
  Effect.gen(function* () {
    let indexed = 0;
    let failed = 0;
    for (const d of listSearchables()) {
      for (let i = 0; i < maxBatchesPerEntity; i++) {
        const read = yield* indexNextBatch(d).pipe(Effect.catch(() => Effect.sync(() => { failed++; return 0; })));
        indexed += read;
        if (read < BATCH) break;
      }
    }
    return { indexed, failed };
  });

/** Réindexe (ou retire) une ligne précise — abonné temps réel et actions admin. */
export const indexOne = (entity: string, id: string) =>
  Effect.gen(function* () {
    const d = getSearchable(entity);
    if (!d) return 0;
    const result = yield* dbTry("search.index.one", () => getDrizzle().execute<BatchRow>(projection(d, sql`${d.idColumn}::text = ${id}`)));
    const n = result.rows[0]?.n ?? 0;
    if (!n) yield* dbTry("search.index.remove", () => getDrizzle().delete(searchEntries).where(eq(searchEntries.id, `${entity}:${id}`)));
    return n;
  });

/** Retire les entrées orphelines ou devenues inéligibles (cron horaire). */
export const sweep = () =>
  Effect.gen(function* () {
    let removed = 0;
    const known = listSearchables();
    for (const d of known) {
      const eligible = d.where ? sql`(${d.where}) and ${d.idColumn}::text = search_entries.entity_id` : sql`${d.idColumn}::text = search_entries.entity_id`;
      const result = yield* dbTry("search.sweep", () => getDrizzle().execute(sql`delete from search_entries where entity = ${d.entity} and not exists (select 1 from ${d.table} where ${eligible})`));
      removed += Number((result as { rowCount?: number }).rowCount ?? 0);
    }
    const entities = known.map((d) => d.entity);
    const stale = yield* dbTry("search.sweep.unknown", () => getDrizzle().execute(entities.length ? sql`delete from search_entries where entity <> all(${sql`array[${sql.join(entities.map((e) => sql`${e}`), sql`, `)}]::text[]`})` : sql`delete from search_entries`));
    removed += Number((stale as { rowCount?: number }).rowCount ?? 0);
    return { removed };
  });

/** Réindexation complète d'une ou de toutes les entités (permission `search:reindex`, auditée). */
export const requestReindex = (entities: readonly string[] | "all", actor: { readonly id: string; readonly organizationId: string | null }) =>
  Effect.gen(function* () {
    const targets = entities === "all" ? listSearchables().map((d) => d.entity) : entities.filter((e) => getSearchable(e));
    if (!targets.length) return { entities: 0 };
    const db = getDrizzle();
    yield* dbTry("search.reindex.reset", () => db.insert(searchIndexState).values(targets.map((entity) => ({ entity, reindexRequestedAt: new Date() })))
      .onConflictDoUpdate({ target: searchIndexState.entity, set: { checkpointAt: null, checkpointId: null, indexed: 0, errors: 0, lastError: null, reindexRequestedAt: new Date() } }));
    yield* logAuditEventEffect({ userId: actor.id, action: "search.index.reindex", module: "search", organizationId: actor.organizationId, resource: "search_entries", outcome: "success", metadata: { entities: targets } });
    return { entities: targets.length };
  });

/** État de l'index par entité (page Réglages > Recherche). */
export const indexStatus = () =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const states = yield* dbTry("search.index.status", () => db.select().from(searchIndexState));
    const counts = yield* dbTry("search.index.counts", () => db.select({ entity: searchEntries.entity, n: sql<number>`count(*)::int` }).from(searchEntries).groupBy(searchEntries.entity));
    const byEntity = new Map(states.map((s) => [s.entity, s]));
    const countOf = new Map(counts.map((c) => [c.entity, c.n]));
    return listSearchables().map((d) => ({ entity: d.entity, module: d.module, label: d.label, entries: countOf.get(d.entity) ?? 0, state: byEntity.get(d.entity) ?? null }));
  });

/** Supprime les entrées d'entités données (désactivation par réglage). */
export const dropEntities = (entities: readonly string[]) =>
  entities.length ? dbTry("search.index.drop", () => getDrizzle().delete(searchEntries).where(inArray(searchEntries.entity, [...entities]))).pipe(Effect.asVoid) : Effect.void;

let subscribed = false;
/** Abonne l'indexeur au bus (idempotent) : chaque événement déclaré réindexe la ligne citée. */
export const installSearchSubscriber = () => {
  if (subscribed) return;
  subscribed = true;
  const byEvent = new Map<string, SearchableDefinition[]>();
  for (const d of listSearchables()) for (const name of d.events) byEvent.set(name, [...(byEvent.get(name) ?? []), d]);
  for (const [name, defs] of byEvent) {
    onEvent(name, async (event) => {
      for (const d of defs) {
        const id = (event.payload as Record<string, unknown>)[d.eventIdField];
        if (typeof id === "string" && id) await Effect.runPromise(indexOne(d.entity, id).pipe(Effect.orElseSucceed(() => 0)));
      }
    });
  }
};
export const resetSearchSubscriberForTests = () => { subscribed = false; };
