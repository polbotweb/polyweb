/**
 * GET/POST /api/admin/search/settings — réglages (S14), synonymes (S9), meilleurs résultats (S10),
 * réindexation (S11). Corps JSON `{ action, organization?, … }`. Permissions : `search:settings`
 * (réglages, synonymes, curations), `search:reindex` (réindexation). Tout est audité.
 */
import { Effect } from "effect";
import { apiRoute } from "@/lib/effect/http";
import { ValidationError } from "@/lib/effect/errors";
import { requirePermission } from "@/core/exports/server/access";
import { resolveTenant } from "@/core/exports/server/http";
import { searchSettingsService } from "@/core/search/server/settings";
import { curationsService, synonymsService } from "@/core/search/server/curation";
import { indexStatus, requestReindex } from "@/core/search/server/indexer";
import { noStoreJson } from "@/core/search/server/http";
import { ensureSearchRegistered } from "@/modules/search";

export const prerender = false;
ensureSearchRegistered();

export const GET = apiRoute(({ url, locals }) =>
  Effect.gen(function* () {
    const organizationId = yield* resolveTenant(url.searchParams.get("org") || null);
    yield* requirePermission(locals.user, organizationId, { search: ["settings"] });
    const [settings, synonyms, curations] = yield* Effect.all([searchSettingsService.get(organizationId), synonymsService.list(organizationId), curationsService.list(organizationId)]);
    const status = organizationId === null ? yield* indexStatus() : null;
    return noStoreJson({ settings, synonyms, curations, status });
  }),
);

export const POST = apiRoute(({ request, locals }) =>
  Effect.gen(function* () {
    const body = yield* Effect.tryPromise(() => request.json() as Promise<Record<string, unknown>>).pipe(Effect.mapError(() => new ValidationError({ issues: [{ path: "body", message: "JSON attendu" }] })));
    const organizationId = yield* resolveTenant(typeof body.organization === "string" ? body.organization : null);
    const action = String(body.action ?? "");
    if (action === "reindex") {
      const user = yield* requirePermission(locals.user, null, { search: ["reindex"] });
      const entities = Array.isArray(body.entities) ? body.entities.map(String) : "all";
      return noStoreJson(yield* requestReindex(entities, { id: user.id, organizationId: null }));
    }
    const user = yield* requirePermission(locals.user, organizationId, { search: ["settings"] });
    switch (action) {
      case "settings": return noStoreJson({ settings: yield* searchSettingsService.save(organizationId, body.settings, user.id) });
      case "synonym.save": return noStoreJson({ synonym: yield* synonymsService.save(organizationId, user.id, body.synonym) });
      case "synonym.delete": yield* synonymsService.remove(organizationId, user.id, String(body.id ?? "")); return noStoreJson({ ok: true });
      case "curation.save": return noStoreJson({ curation: yield* curationsService.save(organizationId, user.id, body.curation) });
      case "curation.delete": yield* curationsService.remove(organizationId, user.id, String(body.id ?? "")); return noStoreJson({ ok: true });
      default: return yield* new ValidationError({ issues: [{ path: "action", message: `action inconnue : ${action}` }] });
    }
  }),
);
