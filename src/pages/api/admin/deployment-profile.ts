/** Console Super-Admin : lecture et modification à chaud du profil de déploiement de l'instance (audité). */
import { Effect } from 'effect';
import { z } from 'astro/zod';
import { isGlobalAdmin } from '@/core/permissions/tenant';
import { DEPLOYMENT_PROFILES } from '@/core/tenancy/schema';
import { getDeploymentProfile, updateDeploymentProfile } from '@/core/tenancy/deployment';
import { extractIp } from '@/lib/audit';
import { apiRoute } from '@/lib/effect/http';

export const prerender = false;

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const schema = z.object({
  profile: z.enum(DEPLOYMENT_PROFILES),
  allowSelfServiceOrgCreation: z.boolean(),
  allowPersonalWorkspaces: z.boolean(),
  requireApprovalForNewOrgs: z.boolean(),
  defaultSoloOrgId: z.string().nullable().optional(),
});

export const GET = apiRoute(({ locals }) =>
  Effect.gen(function* () {
    if (!isGlobalAdmin(locals.user)) return json({ error: 'FORBIDDEN' }, 403);
    const settings = yield* getDeploymentProfile();
    return json({ data: settings }, 200);
  }),
);

export const POST = apiRoute(({ request, locals, clientAddress }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!isGlobalAdmin(user)) return json({ error: 'FORBIDDEN' }, 403);

    const parsedBody = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.option);
    if (parsedBody._tag === 'None') return json({ error: 'INVALID_JSON' }, 400);
    const parsed = schema.safeParse(parsedBody.value);
    if (!parsed.success) return json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues }, 400);

    yield* updateDeploymentProfile({
      ...parsed.data,
      actorId: user!.id,
      ipAddress: extractIp(request.headers, clientAddress),
      userAgent: request.headers.get('user-agent'),
    });

    const updated = yield* getDeploymentProfile();
    return json({ ok: true, data: updated }, 200);
  }),
);
