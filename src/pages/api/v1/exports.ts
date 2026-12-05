/**
 * GET  /api/v1/exports                 — catalogue des exports autorisés (portée exports:read)
 * GET  /api/v1/exports?job=<id>        — statut d'un job API (exports:read) ; `&download=1` : fichier
 * GET  /api/v1/exports?jobs=1          — 50 derniers jobs API du créateur du jeton (exports:read)
 * POST /api/v1/exports                 — crée un job asynchrone (exports:run) :
 *      { "exportId": "sales.invoices", "format": "csv|xlsx|ods|json|ndjson|zip", "filters": {…}, "columns": [...], "locale": "fr" }
 *
 * Désactivée par défaut par organisation (réglage `api.enabled`) ; jeton requis (pas d'anonyme).
 * Voir `core/exports/server/api.ts` (organisation du site, créateur du jeton re-contrôlé).
 */
import { Effect } from 'effect';
import { apiRoute, json } from '@/lib/effect/http';
import { UnauthorizedError } from '@/lib/effect/errors';
import { apiCatalog, apiJobs, resolveApiActor } from '@/core/exports/server/api';
import { parseExportBody, downloadHeaders } from '@/core/exports/server/http';
import { downloadApiExport, prepareExport, type RequestedFormat } from '@/core/exports/server/jobs';
import { EXPORT_LOCALES, type ExportFormat, type ExportLocale } from '@/core/exports/types';
import { apiRequest, corsHeaders, preflight, withCors } from '@/modules/api/domain/v1';
import { requireScope } from '@/modules/api/domain/tokens';
import { ensureExportsRegistered } from '@/modules/exports';

export const prerender = false;
export const OPTIONS = preflight;
ensureExportsRegistered();

const NO_STORE = { 'cache-control': 'private, no-store' };
const asLocale = (value: string | null | undefined, fallback: string): ExportLocale => {
  const v = value ?? fallback;
  return (EXPORT_LOCALES as readonly string[]).includes(v) ? (v as ExportLocale) : 'fr';
};

const actorOf = (ctx: Parameters<typeof apiRequest>[0], scope: 'exports:read' | 'exports:run') =>
  Effect.gen(function* () {
    const { principal, site, limit } = yield* apiRequest(ctx);
    if (principal.kind !== 'token') return yield* new UnauthorizedError({ reason: 'API token required' });
    yield* requireScope(principal, scope);
    const actor = yield* resolveApiActor((site as { organizationId?: string | null }).organizationId, principal.createdBy);
    return { actor, site, limit };
  });

export const GET = apiRoute((ctx) =>
  Effect.gen(function* () {
    const { actor, site, limit } = yield* actorOf(ctx, 'exports:read');
    const p = ctx.url.searchParams;
    const jobId = p.get('job');
    if (jobId && p.get('download') === '1') {
      const file = yield* downloadApiExport(jobId, actor.organizationId, actor.user);
      return withCors(new Response(file.bytes as unknown as BodyInit, { status: 200, headers: downloadHeaders(file.fileName, file.contentType) }), limit);
    }
    if (jobId || p.get('jobs') === '1') return withCors(json(yield* apiJobs(actor, jobId), { headers: NO_STORE }), limit);
    const locale = asLocale(p.get('locale'), site.defaultLocale);
    return withCors(json({ locale, exports: yield* apiCatalog(actor, locale) }, { headers: NO_STORE }), limit);
  }),
);

export const POST = apiRoute((ctx) =>
  Effect.gen(function* () {
    const { actor, site, limit } = yield* actorOf(ctx, 'exports:run');
    const body = yield* parseExportBody(ctx.request);
    const prepared = yield* prepareExport({
      organizationId: actor.organizationId, user: actor.user, locale: asLocale(body.locale, site.defaultLocale), exportIds: body.exportIds,
      format: body.format as RequestedFormat, filters: body.filters, templateId: body.templateId, columns: body.columns, mode: 'api',
      ...(body.packFormat ? { packFormat: body.packFormat as ExportFormat } : {}),
    });
    const job = prepared.job;
    return withCors(json({ ok: true, jobId: job.id, status: job.status, deduplicated: prepared.kind === 'async' ? prepared.deduplicated : false, statusUrl: `/api/v1/exports?job=${encodeURIComponent(job.id)}` }, { status: 202, headers: { ...corsHeaders(), ...NO_STORE } }), limit);
  }),
);
