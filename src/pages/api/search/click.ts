/**
 * POST /api/search/click — clic sur un résultat (analytique S13) : identifiant de requête opaque,
 * identifiant du résultat et position. Aucune donnée personnelle. Limité à 60 / minute / IP.
 */
import { Effect } from "effect";
import { apiRoute } from "@/lib/effect/http";
import { RateLimitedError } from "@/lib/effect/errors";
import { checkRateLimitEffect } from "@/lib/rate-limit";
import { recordClick } from "@/core/search/server/analytics";
import { noStoreJson } from "@/core/search/server/http";

export const prerender = false;
export const POST = apiRoute(({ request, clientAddress }) =>
  Effect.gen(function* () {
    const rl = yield* checkRateLimitEffect(`search:click:${clientAddress}`, { window: 60, max: 60 });
    if (!rl.allowed) return yield* new RateLimitedError({ retryAfterSeconds: 60 });
    const body = yield* Effect.tryPromise(() => request.json() as Promise<Record<string, unknown>>).pipe(Effect.orElseSucceed(() => ({} as Record<string, unknown>)));
    const queryId = typeof body.queryId === "string" && /^[0-9a-f-]{36}$/.test(body.queryId) ? body.queryId : null;
    const resultId = typeof body.resultId === "string" ? body.resultId.slice(0, 240) : null;
    if (queryId && resultId) yield* recordClick(queryId, resultId, Number(body.position) || 0);
    return noStoreJson({ ok: true });
  }),
);
