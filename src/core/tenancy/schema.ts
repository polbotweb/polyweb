/**
 * Schémas Drizzle du socle multi-organisations (Phase 0A) :
 * - org_module_settings : activation/désactivation et configuration granulaire des modules par organisation ;
 * - org_governance : statut (actif / suspendu), plan et quotas par organisation pour la console Super-Admin.
 */
import { pgTable, text, boolean, timestamp, integer, jsonb, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { organization, user } from '@/database/schemas/auth.schema';

export const orgModuleSettings = pgTable(
  'org_module_settings',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    moduleId: text('module_id').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('org_module_settings_org_mod_uidx').on(t.organizationId, t.moduleId),
    index('org_module_settings_org_idx').on(t.organizationId),
  ],
);

export type OrgModuleSettingRow = typeof orgModuleSettings.$inferSelect;
export type NewOrgModuleSettingRow = typeof orgModuleSettings.$inferInsert;

export const ORG_GOVERNANCE_STATUSES = ['active', 'suspended'] as const;
export type OrgGovernanceStatus = (typeof ORG_GOVERNANCE_STATUSES)[number];

export const ORG_PLANS = ['free', 'standard', 'pro', 'enterprise'] as const;
export type OrgPlan = (typeof ORG_PLANS)[number];

export const ORG_KINDS = ['organization', 'personal'] as const;
export type OrgKind = (typeof ORG_KINDS)[number];

export const orgGovernance = pgTable(
  'org_governance',
  {
    organizationId: text('organization_id')
      .primaryKey()
      .references(() => organization.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<OrgKind>().notNull().default('organization'),
    ownerUserId: text('owner_user_id').references(() => user.id, { onDelete: 'set null' }),
    status: text('status').$type<OrgGovernanceStatus>().notNull().default('active'),
    suspendedReason: text('suspended_reason'),
    suspendedAt: timestamp('suspended_at'),
    suspendedBy: text('suspended_by').references(() => user.id, { onDelete: 'set null' }),
    plan: text('plan').$type<OrgPlan>().notNull().default('standard'),
    maxMembers: integer('max_members'),
    maxStorageMb: integer('max_storage_mb'),
    maxApiRequestsPerDay: integer('max_api_requests_per_day'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('org_governance_status_idx').on(t.status),
    index('org_governance_kind_idx').on(t.kind),
    index('org_governance_owner_idx').on(t.ownerUserId),
  ],
);

export type OrgGovernanceRow = typeof orgGovernance.$inferSelect;
export type NewOrgGovernanceRow = typeof orgGovernance.$inferInsert;

export const DEPLOYMENT_PROFILES = ['solo', 'multi_org', 'hybrid'] as const;
export type DeploymentProfile = (typeof DEPLOYMENT_PROFILES)[number];

/** Profil de déploiement au niveau de l'instance (singleton id = 'default'). */
export const platformDeploymentSettings = pgTable('platform_deployment_settings', {
  id: text('id').primaryKey().default('default'),
  profile: text('profile').$type<DeploymentProfile>().notNull().default('hybrid'),
  allowSelfServiceOrgCreation: boolean('allow_self_service_org_creation').notNull().default(true),
  allowPersonalWorkspaces: boolean('allow_personal_workspaces').notNull().default(true),
  requireApprovalForNewOrgs: boolean('require_approval_for_new_orgs').notNull().default(false),
  defaultSoloOrgId: text('default_solo_org_id').references(() => organization.id, { onDelete: 'set null' }),
  updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type PlatformDeploymentSettingsRow = typeof platformDeploymentSettings.$inferSelect;

export * from './staff.schema';
export * from './legal.schema';
export * from './withdrawal.schema';
