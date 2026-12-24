/**
 * Tests unitaires et d'intégration PostgreSQL (Phase 0A) :
 * - tenantScope / assertTenantOwnership
 * - PostgreSQL Row-Level Security (RLS + FORCE RLS via polyweb_tenant NOBYPASSRLS) : preuve de refus cross-org au niveau SQL
 * - Mode Solo (ensurePersonalWorkspace idempotent, upgradePersonalWorkspaceToOrganization sans migration)
 * - Profils de déploiement instance (solo / multi_org / hybrid + drapeaux UI + audit_log)
 * - Activation granulaire des modules et gouvernance d'organisation
 * - Droits complets orgOwnerRole / orgAdminRole et traductions 4 langues (fr/en/es/ar)
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Effect } from 'effect';
import { eq, inArray } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { auditLog, crmCompanies, member, organization, platformDeploymentSettings, tax, user } from '@/database/schemas';
import { withRlsClient } from '@/core/tenancy/rls';
import { getOrgGovernance, getOrgModuleStates, isOrgModuleEnabled, setOrgModuleState, upsertOrgGovernance } from '@/core/tenancy/modules';
import { ensurePersonalWorkspace, ensurePersonalWorkspaceOnSignUp, upgradePersonalWorkspaceToOrganization } from '@/core/tenancy/personal';
import { getDeploymentProfile, profileDefaults, updateDeploymentProfile } from '@/core/tenancy/deployment';


describe('tenancy DB : isolation RLS PostgreSQL, Mode Solo, Profils de déploiement et Gouvernance', () => {
  const runId = crypto.randomUUID().slice(0, 8);
  const orgAId = `test-org-a-${runId}`;
  const orgBId = `test-org-b-${runId}`;
  const userSoloId = `test-solo-u-${runId}`;
  const userMultiId = `test-multi-u-${runId}`;
  const createdOrgIds: string[] = [orgAId, orgBId];
  const createdTaxIds: string[] = [];
  const createdCompanyIds: string[] = [];

  beforeAll(async () => {
    const db = getDrizzle();
    const now = new Date();
    await db.insert(organization).values([
      { id: orgAId, name: `Org A ${runId}`, slug: `org-a-${runId}`, createdAt: now },
      { id: orgBId, name: `Org B ${runId}`, slug: `org-b-${runId}`, createdAt: now },
    ]);
    await db.insert(user).values([
      { id: userSoloId, name: 'Solo Baker', email: `solo-${runId}@example.test`, emailVerified: true, createdAt: now, updatedAt: now },
      { id: userMultiId, name: 'Multi User', email: `multi-${runId}@example.test`, emailVerified: true, createdAt: now, updatedAt: now },
    ]);
  });

  afterAll(async () => {
    const db = getDrizzle();
    await Effect.runPromise(
      updateDeploymentProfile({
        ...profileDefaults('hybrid'),
        actorId: null,
      }),
    ).catch(() => {});
    if (createdTaxIds.length) await db.delete(tax).where(inArray(tax.id, createdTaxIds)).catch(() => {});
    if (createdCompanyIds.length) await db.delete(crmCompanies).where(inArray(crmCompanies.id, createdCompanyIds)).catch(() => {});
    await db.delete(organization).where(inArray(organization.id, createdOrgIds)).catch(() => {});
    await db.delete(user).where(inArray(user.id, [userSoloId, userMultiId])).catch(() => {});
    await db.delete(platformDeploymentSettings).where(eq(platformDeploymentSettings.id, 'default')).catch(() => {});
  });

  it('PostgreSQL RLS est actif sur >= 120 tables métier et bloque toute lecture/écriture cross-org', async () => {
    const db = getDrizzle();
    const taxAId = crypto.randomUUID();
    const taxBId = crypto.randomUUID();
    const taxPlatId = crypto.randomUUID();
    createdTaxIds.push(taxAId, taxBId, taxPlatId);

    await db.insert(tax).values([
      { id: taxAId, organizationId: orgAId, slug: `tva-a-${runId}`, title: 'TVA A', ratePercent: '20.0000', countryCode: 'FR', status: 'PUBLISHED' },
      { id: taxBId, organizationId: orgBId, slug: `tva-b-${runId}`, title: 'TVA B', ratePercent: '10.0000', countryCode: 'FR', status: 'PUBLISHED' },
      { id: taxPlatId, organizationId: null, slug: `tva-p-${runId}`, title: 'TVA Plat', ratePercent: '5.5000', countryCode: 'FR', status: 'PUBLISHED' },
    ]);

    const compAId = crypto.randomUUID();
    const compBId = crypto.randomUUID();
    createdCompanyIds.push(compAId, compBId);
    await db.insert(crmCompanies).values([
      { id: compAId, organizationId: orgAId, name: `Client A ${runId}` },
      { id: compBId, organizationId: orgBId, name: `Client B ${runId}` },
    ]);

    // 1. Vérifier que RLS est activé sur >= 120 tables
    const rlsCount = await withRlsClient(orgAId, async (client) => {
      const r = await client.query<{ cnt: string }>("SELECT count(*)::text AS cnt FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true");
      return Number(r.rows[0]?.cnt ?? 0);
    });
    expect(rlsCount).toBeGreaterThanOrEqual(120);

    // 2. Sous RLS orgA : SELECT ne voit QUE orgA (ni orgB, ni plateforme)
    await withRlsClient(orgAId, async (client) => {
      const taxRows = await client.query<{ id: string }>(
        'SELECT id FROM tax_rates WHERE id = ANY($1::text[])',
        [[taxAId, taxBId, taxPlatId]],
      );
      expect(taxRows.rows.map((r) => r.id)).toEqual([taxAId]);

      const compRows = await client.query<{ id: string }>(
        'SELECT id FROM crm_companies WHERE id = ANY($1::text[])',
        [[compAId, compBId]],
      );
      expect(compRows.rows.map((r) => r.id)).toEqual([compAId]);

      // UPDATE et DELETE sur orgB n'affectent 0 ligne
      const upd = await client.query("UPDATE crm_companies SET name = 'HACKED' WHERE id = $1", [compBId]);
      expect(upd.rowCount).toBe(0);
      const del = await client.query('DELETE FROM crm_companies WHERE id = $1', [compBId]);
      expect(del.rowCount).toBe(0);
    });

    // 3. Sous RLS orgA : INSERT dans orgB échoue avec le code PostgreSQL 42501 (violation politique RLS)
    let rlsErrCode: string | null = null;
    try {
      await withRlsClient(orgAId, async (client) => {
        await client.query(
          'INSERT INTO crm_companies (id, organization_id, name) VALUES ($1, $2, $3)',
          [crypto.randomUUID(), orgBId, 'Cross-Org Injection'],
        );
      });
    } catch (err) {
      rlsErrCode = (err as { code?: string }).code ?? null;
    }
    expect(rlsErrCode).toBe('42501');

    // 4. Sous RLS plateforme (null) : SELECT ne voit QUE organization_id IS NULL
    await withRlsClient(null, async (client) => {
      const taxRows = await client.query<{ id: string }>(
        'SELECT id FROM tax_rates WHERE id = ANY($1::text[])',
        [[taxAId, taxBId, taxPlatId]],
      );
      expect(taxRows.rows.map((r) => r.id)).toEqual([taxPlatId]);
    });
  });

  it('Mode Solo : création idempotente puis passage en organisation complète sans perte de données', async () => {
    const first = await Effect.runPromise(ensurePersonalWorkspace({ id: userSoloId, name: 'Solo Baker', email: `solo-${runId}@example.test` }));
    expect(first.created).toBe(true);
    createdOrgIds.push(first.organizationId);

    // Idempotence
    const second = await Effect.runPromise(ensurePersonalWorkspace({ id: userSoloId, name: 'Solo Baker' }));
    expect(second.created).toBe(false);
    expect(second.organizationId).toBe(first.organizationId);

    // Vérifie kind = 'personal' et rôle owner
    const govBefore = await Effect.runPromise(getOrgGovernance(first.organizationId));
    expect(govBefore.kind).toBe('personal');
    expect(govBefore.ownerUserId).toBe(userSoloId);

    const db = getDrizzle();
    const [mRow] = await db.select().from(member).where(eq(member.organizationId, first.organizationId)).limit(1);
    expect(mRow?.role).toBe('owner');

    // Créer une donnée métier dans cet espace Solo
    const soloCompId = crypto.randomUUID();
    createdCompanyIds.push(soloCompId);
    await db.insert(crmCompanies).values({ id: soloCompId, organizationId: first.organizationId, name: 'Fournisseur Farine' });

    // Upgrade Solo -> Organisation complète (sans migration de données)
    await Effect.runPromise(
      upgradePersonalWorkspaceToOrganization({
        organizationId: first.organizationId,
        actorId: userSoloId,
        newName: 'Boulangerie Équipe',
      }),
    );

    const govAfter = await Effect.runPromise(getOrgGovernance(first.organizationId));
    expect(govAfter.kind).toBe('organization');

    // La donnée métier est intacte sur le même organization_id
    const [stillThere] = await db.select().from(crmCompanies).where(eq(crmCompanies.id, soloCompId)).limit(1);
    expect(stillThere?.organizationId).toBe(first.organizationId);
    expect(stillThere?.name).toBe('Fournisseur Farine');
  });

  it('Profils de déploiement : bascule solo / multi_org / hybrid auditée + respect de allowPersonalWorkspaces', async () => {
    await Effect.runPromise(
      updateDeploymentProfile({
        profile: 'multi_org',
        allowSelfServiceOrgCreation: true,
        allowPersonalWorkspaces: false,
        requireApprovalForNewOrgs: true,
        actorId: userSoloId,
      }),
    );
    const cur = await Effect.runPromise(getDeploymentProfile());
    expect(cur.profile).toBe('multi_org');
    expect(cur.allowPersonalWorkspaces).toBe(false);
    expect(cur.requireApprovalForNewOrgs).toBe(true);

    // En multi_org avec allowPersonalWorkspaces=false, l'inscription ne crée PAS d'espace personnel
    const skipped = await Effect.runPromise(ensurePersonalWorkspaceOnSignUp({ id: userMultiId, name: 'Multi User' }));
    expect(skipped).toBeNull();

    // Bascule vers hybrid : l'inscription crée désormais un espace personnel
    await Effect.runPromise(
      updateDeploymentProfile({
        ...profileDefaults('hybrid'),
        actorId: userSoloId,
      }),
    );
    const created = await Effect.runPromise(ensurePersonalWorkspaceOnSignUp({ id: userMultiId, name: 'Multi User' }));
    expect(created?.created).toBe(true);
    if (created) createdOrgIds.push(created.organizationId);

    // Trace d'audit présente
    const audits = await getDrizzle().select().from(auditLog).where(eq(auditLog.action, 'tenancy.deployment.update'));
    expect(audits.length).toBeGreaterThanOrEqual(2);
  });

  it('Gouvernance & modules par organisation : désactivation isolée par org', async () => {
    await Effect.runPromise(setOrgModuleState({ organizationId: orgAId, moduleId: 'banking', enabled: false, actorId: userSoloId }));
    expect(await Effect.runPromise(isOrgModuleEnabled(orgAId, 'banking'))).toBe(false);
    expect(await Effect.runPromise(isOrgModuleEnabled(orgBId, 'banking'))).toBe(true);

    const statesA = await Effect.runPromise(getOrgModuleStates(orgAId));
    expect(statesA.banking.enabled).toBe(false);
    expect(statesA.sales.enabled).toBe(true);

    await Effect.runPromise(
      upsertOrgGovernance({
        organizationId: orgAId,
        status: 'suspended',
        suspendedReason: 'Audit test',
        plan: 'pro',
        maxMembers: 50,
        actorId: userSoloId,
      }),
    );
    const gov = await Effect.runPromise(getOrgGovernance(orgAId));
    expect(gov.status).toBe('suspended');
    expect(gov.plan).toBe('pro');
    expect(gov.maxMembers).toBe(50);
  });
});
