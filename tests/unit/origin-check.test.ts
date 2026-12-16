import { describe, expect, it } from 'vitest';
import { isForbiddenCrossOriginRequest, isOneClickUnsubscribeRequest } from '@/lib/security/origin-check';

const url = new URL('https://site.test/fr/admin/x');
const req = (method: string, headers: Record<string, string> = {}, u = url) => [new Request(u, { method, headers }), u] as const;

describe('origin check', () => {
  it('allows safe methods and same-origin forms', () => {
    expect(isForbiddenCrossOriginRequest(...req('GET'))).toBe(false);
    expect(isForbiddenCrossOriginRequest(...req('POST', { origin: 'https://site.test', 'content-type': 'application/x-www-form-urlencoded' }))).toBe(false);
  });
  it('blocks cross-site forms and bodyless unsafe requests without origin', () => {
    expect(isForbiddenCrossOriginRequest(...req('POST', { origin: 'https://evil.test', 'content-type': 'multipart/form-data; boundary=x' }))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('DELETE'))).toBe(true);
  });
  it('H5 : refuse tout POST cross-origin portant un Origin étranger, JSON compris', () => {
    expect(isForbiddenCrossOriginRequest(...req('POST', { origin: 'https://evil.test', 'content-type': 'application/json' }))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('PATCH', { origin: 'null', 'content-type': 'application/json' }))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('POST', { origin: 'https://site.test', 'content-type': 'application/json' }))).toBe(false);
  });
  it('H5 : refuse Sec-Fetch-Site: cross-site même sans Origin', () => {
    expect(isForbiddenCrossOriginRequest(...req('POST', { 'sec-fetch-site': 'cross-site', 'content-type': 'application/json' }))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('POST', { 'sec-fetch-site': 'same-origin', origin: 'https://site.test', 'content-type': 'application/json' }))).toBe(false);
  });
  it('accepte un JSON serveur à serveur sans Origin (webhook signé)', () => {
    expect(isForbiddenCrossOriginRequest(...req('POST', { 'content-type': 'application/json' }, new URL('https://site.test/api/payments/webhook')))).toBe(false);
  });
  it('exempte les rapports CSP (POST /api/csp-report)', () => {
    const csp = new URL('https://site.test/api/csp-report');
    expect(isForbiddenCrossOriginRequest(...req('POST', { 'content-type': 'application/csp-report' }, csp))).toBe(false);
    expect(isForbiddenCrossOriginRequest(...req('POST', { 'content-type': 'application/reports+json', origin: 'https://evil.test' }, csp))).toBe(false);
  });
  it('exempts bearer calls to /api/v1 only', () => {
    const api = new URL('https://site.test/api/v1/content/a/b');
    expect(isForbiddenCrossOriginRequest(...req('DELETE', { authorization: 'Bearer pw_x' }, api))).toBe(false);
    expect(isForbiddenCrossOriginRequest(...req('DELETE', {}, api))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('DELETE', { authorization: 'Bearer pw_x' }))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('POST', { authorization: 'Bearer x', origin: 'https://evil.test', 'content-type': 'text/plain' }, new URL('https://site.test/api/upload')))).toBe(true);
  });
  it('accepte un Origin dont l’hôte est le Host reçu (Astro.url replié sur localhost:<port>)', () => {
    const fallback = new URL('http://localhost:4321/fr/contact');
    const form = { 'content-type': 'application/x-www-form-urlencoded' };
    expect(isForbiddenCrossOriginRequest(...req('POST', { ...form, origin: 'http://localhost:4322', host: 'localhost:4322' }, fallback))).toBe(false);
    expect(isForbiddenCrossOriginRequest(...req('POST', { ...form, origin: 'https://evil.test', host: 'localhost:4322' }, fallback))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('POST', { ...form, origin: 'http://localhost:4322' }, fallback))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('POST', { ...form, origin: 'null', host: 'localhost:4322' }, fallback))).toBe(true);
  });
  it('exempts only the exact RFC 8058 one-click POST (form-encoded, no Origin) — other CSRF rules unchanged', () => {
    const oneClick = new URL('https://site.test/api/notifications/unsubscribe/one-click?token=t');
    const form = { 'content-type': 'application/x-www-form-urlencoded' };
    expect(isForbiddenCrossOriginRequest(...req('POST', form, oneClick))).toBe(false);
    expect(isForbiddenCrossOriginRequest(...req('POST', { 'content-type': 'application/x-www-form-urlencoded; charset=utf-8', origin: 'https://mail.example' }, oneClick))).toBe(false);
    expect(isOneClickUnsubscribeRequest(...req('POST', form, oneClick))).toBe(true);
    // Méthode, chemin ou type différents : contrôle d'Origin habituel.
    expect(isForbiddenCrossOriginRequest(...req('PUT', form, oneClick))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('DELETE', {}, oneClick))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('POST', { 'content-type': 'multipart/form-data; boundary=x' }, oneClick))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('POST', { 'content-type': 'text/plain' }, oneClick))).toBe(true);
    expect(isForbiddenCrossOriginRequest(...req('POST', {}, oneClick))).toBe(true);
    for (const path of ['/api/notifications/unsubscribe/one-click/', '/api/notifications/unsubscribe/one-click/x', '/fr/notifications/unsubscribe', '/api/notifications/unsubscribe/One-Click']) {
      expect(isForbiddenCrossOriginRequest(...req('POST', form, new URL(`https://site.test${path}?token=t`)))).toBe(true);
    }
    // Le corps n'est pas consommé par le contrôle.
    const request = new Request(oneClick, { method: 'POST', headers: form, body: 'List-Unsubscribe=One-Click' });
    isForbiddenCrossOriginRequest(request, oneClick);
    expect(request.bodyUsed).toBe(false);
  });
});
