/**
 * Schémas Drizzle des équipes et profils employés/staff par organisation (Phase 0B).
 * Toutes les tables portent organization_id NOT NULL -> protégées automatiquement par RLS (04-rls.sql).
 */
import { type AnyPgColumn, pgTable, text, boolean, timestamp, integer, jsonb, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { member, organization, user } from '@/database/schemas/auth.schema';

export const TEAM_MEMBER_ROLES = ['lead', 'member'] as const;
export type TeamMemberRole = (typeof TEAM_MEMBER_ROLES)[number];

export const STAFF_EMPLOYMENT_TYPES = ['cdi', 'cdd', 'freelance', 'intern', 'volunteer', 'elected', 'owner'] as const;
export type StaffEmploymentType = (typeof STAFF_EMPLOYMENT_TYPES)[number];

export const STAFF_STATUSES = ['active', 'on_leave', 'offboarded'] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

export const STAFF_VISIBILITIES = ['public', 'org_only', 'managers_only'] as const;
export type StaffVisibility = (typeof STAFF_VISIBILITIES)[number];

/** Équipes / services internes d'une organisation (hiérarchiques via parentTeamId). */
export const orgTeams = pgTable(
  'org_teams',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    color: text('color').notNull().default('#2563eb'),
    parentTeamId: text('parent_team_id').references((): AnyPgColumn => orgTeams.id, { onDelete: 'set null' }),
    leadMemberId: text('lead_member_id').references(() => member.id, { onDelete: 'set null' }),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('org_teams_org_slug_uidx').on(t.organizationId, t.slug),
    index('org_teams_org_idx').on(t.organizationId),
    index('org_teams_parent_idx').on(t.parentTeamId),
  ],
);

export type OrgTeamRow = typeof orgTeams.$inferSelect;
export type NewOrgTeamRow = typeof orgTeams.$inferInsert;

/** Rattachement d'un membre d'organisation à une ou plusieurs équipes. */
export const orgTeamMembers = pgTable(
  'org_team_members',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    teamId: text('team_id')
      .notNull()
      .references(() => orgTeams.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    role: text('role').$type<TeamMemberRole>().notNull().default('member'),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('org_team_members_team_member_uidx').on(t.teamId, t.memberId),
    index('org_team_members_org_idx').on(t.organizationId),
    index('org_team_members_member_idx').on(t.memberId),
  ],
);

export type OrgTeamMemberRow = typeof orgTeamMembers.$inferSelect;
export type NewOrgTeamMemberRow = typeof orgTeamMembers.$inferInsert;

/** Profil employé / collaborateur d'une organisation (distinct du compte client portail). */
export const orgStaffProfiles = pgTable(
  'org_staff_profiles',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    employeeNumber: text('employee_number'),
    jobTitle: text('job_title').notNull(),
    department: text('department'),
    managerStaffId: text('manager_staff_id').references((): AnyPgColumn => orgStaffProfiles.id, { onDelete: 'set null' }),
    employmentType: text('employment_type').$type<StaffEmploymentType>().notNull().default('cdi'),
    contractReference: text('contract_reference'),
    hourlyCostMinor: integer('hourly_cost_minor'),
    billableRateMinor: integer('billable_rate_minor'),
    weeklyCapacityMinutes: integer('weekly_capacity_minutes').notNull().default(2100),
    skills: jsonb('skills').$type<string[]>().notNull().default([]),
    workSchedule: jsonb('work_schedule').$type<Record<string, unknown>>().notNull().default({}),
    visibility: text('visibility').$type<StaffVisibility>().notNull().default('org_only'),
    bio: text('bio'),
    phone: text('phone'),
    status: text('status').$type<StaffStatus>().notNull().default('active'),
    hiredAt: timestamp('hired_at'),
    leftAt: timestamp('left_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('org_staff_profiles_org_member_uidx').on(t.organizationId, t.memberId),
    index('org_staff_profiles_org_idx').on(t.organizationId),
    index('org_staff_profiles_user_idx').on(t.userId),
    index('org_staff_profiles_status_idx').on(t.organizationId, t.status),
  ],
);

export type OrgStaffProfileRow = typeof orgStaffProfiles.$inferSelect;
export type NewOrgStaffProfileRow = typeof orgStaffProfiles.$inferInsert;
