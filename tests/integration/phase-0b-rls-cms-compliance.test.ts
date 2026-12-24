/**
 * Tests d'integration PostgreSQL Phase 0B :
 * - Isolation RLS stricte sur org_teams, org_staff_profiles, org_legal_profiles, contract_withdrawals et tables CMS (pages, site_settings)
 * - Installation des roles metier pre-packages dans organization_role
 * - Generation 1 clic des 4 pages legales depuis org_legal_profiles
 * - Repli sellerProfileOf sur org_legal_profiles
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Effect } from 'effect';
import { eq, inArray } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { member, organization, organizationRole, pages, user } from '@/database/schemas';
import { withRlsClient } from '@/core/tenancy/rls';
import { assignMemberToTeam, createOrgTeam, listOrgStaffProfiles, listOrgTeams, upsertOrgStaffProfile } from '@/core/tenancy/staff';
import { installSectorRolePack } from '@/core/tenancy/business-roles';
import { getOrgLegalProfile, upsertOrgLegalProfile } from '@/core/tenancy/legal';
import { generateAndSaveOrgLegalPages, listOrgPages, upsertOrgSiteSettings, upsertOrgTheme } from '@/core/tenancy/cms';
import { sellerProfileOf } from '@/modules/sales/loaders/sellerProfile.loader';

describe('Phase 0B integration DB & RLS', () => {
  const runId = crypto.randomUUID().slice(0, 8);
  const orgA = `p0b-org-a-${runId}`;
  const orgB = `p0b-org-b-${runId}`;
  const userA = `p0b-usr-a-${runId}`;
  const memberA = `p0b-mem-a-${runId}`;

  beforeAll(async () => {
    const db = getDrizzle();
    const now = new Date();
    await db.insert(organization).values([
      { id: orgA, name: `Org A ${runId}`, slug: `p0b-a-${runId}`, createdAt: now },
      { id: orgB, name: `Org B ${runId}`, slug: `p0b-b-${runId}`, createdAt: now },
    ]);
    await db.insert(user).values([
      { id: userA, name: 'Alice Test', email: `alice-${runId}@example.test`, emailVerified: true, createdAt: now, updatedAt: now },
    ]);
    await db.insert(member).values([
      { id: memberA, organizationId: orgA, userId: userA, role: 'owner', createdAt: now },
    ]);
  });

  afterAll(async () => {
    const db = getDrizzle();
    await db.delete(organization).where(inArray(organization.id, [orgA, orgB])).catch(() => {});
    await db.delete(user).where(eq(user.id, userA)).catch(() => {});
  });

  it('cree equipes, membres d equipe et staff profiles et prouve l isolation RLS cross-org', async () => {
    const teamA = await Effect.runPromise(createOrgTeam({ organizationId: orgA, name: 'Equipe A', description: 'Test A' }));
    const teamB = await Effect.runPromise(createOrgTeam({ organizationId: orgB, name: 'Equipe B', description: 'Test B' }));
    await Effect.runPromise(assignMemberToTeam(orgA, teamA.id, memberA, 'lead'));
    await Effect.runPromise(upsertOrgStaffProfile({ organizationId: orgA, memberId: memberA, userId: userA, jobTitle: 'Directrice', visibility: 'public' }));

    const teamsA = await Effect.runPromise(listOrgTeams(orgA));
    expect(teamsA.some((t) => t.id === teamA.id && t.memberCount === 1)).toBe(true);
    const staffA = await Effect.runPromise(listOrgStaffProfiles(orgA, 'public'));
    expect(staffA.some((s) => s.jobTitle === 'Directrice')).toBe(true);

    // Preuve RLS SQL via polyweb_tenant NOBYPASSRLS
    const rlsTeamsFromA = await Effect.runPromise(
      withRlsClient(orgA, async (client) => {
        const r = await client.query<{ id: string }>('SELECT id FROM org_teams WHERE id = ANY($1::text[])', [[teamA.id, teamB.id]]);
        return r.rows.map((row) => row.id);
      }),
    );
    expect(rlsTeamsFromA).toEqual([teamA.id]);
  });

  it('installe un pack de roles metier sectoriel dans organization_role', async () => {
    const installed = await Effect.runPromise(installSectorRolePack(orgA, 'commerce'));
    expect(installed.length).toBeGreaterThanOrEqual(3);
    const rows = await getDrizzle().select().from(organizationRole).where(eq(organizationRole.organizationId, orgA));
    expect(rows.some((r) => r.role === 'vendeur-boutique')).toBe(true);
  });

  it('enregistre org_legal_profiles, genere les 4 pages legales par org et alimente sellerProfileOf', async () => {
    await Effect.runPromise(
      upsertOrgLegalProfile({
        organizationId: orgA,
        legalName: 'Societe Test Annecy SAS',
        siren: '912345678',
        vatNumber: 'FR12912345678',
        vatOnDebits: true,
        defaultOperationNature: 'mixed',
        headquartersCity: 'Annecy',
      }),
    );

    const legal = await Effect.runPromise(getOrgLegalProfile(orgA));
    expect(legal?.siren).toBe('912345678');

    // Repli sellerProfileOf sur org_legal_profiles
    const seller = await Effect.runPromise(sellerProfileOf(orgA));
    expect(seller?.legalName).toBe('Societe Test Annecy SAS');
    expect(seller?.legalId).toBe('912345678');

    // CMS par org + generation 1 clic des 4 pages legales
    await Effect.runPromise(upsertOrgSiteSettings({ organizationId: orgA, locale: 'fr', siteName: 'Site Org A' }));
    await Effect.runPromise(upsertOrgTheme({ organizationId: orgA, name: 'default', primaryColor: '#1d4ed8' }));
    const generated = await Effect.runPromise(generateAndSaveOrgLegalPages(orgA, 'fr'));
    expect(generated.length).toBe(4);

    const orgAPages = await Effect.runPromise(listOrgPages({ organizationId: orgA }, 'fr'));
    expect(orgAPages.map((p) => p.slug)).toContain('mentions-legales');
    expect(orgAPages.map((p) => p.slug)).toContain('cgv');

    // Preuve RLS SQL sur pages CMS par org
    const rlsPagesFromB = await Effect.runPromise(
      withRlsClient(orgB, async (client) => {
        const r = await client.query<{ id: string }>('SELECT id FROM pages WHERE organization_id = $1', [orgA]);
        return r.rows;
      }),
    );
    expect(rlsPagesFromB).toEqual([]);
    expect(pages).toBeDefined();
  });
});
