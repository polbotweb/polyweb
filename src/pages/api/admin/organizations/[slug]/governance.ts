/** Console Super-Admin : mise à jour du statut (active/suspended), plan et quotas d'une organisation. */
import { Effect } from 'effect';
import { eq } from 'drizzle-orm';
import { z } from 'astro/zod';
import { getDrizzle } from '@/database/drizzle';
import { organization } from '@/database/schemas/auth.schema';
import { isGlobalAdmin } from '@/core/permissions/tenant';
import { ORG_GOVERNANCE_STATUSES, ORG_PLANS } from '@/core/tenancy/schema';
import { upsertOrgGovernance } from '@/core/tenancy/modules';
import { extractIp } from '@/lib/audit';
import { apiRoute } from '@/lib/effect/http';
import { dbTry } from '@/lib/effect/run';

export const prerender = false;

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const optionalQuota = z
  .union([z.number().int().min(1).max(10_000_000), z.string(), z.null()])
  .optional()
  .transform((v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : Number.parseInt(v, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  });

const schema = z.object({
  status: z.enum(ORG_GOVERNANCE_STATUSES),
  suspendedReason: z.string().max(500).nullable().optional(),
  plan: z.enum(ORG_PLANS),
  maxMembers: optionalQuota,
  maxStorageMb: optionalQuota,
  maxApiRequestsPerDay: optionalQuota,
  notes: z.string().max(2000).nullable().optional(),
});

export const POST = apiRoute(({ params, request, locals, clientAddress }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!isGlobalAdmin(user)) return json({ error: 'FORBIDDEN' }, 403);
    const slug = params.slug;
    if (!slug) return json({ error: 'NOT_FOUND' }, 404);

    const parsedBody = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.option);
    if (parsedBody._tag === 'None') return json({ error: 'INVALID_JSON' }, 400);
    const parsed = schema.safeParse(parsedBody.value);
    if (!parsed.success) return json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues }, 400);

    const rows = yield* dbTry('admin.org.findBySlug', () =>
      getDrizzle().select({ id: organization.id }).from(organization).where(eq(organization.slug, slug)).limit(1),
    );
    const org = rows[0];
    if (!org) return json({ error: 'NOT_FOUND' }, 404);

    yield* upsertOrgGovernance({
      organizationId: org.id,
      status: parsed.data.status,
      suspendedReason: parsed.data.suspendedReason ?? null,
      plan: parsed.data.plan,
      maxMembers: parsed.data.maxMembers,
      maxStorageMb: parsed.data.maxStorageMb,
      maxApiRequestsPerDay: parsed.data.maxApiRequestsPerDay,
      notes: parsed.data.notes ?? null,
      actorId: user!.id,
      ipAddress: extractIp(request.headers, clientAddress),
      userAgent: request.headers.get('user-agent'),
    });

    return json({ ok: true }, 200);
  }),
);
