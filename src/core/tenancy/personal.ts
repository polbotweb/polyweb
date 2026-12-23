/**
 * Mode Solo (espace personnel = organisation à 1 membre, kind = 'personal').
 *
 * - Créé automatiquement et de manière idempotente à l'inscription (hook Better Auth) ;
 * - Backfillé pour tous les utilisateurs existants (migration 0062 + seed) ;
 * - Donne accès aux mêmes 14 modules métier sans interface membres/rôles/équipes ;
 * - Passage en organisation complète en 1 clic (ou dès la première invitation) sans migration de données.
 */
import { createHash } from 'node:crypto';
import { Effect } from 'effect';
import { and, eq } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { member, organization } from '@/database/schemas/auth.schema';
import { orgGovernance } from './schema';
import { dbTry } from '@/lib/effect/run';
import { logAuditEventEffect } from '@/lib/audit';

export interface PersonalWorkspaceResult {
  readonly organizationId: string;
  readonly slug: string;
  readonly created: boolean;
}

/** Slug déterministe et unique pour l'espace personnel d'un utilisateur. */
export function personalWorkspaceSlug(userId: string): string {
  const hash = createHash('sha256').update(userId).digest('hex').slice(0, 12);
  return `perso-${hash}`;
}

/** Nom par défaut d'un espace personnel. */
export function personalWorkspaceName(name: string | null | undefined, email?: string | null): string {
  const clean = (name ?? '').trim();
  if (clean) return clean;
  const local = (email ?? '').split('@')[0]?.trim();
  return local ? local : 'Mon espace';
}

/**
 * Garantit de façon idempotente qu'un utilisateur dispose d'un espace personnel (kind = 'personal').
 * Sûr à appeler à l'inscription, au chargement du tableau de bord ou en backfill.
 */
export const ensurePersonalWorkspace = (input: {
  readonly id: string;
  readonly name?: string | null;
  readonly email?: string | null;
}) =>
  dbTry('tenancy.ensurePersonalWorkspace', async (): Promise<PersonalWorkspaceResult> => {
    const db = getDrizzle();
    const existing = await db
      .select({
        organizationId: orgGovernance.organizationId,
        slug: organization.slug,
      })
      .from(orgGovernance)
      .innerJoin(organization, eq(organization.id, orgGovernance.organizationId))
      .where(and(eq(orgGovernance.ownerUserId, input.id), eq(orgGovernance.kind, 'personal')))
      .limit(1);

    if (existing[0]) {
      return {
        organizationId: existing[0].organizationId,
        slug: existing[0].slug,
        created: false,
      };
    }

    const slug = personalWorkspaceSlug(input.id);
    const bySlug = await db
      .select({ id: organization.id, slug: organization.slug })
      .from(organization)
      .where(eq(organization.slug, slug))
      .limit(1);

    if (bySlug[0]) {
      await db
        .insert(orgGovernance)
        .values({
          organizationId: bySlug[0].id,
          kind: 'personal',
          ownerUserId: input.id,
          status: 'active',
          plan: 'standard',
        })
        .onConflictDoNothing();
      return { organizationId: bySlug[0].id, slug: bySlug[0].slug, created: false };
    }

    const orgId = crypto.randomUUID();
    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .insert(organization)
        .values({
          id: orgId,
          name: personalWorkspaceName(input.name, input.email),
          slug,
          createdAt: now,
        })
        .onConflictDoNothing();

      const [orgRow] = await tx
        .select({ id: organization.id, slug: organization.slug })
        .from(organization)
        .where(eq(organization.slug, slug))
        .limit(1);
      const targetOrgId = orgRow?.id ?? orgId;

      await tx
        .insert(member)
        .values({
          id: crypto.randomUUID(),
          organizationId: targetOrgId,
          userId: input.id,
          role: 'owner',
          createdAt: now,
        })
        .onConflictDoNothing();

      await tx
        .insert(orgGovernance)
        .values({
          organizationId: targetOrgId,
          kind: 'personal',
          ownerUserId: input.id,
          status: 'active',
          plan: 'standard',
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    });

    const [createdRow] = await db
      .select({ id: organization.id, slug: organization.slug })
      .from(organization)
      .where(eq(organization.slug, slug))
      .limit(1);

    return {
      organizationId: createdRow?.id ?? orgId,
      slug: createdRow?.slug ?? slug,
      created: true,
    };
  });

/**
 * Fait évoluer un espace personnel (Solo) vers une organisation complète (équipe)
 * sans aucune migration de données : toutes les données des 14 modules portent déjà organization_id.
 */
export const upgradePersonalWorkspaceToOrganization = (input: {
  readonly organizationId: string;
  readonly actorId: string;
  readonly newName?: string | null;
  readonly ipAddress?: string | null;
  readonly userAgent?: string | null;
}) =>
  Effect.gen(function* () {
    const now = new Date();
    yield* dbTry('tenancy.upgradePersonalWorkspace', async () => {
      const db = getDrizzle();
      await db.transaction(async (tx) => {
        await tx
          .insert(orgGovernance)
          .values({
            organizationId: input.organizationId,
            kind: 'organization',
            status: 'active',
            plan: 'standard',
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [orgGovernance.organizationId],
            set: { kind: 'organization', updatedAt: now },
          });

        const trimmed = input.newName?.trim();
        if (trimmed) {
          await tx
            .update(organization)
            .set({ name: trimmed })
            .where(eq(organization.id, input.organizationId));
        }
      });
    });

    yield* logAuditEventEffect({
      userId: input.actorId,
      action: 'tenancy.workspace.upgrade',
      organizationId: input.organizationId,
      module: 'tenancy',
      resource: 'org_governance',
      resourceId: input.organizationId,
      metadata: { from: 'personal', to: 'organization', newName: input.newName ?? null },
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });
  });

/** Trouve l'espace personnel d'un utilisateur (s'il existe). */
export const findPersonalWorkspace = (userId: string) =>
  dbTry('tenancy.findPersonalWorkspace', async () => {
    const rows = await getDrizzle()
      .select({
        organizationId: organization.id,
        slug: organization.slug,
        name: organization.name,
        kind: orgGovernance.kind,
      })
      .from(orgGovernance)
      .innerJoin(organization, eq(organization.id, orgGovernance.organizationId))
      .where(and(eq(orgGovernance.ownerUserId, userId), eq(orgGovernance.kind, 'personal')))
      .limit(1);
    return rows[0] ?? null;
  });

/** Hook d'inscription : crée l'espace personnel uniquement si le profil de déploiement l'autorise. */
export const ensurePersonalWorkspaceOnSignUp = (input: {
  readonly id: string;
  readonly name?: string | null;
  readonly email?: string | null;
}) =>
  Effect.gen(function* () {
    const { getDeploymentProfile, deploymentUiFlags } = yield* Effect.promise(() => import('./deployment'));
    const settings = yield* getDeploymentProfile();
    const flags = deploymentUiFlags(settings);
    if (!flags.createPersonalOnSignUp) return null;
    return yield* ensurePersonalWorkspace(input);
  });
