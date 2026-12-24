import { Effect } from 'effect';
import { z } from 'astro/zod';
import { apiRoute } from '@/lib/effect/http';
import { jsonResponse, resolveOrgApiContext } from '@/core/tenancy/api-guard';
import {
  assignMemberToTeam,
  createOrgTeam,
  deleteOrgTeam,
  listOrgTeams,
  removeMemberFromTeam,
  updateOrgTeam,
} from '@/core/tenancy/staff';
import { TEAM_MEMBER_ROLES } from '@/core/tenancy/staff.schema';

export const prerender = false;

const createSchema = z.object({
  action: z.enum(['create', 'assign', 'remove']).default('create'),
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  color: z.string().trim().max(20).optional(),
  teamId: z.string().optional(),
  memberId: z.string().optional(),
  role: z.enum(TEAM_MEMBER_ROLES).optional(),
});

const patchSchema = z.object({
  teamId: z.string().min(1),
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  color: z.string().trim().max(20).optional(),
});

export const GET = apiRoute(({ params, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug, { organization: ['update'] });
    if (ctx instanceof Response) return ctx;
    const teams = yield* listOrgTeams(ctx.org.id);
    return jsonResponse({ teams });
  }),
);

export const POST = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'INVALID_INPUT', issues: parsed.error.issues }, 400);
    const d = parsed.data;
    if (d.action === 'assign') {
      if (!d.teamId || !d.memberId) return jsonResponse({ error: 'MISSING_FIELDS' }, 400);
      const membership = yield* assignMemberToTeam(ctx.org.id, d.teamId, d.memberId, d.role ?? 'member', ctx.userId);
      return jsonResponse({ ok: true, membership }, 201);
    }
    if (d.action === 'remove') {
      if (!d.teamId || !d.memberId) return jsonResponse({ error: 'MISSING_FIELDS' }, 400);
      yield* removeMemberFromTeam(ctx.org.id, d.teamId, d.memberId, ctx.userId);
      return jsonResponse({ ok: true });
    }
    if (!d.name) return jsonResponse({ error: 'NAME_REQUIRED' }, 400);
    const team = yield* createOrgTeam({
      organizationId: ctx.org.id,
      name: d.name,
      description: d.description ?? null,
      color: d.color,
      actorUserId: ctx.userId,
    });
    return jsonResponse({ ok: true, team }, 201);
  }),
);

export const PATCH = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'INVALID_INPUT' }, 400);
    const team = yield* updateOrgTeam(ctx.org.id, parsed.data.teamId, parsed.data, ctx.userId);
    return jsonResponse({ ok: true, team });
  }),
);

export const DELETE = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const url = new URL(request.url);
    const teamId = url.searchParams.get('id');
    if (!teamId) return jsonResponse({ error: 'MISSING_ID' }, 400);
    yield* deleteOrgTeam(ctx.org.id, teamId, ctx.userId);
    return jsonResponse({ ok: true });
  }),
);
