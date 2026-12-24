/**
 * Services Effect pour les équipes (org_teams / org_team_members) et profils employés (org_staff_profiles).
 * Isolation stricte par tenantScope(table.organizationId, organizationId) + traçabilité audit_log.
 */
import { Effect } from 'effect';
import { and, asc, eq } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { member, user } from '@/database/schemas/auth.schema';
import {
  orgStaffProfiles,
  orgTeamMembers,
  orgTeams,
  type OrgStaffProfileRow,
  type OrgTeamMemberRow,
  type OrgTeamRow,
  type StaffEmploymentType,
  type StaffStatus,
  type StaffVisibility,
  type TeamMemberRole,
} from './staff.schema';
import { tenantScope, tenantScopeFilter } from './scope';
import { dbTry } from '@/lib/effect/run';
import { logAuditEventEffect } from '@/lib/audit';
import { NotFoundError, ValidationError } from '@/lib/effect/errors';

export function slugifyTeamName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'equipe';
}

export interface TeamWithMembers extends OrgTeamRow {
  readonly memberCount: number;
  readonly members: readonly {
    readonly id: string;
    readonly memberId: string;
    readonly userId: string;
    readonly userName: string;
    readonly userEmail: string;
    readonly role: TeamMemberRole;
    readonly joinedAt: Date;
  }[];
}

export interface StaffProfileWithUser extends OrgStaffProfileRow {
  readonly userName: string;
  readonly userEmail: string;
  readonly userImage: string | null;
  readonly orgRole: string;
}

export interface CreateTeamInput {
  readonly organizationId: string;
  readonly name: string;
  readonly slug?: string;
  readonly description?: string | null;
  readonly color?: string;
  readonly parentTeamId?: string | null;
  readonly leadMemberId?: string | null;
  readonly isDefault?: boolean;
  readonly actorUserId?: string | null;
}

export interface UpsertStaffProfileInput {
  readonly organizationId: string;
  readonly memberId: string;
  readonly userId: string;
  readonly employeeNumber?: string | null;
  readonly jobTitle: string;
  readonly department?: string | null;
  readonly managerStaffId?: string | null;
  readonly employmentType?: StaffEmploymentType;
  readonly contractReference?: string | null;
  readonly hourlyCostMinor?: number | null;
  readonly billableRateMinor?: number | null;
  readonly weeklyCapacityMinutes?: number;
  readonly skills?: string[];
  readonly workSchedule?: Record<string, unknown>;
  readonly visibility?: StaffVisibility;
  readonly bio?: string | null;
  readonly phone?: string | null;
  readonly status?: StaffStatus;
  readonly hiredAt?: Date | null;
  readonly leftAt?: Date | null;
  readonly actorUserId?: string | null;
}

export const listOrgTeams = (organizationId: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const teams = yield* dbTry('tenancy.staff.1', () =>
      db.select().from(orgTeams).where(tenantScope(orgTeams.organizationId, organizationId)).orderBy(asc(orgTeams.name)),
    );
    const memberships = yield* dbTry('tenancy.staff.2', () =>
      db
        .select({
          id: orgTeamMembers.id,
          teamId: orgTeamMembers.teamId,
          memberId: orgTeamMembers.memberId,
          role: orgTeamMembers.role,
          joinedAt: orgTeamMembers.joinedAt,
          userId: member.userId,
          userName: user.name,
          userEmail: user.email,
        })
        .from(orgTeamMembers)
        .innerJoin(member, eq(orgTeamMembers.memberId, member.id))
        .innerJoin(user, eq(member.userId, user.id))
        .where(tenantScope(orgTeamMembers.organizationId, organizationId)),
    );

    const byTeam = new Map<string, TeamWithMembers['members'][number][]>();
    for (const m of memberships) {
      const list = byTeam.get(m.teamId) ?? [];
      list.push({
        id: m.id,
        memberId: m.memberId,
        userId: m.userId,
        userName: m.userName,
        userEmail: m.userEmail,
        role: m.role,
        joinedAt: m.joinedAt,
      });
      byTeam.set(m.teamId, list);
    }

    return teams.map((t): TeamWithMembers => {
      const list = byTeam.get(t.id) ?? [];
      return { ...t, memberCount: list.length, members: list };
    });
  });

export const createOrgTeam = (input: CreateTeamInput) =>
  Effect.gen(function* () {
    const name = input.name.trim();
    if (!name) {
      return yield* Effect.fail(new ValidationError({ issues: [{ path: 'name', message: 'Le nom de équipe est requis' }] }));
    }
    const slug = (input.slug?.trim() ? slugifyTeamName(input.slug) : slugifyTeamName(name));
    const db = getDrizzle();
    const [row] = yield* dbTry('tenancy.staff.3', () =>
      db
        .insert(orgTeams)
        .values({
          organizationId: input.organizationId,
          name,
          slug,
          description: input.description?.trim() || null,
          color: input.color?.trim() || '#2563eb',
          parentTeamId: input.parentTeamId || null,
          leadMemberId: input.leadMemberId || null,
          isDefault: Boolean(input.isDefault),
        })
        .returning(),
    );
    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.team.create',
      resource: 'org_team',
      resourceId: row!.id,
      metadata: { name, slug },
    });
    return row!;
  });

export const updateOrgTeam = (
  organizationId: string,
  teamId: string,
  patch: Partial<Pick<OrgTeamRow, 'name' | 'description' | 'color' | 'parentTeamId' | 'leadMemberId' | 'isDefault'>>,
  actorUserId?: string | null,
) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [existing] = yield* dbTry('tenancy.staff.4', () =>
      db.select().from(orgTeams).where(tenantScopeFilter(orgTeams.organizationId, organizationId, eq(orgTeams.id, teamId))),
    );
    if (!existing) {
      return yield* Effect.fail(new NotFoundError({ entity: 'org_team', id: teamId }));
    }
    const [updated] = yield* dbTry('tenancy.staff.5', () =>
      db
        .update(orgTeams)
        .set({
          name: patch.name !== undefined ? patch.name.trim() : existing.name,
          description: patch.description !== undefined ? patch.description : existing.description,
          color: patch.color !== undefined ? patch.color : existing.color,
          parentTeamId: patch.parentTeamId !== undefined ? patch.parentTeamId : existing.parentTeamId,
          leadMemberId: patch.leadMemberId !== undefined ? patch.leadMemberId : existing.leadMemberId,
          isDefault: patch.isDefault !== undefined ? patch.isDefault : existing.isDefault,
          updatedAt: new Date(),
        })
        .where(tenantScopeFilter(orgTeams.organizationId, organizationId, eq(orgTeams.id, teamId)))
        .returning(),
    );
    yield* logAuditEventEffect({
      userId: actorUserId ?? null,
      organizationId,
      module: 'tenancy',
      action: 'tenancy.team.update',
      resource: 'org_team',
      resourceId: teamId,
    });
    return updated!;
  });

export const deleteOrgTeam = (organizationId: string, teamId: string, actorUserId?: string | null) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [deleted] = yield* dbTry('tenancy.staff.6', () =>
      db
        .delete(orgTeams)
        .where(tenantScopeFilter(orgTeams.organizationId, organizationId, eq(orgTeams.id, teamId)))
        .returning(),
    );
    if (!deleted) {
      return yield* Effect.fail(new NotFoundError({ entity: 'org_team', id: teamId }));
    }
    yield* logAuditEventEffect({
      userId: actorUserId ?? null,
      organizationId,
      module: 'tenancy',
      action: 'tenancy.team.delete',
      resource: 'org_team',
      resourceId: teamId,
      metadata: { name: deleted.name },
    });
    return deleted;
  });

export const assignMemberToTeam = (
  organizationId: string,
  teamId: string,
  memberId: string,
  role: TeamMemberRole = 'member',
  actorUserId?: string | null,
) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [team] = yield* dbTry('tenancy.staff.7', () =>
      db.select({ id: orgTeams.id }).from(orgTeams).where(tenantScopeFilter(orgTeams.organizationId, organizationId, eq(orgTeams.id, teamId))),
    );
    if (!team) {
      return yield* Effect.fail(new NotFoundError({ entity: 'org_team', id: teamId }));
    }
    const [m] = yield* dbTry('tenancy.staff.8', () =>
      db.select({ id: member.id }).from(member).where(and(eq(member.organizationId, organizationId), eq(member.id, memberId))),
    );
    if (!m) {
      return yield* Effect.fail(new NotFoundError({ entity: 'member', id: memberId }));
    }
    const [row] = yield* dbTry('tenancy.staff.9', () =>
      db
        .insert(orgTeamMembers)
        .values({ organizationId, teamId, memberId, role })
        .onConflictDoUpdate({
          target: [orgTeamMembers.teamId, orgTeamMembers.memberId],
          set: { role },
        })
        .returning(),
    );
    yield* logAuditEventEffect({
      userId: actorUserId ?? null,
      organizationId,
      module: 'tenancy',
      action: 'tenancy.team_member.assign',
      resource: 'org_team_member',
      resourceId: row!.id,
      metadata: { teamId, memberId, role },
    });
    return row! as OrgTeamMemberRow;
  });

export const removeMemberFromTeam = (
  organizationId: string,
  teamId: string,
  memberId: string,
  actorUserId?: string | null,
) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [deleted] = yield* dbTry('tenancy.staff.10', () =>
      db
        .delete(orgTeamMembers)
        .where(
          tenantScopeFilter(
            orgTeamMembers.organizationId,
            organizationId,
            eq(orgTeamMembers.teamId, teamId),
            eq(orgTeamMembers.memberId, memberId),
          ),
        )
        .returning(),
    );
    if (deleted) {
      yield* logAuditEventEffect({
        userId: actorUserId ?? null,
        organizationId,
        module: 'tenancy',
        action: 'tenancy.team_member.remove',
        resource: 'org_team_member',
        resourceId: deleted.id,
        metadata: { teamId, memberId },
      });
    }
    return deleted ?? null;
  });

/** Filtre les profils staff selon la visibilité (public / org_only / managers_only). */
export function filterStaffByVisibility<T extends { readonly visibility: StaffVisibility }>(
  rows: readonly T[],
  viewer: 'public' | 'member' | 'manager',
): T[] {
  if (viewer === 'manager') return [...rows];
  if (viewer === 'member') return rows.filter((r) => r.visibility === 'public' || r.visibility === 'org_only');
  return rows.filter((r) => r.visibility === 'public');
}

export const listOrgStaffProfiles = (
  organizationId: string,
  viewer: 'public' | 'member' | 'manager' = 'manager',
) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const rows = yield* dbTry('tenancy.staff.11', () =>
      db
        .select({
          profile: orgStaffProfiles,
          userName: user.name,
          userEmail: user.email,
          userImage: user.image,
          orgRole: member.role,
        })
        .from(orgStaffProfiles)
        .innerJoin(member, eq(orgStaffProfiles.memberId, member.id))
        .innerJoin(user, eq(orgStaffProfiles.userId, user.id))
        .where(tenantScope(orgStaffProfiles.organizationId, organizationId))
        .orderBy(asc(user.name)),
    );
    const mapped: StaffProfileWithUser[] = rows.map((r) => ({
      ...r.profile,
      userName: r.userName,
      userEmail: r.userEmail,
      userImage: r.userImage,
      orgRole: r.orgRole,
    }));
    return filterStaffByVisibility(mapped, viewer);
  });

export const upsertOrgStaffProfile = (input: UpsertStaffProfileInput) =>
  Effect.gen(function* () {
    const jobTitle = input.jobTitle.trim();
    if (!jobTitle) {
      return yield* Effect.fail(new ValidationError({ issues: [{ path: 'jobTitle', message: 'Le poste est requis' }] }));
    }
    const db = getDrizzle();
    const [m] = yield* dbTry('tenancy.staff.12', () =>
      db
        .select({ id: member.id, userId: member.userId })
        .from(member)
        .where(and(eq(member.organizationId, input.organizationId), eq(member.id, input.memberId))),
    );
    if (!m) {
      return yield* Effect.fail(new NotFoundError({ entity: 'member', id: input.memberId }));
    }
    const now = new Date();
    const [row] = yield* dbTry('tenancy.staff.13', () =>
      db
        .insert(orgStaffProfiles)
        .values({
          organizationId: input.organizationId,
          memberId: input.memberId,
          userId: m.userId,
          employeeNumber: input.employeeNumber?.trim() || null,
          jobTitle,
          department: input.department?.trim() || null,
          managerStaffId: input.managerStaffId || null,
          employmentType: input.employmentType ?? 'cdi',
          contractReference: input.contractReference?.trim() || null,
          hourlyCostMinor: input.hourlyCostMinor ?? null,
          billableRateMinor: input.billableRateMinor ?? null,
          weeklyCapacityMinutes: input.weeklyCapacityMinutes ?? 2100,
          skills: input.skills ?? [],
          workSchedule: input.workSchedule ?? {},
          visibility: input.visibility ?? 'org_only',
          bio: input.bio?.trim() || null,
          phone: input.phone?.trim() || null,
          status: input.status ?? 'active',
          hiredAt: input.hiredAt ?? null,
          leftAt: input.leftAt ?? null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [orgStaffProfiles.organizationId, orgStaffProfiles.memberId],
          set: {
            employeeNumber: input.employeeNumber?.trim() || null,
            jobTitle,
            department: input.department?.trim() || null,
            managerStaffId: input.managerStaffId || null,
            employmentType: input.employmentType ?? 'cdi',
            contractReference: input.contractReference?.trim() || null,
            hourlyCostMinor: input.hourlyCostMinor ?? null,
            billableRateMinor: input.billableRateMinor ?? null,
            weeklyCapacityMinutes: input.weeklyCapacityMinutes ?? 2100,
            skills: input.skills ?? [],
            workSchedule: input.workSchedule ?? {},
            visibility: input.visibility ?? 'org_only',
            bio: input.bio?.trim() || null,
            phone: input.phone?.trim() || null,
            status: input.status ?? 'active',
            hiredAt: input.hiredAt ?? null,
            leftAt: input.leftAt ?? null,
            updatedAt: now,
          },
        })
        .returning(),
    );
    yield* logAuditEventEffect({
      userId: input.actorUserId ?? null,
      organizationId: input.organizationId,
      module: 'tenancy',
      action: 'tenancy.staff.upsert',
      resource: 'org_staff_profile',
      resourceId: row!.id,
      metadata: { memberId: input.memberId, jobTitle, status: row!.status },
    });
    return row!;
  });

export const deleteOrgStaffProfile = (organizationId: string, staffProfileId: string, actorUserId?: string | null) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [deleted] = yield* dbTry('tenancy.staff.14', () =>
      db
        .delete(orgStaffProfiles)
        .where(tenantScopeFilter(orgStaffProfiles.organizationId, organizationId, eq(orgStaffProfiles.id, staffProfileId)))
        .returning(),
    );
    if (!deleted) {
      return yield* Effect.fail(new NotFoundError({ entity: 'org_staff_profile', id: staffProfileId }));
    }
    yield* logAuditEventEffect({
      userId: actorUserId ?? null,
      organizationId,
      module: 'tenancy',
      action: 'tenancy.staff.delete',
      resource: 'org_staff_profile',
      resourceId: staffProfileId,
    });
    return deleted;
  });
