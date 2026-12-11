/**
 * Durcissement production (H1–H19) — base réelle : objets de la migration 0060, verrou des crons,
 * outbox d'événements, effacement / export RGPD, readiness, révocation de ses propres sessions.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, eq, inArray } from 'drizzle-orm';
import { Effect } from 'effect';
import { getDrizzle, getPgClient } from '@database/drizzle';
import { auditLog, blogSubscribers, eventOutbox, session, user } from '@database/schemas';
import { cronRuns } from '@/core/ops/schema';
import { appRuntime } from '@/lib/effect/runtime';
import { runScheduledJob } from '@/core/scheduling/server/run';
import { CRON_LOCK_CLASS, cronLockKey } from '@/core/scheduling/registry';
import { dispatchOutboxEvent } from '@/core/events/outbox';
import { collectPersonalData, erasePersonalData } from '@/core/privacy/server/data';
import { readiness } from '@/lib/observability/health';
import { resetRateLimiter } from '@/lib/rate-limit';
import { POST as sessionsPost } from '@/pages/api/account/sessions';

const db = getDrizzle();
const t = `hd-${Date.now().toString(36)}`;
const u1 = `${t}-u1`;
const u2 = `${t}-u2`;
const run = <A, E>(e: Effect.Effect<A, E, any>) => appRuntime.runPromise(e as Effect.Effect<A, E, never>);
const mkSession = (id: string, userId: string) => ({ id, token: `${id}-tok`, userId, expiresAt: new Date(Date.now() + 86_400_000), updatedAt: new Date(), ipAddress: '203.0.113.7', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Firefox/130.0' });

beforeAll(async () => {
  await db.insert(user).values([
    { id: u1, name: 'Hardening one', email: `${u1}@test.local` },
    { id: u2, name: 'Hardening two', email: `${u2}@test.local` },
  ]);
});
afterAll(async () => {
  await db.delete(cronRuns).where(eq(cronRuns.requestId, t));
  await db.delete(eventOutbox).where(eq(eventOutbox.name, `${t}.event`));
  await db.delete(user).where(inArray(user.id, [u1, u2]));
});

describe('migration 0060', () => {
  it('crée les tables et colonnes du durcissement', async () => {
    const client = await getPgClient();
    try {
      const tables = await client.query<{ t: string }>("select table_name as t from information_schema.tables where table_schema = 'public' and table_name = any($1)", [['cache_invalidations', 'cookie_consents', 'cron_runs', 'csp_reports', 'ops_settings', 'personal_data_requests', 'rate_limit_buckets']]);
      expect(tables.rows.map((r) => r.t).sort()).toEqual(['cache_invalidations', 'cookie_consents', 'cron_runs', 'csp_reports', 'ops_settings', 'personal_data_requests', 'rate_limit_buckets']);
      const cols = await client.query<{ c: string }>("select column_name as c from information_schema.columns where table_name = 'event_outbox' and column_name = any($1)", [['status', 'next_attempt_at', 'dead_at']]);
      expect(cols.rows).toHaveLength(3);
    } finally {
      client.release();
    }
  });
});

describe('verrou des crons', () => {
  it('exécute puis journalise ; une exécution concurrente est ignorée (locked)', async () => {
    const ok = await run(runScheduledJob('search', t, Effect.succeed(Response.json({ processed: 3 }))));
    expect(ok.status).toBe(200);
    const holder = await getPgClient();
    try {
      await holder.query('select pg_advisory_lock($1, $2)', [CRON_LOCK_CLASS, cronLockKey('search')]);
      const skipped = await run(runScheduledJob('search', t, Effect.succeed(Response.json({ processed: 1 }))));
      expect(await skipped.json()).toMatchObject({ skipped: 'locked' });
    } finally {
      await holder.query('select pg_advisory_unlock($1, $2)', [CRON_LOCK_CLASS, cronLockKey('search')]);
      holder.release();
    }
    const rows = await db.select({ status: cronRuns.status }).from(cronRuns).where(eq(cronRuns.requestId, t));
    expect(rows.map((r) => r.status).sort()).toEqual(['skipped', 'succeeded']);
  });

  it("un échec de la tâche est journalisé 'failed'", async () => {
    await expect(run(runScheduledJob('search', t, Effect.fail(new Error('boom'))))).rejects.toBeTruthy();
    const rows = await db.select({ status: cronRuns.status }).from(cronRuns).where(and(eq(cronRuns.requestId, t), eq(cronRuns.status, 'failed')));
    expect(rows).toHaveLength(1);
  });
});

describe("outbox d'événements", () => {
  it('diffuse une fois, puis ignore la ligne déjà diffusée', async () => {
    const [row] = await db.insert(eventOutbox).values({ name: `${t}.event`, payload: { ok: true } }).returning();
    expect(await run(dispatchOutboxEvent(row!.id))).toBe('dispatched');
    expect(await run(dispatchOutboxEvent(row!.id))).toBe('skipped');
    const [after] = await db.select().from(eventOutbox).where(eq(eventOutbox.id, row!.id));
    expect(after).toMatchObject({ status: 'dispatched', attempts: 1 });
  });
});

describe('RGPD : export puis effacement', () => {
  it("exporte, efface le privé, conserve le journal d'audit sans lien", async () => {
    await db.insert(session).values(mkSession(`${t}-s-gdpr`, u2));
    await db.insert(blogSubscribers).values({ email: `${u2}@test.local`, locale: 'fr' });
    await db.insert(auditLog).values({ action: 'hardening.test', module: 'audit', resource: t, userId: u2 });
    const identity = { id: u2, email: `${u2}@test.local` };
    const sections = await collectPersonalData(identity);
    const tables = sections.map((s) => s.table);
    expect(tables).toEqual(expect.arrayContaining(['session', 'blog_subscribers']));
    const report = await erasePersonalData(identity);
    expect(report.deleted).toMatchObject({ session: 1, blog_subscribers: 1 });
    expect(await db.select().from(session).where(eq(session.userId, u2))).toHaveLength(0);
    expect(await db.select().from(blogSubscribers).where(eq(blogSubscribers.email, `${u2}@test.local`))).toHaveLength(0);
    const audit = await db.select({ userId: auditLog.userId }).from(auditLog).where(eq(auditLog.resource, t));
    expect(audit).toEqual([{ userId: null }]);
  });
});

describe('readiness', () => {
  it('base joignable et migrations appliquées', async () => {
    const r = await run(readiness);
    expect(r.body).toMatchObject({ db: expect.objectContaining({ ok: true }) });
    expect(r.body).toHaveProperty('version');
  });
});

describe('POST /api/account/sessions', () => {
  const call = (form: Record<string, string>, userId: string, currentId: string) => {
    const body = new URLSearchParams(form);
    const request = new Request('http://localhost/api/account/sessions', { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' } });
    return (sessionsPost as any)({ request, locals: { user: { id: userId, role: 'user' }, session: { id: currentId } }, clientAddress: '127.0.0.1', url: new URL(request.url) }) as Promise<Response>;
  };

  it('révoque une de ses sessions, jamais celle d’un autre ni la courante', async () => {
    resetRateLimiter();
    await db.insert(session).values([mkSession(`${t}-a`, u1), mkSession(`${t}-b`, u1), mkSession(`${t}-c`, u1), mkSession(`${t}-x`, u2)]);
    expect((await call({ action: 'revoke', id: `${t}-a` }, u1, `${t}-a`)).status).toBe(400);
    expect(await (await call({ action: 'revoke', id: `${t}-x` }, u1, `${t}-a`)).json()).toMatchObject({ revoked: 0 });
    expect(await (await call({ action: 'revoke', id: `${t}-b` }, u1, `${t}-a`)).json()).toMatchObject({ revoked: 1 });
    expect(await (await call({ action: 'revoke-others' }, u1, `${t}-a`)).json()).toMatchObject({ revoked: 1 });
    const left = await db.select({ id: session.id }).from(session).where(inArray(session.userId, [u1, u2]));
    expect(left.map((r) => r.id).sort()).toEqual([`${t}-a`, `${t}-x`]);
    const audits = await db.select().from(auditLog).where(and(eq(auditLog.userId, u1), eq(auditLog.action, 'SESSION_REVOKED')));
    expect(audits.length).toBe(2);
  });

  it('401 sans session', async () => {
    const request = new Request('http://localhost/api/account/sessions', { method: 'POST', body: new URLSearchParams({ action: 'revoke-others' }) });
    const res = await (sessionsPost as any)({ request, locals: {}, clientAddress: '127.0.0.1', url: new URL(request.url) });
    expect(res.status).toBe(401);
  });
});
