/**
 * Protection CSRF par vérification d'Origin (équivalent de
 * `security.checkOrigin` d'Astro, que l'on remplace pour pouvoir exempter
 * l'API à jetons).
 *
 * Règle (H5, durcie par rapport à Astro) : une requête non sûre (POST/PUT/PATCH/DELETE) est refusée
 * - si elle porte un en-tête `Origin` différent de celui du site, **quel que soit** son Content-Type
 *   (un `fetch` JSON cross-site avec cookies n'est plus seulement protégé par le preflight CORS) ;
 * - si le navigateur la déclare `Sec-Fetch-Site: cross-site` ;
 * - si elle est « formulaire » (content-type form/multipart/text) ou sans content-type ET sans
 *   Origin de même origine (règle historique d'Astro).
 * Une requête serveur à serveur sans Origin ni Sec-Fetch-Site et au corps non « formulaire »
 * (webhooks de paiement JSON, appels d'outils) reste acceptée : elle ne porte pas de cookie
 * ambiant d'un navigateur et l'endpoint l'authentifie lui-même (signature, jeton).
 *
 * Même origine : Origin === origine de `url` (Astro.url), OU hôte d'Origin === en-tête Host
 * reçu. Depuis @astrojs/node 11.1.8, un Host absent de `security.allowedDomains` n'alimente
 * plus `Astro.url` (repli sur localhost:<port>) : sans ce second test, tout formulaire servi
 * sur un hôte non listé (multi-site, port de preview) serait refusé. Le Host d'une requête
 * cross-site forgée est celui de la cible et son Origin celui de l'attaquant : toujours refusée.
 *
 * Exemption : `/api/v1/*` avec `Authorization: Bearer …`. Un navigateur
 * n'ajoute jamais cet en-tête de lui-même (pas de cookie ambiant) et un
 * formulaire HTML ne peut pas le poser : la requête n'est pas forgeable
 * cross-site, il n'y a donc pas de risque CSRF.
 *
 * Exemption « un clic » RFC 8058 : uniquement `POST` sur le chemin exact
 * `ONE_CLICK_UNSUBSCRIBE_PATH`, en `application/x-www-form-urlencoded` (sans Origin : le POST
 * vient du fournisseur de messagerie). L'autorisation repose sur le jeton signé expirant de l'URL,
 * jamais sur la session ni les cookies ; le handler revalide jeton, hôte de confiance, canal et corps
 * exact. L'action est seulement une désactivation idempotente : un POST forgé ne peut rien faire
 * de plus que l'e-mail lui-même. Le corps n'est pas lu ici (il reste intact pour le handler).
 */
import { ONE_CLICK_UNSUBSCRIBE_PATH } from '@/core/notifications/unsubscribe';

/** Rapports CSP du navigateur (aucun effet autre qu'un compteur agrégé, sans cookie ni session). */
export const CSP_REPORT_ENDPOINT = '/api/csp-report';

const FORM_CONTENT_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function isBearerApiRequest(request: Request, url: URL): boolean {
  return url.pathname.startsWith('/api/v1/') && /^Bearer\s+\S+/i.test(request.headers.get('authorization') ?? '');
}

export function isOneClickUnsubscribeRequest(request: Request, url: URL): boolean {
  const contentType = (request.headers.get('content-type') ?? '').toLowerCase().split(';')[0]?.trim();
  return request.method === 'POST' && url.pathname === ONE_CLICK_UNSUBSCRIBE_PATH && contentType === 'application/x-www-form-urlencoded';
}

export function isForbiddenCrossOriginRequest(request: Request, url: URL): boolean {
  if (SAFE_METHODS.has(request.method)) return false;
  if (isBearerApiRequest(request, url)) return false;
  if (isOneClickUnsubscribeRequest(request, url)) return false;
  if (request.method === 'POST' && url.pathname === CSP_REPORT_ENDPOINT) return false;
  const origin = request.headers.get('origin');
  const sameOrigin = isSameOrigin(origin, url, request.headers.get('host'));
  if (origin !== null && !sameOrigin) return true;
  if ((request.headers.get('sec-fetch-site') ?? '').toLowerCase() === 'cross-site') return true;
  const contentType = request.headers.get('content-type');
  if (contentType !== null) {
    const formLike = FORM_CONTENT_TYPES.some((t) => contentType.toLowerCase().includes(t));
    return formLike && !sameOrigin;
  }
  return !sameOrigin;
}

function isSameOrigin(origin: string | null, url: URL, host: string | null): boolean {
  if (origin === null) return false;
  if (origin === url.origin) return true;
  if (!host) return false;
  try {
    return new URL(origin).host === host.toLowerCase();
  } catch {
    return false;
  }
}
