import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
type Issue = { code?: string; message: string };
const { auditAll } = require('../a11y/pa11y-run.cjs') as {
  auditAll: (
    urls: string[],
    execute: (entries: string[]) => Promise<Map<string, Issue[]>>,
    options?: { batchSize?: number },
  ) => Promise<{ total: number; passes: number; errors: number; results: Record<string, Issue[]> }>;
};

const violation: Issue = { code: 'WCAG2AA.Principle2.Guideline2_4.2_4_2.H25.1.NoTitleEl', message: 'Titre manquant' };
const disconnected: Issue = { message: 'Connection closed.' };

describe('exécution complète de Pa11y', () => {
  it('reprend toutes les URL après une déconnexion du navigateur', async () => {
    const urls = ['/fr', '/en', '/es', '/ar', '/fr/a', '/en/a'];
    const calls: string[][] = [];
    let crashed = false;
    const report = await auditAll(urls, async (entries) => {
      calls.push(entries);
      const out = new Map<string, Issue[]>();
      for (const url of entries) {
        if (url === '/es' && !crashed) {
          crashed = true;
          out.set(url, [disconnected]);
          break;
        }
        out.set(url, url === '/en' ? [violation] : []);
      }
      return out;
    }, { batchSize: 5 });

    expect(calls).toEqual([
      ['/fr', '/en', '/es', '/ar', '/fr/a'],
      ['/ar', '/fr/a', '/en/a'],
      ['/es'],
    ]);
    expect(Object.keys(report.results)).toEqual(urls);
    expect(report.total).toBe(6);
    expect(report.passes).toBe(5);
    expect(report.errors).toBe(1);
    expect(report.results['/en']).toEqual([violation]);
  });

  it('signale en échec une URL dont la reprise échoue encore', async () => {
    let attempts = 0;
    const report = await auditAll(['/es'], async (entries) => {
      attempts++;
      return new Map(entries.map((url) => [url, [disconnected]]));
    });
    expect(attempts).toBe(2);
    expect(report.passes).toBe(0);
    expect(report.results['/es']).toEqual([disconnected]);
  });

  it('arrête les lancements inutiles et conserve chaque URL manquante comme un échec', async () => {
    let attempts = 0;
    const report = await auditAll(['/fr', '/ar'], async () => {
      attempts++;
      return new Map();
    });
    expect(attempts).toBe(2);
    expect(report.total).toBe(2);
    expect(report.passes).toBe(0);
    expect(Object.keys(report.results)).toEqual(['/fr', '/ar']);
    expect(report.results['/fr']).toHaveLength(1);
    expect(report.results['/ar']).toHaveLength(1);
  });
});
