import { auth } from "@/lib/auth";
import { LOCALES, DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { bootstrapModules } from "@/lib/cms/bootstrap";
import { ensurePluginsSynced } from "@/core/plugins/host";
import { observeRequest, resolveRequestId, resolveTraceparent } from "@/lib/observability/request";
import "@/plugins";
import { Effect } from "effect";
import { requestHost, resolveSession, resolveSite, serviceUnavailable } from "@/lib/http/request-context";
import { defineMiddleware } from "astro:middleware";
import { isForbiddenCrossOriginRequest } from "@/lib/security/origin-check";
import { assertBootEnv } from "@/lib/effect/boot";
import { declaredBodyTooLarge, isMediaUploadPath, MEDIA_HARD_LIMIT_BYTES } from "@/core/ops/server/media";
import { classifyRoute, maintenanceFor, revokeSessionById, sessionExpiredFor, twoFactorFor } from "@/core/ops/server/guards";
import { getOpsSettings, isFlagEnabled } from "@/core/ops/server/settings";
import { applySecurityHeaders, publicCacheControl, publicCdnCacheControl } from "@/lib/security/headers";
import { getAuthTranslations, getAuthUrl } from "@i18n/utils";

// H3 : une production mal configurée échoue au chargement du serveur, avec la liste des erreurs.
assertBootEnv();

const SESSION_COOKIE = /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=/;

export const onRequest = defineMiddleware(async (context, next) => {
  // H6 : corrélation — identifiant renvoyé sur toutes les réponses, y compris les refus.
  const requestId = resolveRequestId(context.request.headers);
  context.locals.requestId = requestId;
  context.locals.traceparent = resolveTraceparent(context.request.headers);
  const tag = (response: Response) => {
    try { response.headers.set("X-Request-Id", requestId); } catch { /* en-têtes immuables (redirection native) */ }
    return response;
  };

  // CSRF : contrôle d'Origin (remplace security.checkOrigin, cf. origin-check.ts)
  if (!context.isPrerendered && isForbiddenCrossOriginRequest(context.request, context.url)) {
    return tag(new Response(`Cross-site ${context.request.method} requests are forbidden`, { status: 403 }));
  }
  // H13 : upload média dont le corps annoncé dépasse le plafond absolu → 413 avant toute lecture.
  if (!context.isPrerendered && context.request.method === "POST" && isMediaUploadPath(context.url.pathname) && declaredBodyTooLarge(context.request.headers, MEDIA_HARD_LIMIT_BYTES)) {
    return tag(Response.json({ error: "Fichier trop volumineux.", code: "FILE_TOO_LARGE" }, { status: 413, headers: { "Cache-Control": "no-store" } }));
  }

  bootstrapModules();
  if (!context.isPrerendered) await ensurePluginsSynced();

  // ─── Locale guard — reject invalid [lang] segments with 404 ─────
  const url = new URL(context.request.url);
  const pathSegments = url.pathname.split('/').filter(Boolean);
  const maybeLang = pathSegments[0];
  if (maybeLang && /^[a-z]{2}$/.test(maybeLang) && !(LOCALES as readonly string[]).includes(maybeLang)) {
    return tag(new Response('Not Found', { status: 404 }));
  }
  const locale: Locale = maybeLang && (LOCALES as readonly string[]).includes(maybeLang) ? (maybeLang as Locale) : DEFAULT_LOCALE;
  const route = classifyRoute(url.pathname);

  // Session (timeout 5 s → 503) et site courant : programme Effect (src/lib/http/request-context.ts).
  const session = await Effect.runPromise(resolveSession(() => auth.api.getSession({ headers: context.request.headers })));
  if (session._tag === 'TimedOut') return tag(serviceUnavailable());
  context.locals.user = session.session?.user ?? null;
  context.locals.session = session.session?.session ?? null;

  if (!context.isPrerendered && route.area !== "asset") {
    // H4 : durée maximale de session (plafond plateforme, plus court par organisation) → révocation.
    if (context.locals.session && (await Effect.runPromise(sessionExpiredFor({ route, session: context.locals.session })))) {
      await Effect.runPromise(revokeSessionById(context.locals.session.id));
      context.locals.user = null;
      context.locals.session = null;
    }
  }

  // ─── Multi-site : site courant d'après le Host (cache 30 s) ─────
  context.locals.site = await Effect.runPromise(resolveSite(requestHost(context.request.headers, process.env.TRUST_PROXY === "true")));

  if (!context.isPrerendered && route.area !== "asset") {
    const user = context.locals.user;
    const isPlatformAdmin = (user?.role ?? "").split(",").includes("admin");

    // H17 : inscriptions publiques coupables par drapeau (les invitations restent possibles).
    if (context.request.method === "POST" && url.pathname.startsWith("/api/auth/sign-up") && !(await Effect.runPromise(isFlagEnabled("public_signups")))) {
      return tag(Response.json({ code: "SIGNUPS_DISABLED", message: "Public sign-ups are disabled" }, { status: 403 }));
    }

    // H17 : mode maintenance (pages et API publiques) — les administrateurs plateforme gardent l'accès.
    if (!isPlatformAdmin && (route.area === "public" || route.area === "public-api")) {
      const maintenance = await Effect.runPromise(maintenanceFor({ route, pathname: url.pathname, siteOrganizationId: context.locals.site?.organizationId ?? null, locale }));
      if (maintenance.active) {
        const retryAfter = String(maintenance.retryAfterMinutes * 60);
        if (route.area === "public-api" || context.request.method !== "GET") {
          return tag(Response.json({ code: "MAINTENANCE", message: "Service under maintenance" }, { status: 503, headers: { "Retry-After": retryAfter, "Cache-Control": "no-store" } }));
        }
        context.locals.maintenance = { message: maintenance.message, retryAfterMinutes: maintenance.retryAfterMinutes };
        const page = await next(`/${locale}/maintenance`);
        const headers = new Headers(page.headers);
        headers.set("Retry-After", retryAfter);
        headers.set("Cache-Control", "no-store");
        headers.set("X-Robots-Tag", "noindex");
        return tag(applySecurityHeaders(new Response(page.body, { status: 503, headers }), url, { cspReporting: false }));
      }
    }

    // Exigence 2FA (option par organisation / plateforme, désactivée par défaut — D4).
    if (user && (route.area === "admin-platform" || route.area === "admin-org") && route.lang) {
      const decision = await Effect.runPromise(twoFactorFor({ route, user }));
      if (decision._tag === "required") {
        const authT = await getAuthTranslations(locale);
        return tag(context.redirect(`${getAuthUrl(locale, "profile", authT)}?twoFactor=required#security`, 303));
      }
      if (decision._tag === "grace") context.locals.twoFactorGraceUntil = decision.until.toISOString();
    }
  }

  const response = await observeRequest(context, next);
  const lowerPath = url.pathname.toLowerCase();
  if (lowerPath.startsWith('/uploads/') && (lowerPath.endsWith('.svg') || lowerPath.endsWith('.svgz'))) {
    response.headers.set('Content-Disposition', 'attachment');
    response.headers.set('Content-Type', 'image/svg+xml');
  }

  if (context.isPrerendered) return tag(applySecurityHeaders(response, url, { cspReporting: false }));
  const platform = await Effect.runPromise(getOpsSettings(null));
  const cspReporting = platform.security.cspReporting === "on" || (platform.security.cspReporting === "auto" && process.env.NODE_ENV === "production");

  // H14 : cache de bord prudent pour les pages publiques anonymes (jamais avec une session).
  if (route.area === "public" && context.request.method === "GET") {
    const hasSessionCookie = SESSION_COOKIE.test(context.request.headers.get("cookie") ?? "");
    const value = publicCacheControl({ status: response.status, hasSession: hasSessionCookie || !!context.locals.user, existing: response.headers.get("cache-control"), setsCookie: response.headers.has("set-cookie"), contentType: response.headers.get("content-type"), sMaxAge: platform.cache.publicSMaxAge, staleWhileRevalidate: platform.cache.staleWhileRevalidate });
    if (value) {
      response.headers.set("Cache-Control", value);
      const cdn = publicCdnCacheControl(value, { sMaxAge: platform.cache.publicSMaxAge, staleWhileRevalidate: platform.cache.staleWhileRevalidate });
      if (cdn) response.headers.set("CDN-Cache-Control", cdn);
      response.headers.set("Vary", "Cookie, Accept-Language");
    }
  }

  return tag(applySecurityHeaders(response, url, { cspReporting }));
});
