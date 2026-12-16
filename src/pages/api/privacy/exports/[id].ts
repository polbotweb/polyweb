/** GET /api/privacy/exports/:id?token=… — téléchargement d'un export RGPD asynchrone (jeton + session). */
import { Effect } from 'effect';
import { apiRoute } from '@/lib/effect/http';
import { downloadPersonalDataExport } from '@/core/ops/server/privacy';

export const prerender = false;

export const GET = apiRoute(({ params, url, locals }) =>
  downloadPersonalDataExport(String(params.id ?? ''), url.searchParams.get('token') ?? '', locals.user?.id).pipe(
    Effect.map((bytes) => new Response(new Uint8Array(bytes), { status: 200, headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="polyweb-data-export.json"', 'Cache-Control': 'private, no-store' } })),
  ),
);
