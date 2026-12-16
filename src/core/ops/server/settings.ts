/**
 * Lecture / écriture des réglages d'exploitation (`ops_settings`) et des drapeaux (H17).
 * Lecture en cache court (30 s, invalidation partagée entre instances) : un drapeau ou un réglage
 * ne coûte pas une requête SQL à chaque hit. Écriture : JSON assaini (`sanitizeOpsConfig`), audit.
 */
import { and, eq, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { cached, invalidateCache } from "@database/cache";
import { logAuditEventEffect } from "@/lib/audit";
import { dbTry } from "@/lib/effect/run";
import { setRateLimitPolicy } from "@/lib/rate-limit";
import { opsSettings } from "../schema";
import { resolveFlag } from "../flags";
import { resolveOrgOpsSettings, resolvePlatformOpsSettings, sanitizeOpsConfig, type OpsSettings } from "../settings";

export const OPS_CACHE_PREFIX = "ops:settings:";
const TTL_MS = 30_000;

const loadRaw = cached(
  (organizationId: string | null) => `${OPS_CACHE_PREFIX}${organizationId ?? ""}`,
  async (organizationId: string | null): Promise<Record<string, unknown>> => {
    const [row] = await getDrizzle()
      .select({ config: opsSettings.config })
      .from(opsSettings)
      .where(organizationId === null ? isNull(opsSettings.organizationId) : eq(opsSettings.organizationId, organizationId))
      .limit(1);
    return row?.config ?? {};
  },
  TTL_MS,
);

/** Configuration brute stockée (pour l'écran d'administration). */
export const rawOpsConfig = (organizationId: string | null): Effect.Effect<Record<string, unknown>> =>
  dbTry("ops.settings.raw", () => loadRaw(organizationId)).pipe(Effect.orElseSucceed(() => ({})));

/** Réglages effectifs (plateforme si `organizationId` nul, sinon plateforme + surcharges de l'organisation). */
export const getOpsSettings = (organizationId: string | null): Effect.Effect<OpsSettings> =>
  Effect.gen(function* () {
    const platform = yield* rawOpsConfig(null);
    if (organizationId === null) return resolvePlatformOpsSettings(platform);
    return resolveOrgOpsSettings(platform, yield* rawOpsConfig(organizationId));
  });

/** Drapeau effectif (`resolveFlag`) pour la plateforme ou une organisation. */
export const isFlagEnabled = (key: string, organizationId: string | null = null): Effect.Effect<boolean> =>
  Effect.gen(function* () {
    const platform = resolvePlatformOpsSettings(yield* rawOpsConfig(null)).flags;
    const org = organizationId ? resolvePlatformOpsSettings(yield* rawOpsConfig(organizationId)).flags : null;
    return resolveFlag(key, platform, org);
  });

/** Adaptateur Promise (frontières non Effect : better-auth, middleware). */
export const isFlagEnabledAsync = (key: string, organizationId: string | null = null) => Effect.runPromise(isFlagEnabled(key, organizationId));

export interface SaveOpsInput {
  readonly organizationId: string | null;
  readonly actorId: string;
  /** Configuration saisie (formulaire ou JSON) ; fusionnée avec l'existant puis assainie. */
  readonly patch: Record<string, unknown>;
}

const deepMerge = (base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    const b = out[k];
    out[k] = v && typeof v === "object" && !Array.isArray(v) && b && typeof b === "object" && !Array.isArray(b) ? deepMerge(b as Record<string, unknown>, v as Record<string, unknown>) : v;
  }
  return out;
};

/** Enregistre les réglages ; date l'activation de l'exigence 2FA (point de départ du délai de grâce). */
export const saveOpsSettings = (input: SaveOpsInput) =>
  Effect.gen(function* () {
    const scope = input.organizationId === null ? "platform" : "organization";
    const before = yield* dbTry("ops.settings.load", () => loadRaw(input.organizationId));
    const merged = deepMerge(before, input.patch);
    const beforeReq = (before.security as { requireTwoFactor?: string } | undefined)?.requireTwoFactor ?? "off";
    const nextReq = (merged.security as { requireTwoFactor?: string } | undefined)?.requireTwoFactor ?? "off";
    if (nextReq !== "off" && (beforeReq === "off" || !(merged.security as Record<string, unknown>).requireTwoFactorSince)) {
      merged.security = { ...(merged.security as Record<string, unknown>), requireTwoFactorSince: new Date().toISOString() };
    }
    if (nextReq === "off" && merged.security) merged.security = { ...(merged.security as Record<string, unknown>), requireTwoFactorSince: undefined };
    const config = sanitizeOpsConfig(merged, scope);
    const db = getDrizzle();
    const where = input.organizationId === null ? isNull(opsSettings.organizationId) : eq(opsSettings.organizationId, input.organizationId);
    const [existing] = yield* dbTry("ops.settings.find", () => db.select({ id: opsSettings.id }).from(opsSettings).where(where).limit(1));
    if (existing) yield* dbTry("ops.settings.update", () => db.update(opsSettings).set({ config, updatedBy: input.actorId }).where(and(eq(opsSettings.id, existing.id))));
    else {
      // Course entre deux enregistrements : l'index unique tranche, le perdant met à jour.
      const inserted = yield* dbTry("ops.settings.insert", () => db.insert(opsSettings).values({ organizationId: input.organizationId, config, updatedBy: input.actorId }).onConflictDoNothing().returning({ id: opsSettings.id }));
      if (inserted.length === 0) yield* dbTry("ops.settings.update", () => db.update(opsSettings).set({ config, updatedBy: input.actorId }).where(where));
    }
    invalidateCache(OPS_CACHE_PREFIX);
    const changed = Object.keys(input.patch);
    yield* logAuditEventEffect({ userId: input.actorId, action: "ops.settings.update", module: "ops", organizationId: input.organizationId, resource: "ops_settings", resourceId: input.organizationId ?? "platform", metadata: { sections: changed, flags: config.flags ?? {} } });
    return config;
  });

// Plafonds de débit réglables (H2) : la politique lit les réglages en cache (aucun SQL par requête).
setRateLimitPolicy(async (scope, organizationId) => {
  const settings = await Effect.runPromise(getOpsSettings(organizationId));
  return settings.rateLimits[scope] ?? null;
});
