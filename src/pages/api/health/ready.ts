/**
 * GET /api/health/ready — readiness (H7) : 200 si l'instance peut servir, 503 sinon (base injoignable,
 * migration en attente, extension manquante, stockage non inscriptible, maintenance, SMTP exigé
 * mais absent). SMTP absent sans exigence = 200 « degraded ». Protégée par HEALTH_TOKEN.
 */
import { Effect } from 'effect';
import { apiRoute } from '@/lib/effect/http';
import { legacyJson } from '@/lib/effect/route';
import { isHealthAuthorized, NO_STORE, readiness, releaseVersion, uptimeSeconds } from '@/lib/observability/health';

export const prerender = false;

export const GET = apiRoute(({ request }) =>
  isHealthAuthorized(request)
    ? readiness.pipe(
        Effect.map((r) => legacyJson(r.body, r.ready ? 200 : 503, NO_STORE)),
        Effect.catchCause((cause) =>
          Effect.logError('[health] Readiness check failed', cause).pipe(
            Effect.as(legacyJson({ status: 'error', version: releaseVersion(), uptime: uptimeSeconds(), timestamp: new Date().toISOString(), db: { ok: false } }, 503, NO_STORE)),
          ),
        ),
      )
    : Effect.succeed(legacyJson({ error: 'Unauthorized' }, 401, NO_STORE)),
);

