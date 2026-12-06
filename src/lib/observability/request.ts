/**
 * Observation des requêtes (brique l, H6), appelée par le middleware :
 * - identifiant de corrélation `X-Request-Id` (en-tête entrant validé, sinon UUID) : annoté sur la
 *   span, les logs Effect et le reporter d'erreurs, renvoyé au client ;
 * - `traceparent` W3C entrant validé (propagé aux webhooks sortants) ;
 * - span serveur par requête (si OTLP actif) et remontée des exceptions de rendu (si Sentry actif) ;
 * - journal d'accès JSON en production (niveau, message, requestId, route, statut, durée) — jamais
 *   la query string, les cookies, le corps, une adresse e-mail ou un jeton.
 */
import { randomUUID } from 'node:crypto';
import type { APIContext, MiddlewareNext } from 'astro';
import { Effect } from 'effect';
import { appRuntime } from '@/lib/effect/runtime';
import { captureError, errorReporterFromEnv } from './errors';
import { telemetryEnabled } from './telemetry';
import { isProductionEnv } from '@/lib/effect/boot';
import { recordLatency } from './latency';

const active = telemetryEnabled() || errorReporterFromEnv(process.env).enabled;
const jsonLogs = process.env.LOG_FORMAT === 'json' || (process.env.LOG_FORMAT !== 'text' && isProductionEnv(process.env));

const REQUEST_ID = /^[A-Za-z0-9._:-]{8,64}$/;
const TRACEPARENT = /^00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/;

/** Identifiant entrant accepté s'il est court et sans caractère dangereux, sinon UUID neuf. */
export function resolveRequestId(headers: Headers): string {
  const incoming = headers.get('x-request-id')?.trim();
  return incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
}

export function resolveTraceparent(headers: Headers): string | null {
  const value = headers.get('traceparent')?.trim().toLowerCase();
  return value && TRACEPARENT.test(value) && !/^00-0{32}-/.test(value) && !/-0{16}-/.test(value) ? value : null;
}

/** Ligne de journal d'accès (JSON) : champs bornés, aucune donnée personnelle. */
export function accessLogLine(input: { requestId: string; method: string; route: string; path: string; status: number; durationMs: number }): string {
  return JSON.stringify({
    level: input.status >= 500 ? 'error' : input.status >= 400 ? 'warn' : 'info',
    msg: 'request',
    time: new Date().toISOString(),
    requestId: input.requestId,
    method: input.method,
    route: input.route,
    // Chemin sans query string ; segments longs (jetons dans l'URL) masqués.
    path: input.path.split('/').map((s) => (s.length > 40 ? ':redacted' : s)).join('/').slice(0, 200),
    status: input.status,
    durationMs: Math.round(input.durationMs),
  });
}

export async function observeRequest(context: APIContext, next: MiddlewareNext): Promise<Response> {
  const started = performance.now();
  const requestId = context.locals.requestId;
  const route = context.routePattern || context.url.pathname;
  let response: Response;
  if (!active || context.isPrerendered) {
    response = await next();
  } else {
    const program = Effect.tryPromise({ try: () => next(), catch: (e) => e }).pipe(
      Effect.tap((res) => Effect.annotateCurrentSpan('http.status_code', res.status)),
      Effect.tapError((e) =>
        captureError(e, { request: { method: context.request.method, url: `${context.url.origin}${context.url.pathname}` }, tags: { route, boundary: 'render', requestId }, userId: context.locals.user?.id }),
      ),
      Effect.annotateLogs({ requestId }),
      Effect.withSpan(`${context.request.method} ${route}`, {
        kind: 'server',
        attributes: { 'http.request.method': context.request.method, 'http.route': route, 'url.path': context.url.pathname, 'polyweb.request_id': requestId, ...(context.locals.traceparent ? { 'w3c.traceparent': context.locals.traceparent } : {}) },
      }),
    );
    response = await appRuntime.runPromise(program);
  }
  if (!context.isPrerendered) {
    const path = context.url.pathname;
    recordLatency(path.startsWith('/api/health') ? 'ready' : path.startsWith('/api/') ? 'api' : /^\/[a-z]{2}\/(admin|organizations)(\/|$)/.test(path) ? 'admin' : 'public', performance.now() - started);
  }
  if (jsonLogs && !context.isPrerendered) {
    console.log(accessLogLine({ requestId, method: context.request.method, route, path: context.url.pathname, status: response.status, durationMs: performance.now() - started }));
  }
  return response;
}
