/** H17 — formulaire de l'écran d'exploitation → correctif de réglages (portée, drapeaux, JSON). */
import { describe, expect, it, vi } from 'vitest';
vi.mock('@database/drizzle', () => ({ getDrizzle: () => { throw new Error('no db'); } }));
import { formToOpsPatch, OPS_SECTIONS } from '@/core/ops/server/manage';
import { sanitizeOpsConfig } from '@/core/ops/settings';

const form = (entries: [string, string][]) => { const f = new FormData(); for (const [k, v] of entries) f.append(k, v); return f; };

describe('formToOpsPatch', () => {
  it('builds a nested patch for one section; the last value of a checkbox pair wins', () => {
    const patch = formToOpsPatch(form([['section', 'deliverability'], ['deliverability.domain', 'example.org'], ['deliverability.requireListUnsubscribeSigned', 'false'], ['deliverability.requireListUnsubscribeSigned', 'true'], ['security.requireTwoFactor', 'all']]), 'platform');
    expect(patch).toEqual({ deliverability: { domain: 'example.org', requireListUnsubscribeSigned: 'true' } });
    expect(sanitizeOpsConfig(patch, 'platform')).toEqual({ deliverability: { domain: 'example.org', requireListUnsubscribeSigned: true } });
  });
  it('handles per-locale maintenance messages', () => {
    expect(formToOpsPatch(form([['section', 'maintenance'], ['maintenance.message.fr', 'Bientôt'], ['maintenance.retryAfterMinutes', '15']]), 'organization')).toEqual({ maintenance: { message: { fr: 'Bientôt' }, retryAfterMinutes: '15' } });
  });
  it('maps flags: inherit → null (removed), on/off → booleans; organization sees only its flags', () => {
    const patch = formToOpsPatch(form([['section', 'flags'], ['flags.maintenance', 'on'], ['flags.payments', 'inherit'], ['flags.public_signups', 'off']]), 'organization');
    expect(patch).toEqual({ flags: { maintenance: true, payments: null } });
  });
  it('rejects platform-only sections for an organization and invalid JSON', () => {
    expect(() => formToOpsPatch(form([['section', 'backup']]), 'organization')).toThrow();
    expect(() => formToOpsPatch(form([['section', 'rateLimits'], ['rateLimits', '{oops']]), 'platform')).toThrow();
    expect(formToOpsPatch(form([['section', 'rateLimits'], ['rateLimits', '{"contact":{"window":60,"max":3}}']]), 'platform')).toEqual({ rateLimits: { contact: { window: 60, max: 3 } } });
    expect(OPS_SECTIONS.organization).not.toContain('backup');
  });
});
