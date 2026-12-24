/**
 * Service Annuaire PPF (Portail Public de Facturation) avec cache local 24h par organisation.
 */
import { desc, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { lookupPPFDirectory, type EInvoiceFormat, type PPFDirectoryEntry } from "@/core/einvoice";
import { tenantScope, tenantScopeFilter } from "@/core/tenancy/scope";
import { dbTry } from "@/lib/effect/run";
import { einvoiceDirectoryCache } from "../schema";
import { einvoiceSettingsService } from "./settings.service";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export const einvoiceDirectoryService = {
  lookup: (organizationId: string | null, sirenOrSiret: string, forceRefresh = false) =>
    Effect.gen(function* () {
      const digits = sirenOrSiret.replace(/\D/g, "");
      const siren = digits.slice(0, 9);
      const siret = digits.length === 14 ? digits : null;

      if (!forceRefresh && siren.length === 9) {
        const [cached] = yield* dbTry("einvoicing.dir.cacheGet", () =>
          getDrizzle().select().from(einvoiceDirectoryCache).where(
            tenantScopeFilter(
              einvoiceDirectoryCache.organizationId,
              organizationId,
              eq(einvoiceDirectoryCache.siren, siren),
              siret ? eq(einvoiceDirectoryCache.siret, siret) : sql`${einvoiceDirectoryCache.siret} is null`,
            ),
          ).limit(1),
        );
        if (cached && cached.expiresAt.getTime() > Date.now()) {
          return {
            siren: cached.siren,
            siret: cached.siret,
            entityName: cached.entityName,
            routingCode: cached.routingCode,
            paId: cached.paId,
            paName: cached.paName,
            isPublicEntity: cached.isPublicEntity,
            recommendedProvider: cached.recommendedProvider,
            acceptedFormats: (cached.acceptedFormats ?? ["facturx", "ubl", "cii"]) as EInvoiceFormat[],
            source: "sandbox_directory" as const,
          } satisfies PPFDirectoryEntry;
        }
      }

      const { config } = yield* einvoiceSettingsService.resolveProviderConfig(organizationId);
      const entry = yield* lookupPPFDirectory({
        sirenOrSiret: digits,
        directoryUrl: config.ppfDirectoryUrl,
        apiKey: config.apiKey,
        environment: config.environment,
      });

      const now = new Date();
      const expiresAt = new Date(now.getTime() + CACHE_TTL_MS);

      yield* dbTry("einvoicing.dir.cacheUpsert", async () => {
        const [existing] = await getDrizzle().select({ id: einvoiceDirectoryCache.id }).from(einvoiceDirectoryCache).where(
          tenantScopeFilter(
            einvoiceDirectoryCache.organizationId,
            organizationId,
            eq(einvoiceDirectoryCache.siren, entry.siren),
            entry.siret ? eq(einvoiceDirectoryCache.siret, entry.siret) : sql`${einvoiceDirectoryCache.siret} is null`,
          ),
        ).limit(1);
        const payload = {
          entityName: entry.entityName,
          routingCode: entry.routingCode,
          paId: entry.paId,
          paName: entry.paName,
          isPublicEntity: entry.isPublicEntity,
          recommendedProvider: entry.recommendedProvider,
          acceptedFormats: [...entry.acceptedFormats],
          checkedAt: now,
          expiresAt,
        };
        if (existing) {
          await getDrizzle().update(einvoiceDirectoryCache).set(payload).where(eq(einvoiceDirectoryCache.id, existing.id));
        } else {
          await getDrizzle().insert(einvoiceDirectoryCache).values({ organizationId, siren: entry.siren, siret: entry.siret, ...payload });
        }
      }).pipe(Effect.ignore);

      return entry;
    }),

  listCached: (organizationId: string | null) =>
    dbTry("einvoicing.dir.list", () =>
      getDrizzle()
        .select()
        .from(einvoiceDirectoryCache)
        .where(tenantScope(einvoiceDirectoryCache.organizationId, organizationId))
        .orderBy(desc(einvoiceDirectoryCache.checkedAt))
        .limit(50),
    ),
};
