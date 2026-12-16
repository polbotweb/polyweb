/**
 * H2 / D1 : store partagé PostgreSQL — compteur atomique sous concurrence (deux « instances »
 * simulées par deux objets store), remise à zéro de fenêtre, purge, et bus d'invalidation du cache
 * (une instance ne rejoue que les invalidations des autres).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { sql } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { PostgresInvalidationBus, PostgresRateLimitStore } from '@/lib/store';

const db = async () => getDrizzle() as never;
const unique = () => `itest-${Date.now()}-${Math.random().toString(36).slice(2)}`;

describe('PostgresRateLimitStore', () => {
  const a = new PostgresRateLimitStore(db);
  const b = new PostgresRateLimitStore(db);

  it('counts atomically across instances (no lost update)', async () => {
    const key = unique();
    const hits = await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 2 ? a : b).hit(key, 60_000)));
    const counts = hits.map((h) => h.count).sort((x, y) => x - y);
    expect(counts).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    expect(new Set(hits.map((h) => h.resetAt)).size).toBe(1);
  });

  it('restarts the window once reset_at is past', async () => {
    const key = unique();
    const t0 = Date.now();
    await a.hit(key, 1_000, t0);
    expect((await b.hit(key, 1_000, t0 + 10)).count).toBe(2);
    const fresh = await a.hit(key, 1_000, t0 + 2_000);
    expect(fresh.count).toBe(1);
    expect(fresh.resetAt).toBe(t0 + 3_000);
  });

  it('purges expired windows only', async () => {
    const live = unique();
    const dead = unique();
    await a.hit(live, 60_000);
    await a.hit(dead, 1, Date.now() - 10_000);
    expect(await a.purgeExpired()).toBeGreaterThanOrEqual(1);
    const rows = (await getDrizzle().execute(sql`select key from rate_limit_buckets where key in (${live}, ${dead})`)).rows as { key: string }[];
    expect(rows.map((r) => r.key)).toEqual([live]);
  });
});

describe('PostgresInvalidationBus', () => {
  beforeAll(async () => {
    await getDrizzle().execute(sql`delete from cache_invalidations where origin like 'itest-%'`);
  });

  it('delivers other instances invalidations once, never its own', async () => {
    const one = new PostgresInvalidationBus(db, `itest-one-${Date.now()}`);
    const two = new PostgresInvalidationBus(db, `itest-two-${Date.now()}`);
    expect(await one.poll()).toEqual([]); // amorçage
    expect(await two.poll()).toEqual([]);
    await one.publish('blog:');
    await two.publish('services:');
    await one.publish('');
    expect(await two.poll()).toEqual(['blog:', '']);
    expect(await one.poll()).toEqual(['services:']);
    expect(await one.poll()).toEqual([]);
  });

  it('purges old journal rows', async () => {
    const bus = new PostgresInvalidationBus(db, `itest-purge-${Date.now()}`);
    await bus.publish('x:');
    expect(await bus.purge(0, Date.now() + 1_000)).toBeGreaterThanOrEqual(1);
  });
});
