/** POST /api/consent — preuve serveur du choix de cookies (H18). Limiteur par IP ; 204. */
import { Effect } from 'effect';
import { apiRoute } from '@/lib/effect/http';
import { rateLimit } from '@/lib/effect/route';
import { extractIp } from '@/lib/audit';
import { parseConsentBody, recordConsent } from '@/core/privacy/consent';

export const prerender = false;

export const POST = apiRoute(({ request, clientAddress, locals }) =>
  Effect.gen(function* () {
    const rl = yield* rateLimit(`consent:${extractIp(request.headers, clientAddress) ?? 'anon'}`, { window: 60, max: 20 });
    if (!rl.allowed) return new Response(null, { status: 429 });
    if (Number(request.headers.get('content-length') ?? '0') > 2048) return new Response(null, { status: 413 });
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => null));
    const input = parseConsentBody(body, locals.user?.id ?? null);
    if (!input) return Response.json({ error: 'invalid consent' }, { status: 400 });
    yield* recordConsent(input);
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }),
);
