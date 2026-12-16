/**
 * H5 — contrat CSRF : aucune route API à méthode non sûre n'accepte un POST/PUT/PATCH/DELETE
 * cross-origin (JSON compris) portant des cookies, hormis les exemptions documentées
 * (`/api/v1/*` en Bearer, RFC 8058 un clic, rapports CSP).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isForbiddenCrossOriginRequest } from '@/lib/security/origin-check';

const root = join(process.cwd(), 'src/pages/api');
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const routes = walk(root)
  .filter((f) => f.endsWith('.ts'))
  .map((f) => ({ file: f, path: `/api/${relative(root, f).replace(/\\/g, '/').replace(/\.ts$/, '').replace(/\/index$/, '').replace(/\[\.\.\.[^\]]+\]/g, 'x/y').replace(/\[[^\]]+\]/g, 'x')}`, source: readFileSync(f, 'utf8') }))
  .map((r) => ({ ...r, methods: (['POST', 'PUT', 'PATCH', 'DELETE'] as const).filter((m) => new RegExp(`export const ${m}\\b|export (async )?function ${m}\\b|export \\{[^}]*\\b${m}\\b`).test(r.source)) }))
  .filter((r) => r.methods.length > 0);

describe('CSRF contract (H5)', () => {
  it('finds the mutating API routes', () => {
    expect(routes.length).toBeGreaterThan(20);
  });

  it.each(routes.flatMap((r) => r.methods.map((m) => [m, r.path] as const)))('%s %s refuses a cross-origin JSON request with cookies', (method, path) => {
    const url = new URL(`https://site.test${path}`);
    const request = new Request(url, { method, headers: { origin: 'https://evil.test', 'content-type': 'application/json', cookie: 'better-auth.session_token=x' } });
    const exempt = path === '/api/csp-report';
    expect(isForbiddenCrossOriginRequest(request, url)).toBe(!exempt);
  });
});
