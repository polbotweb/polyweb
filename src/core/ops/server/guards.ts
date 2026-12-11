/**
 * Décisions de requête du middleware (H4, H17) — Effect, sans état propre :
 * - mode maintenance (plateforme ou organisation du site / de l'URL) ;
 * - exigence 2FA par organisation (option, `off` par défaut — D4) et pour l'administration plateforme ;
 * - durée maximale de session (plateforme, plafond ; organisation, plus courte possible).
 * Les lectures passent par les réglages en cache (30 s) ; seule l'appartenance à une organisation
 * est lue en base, et seulement sur les pages d'administration d'organisation.
 */
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { cached } from "@database/cache";
import { member, organization, session as sessionTable } from "@database/schemas/auth.schema";
import { dbTry } from "@/lib/effect/run";
import { LOCALES } from "@/i18n/config";
import { getOpsSettings, isFlagEnabled } from "./settings";
import { twoFactorGraceEnds, twoFactorRequiredFor } from "../settings";

const orgBySlug = cached(
  (slug: string) => `ops:org-slug:${slug}`,
  async (slug: string) => {
    const [row] = await getDrizzle().select({ id: organization.id }).from(organization).where(eq(organization.slug, slug)).limit(1);
    return row?.id ?? null;
  },
  30_000,
);

export const organizationIdForSlug = (slug: string): Effect.Effect<string | null> => dbTry("ops.org.slug", () => orgBySlug(slug)).pipe(Effect.orElseSucceed(() => null));

export type RouteArea = "asset" | "exempt" | "admin-platform" | "admin-org" | "public-api" | "public";
export interface RouteInfo {
  readonly area: RouteArea;
  readonly lang: string | null;
  /** Slug d'organisation porté par l'URL (`/fr/organizations/<slug>/…` ou `/fr/<slug>/admin…`). */
  readonly orgSlug: string | null;
}

const EXEMPT_API = ["/api/health", "/api/cron/", "/api/auth/", "/api/csp-report", "/api/consent"];
const ADMIN_API = ["/api/admin/", "/api/ops/", "/api/exports", "/api/imports", "/api/organizations/", "/api/audit-export", "/api/content-export", "/api/content-import", "/api/crud/", "/api/media", "/api/upload", "/api/export-data", "/api/preview"];

/** Classe un chemin (pur). */
export function classifyRoute(pathname: string): RouteInfo {
  const path = pathname.toLowerCase();
  if (path.startsWith("/_astro/") || path.startsWith("/_server-islands/") || path.startsWith("/uploads/") || /\.[a-z0-9]{2,5}$/.test(path)) return { area: "asset", lang: null, orgSlug: null };
  if (path.startsWith("/api/")) {
    if (EXEMPT_API.some((p) => path.startsWith(p))) return { area: "exempt", lang: null, orgSlug: null };
    if (ADMIN_API.some((p) => path.startsWith(p))) return { area: "admin-platform", lang: null, orgSlug: null };
    return { area: "public-api", lang: null, orgSlug: null };
  }
  const seg = pathname.split("/").filter(Boolean);
  const lang = seg[0] && (LOCALES as readonly string[]).includes(seg[0]) ? seg[0] : null;
  if (!lang) return { area: "public", lang: null, orgSlug: null };
  const s1 = seg[1]?.toLowerCase();
  if (s1 === "auth" || s1 === "maintenance" || s1 === "account" || s1 === "notifications" || s1 === "messages") return { area: "exempt", lang, orgSlug: null };
  if (s1 === "admin") return { area: "admin-platform", lang, orgSlug: null };
  if (s1 === "organizations" && seg[2]) return { area: "admin-org", lang, orgSlug: seg[2] };
  if (seg[2]?.toLowerCase() === "admin" && s1) return { area: "admin-org", lang, orgSlug: s1 };
  return { area: "public", lang, orgSlug: null };
}

export interface MaintenanceState {
  readonly active: boolean;
  readonly retryAfterMinutes: number;
  readonly message: string | null;
  readonly organizationId: string | null;
}

/**
 * Maintenance pour cette requête : plateforme, ou organisation du site courant (multi-site) /
 * d'une page publique d'organisation (`/fr/<slug>/…`, résolu en cache).
 */
export const maintenanceFor = (input: { readonly route: RouteInfo; readonly pathname: string; readonly siteOrganizationId: string | null; readonly locale: string }): Effect.Effect<MaintenanceState> =>
  Effect.gen(function* () {
    const inactive: MaintenanceState = { active: false, retryAfterMinutes: 0, message: null, organizationId: null };
    if (input.route.area !== "public" && input.route.area !== "public-api") return inactive;
    let organizationId = input.siteOrganizationId;
    if (!organizationId && input.route.area === "public" && input.route.lang) {
      const slug = input.pathname.split("/").filter(Boolean)[1];
      if (slug && /^[a-z0-9-]{2,80}$/i.test(slug)) {
        // Seuls les segments correspondant à une organisation existante comptent (cache 30 s).
        organizationId = yield* organizationIdForSlug(slug);
      }
    }
    const active = yield* isFlagEnabled("maintenance", organizationId);
    if (!active) return inactive;
    const settings = yield* getOpsSettings(organizationId);
    const lang = input.locale as keyof typeof settings.maintenance.message;
    return { active: true, retryAfterMinutes: settings.maintenance.retryAfterMinutes, message: settings.maintenance.message[lang] ?? null, organizationId };
  });

export type TwoFactorDecision =
  | { readonly _tag: "ok" }
  | { readonly _tag: "grace"; readonly until: Date; readonly organizationId: string | null }
  | { readonly _tag: "required"; readonly organizationId: string | null };

/** Exigence 2FA (désactivée par défaut) pour l'espace d'administration demandé. */
export const twoFactorFor = (input: {
  readonly route: RouteInfo;
  readonly user: { readonly id: string; readonly role?: string | null; readonly twoFactorEnabled?: boolean | null } | null;
  readonly now?: Date;
}): Effect.Effect<TwoFactorDecision> =>
  Effect.gen(function* () {
    const ok = { _tag: "ok" } as const;
    const user = input.user;
    if (!user || user.twoFactorEnabled) return ok;
    const now = input.now ?? new Date();
    if (input.route.area === "admin-platform" && input.route.lang) {
      const settings = yield* getOpsSettings(null);
      const req = settings.security.requireTwoFactor;
      // Plateforme : « admins » = administrateurs plateforme ; « all » = tout compte accédant à l'admin.
      const applies = req === "all" || (req === "admins" && (user.role ?? "").split(",").includes("admin"));
      if (!applies) return ok;
      const until = twoFactorGraceEnds(new Date(settings.security.requireTwoFactorSince ?? now.toISOString()), settings.security.twoFactorGraceDays);
      return until > now ? ({ _tag: "grace", until, organizationId: null } as const) : ({ _tag: "required", organizationId: null } as const);
    }
    if (input.route.area !== "admin-org" || !input.route.orgSlug) return ok;
    const organizationId = yield* organizationIdForSlug(input.route.orgSlug);
    if (!organizationId) return ok;
    const settings = yield* getOpsSettings(organizationId);
    if (settings.security.requireTwoFactor === "off") return ok;
    const [membership] = yield* dbTry("ops.2fa.member", () =>
      getDrizzle().select({ role: member.role, createdAt: member.createdAt }).from(member).where(and(eq(member.organizationId, organizationId), eq(member.userId, user.id))).limit(1),
    ).pipe(Effect.orElseSucceed(() => []));
    if (!membership || !twoFactorRequiredFor(settings.security.requireTwoFactor, membership.role)) return ok;
    const since = new Date(Math.max(Date.parse(settings.security.requireTwoFactorSince ?? now.toISOString()), membership.createdAt.getTime()));
    const until = twoFactorGraceEnds(since, settings.security.twoFactorGraceDays);
    return until > now ? ({ _tag: "grace", until, organizationId } as const) : ({ _tag: "required", organizationId } as const);
  });

/**
 * Durée maximale d'une session (H4) : plafond plateforme, plus court dans une organisation qui l'exige.
 * Une session plus ancienne est révoquée (ligne supprimée) : l'utilisateur se reconnecte.
 */
export const sessionExpiredFor = (input: { readonly route: RouteInfo; readonly session: { readonly id: string; readonly createdAt: Date | string } | null; readonly now?: Date }): Effect.Effect<boolean> =>
  Effect.gen(function* () {
    if (!input.session) return false;
    const now = (input.now ?? new Date()).getTime();
    const age = now - new Date(input.session.createdAt).getTime();
    let maxDays = (yield* getOpsSettings(null)).security.sessionMaxDays;
    if (input.route.area === "admin-org" && input.route.orgSlug) {
      const organizationId = yield* organizationIdForSlug(input.route.orgSlug);
      if (organizationId) maxDays = Math.min(maxDays, (yield* getOpsSettings(organizationId)).security.sessionMaxDays);
    }
    return age > maxDays * 86_400_000;
  });

/** Révoque une session (suppression de la ligne better-auth). */
export const revokeSessionById = (sessionId: string) =>
  dbTry("ops.session.revoke", () => getDrizzle().delete(sessionTable).where(eq(sessionTable.id, sessionId))).pipe(Effect.asVoid, Effect.orElseSucceed(() => undefined));
