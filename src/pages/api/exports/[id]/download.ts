/**
 * GET /api/exports/:id/download?token=… — téléchargement d'un export asynchrone (E8) : jeton HMAC
 * signé (job + utilisateur + expiration) ET session du même utilisateur ET re-contrôle de la
 * permission ; nombre de téléchargements limité, `nosniff`, `no-store`, nom de fichier assaini.
 */
import { Effect } from "effect";
import { apiRoute } from "@/lib/effect/http";
import { RateLimitedError } from "@/lib/effect/errors";
import { checkRateLimitEffect } from "@/lib/rate-limit";
import { downloadExport } from "@/core/exports/server/jobs";
import { downloadHeaders } from "@/core/exports/server/http";

import { ensureExportsRegistered } from "@/modules/exports";

export const prerender = false;
ensureExportsRegistered();

export const GET = apiRoute(({ params, url, locals }) =>
  Effect.gen(function* () {
    const rl = yield* checkRateLimitEffect(`exports:download:${locals.user?.id ?? "anon"}`, { window: 60, max: 30 });
    if (!rl.allowed) return yield* new RateLimitedError({ retryAfterSeconds: 60 });
    const result = yield* downloadExport(String(params.id ?? ""), url.searchParams.get("token") ?? "", locals.user);
    return new Response(result.bytes as unknown as BodyInit, { status: 200, headers: downloadHeaders(result.fileName, result.contentType) });
  }),
);
