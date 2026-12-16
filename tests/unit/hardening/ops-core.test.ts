/** H17 / H4 / D4 — réglages d'exploitation, drapeaux, classement des routes (purs). */
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPS_SETTINGS, resolveOrgOpsSettings, resolvePlatformOpsSettings, sanitizeOpsConfig, twoFactorGraceEnds, twoFactorRequiredFor, isHhMm, isTimeZone, isDomain } from '@/core/ops/settings';
import { listOpsFlags, resolveFlag } from '@/core/ops/flags';
import { classifyRoute } from '@/core/ops/server/guards';

describe('ops settings', () => {
  it('defaults: 2FA off (D4), 7-day sessions, 2 MB uploads, backups 02:30 Europe/Paris', () => {
    const s = resolvePlatformOpsSettings(null);
    expect(s.security.requireTwoFactor).toBe('off');
    expect(s.security.sessionMaxDays).toBe(7);
    expect(s.media.maxUploadMb).toBe(2);
    expect(s.backup).toMatchObject({ time: '02:30', timeZone: 'Europe/Paris', keep: 14 });
    expect(s).toEqual(DEFAULT_OPS_SETTINGS);
  });
  it('clamps out-of-range values to the defaults', () => {
    const s = resolvePlatformOpsSettings({ media: { maxUploadMb: 500 }, security: { sessionMaxDays: 0, requireTwoFactor: 'always' }, retention: { consentProofDays: 30 } });
    expect(s.media.maxUploadMb).toBe(2);
    expect(s.security.sessionMaxDays).toBe(7);
    expect(s.security.requireTwoFactor).toBe('off');
    expect(s.retention.consentProofDays).toBe(1825);
  });
  it('organization inherits the platform and can only shorten sessions', () => {
    const s = resolveOrgOpsSettings({ security: { sessionMaxDays: 10 }, media: { maxUploadMb: 5 } }, { security: { sessionMaxDays: 25, requireTwoFactor: 'admins' } });
    expect(s.security.sessionMaxDays).toBeLessThanOrEqual(10);
    expect(s.security.requireTwoFactor).toBe('admins');
    expect(s.media.maxUploadMb).toBe(5);
    const shorter = resolveOrgOpsSettings({ security: { sessionMaxDays: 10 } }, { security: { sessionMaxDays: 3 } });
    expect(shorter.security.sessionMaxDays).toBe(3);
  });
  it('2FA requirement is not inherited from the platform by organizations', () => {
    const s = resolveOrgOpsSettings({ security: { requireTwoFactor: 'all' } }, {});
    expect(s.security.requireTwoFactor).toBe('off');
  });
  it('sanitize keeps only known, valid keys and drops platform-only sections for organizations', () => {
    const cfg = sanitizeOpsConfig({ media: { maxUploadMb: 4, evil: 1 }, backup: { keep: 3 }, junk: { a: 1 } }, 'organization');
    expect(cfg).toEqual({ media: { maxUploadMb: 4 } });
    expect(sanitizeOpsConfig({ backup: { keep: 3 } }, 'platform')).toEqual({ backup: { keep: 3 } });
  });
  it('twoFactorRequiredFor / grace end', () => {
    expect(twoFactorRequiredFor('off', 'owner')).toBe(false);
    expect(twoFactorRequiredFor('admins', 'member')).toBe(false);
    expect(twoFactorRequiredFor('admins', 'member,admin')).toBe(true);
    expect(twoFactorRequiredFor('all', 'member')).toBe(true);
    expect(twoFactorGraceEnds(new Date('2026-01-01T00:00:00Z'), 7).toISOString()).toBe('2026-01-08T00:00:00.000Z');
  });
  it('validators', () => {
    expect(isHhMm('02:30')).toBe(true);
    expect(isHhMm('24:00')).toBe(false);
    expect(isTimeZone('Europe/Paris')).toBe(true);
    expect(isTimeZone('Mars/Base')).toBe(false);
    expect(isDomain('mail.example.org')).toBe(true);
    expect(isDomain('not a domain')).toBe(false);
  });
});

describe('ops flags', () => {
  it('registers the core flags with 4 locales', () => {
    const keys = listOpsFlags().map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(['maintenance', 'payments', 'public_signups', 'plugins']));
    for (const f of listOpsFlags()) for (const l of ['fr', 'en', 'es', 'ar'] as const) expect(f.labels[l]?.label, `${f.key}.${l}`).toBeTruthy();
    expect(listOpsFlags('organization').map((f) => f.key)).not.toContain('public_signups');
  });
  it('maintenance: any scope turns it on; payments/plugins: both must allow', () => {
    expect(resolveFlag('maintenance', {}, null)).toBe(false);
    expect(resolveFlag('maintenance', {}, { maintenance: true })).toBe(true);
    expect(resolveFlag('maintenance', { maintenance: true }, {})).toBe(true);
    expect(resolveFlag('payments', {}, {})).toBe(true);
    expect(resolveFlag('payments', { payments: false }, { payments: true })).toBe(false);
    expect(resolveFlag('payments', {}, { payments: false })).toBe(false);
    expect(resolveFlag('public_signups', { public_signups: false }, { public_signups: true })).toBe(false);
    expect(resolveFlag('unknown', {}, null)).toBe(false);
  });
});

describe('classifyRoute', () => {
  it.each([
    ['/_astro/app.js', 'asset'],
    ['/favicon.ico', 'asset'],
    ['/api/health/ready', 'exempt'],
    ['/api/cron/publish', 'exempt'],
    ['/api/auth/sign-in/email', 'exempt'],
    ['/api/csp-report', 'exempt'],
    ['/api/contact', 'public-api'],
    ['/fr/auth/connexion', 'exempt'],
    ['/fr/maintenance', 'exempt'],
    ['/fr/admin/operations', 'admin-platform'],
    ['/fr/organizations/acme/operations', 'admin-org'],
    ['/fr/acme/admin', 'admin-org'],
    ['/fr/blog', 'public'],
    ['/', 'public'],
  ])('%s → %s', (path, area) => {
    expect(classifyRoute(path).area).toBe(area);
  });
  it('extracts lang and org slug', () => {
    expect(classifyRoute('/en/organizations/acme/settings')).toEqual({ area: 'admin-org', lang: 'en', orgSlug: 'acme' });
  });
});
