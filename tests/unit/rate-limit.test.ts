import { describe, it, expect, beforeEach, vi } from 'vitest';
import { checkRateLimit, resetRateLimiter, boundedKey, rateLimitScope, setRateLimitPolicy } from '@/lib/rate-limit';
import { MemoryRateLimitStore, setStores, storeBackendFrom, getFallbackRateLimitStore, type RateLimitStore } from '@/lib/store';

describe('checkRateLimit', () => {
  // Use unique keys per test to avoid shared state
  let keyPrefix: string;

  beforeEach(async () => {
    await resetRateLimiter();
    keyPrefix = `test-${Date.now()}-${Math.random()}`;
  });

  it('allows requests within the limit', async () => {
    const key = `${keyPrefix}:allow`;
    const result = await checkRateLimit(key, { window: 60, max: 5 });
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it('decrements remaining on each call', async () => {
    const key = `${keyPrefix}:decrement`;
    await checkRateLimit(key, { window: 60, max: 3 });
    const r2 = await checkRateLimit(key, { window: 60, max: 3 });
    expect(r2.remaining).toBe(1);
    const r3 = await checkRateLimit(key, { window: 60, max: 3 });
    expect(r3.remaining).toBe(0);
  });

  it('blocks requests when limit is exceeded', async () => {
    const key = `${keyPrefix}:block`;
    for (let i = 0; i < 3; i++) {
      await checkRateLimit(key, { window: 60, max: 3 });
    }
    const blocked = await checkRateLimit(key, { window: 60, max: 3 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it('returns a valid resetAt timestamp in the future', async () => {
    const key = `${keyPrefix}:reset`;
    const result = await checkRateLimit(key, { window: 10, max: 5 });
    expect(result.resetAt).toBeGreaterThan(Date.now() - 1000);
    expect(result.resetAt).toBeLessThanOrEqual(Date.now() + 10_000 + 100);
  });

  it('uses different counters for different keys', async () => {
    const k1 = `${keyPrefix}:a`;
    const k2 = `${keyPrefix}:b`;
    await checkRateLimit(k1, { window: 60, max: 2 });
    await checkRateLimit(k1, { window: 60, max: 2 });
    const blockedK1 = await checkRateLimit(k1, { window: 60, max: 2 });
    expect(blockedK1.allowed).toBe(false);

    const allowedK2 = await checkRateLimit(k2, { window: 60, max: 2 });
    expect(allowedK2.allowed).toBe(true);
  });

  it('resets counter after window expires', async () => {
    vi.useFakeTimers();
    try {
      const key = `${keyPrefix}:expire`;
      // Exhaust the limit
      await checkRateLimit(key, { window: 2, max: 1 });
      const blocked = await checkRateLimit(key, { window: 2, max: 1 });
      expect(blocked.allowed).toBe(false);

      // Advance past the 2-second window
      vi.advanceTimersByTime(2100);

      const afterExpiry = await checkRateLimit(key, { window: 2, max: 1 });
      expect(afterExpiry.allowed).toBe(true);
      expect(afterExpiry.remaining).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('provides fresh remaining count after window resets', async () => {
    vi.useFakeTimers();
    try {
      const key = `${keyPrefix}:fresh`;
      await checkRateLimit(key, { window: 1, max: 3 });
      await checkRateLimit(key, { window: 1, max: 3 });
      // remaining should be 1 now
      const r = await checkRateLimit(key, { window: 1, max: 3 });
      expect(r.remaining).toBe(0);

      // Advance past window
      vi.advanceTimersByTime(1100);

      const fresh = await checkRateLimit(key, { window: 1, max: 3 });
      expect(fresh.remaining).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects when MAX_ENTRIES is reached with active entries (fail-closed)', async () => {
    // Fill the store with 10_000 unique active keys
    const opts = { window: 3600, max: 1 };
    for (let i = 0; i < 10_000; i++) {
      await checkRateLimit(`${keyPrefix}:flood-${i}`, opts);
    }

    // The next new key should be rejected (fail-closed) to prevent store-flooding attacks
    const result = await checkRateLimit(`${keyPrefix}:overflow`, opts);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it('jittered resetAt is always at least 1 second in the future', async () => {
    const key = `${keyPrefix}:jitter-floor`;
    const opts = { window: 1, max: 1 };
    await checkRateLimit(key, opts); // exhaust limit
    // Call many times to exercise random jitter path
    const baseline = Date.now();
    for (let i = 0; i < 50; i++) {
      const result = await checkRateLimit(key, opts);
      expect(result.allowed).toBe(false);
      // resetAt must be ≥ baseline + 1s (allow 100ms clock drift in CI)
      expect(result.resetAt).toBeGreaterThanOrEqual(baseline + 900);
    }
  });

  it('policy overrides the caller defaults per scope (platform / organization)', async () => {
    const seen: [string, string | null][] = [];
    setRateLimitPolicy(async (scope, org) => { seen.push([scope, org]); return scope === 'pol' ? { window: 60, max: 1 } : null; });
    try {
      expect((await checkRateLimit(`pol:${keyPrefix}`, { window: 60, max: 50 }, { organizationId: 'org-1' })).allowed).toBe(true);
      expect((await checkRateLimit(`pol:${keyPrefix}`, { window: 60, max: 50 }, { organizationId: 'org-1' })).allowed).toBe(false);
      expect((await checkRateLimit(`other:${keyPrefix}`, { window: 60, max: 50 })).allowed).toBe(true);
      expect(seen[0]).toEqual(['pol', 'org-1']);
      expect(seen[2]).toEqual(['other', null]);
    } finally {
      setRateLimitPolicy(null);
    }
  });

  it('a failing policy falls back to the caller defaults', async () => {
    setRateLimitPolicy(async () => { throw new Error('db down'); });
    try {
      expect((await checkRateLimit(`x:${keyPrefix}`, { window: 60, max: 1 })).allowed).toBe(true);
      expect((await checkRateLimit(`x:${keyPrefix}`, { window: 60, max: 1 })).allowed).toBe(false);
    } finally {
      setRateLimitPolicy(null);
    }
  });

  it('falls back to the local memory store when the shared store is unreachable', async () => {
    const broken: RateLimitStore = { kind: 'postgres', hit: async () => { throw new Error('ECONNREFUSED'); }, purgeExpired: async () => 0, clear: async () => {} };
    setStores({ rateLimit: broken });
    try {
      expect((await checkRateLimit(`fb:${keyPrefix}`, { window: 60, max: 1 })).allowed).toBe(true);
      expect((await checkRateLimit(`fb:${keyPrefix}`, { window: 60, max: 1 })).allowed).toBe(false);
      expect(getFallbackRateLimitStore().size).toBeGreaterThan(0);
    } finally {
      setStores({ rateLimit: new MemoryRateLimitStore() });
    }
  });

  it('bounds huge keys and derives the scope from the first segment', () => {
    const huge = `a:${'x'.repeat(1000)}`;
    expect(boundedKey(huge).length).toBeLessThanOrEqual(300);
    expect(boundedKey(huge)).not.toBe(boundedKey(`${huge}y`));
    expect(boundedKey('short:key')).toBe('short:key');
    expect(rateLimitScope('search:public:1.2.3.4')).toBe('search');
  });

  it('selects the backend from STORE_BACKEND (postgres by default outside Vitest)', () => {
    expect(storeBackendFrom({})).toBe('postgres');
    expect(storeBackendFrom({ VITEST: 'true' })).toBe('memory');
    expect(storeBackendFrom({ STORE_BACKEND: 'memory' })).toBe('memory');
    expect(storeBackendFrom({ STORE_BACKEND: 'POSTGRES', VITEST: 'true' })).toBe('postgres');
  });
});
