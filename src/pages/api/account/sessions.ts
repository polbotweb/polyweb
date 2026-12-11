/**
 * POST /api/account/sessions — révocation à distance de ses propres sessions (H4).
 * `action=revoke&id=<sessionId>` (jamais la session courante) ou `action=revoke-others`.
 * Session requise ; une session d'un autre utilisateur n'est jamais touchée ; audit SESSION_REVOKED.
 */
import { and, eq, ne } from 'drizzle-orm';
import { Effect } from 'effect';
import { getDrizzle } from '@database/drizzle';
import { session as sessionTable } from '@database/schemas';
import { apiRoute } from '@/lib/effect/http';
import { dbTry } from '@/lib/effect/run';
import { rateLimit } from '@/lib/effect/route';
import { logAuditEventEffect, extractIp } from '@/lib/audit';
import { safeReturnTo } from '@/core/exports/server/http';

export const prerender = false;

export const POST = apiRoute(({ request, locals, clientAddress }) =>
  Effect.gen(function* () {
    const user = locals.user;
    const current = locals.session;
    if (!user || !current) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = yield* rateLimit(`account-sessions:${user.id}`, { window: 60, max: 20 });
    if (!rl.allowed) return Response.json({ error: 'Too many requests' }, { status: 429 });
    const form = yield* Effect.tryPromise(() => request.formData()).pipe(Effect.orElseSucceed(() => new FormData()));
    const action = String(form.get('action') ?? '');
    const db = getDrizzle();
    let revoked = 0;
    if (action === 'revoke') {
      const id = String(form.get('id') ?? '');
      if (!id || id === current.id) return Response.json({ error: 'Invalid session' }, { status: 400 });
      const rows = yield* dbTry('account.sessions.revoke', () => db.delete(sessionTable).where(and(eq(sessionTable.id, id), eq(sessionTable.userId, user.id))).returning({ id: sessionTable.id }));
      revoked = rows.length;
    } else if (action === 'revoke-others') {
      const rows = yield* dbTry('account.sessions.revokeOthers', () => db.delete(sessionTable).where(and(eq(sessionTable.userId, user.id), ne(sessionTable.id, current.id))).returning({ id: sessionTable.id }));
      revoked = rows.length;
    } else {
      return Response.json({ error: 'Unknown action' }, { status: 400 });
    }
    if (revoked > 0) {
      yield* logAuditEventEffect({ userId: user.id, action: 'SESSION_REVOKED', resource: 'session', resourceId: action === 'revoke' ? String(form.get('id')) : null, metadata: { scope: action, count: revoked }, ipAddress: extractIp(request.headers, clientAddress), userAgent: request.headers.get('user-agent') });
    }
    if ((request.headers.get('accept') ?? '').includes('application/json')) return Response.json({ ok: true, revoked }, { headers: { 'Cache-Control': 'no-store' } });
    const back = safeReturnTo(String(form.get('returnTo') ?? ''), '/');
    return new Response(null, { status: 303, headers: { Location: `${back}${back.includes('?') ? '&' : '?'}sessionsRevoked=${revoked}#sessions`, 'Cache-Control': 'no-store' } });
  }),
);
