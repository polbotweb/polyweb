/**
 * En-têtes de sécurité et de cache posés par le middleware (H1, H14). Pur et testable.
 *
 * - HSTS 2 ans + preload, jamais sur une origine de bouclage (WebKit forcerait https en local) ;
 * - Permissions-Policy fermée (caméra, micro, géolocalisation, paiement, USB, FLoC) ;
 * - COOP / CORP / COEP ; `/api/v1/*` lisible cross-origin (lecture sans cookies) ;
 * - remontée des violations CSP vers `/api/csp-report` (interne, aucun service tiers) quand activée :
 *   ajout de `report-uri` / `report-to` à l'en-tête CSP d'Astro s'il existe, sinon politique
 *   « Report-Only » des directives hors scripts/styles (la CSP de la balise meta reste appliquée).
 */
export const CSP_REPORT_PATH = '/api/csp-report';
export const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()';
export const HSTS = 'max-age=63072000; includeSubDomains; preload';
const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];

/** Directives reprises en Report-Only quand Astro sert la CSP par balise meta (pas d'en-tête). */
export const REPORT_ONLY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "connect-src 'self' https://api.iconify.design",
  "frame-src https://www.google.com https://www.youtube.com https://player.vimeo.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

export function applySecurityHeaders(response: Response, url: URL, options: { readonly cspReporting: boolean }): Response {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': PERMISSIONS_POLICY,
    'X-XSS-Protection': '0',
    'Strict-Transport-Security': HSTS,
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'credentialless',
  };
  if (LOOPBACK.includes(url.hostname)) delete headers['Strict-Transport-Security'];
  if (url.pathname.toLowerCase().startsWith('/api/v1/')) headers['Cross-Origin-Resource-Policy'] = 'cross-origin';
  try {
    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    if (options.cspReporting && (response.headers.get('content-type') ?? '').includes('text/html')) {
      response.headers.set('Reporting-Endpoints', `csp="${CSP_REPORT_PATH}"`);
      const csp = response.headers.get('content-security-policy');
      if (csp) {
        if (!/report-uri/i.test(csp)) response.headers.set('Content-Security-Policy', `${csp.replace(/;\s*$/, '')}; report-uri ${CSP_REPORT_PATH}; report-to csp`);
      } else if (!response.headers.has('content-security-policy-report-only')) {
        response.headers.set('Content-Security-Policy-Report-Only', `${REPORT_ONLY_POLICY}; report-uri ${CSP_REPORT_PATH}; report-to csp`);
      }
    }
  } catch {
    /* réponse aux en-têtes immuables (redirection native) : rien à ajouter */
  }
  return response;
}

/**
 * `Cache-Control` d'une page publique : partagé (`s-maxage`) seulement pour
 * une réponse HTML 200 anonyme qui ne pose pas de cookie et n'a pas déjà fixé sa politique.
 * `null` = ne rien changer.
 */
export function publicCacheControl(input: {
  readonly status: number;
  readonly hasSession: boolean;
  readonly existing: string | null;
  readonly setsCookie: boolean;
  readonly contentType: string | null;
  readonly sMaxAge: number;
  readonly staleWhileRevalidate: number;
}): string | null {
  if (input.hasSession) return input.existing ? null : 'private, no-store';
  if (input.existing || input.setsCookie || input.status !== 200 || !(input.contentType ?? '').includes('text/html') || input.sMaxAge <= 0) return null;
  // Pas de `stale-while-revalidate` ici : les navigateurs (Firefox notamment) l'appliquent aussi à leur
  // cache privé et resserviraient une page anonyme périmée (après connexion, après une redirection 301).
  return `public, max-age=0, s-maxage=${input.sMaxAge}`;
}

/**
 * `CDN-Cache-Control` (RFC 9213) : `stale-while-revalidate` réservé aux caches de bord (Vercel,
 * Cloudflare…), jamais au navigateur. `null` si la page n'est pas mise en cache partagé.
 */
export function publicCdnCacheControl(cacheControl: string | null, input: { readonly sMaxAge: number; readonly staleWhileRevalidate: number }): string | null {
  if (!cacheControl?.startsWith('public')) return null;
  return `max-age=${input.sMaxAge}${input.staleWhileRevalidate > 0 ? `, stale-while-revalidate=${input.staleWhileRevalidate}` : ''}`;
}
