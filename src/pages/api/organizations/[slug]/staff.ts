import { Effect } from 'effect';
import { z } from 'astro/zod';
import { apiRoute } from '@/lib/effect/http';
import { jsonResponse, resolveOrgApiContext } from '@/core/tenancy/api-guard';
import { deleteOrgStaffProfile, listOrgStaffProfiles, upsertOrgStaffProfile } from '@/core/tenancy/staff';
import { STAFF_EMPLOYMENT_TYPES, STAFF_STATUSES, STAFF_VISIBILITIES } from '@/core/tenancy/staff.schema';

export const prerender = false;

const upsertSchema = z.object({
  memberId: z.string().min(1),
  jobTitle: z.string().trim().min(1).max(120),
  department: z.string().trim().max(100).optional().nullable(),
  employeeNumber: z.string().trim().max(50).optional().nullable(),
  employmentType: z.enum(STAFF_EMPLOYMENT_TYPES).optional(),
  contractReference: z.string().trim().max(100).optional().nullable(),
  hourlyCostMinor: z.number().int().min(0).optional().nullable(),
  billableRateMinor: z.number().int().min(0).optional().nullable(),
  weeklyCapacityMinutes: z.number().int().min(0).max(10080).optional(),
  visibility: z.enum(STAFF_VISIBILITIES).optional(),
  status: z.enum(STAFF_STATUSES).optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  bio: z.string().trim().max(1000).optional().nullable(),
  skills: z.array(z.string().trim().max(60)).max(30).optional(),
});

export const GET = apiRoute(({ params, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug, { organization: ['update'] });
    if (ctx instanceof Response) return ctx;
    const staff = yield* listOrgStaffProfiles(ctx.org.id, ctx.isAdminOrOwner ? 'manager' : 'member');
    return jsonResponse({ staff });
  }),
);

export const POST = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = upsertSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'INVALID_INPUT', issues: parsed.error.issues }, 400);
    const profile = yield* upsertOrgStaffProfile({
      ...parsed.data,
      organizationId: ctx.org.id,
      userId: ctx.userId,
      actorUserId: ctx.userId,
    });
    return jsonResponse({ ok: true, profile }, 201);
  }),
);

export const DELETE = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return jsonResponse({ error: 'MISSING_ID' }, 400);
    yield* deleteOrgStaffProfile(ctx.org.id, id, ctx.userId);
    return jsonResponse({ ok: true });
  }),
);
