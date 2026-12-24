/** Passage d'un espace personnel (Solo) vers une organisation complète (équipe) sans migration de données. */
import { Effect } from 'effect';
import { eq } from 'drizzle-orm';
import { z } from 'astro/zod';
import { getDrizzle } from '@/database/drizzle';
import { organization } from '@/database/schemas/auth.schema';
import { isGlobalAdmin, organizationRoleOf, splitRoles } from '@/core/permissions/tenant';
import { upgradePersonalWorkspaceToOrganization } from '@/core/tenancy/personal';
import { extractIp } from '@/lib/audit';
import { apiRoute } from '@/lib/effect/http';
import { dbTry } from '@/lib/effect/run';

export const prerender = false;

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const schema = z.object({
  newName: z.string().trim().min(1).max(120).optional().nullable(),
});

export const POST = apiRoute(({ params, request, locals, clientAddress }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!user || user.banned) return json({ error: 'UNAUTHORIZED' }, 401);
    const slug = params.slug;
    if (!slug) return json({ error: 'NOT_FOUND' }, 404);

    const rows = yield* dbTry('org.findBySlug', () =>
      getDrizzle().select({ id: organization.id }).from(organization).where(eq(organization.slug, slug)).limit(1),
    );
    const org = rows[0];
    if (!org) return json({ error: 'NOT_FOUND' }, 404);

    const memberRole = yield* organizationRoleOf(user.id, org.id);
    const isOwner = splitRoles(memberRole).includes('owner');
    if (!isOwner && !isGlobalAdmin(user)) return json({ error: 'FORBIDDEN' }, 403);

    const rawBody = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = schema.safeParse(rawBody);
    const newName = parsed.success ? (parsed.data.newName ?? null) : null;

    yield* upgradePersonalWorkspaceToOrganization({
      organizationId: org.id,
      actorId: user.id,
      newName,
      ipAddress: extractIp(request.headers, clientAddress),
      userAgent: request.headers.get('user-agent'),
    });

    return json({ ok: true, kind: 'organization' }, 200);
  }),
);
