/**
 * Profil de déploiement de l'instance (Phase 0A) :
 * - 'solo' : instance mono-propriétaire (ex. un artisan/boulanger), toute l'UI multi-org masquée ;
 * - 'multi_org' : collectivité / place multi-organisations, espace personnel uniquement si autorisé ;
 * - 'hybrid' : organisations et espaces personnels Solo coexistent (défaut).
 *
 * Bascule à chaud dans la console Super-Admin sans aucune migration de données (traçabilité audit_log).
 */
import { Effect } from 'effect';
import { eq } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { DEPLOYMENT_PROFILES, platformDeploymentSettings, type DeploymentProfile } from './schema';
import { dbTry } from '@/lib/effect/run';
import { logAuditEventEffect } from '@/lib/audit';

export const DEPLOYMENT_SINGLETON_ID = 'default';

export interface DeploymentSettingsView {
  readonly profile: DeploymentProfile;
  readonly allowSelfServiceOrgCreation: boolean;
  readonly allowPersonalWorkspaces: boolean;
  readonly requireApprovalForNewOrgs: boolean;
  readonly defaultSoloOrgId: string | null;
}

export interface DeploymentUiFlags {
  readonly showMultiOrgUi: boolean;
  readonly showOrgSwitcher: boolean;
  readonly showOrgCreation: boolean;
  readonly showMembersUi: boolean;
  readonly showSoloUpgradeCta: boolean;
  readonly createPersonalOnSignUp: boolean;
  readonly requireApprovalForNewOrgs: boolean;
}

export function isDeploymentProfile(value: string | undefined | null): value is DeploymentProfile {
  return typeof value === 'string' && (DEPLOYMENT_PROFILES as readonly string[]).includes(value);
}

/** Défauts sensés selon le profil de déploiement. */
export function profileDefaults(profile: DeploymentProfile): DeploymentSettingsView {
  switch (profile) {
    case 'solo':
      return {
        profile: 'solo',
        allowSelfServiceOrgCreation: false,
        allowPersonalWorkspaces: true,
        requireApprovalForNewOrgs: false,
        defaultSoloOrgId: null,
      };
    case 'multi_org':
      return {
        profile: 'multi_org',
        allowSelfServiceOrgCreation: true,
        allowPersonalWorkspaces: false,
        requireApprovalForNewOrgs: false,
        defaultSoloOrgId: null,
      };
    case 'hybrid':
    default:
      return {
        profile: 'hybrid',
        allowSelfServiceOrgCreation: true,
        allowPersonalWorkspaces: true,
        requireApprovalForNewOrgs: false,
        defaultSoloOrgId: null,
      };
  }
}

/** Profil initial issu de l'environnement (POLYWEB_DEPLOYMENT_PROFILE, défaut 'hybrid'). */
export function envDefaultDeploymentSettings(): DeploymentSettingsView {
  const raw = process.env.POLYWEB_DEPLOYMENT_PROFILE?.trim();
  const profile: DeploymentProfile = isDeploymentProfile(raw) ? raw : 'hybrid';
  return profileDefaults(profile);
}

/** Drapeaux d'interface et de comportement dérivés du profil actif (fonction pure testable). */
export function deploymentUiFlags(settings: DeploymentSettingsView): DeploymentUiFlags {
  const isSoloInstance = settings.profile === 'solo';
  return {
    showMultiOrgUi: !isSoloInstance,
    showOrgSwitcher: !isSoloInstance,
    showOrgCreation: !isSoloInstance && settings.allowSelfServiceOrgCreation,
    showMembersUi: !isSoloInstance,
    showSoloUpgradeCta: !isSoloInstance,
    createPersonalOnSignUp: isSoloInstance || settings.allowPersonalWorkspaces,
    requireApprovalForNewOrgs: !isSoloInstance && settings.requireApprovalForNewOrgs,
  };
}

/** Lit le profil de déploiement effectif (base de données, sinon env/défaut). */
export const getDeploymentProfile = (): Effect.Effect<DeploymentSettingsView> =>
  dbTry('tenancy.getDeploymentProfile', () =>
    getDrizzle()
      .select()
      .from(platformDeploymentSettings)
      .where(eq(platformDeploymentSettings.id, DEPLOYMENT_SINGLETON_ID))
      .limit(1),
  ).pipe(
    Effect.map((rows): DeploymentSettingsView => {
      const r = rows[0];
      if (!r) return envDefaultDeploymentSettings();
      return {
        profile: isDeploymentProfile(r.profile) ? r.profile : 'hybrid',
        allowSelfServiceOrgCreation: r.allowSelfServiceOrgCreation,
        allowPersonalWorkspaces: r.allowPersonalWorkspaces,
        requireApprovalForNewOrgs: r.requireApprovalForNewOrgs,
        defaultSoloOrgId: r.defaultSoloOrgId ?? null,
      };
    }),
    Effect.orElseSucceed(() => envDefaultDeploymentSettings()),
  );

/** Met à jour le profil de déploiement de l'instance (audité dans audit_log). */
export const updateDeploymentProfile = (input: {
  readonly profile: DeploymentProfile;
  readonly allowSelfServiceOrgCreation: boolean;
  readonly allowPersonalWorkspaces: boolean;
  readonly requireApprovalForNewOrgs: boolean;
  readonly defaultSoloOrgId?: string | null;
  readonly actorId: string | null;
  readonly ipAddress?: string | null;
  readonly userAgent?: string | null;
}) =>
  Effect.gen(function* () {
    const now = new Date();
    yield* dbTry('tenancy.updateDeploymentProfile', () =>
      getDrizzle()
        .insert(platformDeploymentSettings)
        .values({
          id: DEPLOYMENT_SINGLETON_ID,
          profile: input.profile,
          allowSelfServiceOrgCreation: input.allowSelfServiceOrgCreation,
          allowPersonalWorkspaces: input.allowPersonalWorkspaces,
          requireApprovalForNewOrgs: input.requireApprovalForNewOrgs,
          defaultSoloOrgId: input.defaultSoloOrgId ?? null,
          updatedBy: input.actorId,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [platformDeploymentSettings.id],
          set: {
            profile: input.profile,
            allowSelfServiceOrgCreation: input.allowSelfServiceOrgCreation,
            allowPersonalWorkspaces: input.allowPersonalWorkspaces,
            requireApprovalForNewOrgs: input.requireApprovalForNewOrgs,
            ...(input.defaultSoloOrgId !== undefined ? { defaultSoloOrgId: input.defaultSoloOrgId } : {}),
            updatedBy: input.actorId,
            updatedAt: now,
          },
        }),
    );

    yield* logAuditEventEffect({
      userId: input.actorId,
      action: 'tenancy.deployment.update',
      organizationId: null,
      module: 'tenancy',
      resource: 'platform_deployment_settings',
      resourceId: DEPLOYMENT_SINGLETON_ID,
      metadata: {
        profile: input.profile,
        allowSelfServiceOrgCreation: input.allowSelfServiceOrgCreation,
        allowPersonalWorkspaces: input.allowPersonalWorkspaces,
        requireApprovalForNewOrgs: input.requireApprovalForNewOrgs,
      },
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });
  });
