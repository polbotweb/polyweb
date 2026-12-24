/**
 * Garde Effect réutilisable pour les endpoints API d'organisation (/api/organizations/[slug]/*).
 * Résout l'organisation par slug et vérifie les droits via tenantPermission (avec support Super-Admin).
 */
import { Effect } from 'effect';
import { eq } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { organization } from '@/database/schemas/auth.schema';
import { isGlobalAdmin, organizationRoleOf, splitRoles, tenantPermission, type PermissionSet } from '@/core/permissions/tenant';
import { dbTry } from '@/lib/effect/run';

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export interface OrgApiContext {
  readonly userId: string;
  readonly org: { readonly id: string; readonly slug: string; readonly name: string };
  readonly isAdminOrOwner: boolean;
}

export const resolveOrgApiContext = (
  user: App.Locals['user'] | undefined,
  slug: string | undefined,
  required?: PermissionSet,
): Effect.Effect<OrgApiContext | Response, never> =>
  Effect.gen(function* () {
    if (!user || user.banned) return jsonResponse({ error: 'UNAUTHORIZED' }, 401);
    if (!slug) return jsonResponse({ error: 'NOT_FOUND' }, 404);
    const rows = yield* dbTry('orgApi.findOrg', () =>
      getDrizzle()
        .select({ id: organization.id, slug: organization.slug, name: organization.name })
        .from(organization)
        .where(eq(organization.slug, slug))
        .limit(1),
    ).pipe(Effect.orElseSucceed(() => []));
    const org = rows[0];
    if (!org) return jsonResponse({ error: 'NOT_FOUND' }, 404);

    const globalAdmin = isGlobalAdmin(user);
    const roleStr = yield* organizationRoleOf(user.id, org.id).pipe(Effect.orElseSucceed(() => null));
    const roles = splitRoles(roleStr);
    const isAdminOrOwner = globalAdmin || roles.includes('owner') || roles.includes('admin');

    if (required) {
      const allowed = globalAdmin
        ? true
        : yield* tenantPermission(user, org.id, required).pipe(Effect.map((d) => d.allowed), Effect.orElseSucceed(() => false));
      if (!allowed) return jsonResponse({ error: 'FORBIDDEN' }, 403);
    } else if (!isAdminOrOwner) {
      return jsonResponse({ error: 'FORBIDDEN' }, 403);
    }

    return { userId: user.id, org, isAdminOrOwner };
  });
