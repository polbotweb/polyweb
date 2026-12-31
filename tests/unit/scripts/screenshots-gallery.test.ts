import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Effect } from 'effect';
import { publishGallery } from '../../../scripts/screenshots/storage';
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
    const declared = new Set((await loadManifest()).map((m) => m.module));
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

describe('galerie de captures : intégrations', () => {
  it('pnpm module:new crée une entrée exploitable pour les trois espaces', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'polyweb-screens-new-'));
    try {
      execFileSync(resolve('node_modules/.bin/tsx'), [resolve('scripts/new-module.ts'), 'ateliers-demo', '--taxonomy', '--root=' + dir], { stdio: 'pipe' });
      const merged = await loadManifest(join(dir, 'modules'));
      const created = merged.find((m) => m.module === 'ateliers-demo');
      expect(created?.stub).toBe(true);
      expect(created?.pages.map((p) => p.id)).toEqual(['index', 'pagination', 'category', 'detail', 'org-index', 'admin-index']);
      expect(new Set(created?.pages.map((p) => p.area))).toEqual(new Set(['front', 'org-admin', 'super-admin']));
      expect(created?.pages.find((p) => p.id === 'detail')?.discover?.from).toBe('/fr/ateliers-demo');
      expect(validateManifest(merged)).toEqual([]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('préserve les autres modules lors de la publication partielle et supprime les images obsolètes', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'polyweb-screens-storage-'));
    try {
      const out = join(dir, 'out');
      const staging = join(dir, 'staging');
      mkdirSync(join(staging, 'blog'), { recursive: true });
      mkdirSync(join(staging, 'core'), { recursive: true });
      writeFileSync(join(staging, 'blog/index.png'), 'blog');
      writeFileSync(join(staging, 'core/home.png'), 'home');
      const mods: ScreenshotModule[] = [
        { module: 'blog', label: 'Blog', pages: [page('index')] },
        { module: 'core', label: 'Socle', pages: [page('home')] },
      ];
      const initial: CaptureResult[] = [
        { module: 'blog', moduleLabel: 'Blog', page: mods[0].pages[0], file: 'blog/index.png', status: 'captured' },
        { module: 'core', moduleLabel: 'Socle', page: mods[1].pages[0], file: 'core/home.png', status: 'captured' },
      ];
      await Effect.runPromise(publishGallery({ staging, out, results: initial, all: mods }));
      writeFileSync(join(staging, 'blog/index.png'), 'blog2');
      writeFileSync(join(out, 'blog/obsolete.png'), 'old');
      await Effect.runPromise(publishGallery({ staging, out, results: [initial[0]], all: mods, only: 'blog' }));
      expect(readFileSync(join(out, 'blog/index.png'), 'utf8')).toBe('blog2');
      expect(readFileSync(join(out, 'core/home.png'), 'utf8')).toBe('home');
      expect(existsSync(join(out, 'blog/obsolete.png'))).toBe(false);
      expect(JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')).totals).toEqual({ pages: 2, captured: 2, missing: 0 });

      const missing: CaptureResult = { ...initial[0], status: 'missing', reason: 'HTTP 404' };
      await Effect.runPromise(publishGallery({ staging, out, results: [missing], all: mods, only: 'blog' }));
      expect(existsSync(join(out, 'blog/index.png'))).toBe(false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('intègre le rapport des captures sans modifier le verdict global', () => {
    const reports = createRequire(import.meta.url)(resolve('tests/helpers/screenshots-report.cjs'));
    const dir = mkdtempSync(join(tmpdir(), 'polyweb-screens-report-'));
    try {
      expect(reports.generateFromReports([], dir)).toBeNull();
      expect(reports.readScreenshotsInfo(dir)).toBeNull();
      writeFileSync(join(dir, 'screenshots-report.json'), JSON.stringify({ captured: 3, missing: 1, total: 4 }));
      expect(reports.readScreenshotsInfo(dir)).toEqual({ informational: true, captured: 3, missing: 1, total: 4 });
      writeFileSync(join(dir, 'screenshots-report.json'), 'invalide');
      expect(reports.readScreenshotsInfo(dir)).toBeNull();
      expect(reports.generateFromReports(['--screenshots'], dir)).toEqual({ generated: false });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('la CI reste informative et ne synchronise que les images après la CI de main', () => {
    const workflow = readFileSync('.github/workflows/screenshots.yml', 'utf8');
    const [capture, syncJob] = workflow.split("\n  sync:\n");
    expect(syncJob).toBeDefined();
    expect(capture).toContain("\npermissions:\n  contents: read\n");
    expect(capture).toContain("  workflow_run:\n    workflows: [CI]\n    types: [completed]\n    branches: [main]");
    expect(capture).not.toContain("contents: write");
    expect(capture).toContain("github.event.workflow_run.conclusion == 'success'");
    expect(capture).toContain("github.event.pull_request.draft == false");
    expect(syncJob).toContain("github.event_name == 'workflow_run'");
    expect(syncJob).toContain("github.event.workflow_run.conclusion == 'success'");
    expect(syncJob).toContain("contents: write");
    const steps = workflow.split("\n").filter((line) => line.startsWith("      - "));
    expect(steps.length).toBeGreaterThan(0);
    expect(workflow.match(/continue-on-error: true/g)?.length).toBe(steps.length + 2);
        expect(workflow).not.toMatch(/::(warning|error)/);
    const sync = readFileSync('scripts/screenshots/sync.sh', 'utf8');
    expect(sync).toContain('[skip ci]');
    expect(sync).not.toMatch(/--force|push -f/);
  });

  it('transforme une erreur de commande CI en information sans arrêter le workflow', () => {
    const dir = mkdtempSync(join(tmpdir(), 'polyweb-screens-ci-'));
    try {
      const script = join(dir, 'step.sh');
      writeFileSync(script, 'exit 7\n');
      const output = execFileSync('bash', [resolve('scripts/screenshots/ci-step.sh'), script], {
        encoding: 'utf8', env: { ...process.env, RUNNER_TEMP: dir, GITHUB_STEP_SUMMARY: join(dir, 'summary.md') },
      });
      expect(output).toContain('Information');
      expect(readFileSync(join(dir, 'summary.md'), 'utf8')).toContain('Aucun effet sur la CI');
      expect(existsSync(join(dir, 'screenshots-ci-stopped'))).toBe(true);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
