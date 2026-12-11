/**
 * POST /api/csp-report — violations CSP remontées par le navigateur (H1), sans service tiers.
 * Accepte `application/csp-report` (report-uri) et `application/reports+json` (report-to).
 * Agrégées par empreinte (directive + origine bloquée + chemin), sans IP, cookie ni query string.
 * Limiteur par IP ; corps borné à 16 Ko ; réponse 204 dans tous les cas acceptés.
 */
import { Effect } from 'effect';
import { apiRoute } from '@/lib/effect/http';
import { rateLimit } from '@/lib/effect/route';
import { extractIp } from '@/lib/audit';
import { parseCspReports, recordCspReports } from '@/core/ops/server/csp';

export const prerender = false;
const MAX_BYTES = 16 * 1024;

export const POST = apiRoute(({ request, clientAddress, locals }) =>
  Effect.gen(function* () {
    const type = (request.headers.get('content-type') ?? '').toLowerCase();
    if (!type.includes('application/csp-report') && !type.includes('application/reports+json') && !type.includes('application/json')) return new Response(null, { status: 415 });
    const length = Number(request.headers.get('content-length') ?? '0');
    if (length > MAX_BYTES) return new Response(null, { status: 413 });
    const rl = yield* rateLimit(`csp-report:${extractIp(request.headers, clientAddress) ?? 'anon'}`, { window: 60, max: 30 });
    if (!rl.allowed) return new Response(null, { status: 429 });
    const text = yield* Effect.tryPromise(() => request.text()).pipe(Effect.orElseSucceed(() => ''));
    if (!text || text.length > MAX_BYTES) return new Response(null, { status: text ? 413 : 400 });
    const reports = parseCspReports(text);
    if (reports.length > 0) yield* recordCspReports(reports, locals.site?.organizationId ?? null);
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }),
);
