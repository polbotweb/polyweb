/**
 * Gardes des pages `.astro` (session, rôle admin, permissions RBAC, permissions d'organisation) en Effect.
 * Résultat : `{ redirect }` ou contexte autorisé. Les fonctions `async`
 * historiques (`requireAuth`, …) sont des adaptateurs.
 */
import { toLocale, getAuthTranslations } from '@i18n/utils';
import type { Locale } from '@i18n/config';
import { Effect } from 'effect';
import { auth } from '@/lib/auth';
import { fetchOrgData, getUserOrgRole, type FullOrganization, type OrgMember } from '@/lib/auth-data';
import { DbError } from '@/lib/effect/errors';
import type { statement } from '@/lib/permissions';
import { isGlobalAdmin, tenantPermission, type PermissionSet, type TenantDecision } from '@/core/permissions/tenant';
import { getOrgGovernance, getOrgModuleStates, type OrgGovernanceView, type OrgModuleId, type OrgModuleState } from '@/core/tenancy/modules';
import { readSupervisionCookie, recordSupervisionAccess } from '@/core/tenancy/supervision';

type Statement = typeof statement;
export type Permissions = { [K in keyof Statement]?: Statement[K][number][] };

interface AstroContext {
  params: Record<string, string | undefined>;
  locals: App.Locals;
  request?: Request;
  url?: URL;
  clientAddress?: string;
  redirect: (url: string, status?: 300 | 301 | 302 | 303 | 304 | 307 | 308) => Response;
}

const resolveLocale = (astro: AstroContext) =>
  Effect.promise(async () => {
    const locale = toLocale(astro.params.lang) as Locale;
    const authT = await getAuthTranslations(locale);
    return { locale, authT };
  });

function signInUrl(locale: Locale, authT: { routes: Record<string, string> }) {
  return `/${locale}/auth/${authT.routes['sign-in']}`;
}

function dashboardUrl(locale: Locale, authT: { routes: Record<string, string> }) {
  return `/${locale}/auth/${authT.routes['dashboard']}`;
}

/** Utilisateur connecté requis (invités et comptes bannis → connexion). */
export const requireAuthEffect = (astro: AstroContext) =>
  Effect.gen(function* () {
    const { locale, authT } = yield* resolveLocale(astro);
    const user = astro.locals.user;
    if (!user || user.banned) return { redirect: astro.redirect(signInUrl(locale, authT)) };
    return { user, locale, authT };
  });

/** Rôle admin requis (invités/bannis → connexion, non-admins → tableau de bord). */
export const requireAdminEffect = (astro: AstroContext) =>
  Effect.gen(function* () {
    const { locale, authT } = yield* resolveLocale(astro);
    const user = astro.locals.user;
    if (!user || user.banned) return { redirect: astro.redirect(signInUrl(locale, authT)) };
    if (user.role !== 'admin') return { redirect: astro.redirect(dashboardUrl(locale, authT)) };
    return { user, locale, authT };
  });

/**
 * Permissions CMS requises (RBAC better-auth global, pour l'admin plateforme). Échec de l'appel → `DbError`.
 * @see src/lib/permissions.ts — définitions des statements et rôles
 */
export const requirePermissionEffect = (astro: AstroContext, permissions: Permissions) =>
  Effect.gen(function* () {
    const { locale, authT } = yield* resolveLocale(astro);
    const user = astro.locals.user;
    if (!user || user.banned) return { redirect: astro.redirect(signInUrl(locale, authT)) };
    const result = yield* Effect.tryPromise({
      try: () => auth.api.userHasPermission({ body: { userId: user.id, permissions: permissions as Record<string, string[]> } }),
      catch: (cause) => new DbError({ operation: 'auth.userHasPermission', cause }),
    });
    if (!result.success) return { redirect: astro.redirect(dashboardUrl(locale, authT)) };
    return { user, locale, authT };
  });

export interface RequireOrgPermissionOptions {
  /** Identifiant de module organisationnel : si désactivé pour l'org, redirige avec ?moduleDisabled=<id>. */
  readonly moduleId?: OrgModuleId;
  /** Portée site optionnelle (site_access). */
  readonly siteId?: string | null;
}

export interface OrgPermissionContext {
  readonly user: NonNullable<App.Locals['user']>;
  readonly locale: Locale;
  readonly authT: Awaited<ReturnType<typeof getAuthTranslations>>;
  readonly org: FullOrganization;
  readonly members: OrgMember[];
  readonly orgRole: string | null;
  readonly decision: Extract<TenantDecision, { allowed: true }>;
  readonly isSupervising: boolean;
  readonly isSolo: boolean;
  readonly governance: OrgGovernanceView;
  readonly moduleStates: Record<OrgModuleId, OrgModuleState>;
}

/**
 * Garde unifiée du back-office d'organisation (Phase 0A).
 *
 * - Authentifie l'utilisateur ;
 * - Charge l'organisation par slug (y compris en mode supervision Super-Admin) ;
 * - Vérifie que l'organisation n'est pas suspendue (sauf Super-Admin en supervision) ;
 * - Vérifie l'activation du module si `options.moduleId` est fourni ;
 * - Évalue `tenantPermission(user, org.id, permissions, siteId)` ;
 * - Détecte et journalise automatiquement le mode supervision Super-Admin dans `audit_log`.
 */
export const requireOrgPermissionEffect = (
  astro: AstroContext,
  orgSlug: string | undefined,
  permissions: Permissions,
  options: RequireOrgPermissionOptions = {},
): Effect.Effect<{ redirect: Response } | OrgPermissionContext, DbError> =>
  Effect.gen(function* () {
    const { locale, authT } = yield* resolveLocale(astro);
    const user = astro.locals.user;
    if (!user || user.banned) return { redirect: astro.redirect(signInUrl(locale, authT)) };
    if (!orgSlug) return { redirect: astro.redirect(dashboardUrl(locale, authT)) };

    const headers = astro.request?.headers ?? new Headers();
    const orgData = yield* Effect.tryPromise({
      try: () => fetchOrgData(headers, orgSlug),
      catch: () => null,
    }).pipe(Effect.catch(() => Effect.succeed(null)));

    if (!orgData) return { redirect: astro.redirect(dashboardUrl(locale, authT)) };
    const { org, members } = orgData;
    const orgRole = getUserOrgRole(members as OrgMember[], user.id);

    const [governance, moduleStates, decision] = yield* Effect.all([
      getOrgGovernance(org.id),
      getOrgModuleStates(org.id),
      tenantPermission(user, org.id, permissions as PermissionSet, options.siteId ?? null),
    ]);

    const globalAdmin = isGlobalAdmin(user);
    if (governance.status === 'suspended' && !globalAdmin) {
      return { redirect: astro.redirect(`${dashboardUrl(locale, authT)}?orgSuspended=${encodeURIComponent(org.slug)}`) };
    }

    if (!decision.allowed) {
      const fallbackPage = governance.kind === 'personal' ? 'settings' : 'members';
      const target = orgRole ? `/${locale}/organizations/${org.slug}/${fallbackPage}` : dashboardUrl(locale, authT);
      return { redirect: astro.redirect(target) };
    }

    if (options.moduleId && !moduleStates[options.moduleId]?.enabled) {
      const fallbackPage = governance.kind === 'personal' ? 'settings' : 'members';
      return { redirect: astro.redirect(`/${locale}/organizations/${org.slug}/${fallbackPage}?moduleDisabled=${encodeURIComponent(options.moduleId)}`) };
    }

    const cookieOrg = readSupervisionCookie(headers);
    const isSupervising = globalAdmin && (orgRole === null || cookieOrg === org.slug);
    if (isSupervising) {
      yield* recordSupervisionAccess({
        userId: user.id,
        organizationId: org.id,
        organizationSlug: org.slug,
        path: astro.url?.pathname ?? `/${locale}/organizations/${org.slug}`,
        headers,
        clientAddress: astro.clientAddress ?? null,
      });
    }

    return {
      user,
      locale,
      authT,
      org,
      members: members as OrgMember[],
      orgRole,
      decision,
      isSupervising,
      isSolo: governance.kind === 'personal',
      governance,
      moduleStates,
    };
  });

/**
 * Vérification booléenne de permission tenant-aware pour les pages et composants UI :
 * - organizationId = null/undefined -> RBAC global (plateforme) ;
 * - organizationId = string -> tenantPermission (super-admin, orgOwner/orgAdmin, rôle dynamique, site_access).
 */
export const hasTenantPermissionEffect = (
  context: { locals: App.Locals },
  permissions: Permissions,
  organizationId: string | null | undefined,
  siteId?: string | null,
): Effect.Effect<boolean> => {
  const user = context.locals.user;
  if (!user || user.banned) return Effect.succeed(false);
  if (organizationId) {
    return tenantPermission(user, organizationId, permissions as PermissionSet, siteId ?? null).pipe(
      Effect.map((d) => d.allowed),
      Effect.orElseSucceed(() => false),
    );
  }
  return Effect.tryPromise(async () => {
    const result = await auth.api.userHasPermission({
      body: { userId: user.id, permissions: permissions as Record<string, string[]> },
    });
    return result.success;
  }).pipe(Effect.orElseSucceed(() => false));
};

export const hasTenantPermission = (
  context: { locals: App.Locals },
  permissions: Permissions,
  organizationId: string | null | undefined,
  siteId?: string | null,
): Promise<boolean> => Effect.runPromise(hasTenantPermissionEffect(context, permissions, organizationId, siteId));

const run = async <A>(effect: Effect.Effect<A, DbError>): Promise<A> => {
  const r = await Effect.runPromise(Effect.result(effect));
  if (r._tag === 'Success') return r.success;
  throw r.failure.cause;
};

export const requireAuth = (astro: AstroContext) => run(requireAuthEffect(astro));
export const requireAdmin = (astro: AstroContext) => run(requireAdminEffect(astro));
export const requirePermission = (astro: AstroContext, permissions: Permissions) => run(requirePermissionEffect(astro, permissions));
export const requireOrgPermission = (
  astro: AstroContext,
  orgSlug: string | undefined,
  permissions: Permissions,
  options?: RequireOrgPermissionOptions,
) => run(requireOrgPermissionEffect(astro, orgSlug, permissions, options));
