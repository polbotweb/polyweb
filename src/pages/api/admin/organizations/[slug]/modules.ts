/** Console Super-Admin : activer ou désactiver un module pour une organisation donnée. */
import { Effect } from 'effect';
import { eq } from 'drizzle-orm';
import { z } from 'astro/zod';
import { getDrizzle } from '@/database/drizzle';
import { organization } from '@/database/schemas/auth.schema';
import { isGlobalAdmin } from '@/core/permissions/tenant';
import { isOrgModuleId, setOrgModuleState } from '@/core/tenancy/modules';
import { extractIp } from '@/lib/audit';
import { apiRoute } from '@/lib/effect/http';
import { dbTry } from '@/lib/effect/run';

export const prerender = false;

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const schema = z.object({
  moduleId: z.string().min(1),
  enabled: z.boolean(),
  config: z.record(z.string(), z.unknown()).optional(),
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
    if (!parsed.success || !isOrgModuleId(parsed.data.moduleId)) {
      return json({ error: 'INVALID_MODULE' }, 400);
    }

    const rows = yield* dbTry('admin.org.findBySlug', () =>
      getDrizzle().select({ id: organization.id }).from(organization).where(eq(organization.slug, slug)).limit(1),
    );
    const org = rows[0];
    if (!org) return json({ error: 'NOT_FOUND' }, 404);

    yield* setOrgModuleState({
      organizationId: org.id,
      moduleId: parsed.data.moduleId,
      enabled: parsed.data.enabled,
      config: parsed.data.config,
      actorId: user!.id,
      ipAddress: extractIp(request.headers, clientAddress),
      userAgent: request.headers.get('user-agent'),
    });

    return json({ ok: true, moduleId: parsed.data.moduleId, enabled: parsed.data.enabled }, 200);
  }),
);
