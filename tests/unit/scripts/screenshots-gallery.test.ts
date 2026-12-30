import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { screenshotManifest, validateManifest, loadManifest, type ScreenshotModule } from '../../../scripts/screenshots/manifest';
import { renderIndex, renderSummary, type CaptureResult } from '../../../scripts/screenshots/render';

const page = (id: string, extra: Record<string, unknown> = {}) => ({ id, label: id, route: '/fr/' + id, area: 'front' as const, profile: 'anonymous' as const, ...extra });

describe('galerie de captures : manifeste', () => {
  it('le manifeste central est valide et couvre tous les modules de src/modules', async () => {
    expect(validateManifest(screenshotManifest)).toEqual([]);
    const { readdirSync } = await import('node:fs');
    const declared = new Set(screenshotManifest.map((m) => m.module));
    const missing = readdirSync('src/modules', { withFileTypes: true }).filter((e) => e.isDirectory() && !declared.has(e.name)).map((e) => e.name);
    expect(missing).toEqual([]);
    for (const core of ['core', 'auth']) expect(declared.has(core)).toBe(true);
  });

  it('détecte les doublons, routes et profils incohérents', () => {
    const bad: ScreenshotModule[] = [
      { module: 'a', label: 'A', pages: [page('x'), page('x'), page('Bad_Id'), page('r', { route: 'fr/r' })] },
      { module: 'a', label: 'A', pages: [] },
      { module: 'b', label: 'B', pages: [page('s', { area: 'super-admin', profile: 'member' }), page('o', { area: 'org-admin', profile: 'anonymous' })] },
    ];
    const errors = validateManifest(bad).join('\n');
    expect(errors).toMatch(/page en double/);
    expect(errors).toMatch(/module en double/);
    expect(errors).toMatch(/identifiant de page invalide/);
    expect(errors).toMatch(/doit commencer par/);
    expect(errors).toMatch(/Super-Admin exige/);
    expect(errors).toMatch(/back-office organisation exige/);
  });

  it('fusionne les ébauches screenshots.ts des modules créés par module:new', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'polyweb-screens-'));
    try {
      mkdirSync(join(dir, 'nouveau-module'));
      writeFileSync(join(dir, 'nouveau-module', 'screenshots.ts'), 'export default { module: "nouveau-module", label: "Nouveau", stub: true, pages: [] };\n');
      mkdirSync(join(dir, 'sans-galerie'));
      const merged = await loadManifest(dir);
      expect(merged.length).toBe(screenshotManifest.length + 1);
      expect(merged.find((m) => m.module === 'nouveau-module')?.stub).toBe(true);
      expect(validateManifest(merged)).toEqual([]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('galerie de captures : index', () => {
  const modules: ScreenshotModule[] = [{ module: 'blog', label: 'Blog', pages: [page('index'), page('org', { area: 'org-admin', profile: 'org-admin' })] }];
  const results: CaptureResult[] = [
    { module: 'blog', moduleLabel: 'Blog', page: modules[0].pages[0], file: 'blog/index.png', status: 'captured' },
    { module: 'blog', moduleLabel: 'Blog', page: modules[0].pages[1], file: 'blog/org.png', status: 'missing', reason: 'HTTP 404' },
  ];

  it('génère un README groupé par module et par espace, avec les pages manquantes signalées', () => {
    const { md, json } = renderIndex(results, modules);
    expect(md).toContain('# Galerie des captures');
    expect(md).toContain('## Blog');
    expect(md).toContain('### Front public');
    expect(md).toContain('### Back-office organisation');
    expect(md).toContain('![index](./blog/index.png)');
    expect(md).toContain('HTTP 404');
    expect(md).not.toMatch(/\u2014/);
    expect(json.totals).toEqual({ pages: 2, captured: 1, missing: 1 });
    expect(json.modules[0].pages[1].file).toBeNull();
  });

  it('produit un résumé CI listant les pages non disponibles', () => {
    const s = renderSummary(results);
    expect(s).toContain('Capturées : **1**');
    expect(s).toContain('| blog | org |');
  });
});
