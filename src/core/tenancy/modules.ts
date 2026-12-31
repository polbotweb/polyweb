/**
 * Registre des modules activables par organisation et gouvernance multi-organisations (Phase 0A).
 *
 * Prêt-à-porter sur mesure : chaque organisation dispose par défaut de tous les modules,
 * et le Super-Admin peut activer / désactiver chaque module de façon granulaire ou suspendre
 * une organisation avec traçabilité complète en audit_log.
 */
import { Effect } from 'effect';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { member, organization, sites } from '@/database/schemas';
import { orgGovernance, orgModuleSettings, type OrgGovernanceRow, type OrgGovernanceStatus, type OrgKind, type OrgPlan } from './schema';
import type { PermissionSet } from '@/core/permissions/tenant';
import { dbTry } from '@/lib/effect/run';
import { logAuditEventEffect } from '@/lib/audit';

export type OrgModuleGroup = 'commerce' | 'finance' | 'operations' | 'content' | 'community' | 'platform';

export interface OrgModuleDefinition {
  readonly id: OrgModuleId;
  readonly group: OrgModuleGroup;
  readonly permission: PermissionSet;
  readonly defaultEnabled: boolean;
  readonly subpage: string;
}

export const ORG_MODULES = [
  // Commerce
  { id: 'shop', group: 'commerce', permission: { shop: ['read'] }, defaultEnabled: true, subpage: 'shop' },
  { id: 'orders', group: 'commerce', permission: { shop: ['read'] }, defaultEnabled: true, subpage: 'orders' },
  { id: 'returns', group: 'commerce', permission: { shop: ['read'] }, defaultEnabled: true, subpage: 'returns' },
  { id: 'subscriptions', group: 'commerce', permission: { subscriptions: ['read'] }, defaultEnabled: true, subpage: 'subscriptions' },
  { id: 'bookings', group: 'commerce', permission: { bookings: ['read'] }, defaultEnabled: true, subpage: 'bookings' },
  // Finance
  { id: 'sales', group: 'finance', permission: { sales: ['read'] }, defaultEnabled: true, subpage: 'sales' },
  { id: 'purchasing', group: 'finance', permission: { purchasing: ['read'] }, defaultEnabled: true, subpage: 'purchasing' },
  { id: 'banking', group: 'finance', permission: { banking: ['read'] }, defaultEnabled: true, subpage: 'banking' },
  { id: 'einvoicing', group: 'finance', permission: { einvoicing: ['read'] }, defaultEnabled: true, subpage: 'einvoicing' },
  { id: 'accounting', group: 'finance', permission: { accounting: ['read'] }, defaultEnabled: true, subpage: 'accounting' },
  { id: 'tax', group: 'finance', permission: { tax: ['read'] }, defaultEnabled: true, subpage: 'tax' },
  // Opérations & CRM
  { id: 'logistics', group: 'operations', permission: { logistics: ['read'] }, defaultEnabled: true, subpage: 'logistics' },
  { id: 'crm', group: 'operations', permission: { crm: ['read'] }, defaultEnabled: true, subpage: 'crm' },
  // Contenu & Formation
  { id: 'blog', group: 'content', permission: { blog: ['read'] }, defaultEnabled: true, subpage: 'blog' },
  { id: 'services', group: 'content', permission: { services: ['read'] }, defaultEnabled: true, subpage: 'services' },
  { id: 'events', group: 'content', permission: { events: ['read'] }, defaultEnabled: true, subpage: 'events' },
  { id: 'formations', group: 'content', permission: { formations: ['read'] }, defaultEnabled: true, subpage: 'formations' },
  { id: 'courses', group: 'content', permission: { courses: ['read'] }, defaultEnabled: true, subpage: 'courses' },
  { id: 'media', group: 'content', permission: { media: ['read'] }, defaultEnabled: true, subpage: 'media' },
  // Communauté
  { id: 'forums', group: 'community', permission: { forums: ['read'] }, defaultEnabled: true, subpage: 'forums' },
  { id: 'classifieds', group: 'community', permission: { classifieds: ['read'] }, defaultEnabled: true, subpage: 'classifieds' },
  { id: 'moderation', group: 'community', permission: { moderation: ['read'] }, defaultEnabled: true, subpage: 'moderation' },
  // Outils & Plateforme
  { id: 'exports', group: 'platform', permission: { exports: ['run'] }, defaultEnabled: true, subpage: 'exports' },
  { id: 'imports', group: 'platform', permission: { imports: ['run'] }, defaultEnabled: true, subpage: 'imports' },
  { id: 'search', group: 'platform', permission: { search: ['read'] }, defaultEnabled: true, subpage: 'search' },
  { id: 'operations', group: 'platform', permission: { ops: ['read'] }, defaultEnabled: true, subpage: 'operations' },
  { id: 'apiTokens', group: 'platform', permission: { apiToken: ['read'] }, defaultEnabled: true, subpage: 'api-tokens' },
  { id: 'webhooks', group: 'platform', permission: { webhook: ['read'] }, defaultEnabled: true, subpage: 'webhooks' },
  { id: 'payments', group: 'platform', permission: { payment: ['read'] }, defaultEnabled: true, subpage: 'payments' },
] as const satisfies readonly {
  readonly id: string;
  readonly group: OrgModuleGroup;
  readonly permission: PermissionSet;
  readonly defaultEnabled: boolean;
  readonly subpage: string;
}[];

export type OrgModuleId = (typeof ORG_MODULES)[number]['id'];

export const ORG_MODULE_IDS: readonly OrgModuleId[] = ORG_MODULES.map((m) => m.id);

export function isOrgModuleId(value: string): value is OrgModuleId {
  return (ORG_MODULE_IDS as readonly string[]).includes(value);
}

export function getOrgModuleDef(id: OrgModuleId): OrgModuleDefinition {
  return ORG_MODULES.find((m) => m.id === id)!;
}

export interface OrgModuleState {
  readonly enabled: boolean;
  readonly config: Record<string, unknown>;
}

/** Retourne l'état effectif (enabled + config) de chaque module pour une organisation. */
export const getOrgModuleStates = (organizationId: string) =>
  dbTry('tenancy.getOrgModuleStates', () =>
    getDrizzle().select().from(orgModuleSettings).where(eq(orgModuleSettings.organizationId, organizationId)),
  ).pipe(
    Effect.map((rows) => {
      const byId = new Map(rows.map((r) => [r.moduleId, r]));
      const out = {} as Record<OrgModuleId, OrgModuleState>;
      for (const mod of ORG_MODULES) {
        const row = byId.get(mod.id);
        out[mod.id] = {
          enabled: row ? row.enabled : mod.defaultEnabled,
          config: (row?.config as Record<string, unknown> | undefined) ?? {},
        };
      }
      return out;
    }),
  );

/** Vérifie si un module est activé pour une organisation (défaut true si aucune ligne). */
export const isOrgModuleEnabled = (organizationId: string, moduleId: OrgModuleId) =>
  dbTry('tenancy.isOrgModuleEnabled', () =>
    getDrizzle()
      .select({ enabled: orgModuleSettings.enabled })
      .from(orgModuleSettings)
      .where(and(eq(orgModuleSettings.organizationId, organizationId), eq(orgModuleSettings.moduleId, moduleId)))
      .limit(1),
  ).pipe(Effect.map((rows) => (rows[0] ? rows[0].enabled : getOrgModuleDef(moduleId).defaultEnabled)));

/** Active ou désactive un module pour une organisation (avec journal d'audit). */
export const setOrgModuleState = (input: {
  organizationId: string;
  moduleId: OrgModuleId;
  enabled: boolean;
  config?: Record<string, unknown>;
  actorId: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) =>
  Effect.gen(function* () {
    const now = new Date();
    yield* dbTry('tenancy.setOrgModuleState', () =>
      getDrizzle()
        .insert(orgModuleSettings)
        .values({
          organizationId: input.organizationId,
          moduleId: input.moduleId,
          enabled: input.enabled,
          config: input.config ?? {},
          updatedBy: input.actorId,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [orgModuleSettings.organizationId, orgModuleSettings.moduleId],
          set: {
            enabled: input.enabled,
            ...(input.config !== undefined ? { config: input.config } : {}),
            updatedBy: input.actorId,
            updatedAt: now,
          },
        }),
    );
    yield* logAuditEventEffect({
      userId: input.actorId,
      action: 'tenancy.module.toggle',
      organizationId: input.organizationId,
      module: 'tenancy',
      resource: 'org_module_settings',
      resourceId: input.moduleId,
      metadata: { moduleId: input.moduleId, enabled: input.enabled },
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });
  });

export interface OrgGovernanceView {
  readonly organizationId: string;
  readonly kind: OrgKind;
  readonly ownerUserId: string | null;
  readonly status: OrgGovernanceStatus;
  readonly suspendedReason: string | null;
  readonly suspendedAt: Date | null;
  readonly plan: OrgPlan;
  readonly maxMembers: number | null;
  readonly maxStorageMb: number | null;
  readonly maxApiRequestsPerDay: number | null;
  readonly notes: string | null;
}

const defaultGovernance = (organizationId: string): OrgGovernanceView => ({
  organizationId,
  kind: 'organization',
  ownerUserId: null,
  status: 'active',
  suspendedReason: null,
  suspendedAt: null,
  plan: 'standard',
  maxMembers: null,
  maxStorageMb: null,
  maxApiRequestsPerDay: null,
  notes: null,
});

const toGovernanceView = (row: OrgGovernanceRow): OrgGovernanceView => ({
  organizationId: row.organizationId,
  kind: row.kind ?? 'organization',
  ownerUserId: row.ownerUserId ?? null,
  status: row.status,
  suspendedReason: row.suspendedReason ?? null,
  suspendedAt: row.suspendedAt ?? null,
  plan: row.plan,
  maxMembers: row.maxMembers ?? null,
  maxStorageMb: row.maxStorageMb ?? null,
  maxApiRequestsPerDay: row.maxApiRequestsPerDay ?? null,
  notes: row.notes ?? null,
});

/** Lit la gouvernance d'une organisation (valeurs par défaut sensées si absente). */
export const getOrgGovernance = (organizationId: string) =>
  dbTry('tenancy.getOrgGovernance', () =>
    getDrizzle().select().from(orgGovernance).where(eq(orgGovernance.organizationId, organizationId)).limit(1),
  ).pipe(Effect.map((rows) => (rows[0] ? toGovernanceView(rows[0]) : defaultGovernance(organizationId))));

/** Met à jour le statut, plan et quotas d'une organisation (avec journal d'audit). */
export const upsertOrgGovernance = (input: {
  organizationId: string;
  status: OrgGovernanceStatus;
  suspendedReason?: string | null;
  plan: OrgPlan;
  maxMembers?: number | null;
  maxStorageMb?: number | null;
  maxApiRequestsPerDay?: number | null;
  notes?: string | null;
  actorId: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) =>
  Effect.gen(function* () {
    const now = new Date();
    const isSuspended = input.status === 'suspended';
    yield* dbTry('tenancy.upsertOrgGovernance', () =>
      getDrizzle()
        .insert(orgGovernance)
        .values({
          organizationId: input.organizationId,
          status: input.status,
          suspendedReason: isSuspended ? (input.suspendedReason ?? null) : null,
          suspendedAt: isSuspended ? now : null,
          suspendedBy: isSuspended ? input.actorId : null,
          plan: input.plan,
          maxMembers: input.maxMembers ?? null,
          maxStorageMb: input.maxStorageMb ?? null,
          maxApiRequestsPerDay: input.maxApiRequestsPerDay ?? null,
          notes: input.notes ?? null,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [orgGovernance.organizationId],
          set: {
            status: input.status,
            suspendedReason: isSuspended ? (input.suspendedReason ?? null) : null,
            suspendedAt: isSuspended ? now : null,
            suspendedBy: isSuspended ? input.actorId : null,
            plan: input.plan,
            maxMembers: input.maxMembers ?? null,
            maxStorageMb: input.maxStorageMb ?? null,
            maxApiRequestsPerDay: input.maxApiRequestsPerDay ?? null,
            notes: input.notes ?? null,
            updatedAt: now,
          },
        }),
    );
    yield* logAuditEventEffect({
      userId: input.actorId,
      action: 'tenancy.governance.update',
      organizationId: input.organizationId,
      module: 'tenancy',
      resource: 'org_governance',
      resourceId: input.organizationId,
      metadata: {
        status: input.status,
        plan: input.plan,
        maxMembers: input.maxMembers ?? null,
        maxStorageMb: input.maxStorageMb ?? null,
        maxApiRequestsPerDay: input.maxApiRequestsPerDay ?? null,
      },
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });
  });

export interface SuperAdminOrgRow {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly logo: string | null;
  readonly createdAt: Date;
  readonly memberCount: number;
  readonly siteCount: number;
  readonly ownerName: string | null;
  readonly governance: OrgGovernanceView;
  readonly disabledModulesCount: number;
  readonly totalModulesCount: number;
}

/** Console Super-Admin : liste consolidée des organisations avec gouvernance, quotas, sites et modules. */
export const listOrgsWithGovernance = (limit = 100, offset = 0) =>
  dbTry('tenancy.listOrgsWithGovernance', async () => {
    const db = getDrizzle();
    const ownerNameSq = sql<string | null>`(
      SELECT u.name FROM "member" m
      JOIN "user" u ON u.id = m.user_id
      WHERE m.organization_id = ${organization.id} AND m.role = 'owner'
      LIMIT 1
    )`;
    const siteCountSq = sql<number>`(
      SELECT count(*)::int FROM "sites" s
      WHERE s.organization_id = ${organization.id}
    )`;
    const disabledCountSq = sql<number>`(
      SELECT count(*)::int FROM "org_module_settings" oms
      WHERE oms.organization_id = ${organization.id} AND oms.enabled = false
    )`;

    const rows = await db
      .select({
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        logo: organization.logo,
        createdAt: organization.createdAt,
        memberCount: count(member.id),
        siteCount: siteCountSq,
        ownerName: ownerNameSq,
        disabledModulesCount: disabledCountSq,
        govKind: orgGovernance.kind,
        govOwnerUserId: orgGovernance.ownerUserId,
        govStatus: orgGovernance.status,
        govReason: orgGovernance.suspendedReason,
        govSuspendedAt: orgGovernance.suspendedAt,
        govPlan: orgGovernance.plan,
        govMaxMembers: orgGovernance.maxMembers,
        govMaxStorageMb: orgGovernance.maxStorageMb,
        govMaxApi: orgGovernance.maxApiRequestsPerDay,
        govNotes: orgGovernance.notes,
      })
      .from(organization)
      .leftJoin(member, eq(organization.id, member.organizationId))
      .leftJoin(orgGovernance, eq(organization.id, orgGovernance.organizationId))
      .groupBy(
        organization.id,
        orgGovernance.organizationId,
        orgGovernance.kind,
        orgGovernance.ownerUserId,
        orgGovernance.status,
        orgGovernance.suspendedReason,
        orgGovernance.suspendedAt,
        orgGovernance.plan,
        orgGovernance.maxMembers,
        orgGovernance.maxStorageMb,
        orgGovernance.maxApiRequestsPerDay,
        orgGovernance.notes,
      )
      .orderBy(desc(organization.createdAt))
      .limit(Math.max(1, Math.min(limit, 200)))
      .offset(Math.max(0, offset));

    return rows.map((r): SuperAdminOrgRow => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      logo: r.logo,
      createdAt: r.createdAt,
      memberCount: Number(r.memberCount ?? 0),
      siteCount: Number(r.siteCount ?? 0),
      ownerName: r.ownerName ?? null,
      disabledModulesCount: Number(r.disabledModulesCount ?? 0),
      totalModulesCount: ORG_MODULES.length,
      governance: {
        organizationId: r.id,
        kind: (r.govKind as OrgKind | null) ?? 'organization',
        ownerUserId: r.govOwnerUserId ?? null,
        status: (r.govStatus as OrgGovernanceStatus | null) ?? 'active',
        suspendedReason: r.govReason ?? null,
        suspendedAt: r.govSuspendedAt ?? null,
        plan: (r.govPlan as OrgPlan | null) ?? 'standard',
        maxMembers: r.govMaxMembers ?? null,
        maxStorageMb: r.govMaxStorageMb ?? null,
        maxApiRequestsPerDay: r.govMaxApi ?? null,
        notes: r.govNotes ?? null,
      },
    }));
  });

/** Lit le nombre total de sites sur la plateforme pour les métriques Super-Admin. */
export const getPlatformTenancyMetrics = () =>
  dbTry('tenancy.getPlatformTenancyMetrics', async () => {
    const db = getDrizzle();
    const [[orgRow], [suspendedRow], [memberRow], [siteRow]] = await Promise.all([
      db.select({ value: count() }).from(organization),
      db.select({ value: count() }).from(orgGovernance).where(eq(orgGovernance.status, 'suspended')),
      db.select({ value: count() }).from(member),
      db.select({ value: count() }).from(sites),
    ]);
    const totalOrgs = Number(orgRow?.value ?? 0);
    const suspendedOrgs = Number(suspendedRow?.value ?? 0);
    return {
      totalOrgs,
      activeOrgs: Math.max(0, totalOrgs - suspendedOrgs),
      suspendedOrgs,
      totalMemberships: Number(memberRow?.value ?? 0),
      totalSites: Number(siteRow?.value ?? 0),
    };
  });
