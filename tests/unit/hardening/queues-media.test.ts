/** H12 / H13 — backoff de l'outbox, masquage des adresses, rejet précoce des uploads trop gros. */
import { describe, expect, it } from 'vitest';
import { eventOutboxMaxAttempts, outboxBackoffMs } from '@/core/events/outbox';
import { maskEmail } from '@/core/ops/server/queues';
import { declaredBodyTooLarge, isMediaUploadPath, MEDIA_HARD_LIMIT_BYTES, MULTIPART_OVERHEAD_BYTES } from '@/core/ops/server/media';

describe('event outbox backoff (H12)', () => {
  it('grows exponentially and is capped at 6 h', () => {
    expect(outboxBackoffMs(1)).toBe(30_000);
    expect(outboxBackoffMs(2)).toBe(60_000);
    expect(outboxBackoffMs(5)).toBe(480_000);
    expect(outboxBackoffMs(30)).toBe(6 * 3_600_000);
  });
  it('dead-letters after 8 attempts by default (configurable 1–50)', () => {
    expect(eventOutboxMaxAttempts({})).toBe(8);
    expect(eventOutboxMaxAttempts({ EVENT_OUTBOX_MAX_ATTEMPTS: '3' })).toBe(3);
    expect(eventOutboxMaxAttempts({ EVENT_OUTBOX_MAX_ATTEMPTS: '0' })).toBe(8);
    expect(eventOutboxMaxAttempts({ EVENT_OUTBOX_MAX_ATTEMPTS: 'x' })).toBe(8);
  });
  it('masks recipient addresses in the admin queue', () => {
    expect(maskEmail('jean.dupont@example.org')).toBe('j•••@example.org');
    expect(maskEmail('invalid')).toBe('•••');
  });
});

describe('media upload cap (H13)', () => {
  const h = (len?: string) => new Headers(len ? { 'content-length': len } : {});
  it('rejects a declared body above the cap before reading it', () => {
    const cap = 2 * 1024 * 1024;
    expect(declaredBodyTooLarge(h(String(cap + MULTIPART_OVERHEAD_BYTES + 1)), cap)).toBe(true);
    expect(declaredBodyTooLarge(h(String(cap)), cap)).toBe(false);
    expect(declaredBodyTooLarge(h(), cap)).toBe(false);
    expect(declaredBodyTooLarge(h('abc'), cap)).toBe(false);
    expect(MEDIA_HARD_LIMIT_BYTES).toBe(20 * 1024 * 1024);
  });
  it('applies to media upload routes only', () => {
    expect(isMediaUploadPath('/api/upload')).toBe(true);
    expect(isMediaUploadPath('/_actions/uploadMediaFile')).toBe(true);
    expect(isMediaUploadPath('/api/imports')).toBe(false);
  });
});
