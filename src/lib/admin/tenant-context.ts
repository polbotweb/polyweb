/**
 * Résolution unifiée du contexte tenant dans les pages d'administration (Phase 0A).
 *
 * - En mode Plateforme (/[lang]/admin/<module>/...) : Astro.locals.orgAdmin est absent ->
 *   délègue à requirePermission(Astro, permissions) avec organizationId = null et adminBase = /<lang>/admin.
 * - En mode Organisation (/[lang]/organizations/[slug]/admin/<module>/...) : Astro.locals.orgAdmin
 *   a déjà été vérifié par requireOrgPermission (auth + suspension + module activé + tenantPermission + audit supervision) ->
 *   renvoie organizationId = org.id et adminBase = /<lang>/organizations/<slug>/admin.
 */
import type { Locale } from '@i18n/config';
import { requirePermission, type OrgPermissionContext, type Permissions } from '@/lib/auth-guards';
import type { getAuthTranslations } from '@i18n/utils';

export interface OrgAdminLocals {
  readonly ctx: OrgPermissionContext;
  readonly organizationId: string;
  readonly orgSlug: string;
  readonly adminBase: string;
}

export interface ResolvedAdminTenant {
  readonly user: NonNullable<App.Locals['user']>;
  readonly locale: Locale;
  readonly authT: Awaited<ReturnType<typeof getAuthTranslations>>;
  readonly organizationId: string | null;
  readonly orgSlug: string | null;
  readonly adminBase: string;
  readonly orgCtx: OrgPermissionContext | null;
}

interface AdminAstroLike {
  params: Record<string, string | undefined>;
  locals: App.Locals;
  redirect: (url: string, status?: 300 | 301 | 302 | 303 | 304 | 307 | 308) => Response;
}

/** Retourne le contexte tenant résolu (Plateforme ou Organisation) ou une redirection. */
export async function resolveAdminTenant(
  astro: AdminAstroLike,
  permissions: Permissions,
): Promise<{ redirect: Response } | ResolvedAdminTenant> {
  const orgAdmin = astro.locals.orgAdmin;
  if (orgAdmin) {
    return {
      user: orgAdmin.ctx.user,
      locale: orgAdmin.ctx.locale,
      authT: orgAdmin.ctx.authT,
      organizationId: orgAdmin.organizationId,
      orgSlug: orgAdmin.orgSlug,
      adminBase: orgAdmin.adminBase,
      orgCtx: orgAdmin.ctx,
    };
  }
  const result = await requirePermission(astro, permissions);
  if ('redirect' in result && result.redirect) return { redirect: result.redirect };
  return {
    user: result.user,
    locale: result.locale,
    authT: result.authT,
    organizationId: null,
    orgSlug: null,
    adminBase: `/${result.locale}/admin`,
    orgCtx: null,
  };
}

/** Préfixe d'URL admin courant (/<lang>/admin ou /<lang>/organizations/<slug>/admin). */
export function adminBaseOf(astro: { locals: App.Locals }, locale: Locale): string {
  return astro.locals.orgAdmin?.adminBase ?? `/${locale}/admin`;
}

/** Organisation courante du back-office (null = plateforme). */
export function adminOrgIdOf(astro: { locals: App.Locals }): string | null {
  return astro.locals.orgAdmin?.organizationId ?? null;
}
