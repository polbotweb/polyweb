/**
 * GET /api/export-data — droit d'accès RGPD (H18). Sous le seuil réglé (5 000 lignes par défaut) :
 * fichier JSON immédiat ; au-delà : 202 + préparation asynchrone (lien signé notifié, expiration).
 * Contenu piloté par le registre des données personnelles (toutes les tables liées au compte).
 */
import { Effect } from 'effect';
import { apiRoute } from '@/lib/effect/http';
import { rateLimit, retryAfterSeconds } from '@/lib/effect/route';
import { extractIp } from '@/lib/audit';
import { requestPersonalDataExport } from '@/core/ops/server/privacy';

export const prerender = false;

export const GET = apiRoute(({ request, clientAddress, locals }) => Effect.gen(function* () {
  const user = locals.user;
  if (!user) return Response.json({ error: 'Non authentifié' }, { status: 401 });
  const rl = yield* rateLimit(`export:${user.id}`, { window: 60, max: 5 });
  if (!rl.allowed) return Response.json({ error: 'Trop de requêtes' }, { status: 429, headers: { 'Retry-After': retryAfterSeconds(rl) } });
  const decision = yield* requestPersonalDataExport({ id: user.id, email: user.email }, { ip: extractIp(request.headers, clientAddress), userAgent: request.headers.get('user-agent') });
  if (decision.mode === 'async') {
    return Response.json({ status: 'queued', requestId: decision.requestId, existing: decision.existing }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
  }
  return new Response(JSON.stringify(decision.document), {
    status: 200,
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="polyweb-data-export.json"' },
  });
}));
