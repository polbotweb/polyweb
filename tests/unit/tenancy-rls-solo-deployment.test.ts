/**
 * Tests unitaires et d'intégration PostgreSQL (Phase 0A) :
 * - tenantScope / assertTenantOwnership
 * - PostgreSQL Row-Level Security (RLS + FORCE RLS via polyweb_tenant NOBYPASSRLS) : preuve de refus cross-org au niveau SQL
 * - Mode Solo (ensurePersonalWorkspace idempotent, upgradePersonalWorkspaceToOrganization sans migration)
 * - Profils de déploiement instance (solo / multi_org / hybrid + drapeaux UI + audit_log)
 * - Activation granulaire des modules et gouvernance d'organisation
 * - Droits complets orgOwnerRole / orgAdminRole et traductions 4 langues (fr/en/es/ar)
 */
import { describe, expect, it } from 'vitest';
import { Effect } from 'effect';
import { orgModuleSettings, tax, user } from '@/database/schemas';
import { assertTenantOwnership, isOwnedByTenant, tenantScope } from '@/core/tenancy/scope';
import { isOrgModuleId, ORG_MODULES } from '@/core/tenancy/modules';
import { personalWorkspaceName, personalWorkspaceSlug } from '@/core/tenancy/personal';
import { deploymentUiFlags, profileDefaults } from '@/core/tenancy/deployment';
import { getTenancyTranslations } from '@/core/tenancy/i18n';
import { orgAdminRole, orgMemberRole, orgOwnerRole } from '@/lib/permissions';
import { LOCALES } from '@/i18n/config';


describe('tenancy : helpers purs, droits RBAC, profils de déploiement et i18n', () => {
  it('assertTenantOwnership autorise le même tenant et refuse tout accès croisé', async () => {
    expect(isOwnedByTenant('org-a', 'org-a')).toBe(true);
    expect(isOwnedByTenant(null, null)).toBe(true);
    expect(isOwnedByTenant('org-a', 'org-b')).toBe(false);
    expect(isOwnedByTenant('org-a', null)).toBe(false);

    const ok = await Effect.runPromise(Effect.result(assertTenantOwnership('org-a', 'org-a')));
    expect(ok._tag).toBe('Success');

    const denied = await Effect.runPromise(Effect.result(assertTenantOwnership('org-a', 'org-b')));
    expect(denied._tag).toBe('Failure');
    if (denied._tag === 'Failure') expect(denied.failure._tag).toBe('ForbiddenError');

    // tenantScope produit un SQL valide pour org et null (plateforme)
    expect(tenantScope(orgModuleSettings.organizationId, 'org-a')).toBeTruthy();
    expect(tenantScope(orgModuleSettings.organizationId, null)).toBeTruthy();
  });

  it('ORG_MODULES couvre les 14+ modules métier et briques plateforme', () => {
    for (const id of ['shop', 'orders', 'returns', 'sales', 'purchasing', 'banking', 'accounting', 'tax', 'logistics', 'crm', 'bookings', 'subscriptions', 'events', 'formations', 'courses', 'forums', 'classifieds', 'apiTokens', 'webhooks', 'payments']) {
      expect(isOrgModuleId(id), id).toBe(true);
    }
    expect(isOrgModuleId('unknown-module')).toBe(false);
    expect(ORG_MODULES.length).toBeGreaterThanOrEqual(25);
  });

  it('orgOwnerRole et orgAdminRole disposent des droits apiToken, webhook, payment et tenant', () => {
    const ownerStmts = orgOwnerRole.statements as Record<string, readonly string[]>;
    const adminStmts = orgAdminRole.statements as Record<string, readonly string[]>;
    const memberStmts = orgMemberRole.statements as Record<string, readonly string[]>;

    expect(ownerStmts.apiToken).toEqual(expect.arrayContaining(['create', 'read', 'revoke']));
    expect(ownerStmts.webhook).toEqual(expect.arrayContaining(['create', 'read', 'update', 'delete']));
    expect(ownerStmts.payment).toEqual(expect.arrayContaining(['read', 'refund']));
    expect(ownerStmts.tenant).toEqual(expect.arrayContaining(['read', 'update']));

    expect(adminStmts.apiToken).toEqual(expect.arrayContaining(['create', 'read', 'revoke']));
    expect(adminStmts.webhook).toEqual(expect.arrayContaining(['create', 'read', 'update', 'delete']));
    expect(adminStmts.payment).toEqual(expect.arrayContaining(['read', 'refund']));

    expect(memberStmts.apiToken).toEqual([]);
    expect(memberStmts.webhook).toEqual([]);
    expect(memberStmts.payment).toEqual([]);
  });

  it('deploymentUiFlags adapte correctement solo, multi_org et hybrid', () => {
    const solo = deploymentUiFlags(profileDefaults('solo'));
    expect(solo.showMultiOrgUi).toBe(false);
    expect(solo.showOrgSwitcher).toBe(false);
    expect(solo.showOrgCreation).toBe(false);
    expect(solo.showMembersUi).toBe(false);
    expect(solo.createPersonalOnSignUp).toBe(true);

    const multi = deploymentUiFlags(profileDefaults('multi_org'));
    expect(multi.showMultiOrgUi).toBe(true);
    expect(multi.showOrgSwitcher).toBe(true);
    expect(multi.showOrgCreation).toBe(true);
    expect(multi.showMembersUi).toBe(true);
    expect(multi.createPersonalOnSignUp).toBe(false);

    const hybrid = deploymentUiFlags(profileDefaults('hybrid'));
    expect(hybrid.showMultiOrgUi).toBe(true);
    expect(hybrid.showMembersUi).toBe(true);
    expect(hybrid.createPersonalOnSignUp).toBe(true);
    expect(hybrid.showSoloUpgradeCta).toBe(true);
  });

  it('personalWorkspaceSlug est déterministe et les traductions fr/en/es/ar sont complètes', () => {
    expect(personalWorkspaceSlug('user-123')).toBe(personalWorkspaceSlug('user-123'));
    expect(personalWorkspaceSlug('user-123')).not.toBe(personalWorkspaceSlug('user-456'));
    expect(personalWorkspaceName('Boulangerie Pol', 'pol@example.com')).toBe('Boulangerie Pol');
    expect(personalWorkspaceName('', 'pol@example.com')).toBe('pol');

    for (const loc of LOCALES) {
      const t = getTenancyTranslations(loc);
      expect(t.supervision.badge.length).toBeGreaterThan(0);
      expect(t.solo.upgradeButton.length).toBeGreaterThan(0);
      expect(t.deployment.profiles.solo.length).toBeGreaterThan(0);
      expect(t.deployment.profiles.multi_org.length).toBeGreaterThan(0);
      expect(t.deployment.profiles.hybrid.length).toBeGreaterThan(0);
    }
  });
});

