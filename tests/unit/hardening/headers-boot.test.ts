/** H1 / H3 / H4 / H6 / H14 / H15 — fonctions pures. */
import { describe, expect, it } from 'vitest';
import { applySecurityHeaders, HSTS, publicCacheControl, publicCdnCacheControl, CSP_REPORT_PATH } from '@/lib/security/headers';
import { isProductionEnv, validateEnv } from '@/lib/effect/boot';
import { authSecurityConfig, emailFailureCode, trustedOriginsFrom } from '@/lib/auth-security';
import { accessLogLine, resolveRequestId, resolveTraceparent } from '@/lib/observability/request';
import { percentile, recordLatency, latencySummary, resetLatency } from '@/lib/observability/latency';
import { normalizeBlocked, normalizeDocumentPath, parseCspReports } from '@/core/ops/server/csp';

const html = () => new Response('<p>x</p>', { headers: { 'content-type': 'text/html' } });

describe('security headers', () => {
  it('sets HSTS 2 years except on loopback, and the closed Permissions-Policy', () => {
    const r = applySecurityHeaders(html(), new URL('https://site.test/fr'), { cspReporting: false });
    expect(r.headers.get('strict-transport-security')).toBe(HSTS);
    expect(HSTS).toContain('max-age=63072000');
    expect(r.headers.get('permissions-policy')).toContain('payment=()');
    expect(r.headers.get('permissions-policy')).toContain('usb=()');
    expect(r.headers.get('permissions-policy')).toContain('interest-cohort=()');
    expect(applySecurityHeaders(html(), new URL('http://localhost:4321/fr'), { cspReporting: false }).headers.has('strict-transport-security')).toBe(false);
  });
  it('CORP cross-origin only for /api/v1', () => {
    expect(applySecurityHeaders(new Response('{}'), new URL('https://site.test/api/v1/x'), { cspReporting: false }).headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    expect(applySecurityHeaders(new Response('{}'), new URL('https://site.test/api/x'), { cspReporting: false }).headers.get('cross-origin-resource-policy')).toBe('same-origin');
  });
  it('CSP reporting: appends report-uri to an existing CSP header, else a report-only policy', () => {
    const withCsp = new Response('', { headers: { 'content-type': 'text/html', 'content-security-policy': "default-src 'self'" } });
    const a = applySecurityHeaders(withCsp, new URL('https://site.test/'), { cspReporting: true });
    expect(a.headers.get('content-security-policy')).toContain(`report-uri ${CSP_REPORT_PATH}`);
    expect(a.headers.get('reporting-endpoints')).toContain(CSP_REPORT_PATH);
    const b = applySecurityHeaders(html(), new URL('https://site.test/'), { cspReporting: true });
    expect(b.headers.get('content-security-policy-report-only')).toContain('report-to csp');
    expect(applySecurityHeaders(html(), new URL('https://site.test/'), { cspReporting: false }).headers.has('content-security-policy-report-only')).toBe(false);
  });
  it('public cache only for anonymous HTML 200 without cookie or explicit policy', () => {
    const base = { status: 200, hasSession: false, existing: null, setsCookie: false, contentType: 'text/html; charset=utf-8', sMaxAge: 60, staleWhileRevalidate: 600 };
    expect(publicCacheControl(base)).toBe('public, max-age=0, s-maxage=60');
    // stale-while-revalidate réservé au CDN (les navigateurs l'appliquent aussi à leur cache privé)
    expect(publicCdnCacheControl(publicCacheControl(base), base)).toBe('max-age=60, stale-while-revalidate=600');
    expect(publicCdnCacheControl('private, no-store', base)).toBeNull();
    expect(publicCdnCacheControl(null, base)).toBeNull();
    expect(publicCacheControl({ ...base, hasSession: true })).toBe('private, no-store');
    expect(publicCacheControl({ ...base, setsCookie: true })).toBeNull();
    expect(publicCacheControl({ ...base, status: 404 })).toBeNull();
    expect(publicCacheControl({ ...base, existing: 'no-store' })).toBeNull();
    expect(publicCacheControl({ ...base, sMaxAge: 0 })).toBeNull();
  });
});

describe('boot env (H3)', () => {
  const good = { NODE_ENV: 'production', DB_ENV: 'PROD', BETTER_AUTH_SECRET: 'aB3$dE5^gH7*jK9(lM1)nO2_pQ4+rS6=tU8', CRON_SECRET: 'Zy9!Xw8@Vu7#Ts6$Rq5%Po4^Nm3&Lk2*Ji1', BETTER_AUTH_URL: 'https://site.test', SITE_URL: 'https://site.test', DATABASE_URL_PROD: 'postgres://u:p@db/x?sslmode=require' };
  it('local runs are not production', () => {
    expect(isProductionEnv({ NODE_ENV: 'production', SITE_URL: 'http://localhost:4321' })).toBe(false);
    expect(isProductionEnv({ NODE_ENV: 'test' })).toBe(false);
    expect(validateEnv({}).errors).toEqual([]);
  });
  it('accepts a complete production env', () => {
    expect(validateEnv(good).errors).toEqual([]);
  });
  it('rejects weak secrets, http URLs and a database without TLS', () => {
    const keys = validateEnv({ ...good, BETTER_AUTH_SECRET: 'changeme', SITE_URL: 'http://site.test', DATABASE_URL_PROD: 'postgres://u:p@db/x', CRON_SECRET: '' }).errors.map((e) => e.key);
    expect(keys).toEqual(expect.arrayContaining(['BETTER_AUTH_SECRET', 'SITE_URL', 'DATABASE_URL_PROD', 'CRON_SECRET']));
  });
});

describe('auth security (H4 / H6)', () => {
  it('secure cookies and trusted origins from env only', () => {
    const cfg = authSecurityConfig({ BETTER_AUTH_URL: 'https://site.test', ALLOWED_HOSTS: 'a.test, b.test:8443, bad host' });
    expect(cfg.advanced.useSecureCookies).toBe(true);
    expect(cfg.advanced.defaultCookieAttributes).toMatchObject({ httpOnly: true, sameSite: 'lax', secure: true });
    expect(cfg.session.expiresIn).toBe(7 * 86_400);
    expect(trustedOriginsFrom({ BETTER_AUTH_URL: 'https://site.test/x', ALLOWED_HOSTS: 'a.test, b.test:8443, bad host' })).toEqual(['https://site.test', 'https://a.test', 'https://b.test:8443']);
    expect(authSecurityConfig({ SITE_URL: 'http://localhost:4321' }).advanced.useSecureCookies).toBe(false);
  });
  it('email failure code never contains the address', () => {
    expect(emailFailureCode({ code: 'EENVELOPE', message: 'Recipient a@b.c rejected' })).toBe('EENVELOPE');
    expect(emailFailureCode({ responseCode: 550 })).toBe('SMTP_550');
    expect(emailFailureCode(new Error('to a@b.c'))).toBe('ERROR');
    expect(emailFailureCode(null)).toBe('UNKNOWN');
  });
});

describe('observability (H6 / H15)', () => {
  it('request id: keeps a safe incoming id, otherwise generates one', () => {
    expect(resolveRequestId(new Headers({ 'x-request-id': 'abc12345-req' }))).toBe('abc12345-req');
    expect(resolveRequestId(new Headers({ 'x-request-id': '<script>' }))).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('traceparent validation', () => {
    expect(resolveTraceparent(new Headers({ traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' }))).toBeTruthy();
    expect(resolveTraceparent(new Headers({ traceparent: '00-00000000000000000000000000000000-00f067aa0ba902b7-01' }))).toBeNull();
  });
  it('access log line is JSON without query string and with long segments redacted', () => {
    const line = JSON.parse(accessLogLine({ requestId: 'r', method: 'GET', route: '/x', path: `/fr/reset/${'a'.repeat(64)}`, status: 200, durationMs: 12.4 }));
    expect(line.path).toBe('/fr/reset/:redacted');
    expect(line.durationMs).toBe(12);
  });
  it('latency percentiles', () => {
    resetLatency();
    for (let i = 1; i <= 100; i++) recordLatency('public', i);
    expect(latencySummary().public).toEqual({ count: 100, p50: 50, p95: 95 });
    expect(percentile([], 95)).toBeNull();
  });
});

describe('CSP reports (H1)', () => {
  it('parses report-uri and report-to formats without personal data', () => {
    const legacy = parseCspReports(JSON.stringify({ 'csp-report': { 'document-uri': 'https://site.test/fr/compte?token=secret', 'violated-directive': 'img-src', 'blocked-uri': 'https://evil.test/pixel.gif?u=1' } }));
    expect(legacy).toEqual([{ directive: 'img-src', blocked: 'https://evil.test', documentPath: '/fr/compte', disposition: 'enforce' }]);
    const modern = parseCspReports(JSON.stringify([{ type: 'csp-violation', body: { documentURL: 'https://site.test/', effectiveDirective: 'script-src-elem', blockedURL: 'inline', disposition: 'report' } }, { type: 'other' }]));
    expect(modern).toEqual([{ directive: 'script-src-elem', blocked: 'inline', documentPath: '/', disposition: 'report' }]);
    expect(parseCspReports('not json')).toEqual([]);
    expect(normalizeBlocked('data:image/png;base64,xx')).toBe('data');
    expect(normalizeDocumentPath(`https://x.test/a/${'b'.repeat(50)}`)).toBe('/a/:redacted');
  });
});
