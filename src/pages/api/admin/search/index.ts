/**
 * GET /api/admin/search — recherche globale admin (palette Cmd/Ctrl-K et page /admin/search).
 * Session obligatoire + `search:read` dans le tenant (`org` = slug vérifié), puis filtrage par
 * permission de chaque entité. Limite : 120 requêtes / minute / utilisateur. `track=1` journalise
 * la requête (analytique sans donnée personnelle, DNT respecté) et renvoie `queryId` pour les clics.
 */
import { Effect } from "effect";
import { apiRoute } from "@/lib/effect/http";
import { RateLimitedError } from "@/lib/effect/errors";
import { checkRateLimitEffect } from "@/lib/rate-limit";
import { requirePermission } from "@/core/exports/server/access";
import { resolveTenant } from "@/core/exports/server/http";
import { adminSearch } from "@/core/search/server/query";
import { recordSearch } from "@/core/search/server/analytics";
import { basePathOf, noStoreJson, searchParamsInput } from "@/core/search/server/http";
import { ensureSearchRegistered } from "@/modules/search";

export const prerender = false;
ensureSearchRegistered();

export const GET = apiRoute(({ url, locals, request }) =>
  Effect.gen(function* () {
    const orgSlug = url.searchParams.get("org") || null;
    const organizationId = yield* resolveTenant(orgSlug);
    const user = yield* requirePermission(locals.user, organizationId, { search: ["read"] });
    const rl = yield* checkRateLimitEffect(`search:admin:${user.id}`, { window: 60, max: 120 });
    if (!rl.allowed) return yield* new RateLimitedError({ retryAfterSeconds: 60 });
    const input = searchParamsInput(url.searchParams);
    const result = yield* adminSearch({ ...input, user, organizationId, basePath: basePathOf(input.locale, orgSlug) });
    const queryId = url.searchParams.get("track") === "1" && result.q
      ? yield* recordSearch({ organizationId, surface: "admin", query: result.q, locale: input.locale, results: result.total, headers: request.headers })
      : null;
    return noStoreJson({ ...result, queryId });
  }),
);
