/** Lecture / écriture des réglages de recherche (S14), auditées. */
import { eq, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { logAuditEventEffect } from "@/lib/audit";
import { dbTry } from "@/lib/effect/run";
import { searchSettings } from "../schema";
import { resolveSearchSettings, type SearchSettings } from "../settings";

const where = (organizationId: string | null) => (organizationId === null ? isNull(searchSettings.organizationId) : eq(searchSettings.organizationId, organizationId));

export const searchSettingsService = {
  get: (organizationId: string | null): Effect.Effect<SearchSettings> =>
    dbTry("search.settings.get", () => getDrizzle().select({ config: searchSettings.config }).from(searchSettings).where(where(organizationId)).limit(1)).pipe(
      Effect.map(([row]) => resolveSearchSettings(row?.config ?? {})),
      Effect.orElseSucceed(() => resolveSearchSettings({})),
    ),
  save: (organizationId: string | null, raw: unknown, actorId: string) =>
    Effect.gen(function* () {
      const resolved = resolveSearchSettings(raw);
      const db = getDrizzle();
      const [existing] = yield* dbTry("search.settings.find", () => db.select({ id: searchSettings.id }).from(searchSettings).where(where(organizationId)).limit(1));
      const config = resolved as unknown as Record<string, unknown>;
      if (existing) yield* dbTry("search.settings.update", () => db.update(searchSettings).set({ config, updatedBy: actorId }).where(eq(searchSettings.id, existing.id)));
      else yield* dbTry("search.settings.insert", () => db.insert(searchSettings).values({ organizationId, config, updatedBy: actorId }));
      yield* logAuditEventEffect({ userId: actorId, action: "search.settings.update", module: "search", organizationId, resource: "search_settings", outcome: "success", metadata: { disabledEntities: resolved.disabledEntities.length, analytics: resolved.analytics.enabled } });
      return resolved;
    }),
};
