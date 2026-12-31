import { Effect } from 'effect';
import { eq } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { organization } from '@/database/schemas/auth.schema';
import { dbTry } from '@/lib/effect/run';
import { getOrgGovernance, isOrgModuleEnabled, type OrgModuleId } from './modules';

export interface PublicScope {
  readonly organizationId: string | null;
  readonly name: string | null;
  readonly suffix: string;
}

/**
 * Portée publique explicite : sans ?org=, contenu global uniquement.
 * Une organisation inconnue, suspendue ou dont le module est désactivé renvoie null.
 */
export const resolvePublicScope = (url: URL, moduleId: OrgModuleId) =>
  Effect.gen(function* () {
    if (!url.searchParams.has('org')) return { organizationId: null, name: null, suffix: '' } satisfies PublicScope;
    const slug = url.searchParams.get('org') ?? '';
    if (!slug) return null;
    const [org] = yield* dbTry('tenancy.publicScope', () =>
      getDrizzle().select({ id: organization.id, name: organization.name, slug: organization.slug })
        .from(organization).where(eq(organization.slug, slug)).limit(1));
    if (!org) return null;
    const governance = yield* getOrgGovernance(org.id);
    if (governance.status !== 'active') return null;
    if (!(yield* isOrgModuleEnabled(org.id, moduleId))) return null;
    return { organizationId: org.id, name: org.name, suffix: `?org=${encodeURIComponent(org.slug)}` } satisfies PublicScope;
  });
