/** Synonymes et « meilleurs résultats » par organisation et surface (S9/S10), audités. */
import { and, eq, isNull } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { getDrizzle } from "@database/drizzle";
import { logAuditEventEffect } from "@/lib/audit";
import { NotFoundError, ValidationError } from "@/lib/effect/errors";
import { dbTry } from "@/lib/effect/run";
import { normalizeQuery } from "../match";
import { searchCurations, searchSynonyms } from "../schema";

const Surface = Schema.Literals(["admin", "public"]);
const Term = Schema.String.pipe(Schema.check(Schema.isMinLength(1), Schema.isMaxLength(80)));
export const SynonymInput = Schema.Struct({
  surface: Surface,
  locale: Schema.optional(Schema.NullOr(Schema.Literals(["fr", "en", "es", "ar"]))),
  term: Term,
  synonyms: Schema.Array(Term).pipe(Schema.check(Schema.isMinLength(1), Schema.isMaxLength(20))),
  mode: Schema.Literals(["equivalent", "oneway"]),
});
export const CurationInput = Schema.Struct({
  surface: Surface,
  query: Term,
  pinned: Schema.Array(Schema.String.pipe(Schema.check(Schema.isMaxLength(240)))).pipe(Schema.check(Schema.isMaxLength(10))),
  hidden: Schema.Array(Schema.String.pipe(Schema.check(Schema.isMaxLength(240)))).pipe(Schema.check(Schema.isMaxLength(50))),
});

const invalid = (e: { readonly message?: string }) => new ValidationError({ issues: [{ path: "search", message: String(e.message ?? "invalid").slice(0, 300) }] });

const orgSyn = (organizationId: string | null) => (organizationId === null ? isNull(searchSynonyms.organizationId) : eq(searchSynonyms.organizationId, organizationId));
const orgCur = (organizationId: string | null) => (organizationId === null ? isNull(searchCurations.organizationId) : eq(searchCurations.organizationId, organizationId));

export const synonymsService = {
  list: (organizationId: string | null) => dbTry("search.synonyms.list", () => getDrizzle().select().from(searchSynonyms).where(orgSyn(organizationId)).orderBy(searchSynonyms.term).limit(500)),
  save: (organizationId: string | null, actorId: string, raw: unknown) =>
    Effect.gen(function* () {
      const input = yield* Schema.decodeUnknownEffect(SynonymInput)(raw).pipe(Effect.mapError(invalid));
      const synonyms = [...new Set(input.synonyms.map((s) => s.trim()).filter(Boolean))];
      const [row] = yield* dbTry("search.synonyms.insert", () => getDrizzle().insert(searchSynonyms).values({ organizationId, surface: input.surface, locale: input.locale ?? null, term: input.term.trim(), synonyms, mode: input.mode, createdBy: actorId }).returning());
      yield* logAuditEventEffect({ userId: actorId, action: "search.synonym.create", module: "search", organizationId, resource: "search_synonyms", resourceId: row?.id, outcome: "success", metadata: { term: input.term, count: synonyms.length } });
      return row!;
    }),
  remove: (organizationId: string | null, actorId: string, id: string) =>
    Effect.gen(function* () {
      const rows = yield* dbTry("search.synonyms.delete", () => getDrizzle().delete(searchSynonyms).where(and(eq(searchSynonyms.id, id), orgSyn(organizationId))).returning({ id: searchSynonyms.id }));
      if (!rows.length) return yield* Effect.fail(new NotFoundError({ entity: "search_synonym", id }));
      yield* logAuditEventEffect({ userId: actorId, action: "search.synonym.delete", module: "search", organizationId, resource: "search_synonyms", resourceId: id, outcome: "success" });
    }),
};

export const curationsService = {
  list: (organizationId: string | null) => dbTry("search.curations.list", () => getDrizzle().select().from(searchCurations).where(orgCur(organizationId)).orderBy(searchCurations.query).limit(500)),
  save: (organizationId: string | null, actorId: string, raw: unknown) =>
    Effect.gen(function* () {
      const input = yield* Schema.decodeUnknownEffect(CurationInput)(raw).pipe(Effect.mapError(invalid));
      const query = normalizeQuery(input.query);
      const values = { organizationId, surface: input.surface, query, pinned: [...input.pinned], hidden: [...input.hidden], createdBy: actorId };
      const db = getDrizzle();
      const [existing] = yield* dbTry("search.curations.find", () => db.select({ id: searchCurations.id }).from(searchCurations).where(and(orgCur(organizationId), eq(searchCurations.surface, input.surface), eq(searchCurations.query, query))).limit(1));
      const [row] = existing
        ? yield* dbTry("search.curations.update", () => db.update(searchCurations).set({ pinned: values.pinned, hidden: values.hidden }).where(eq(searchCurations.id, existing.id)).returning())
        : yield* dbTry("search.curations.insert", () => db.insert(searchCurations).values(values).returning());
      yield* logAuditEventEffect({ userId: actorId, action: "search.curation.save", module: "search", organizationId, resource: "search_curations", resourceId: row?.id, outcome: "success", metadata: { query, pinned: values.pinned.length, hidden: values.hidden.length } });
      return row!;
    }),
  remove: (organizationId: string | null, actorId: string, id: string) =>
    Effect.gen(function* () {
      const rows = yield* dbTry("search.curations.delete", () => getDrizzle().delete(searchCurations).where(and(eq(searchCurations.id, id), orgCur(organizationId))).returning({ id: searchCurations.id }));
      if (!rows.length) return yield* Effect.fail(new NotFoundError({ entity: "search_curation", id }));
      yield* logAuditEventEffect({ userId: actorId, action: "search.curation.delete", module: "search", organizationId, resource: "search_curations", resourceId: id, outcome: "success" });
    }),
};
