/** Console Super-Admin : démarrer ou arrêter une session de supervision sur une organisation (tracé en audit_log). */
import { Effect } from 'effect';
import { eq } from 'drizzle-orm';
import { z } from 'astro/zod';
import { getDrizzle } from '@/database/drizzle';
import { organization } from '@/database/schemas/auth.schema';
import { isGlobalAdmin } from '@/core/permissions/tenant';
import {
  buildSupervisionClearCookie,
  buildSupervisionSetCookie,
  logSupervisionStart,
  logSupervisionStop,
} from '@/core/tenancy/supervision';
import { apiRoute } from '@/lib/effect/http';
import { dbTry } from '@/lib/effect/run';

export const prerender = false;

const schema = z.object({
  action: z.enum(['start', 'stop']),
});

export const POST = apiRoute(({ params, request, locals, clientAddress, url }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!isGlobalAdmin(user)) {
      return new Response(JSON.stringify({ error: 'FORBIDDEN' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }
    const slug = params.slug;
    if (!slug) {
      return new Response(JSON.stringify({ error: 'NOT_FOUND' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    const parsedBody = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.option);
    if (parsedBody._tag === 'None') {
      return new Response(JSON.stringify({ error: 'INVALID_JSON' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }
    const parsed = schema.safeParse(parsedBody.value);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: 'VALIDATION_ERROR' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    const rows = yield* dbTry('admin.org.findBySlug', () =>
      getDrizzle().select({ id: organization.id, slug: organization.slug }).from(organization).where(eq(organization.slug, slug)).limit(1),
    );
    const org = rows[0];
    const secure = url.protocol === 'https:';

    if (parsed.data.action === 'start') {
      if (!org) {
        return new Response(JSON.stringify({ error: 'NOT_FOUND' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        });
      }
      yield* logSupervisionStart({
        userId: user!.id,
        organizationId: org.id,
        organizationSlug: org.slug,
        headers: request.headers,
        clientAddress,
      });
      return new Response(JSON.stringify({ ok: true, supervising: org.slug }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Set-Cookie': buildSupervisionSetCookie(org.slug, secure),
        },
      });
    }

    yield* logSupervisionStop({
      userId: user!.id,
      organizationId: org?.id ?? null,
      organizationSlug: org?.slug ?? slug,
      headers: request.headers,
      clientAddress,
    });
    return new Response(JSON.stringify({ ok: true, supervising: null }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Set-Cookie': buildSupervisionClearCookie(secure),
      },
    });
  }),
);
