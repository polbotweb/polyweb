#!/usr/bin/env tsx
/**
 * Galerie de captures d'écran par module : `pnpm screenshots:generate`.
 *
 * Preuve vivante et bienveillante de l'interface (jamais un jugement) : pour
 * chaque entrée du manifeste (scripts/screenshots/manifest.ts + ébauches
 * src/modules/<module>/screenshots.ts), capture la page en français, viewport
 * bureau, avec le seed Annecy, puis écrit :
 *   - docs/screenshots/<module>/<page>.png (PNG optimisé, rendu déterministe)
 *   - docs/screenshots/README.md (index groupé par module, front / organisation / Super-Admin)
 *   - docs/screenshots/index.json
 *
 * Options :
 *   --base-url=<url>   serveur déjà démarré (sinon build + preview sur SCREENSHOTS_PORT, défaut 4337)
 *   --skip-build       réutilise dist/ existant
 *   --out=<dir>        dossier de sortie (défaut docs/screenshots)
 *   --module=<id>      ne capture qu'un module
 *   --informational    ne sort jamais en erreur (mode CI informatif)
 *   --summary=<file>   écrit un résumé Markdown (GITHUB_STEP_SUMMARY)
 */
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync, appendFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cause, Effect } from 'effect';
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import sharp from 'sharp';
import { loadManifest, validateManifest, type ScreenshotModule, type ScreenshotPage, type ScreenshotProfile, type ScreenshotArea } from './manifest';

const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = (name: string) => args.includes(`--${name}`);

const OUT = resolve(process.cwd(), flag('out') ?? 'docs/screenshots');
const PORT = Number(process.env.SCREENSHOTS_PORT ?? 4337);
const INFORMATIONAL = has('informational') || process.env.SCREENSHOTS_INFORMATIONAL === '1';
const ONLY_MODULE = flag('module');
const FIXED_TIME = new Date('2026-06-15T10:00:00.000Z');
const DEMO_PASSWORD = 'DemoBlog1234!';

const ACCOUNTS: Record<Exclude<ScreenshotProfile, 'anonymous'>, string> = {
  member: 'annecy-reader-demo@polyweb.local',
  'org-admin': 'thierry.delacroix@mairie.annecy.example.test',
  'super-admin': 'helene.vasseur@mairie.annecy.example.test',
};

interface CaptureResult {
  readonly module: string;
  readonly moduleLabel: string;
  readonly page: ScreenshotPage;
  readonly file: string;
  readonly status: 'captured' | 'missing';
  readonly httpStatus?: number;
  readonly reason?: string;
  readonly bytes?: number;
}

class GenError extends Error {}
const attempt = <A>(name: string, f: () => Promise<A>) =>
  Effect.tryPromise({ try: f, catch: (cause) => new GenError(`${name} : ${cause instanceof Error ? cause.message : String(cause)}`) });

async function waitForServer(url: string, timeoutMs: number) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const r = await fetch(url); if (r.status < 500) return; } catch { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`serveur injoignable : ${url}`);
}

async function startPreview(): Promise<{ baseUrl: string; stop: () => void }> {
  const given = flag('base-url') ?? process.env.SCREENSHOTS_BASE_URL;
  if (given) { await waitForServer(given, 60_000); return { baseUrl: given.replace(/\/$/, ''), stop: () => undefined }; }
  if (!has('skip-build') || !existsSync(join(process.cwd(), 'dist'))) {
    execSync('pnpm build', { stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' } });
  }
  const baseUrl = `http://localhost:${PORT}`;
  const child: ChildProcess = spawn('pnpm', ['preview', '--host', 'localhost', '--port', String(PORT)], {
    stdio: 'ignore', detached: true,
    // better-auth refuse une origine différente de BETTER_AUTH_URL / SITE_URL : on les aligne sur le port de la preview.
    env: { ...process.env, NODE_ENV: 'production', BETTER_AUTH_URL: baseUrl, SITE_URL: baseUrl },
  });
  await waitForServer(`${baseUrl}/fr/`, 90_000);
  return { baseUrl, stop: () => { try { if (child.pid) process.kill(-child.pid, 'SIGTERM'); } catch { /* déjà arrêté */ } } };
}

const DETERMINISTIC_CSS = `
  *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; scroll-behavior: auto !important; }
  astro-dev-toolbar { display: none !important; }
  video { visibility: hidden !important; }
`;

async function prepareContext(browser: Browser, mobile = false): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    reducedMotion: 'reduce',
    colorScheme: 'light',
    bypassCSP: true,
    serviceWorkers: 'block',
  });
  await context.addInitScript((fixed: number) => {
    try { localStorage.setItem('cookie-consent', JSON.stringify({ necessary: true, analytics: false, marketing: false, timestamp: fixed })); } catch { /* stockage indisponible */ }
  }, FIXED_TIME.getTime());
  await context.clock.setFixedTime(FIXED_TIME);
  return context;
}

async function signIn(context: BrowserContext, baseUrl: string, email: string) {
  const page = await context.newPage();
  try {
    for (let i = 0; i < 4; i++) {
      await page.goto(`${baseUrl}/fr/auth/connexion`, { waitUntil: 'networkidle' });
      await page.locator('#sign-in-form input[name="email"]').fill(email);
      await page.locator('#sign-in-form input[name="password"]').fill(DEMO_PASSWORD);
      const resp = page.waitForResponse((r) => r.url().includes('/sign-in/email'), { timeout: 15_000 }).catch(() => null);
      await page.locator('#sign-in-btn').click();
      const r = await resp;
      if (r?.status() === 429) { await page.waitForTimeout(10_500); continue; }
      try { await page.waitForURL(/tableau-de-bord|dashboard|organizations|organisations/, { timeout: 15_000 }); return; } catch { /* nouvel essai */ }
    }
    throw new Error(`connexion impossible pour ${email}`);
  } finally {
    await page.close();
  }
}

async function applyInteractions(page: Page, entry: ScreenshotPage) {
  for (const it of entry.interactions ?? []) {
    if (it.kind === 'click') await page.locator(it.selector).first().click({ timeout: 5_000 });
    if (it.kind === 'hover') await page.locator(it.selector).first().hover({ timeout: 5_000 });
    if (it.kind === 'waitFor') await page.locator(it.selector).first().waitFor({ timeout: 5_000 });
    if (it.kind === 'scroll') {
      if (it.selector) {
        const target = page.locator(it.selector).first();
        if (await target.count()) await target.scrollIntoViewIfNeeded({ timeout: 5_000 });
        else await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      } else await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    }
  }
}

async function capture(context: BrowserContext, baseUrl: string, mod: ScreenshotModule, entry: ScreenshotPage): Promise<CaptureResult> {
  const file = `${mod.module}/${entry.id}.png`;
  const base = { module: mod.module, moduleLabel: mod.label, page: entry, file };
  const page = await context.newPage();
  try {
    const response = await page.goto(`${baseUrl}${entry.route}`, { waitUntil: 'networkidle', timeout: 45_000 });
    const httpStatus = response?.status() ?? 0;
    if (httpStatus >= 400 || httpStatus === 0) return { ...base, status: 'missing', httpStatus, reason: `HTTP ${httpStatus}` };
    // Une redirection (fiche introuvable renvoyée vers la liste, accès refusé…) ne prouve pas la page demandée.
    const wanted = new URL(entry.route, baseUrl).pathname.replace(/\/$/, '');
    const landed = new URL(page.url()).pathname.replace(/\/$/, '');
    if (landed !== wanted) return { ...base, status: 'missing', httpStatus, reason: `redirigé vers ${landed}` };
    const finalPath = landed;
    if (entry.profile !== 'anonymous' && /\/auth\/(connexion|sign-in)/.test(finalPath)) return { ...base, status: 'missing', httpStatus, reason: 'redirigé vers la connexion' };
    await applyInteractions(page, entry).catch(() => undefined);
    await page.addStyleTag({ content: DETERMINISTIC_CSS });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(300);
    const mask = ['time[datetime]', '[data-dynamic]', '[data-relative-time]', ...(entry.hide ?? [])].map((s) => page.locator(s));
    const raw = await page.screenshot({ fullPage: entry.fullPage ?? false, animations: 'disabled', caret: 'hide', mask, maskColor: '#e5e7eb' });
    const optimized = await sharp(raw).png({ palette: true, quality: 90, compressionLevel: 9, effort: 7 }).toBuffer();
    mkdirSync(join(OUT, mod.module), { recursive: true });
    writeFileSync(join(OUT, file), optimized);
    return { ...base, status: 'captured', httpStatus, bytes: optimized.length };
  } catch (err) {
    return { ...base, status: 'missing', reason: err instanceof Error ? err.message.split('\n')[0] : String(err) };
  } finally {
    await page.close();
  }
}

const AREA_LABELS: Record<ScreenshotArea, string> = { front: 'Front public', 'org-admin': 'Back-office organisation (Mairie d\'Annecy)', 'super-admin': 'Super-Admin' };
const AREAS: readonly ScreenshotArea[] = ['front', 'org-admin', 'super-admin'];

export function renderIndex(results: readonly CaptureResult[], modules: readonly ScreenshotModule[]) {
  const captured = results.filter((r) => r.status === 'captured');
  const missing = results.filter((r) => r.status === 'missing');
  const json = {
    generator: 'pnpm screenshots:generate',
    locale: 'fr',
    viewport: { width: 1440, height: 900 },
    organization: 'mairie-annecy',
    totals: { pages: results.length, captured: captured.length, missing: missing.length },
    modules: modules.map((m) => ({
      module: m.module,
      label: m.label,
      stub: m.stub ?? false,
      pages: results.filter((r) => r.module === m.module).map((r) => ({
        id: r.page.id, label: r.page.label, route: r.page.route, area: r.page.area, profile: r.page.profile,
        status: r.status, file: r.status === 'captured' ? r.file : null, ...(r.reason ? { reason: r.reason } : {}),
      })),
    })),
  };
  let md = '# Galerie des captures d\'écran par module\n\n';
  md += '> Preuve vivante et bienveillante de l\'interface de polyweb : chaque image montre l\'état réel d\'une page, sans jugement. ';
  md += 'Générée par `pnpm screenshots:generate` à partir du manifeste `scripts/screenshots/manifest.ts` (seed Cité d\'Annecy, français, bureau 1440×900). Ne pas modifier à la main.\n\n';
  md += `**${captured.length} captures** sur ${results.length} pages du manifeste${missing.length ? `, ${missing.length} non disponibles` : ''}. Index machine : [index.json](./index.json).

`;
  md += '## Sommaire\n\n';
  for (const m of modules) if (results.some((r) => r.module === m.module)) md += `- [${m.label}](#${m.module.replace(/[^a-z0-9-]/g, '')}) (` + m.module + `)` + '\n';
  md += '\n';
  for (const m of modules) {
    const rs = results.filter((r) => r.module === m.module);
    if (rs.length === 0) continue;
    md += `## ${m.label}

<a id="${m.module}"></a>

`;
    for (const area of AREAS) {
      const inArea = rs.filter((r) => r.page.area === area);
      if (inArea.length === 0) continue;
      md += `### ${AREA_LABELS[area]}

`;
      for (const r of inArea) {
        md += `#### ${r.page.label}

` + `\`${r.page.route}\` · profil \`${r.page.profile}\`

`;
        md += r.status === 'captured' ? `![${r.page.label}](./${r.file})

` : `_Page non disponible lors de la génération (${r.reason ?? 'inconnue'})._

`;
      }
    }
  }
  return { md, json };
}

export function renderSummary(results: readonly CaptureResult[]): string {
  const ok = results.filter((r) => r.status === 'captured');
  const ko = results.filter((r) => r.status === 'missing');
  let s = '## Galerie des captures d\'écran (informatif)\n\n';
  s += `Capturées : **${ok.length}** · Non disponibles : **${ko.length}** · Total : ${results.length}

`;
  if (ko.length) {
    s += '| Module | Page | Route | Raison |\n|---|---|---|---|\n';
    for (const r of ko) s += `| ${r.module} | ${r.page.id} | \`${r.page.route}\` | ${(r.reason ?? '').replace(/\|/g, '/')} |
`;
  }
  return s;
}

const program = Effect.gen(function* () {
  const modules = (yield* attempt('lecture du manifeste', () => loadManifest())).filter((m) => !ONLY_MODULE || m.module === ONLY_MODULE);
  const errors = validateManifest(modules);
  if (errors.length) {
    console.error(`[screenshots] manifeste invalide :
  - ${errors.join('\\n  - ')}`);
    return INFORMATIONAL ? 0 : 1;
  }
  const server = yield* attempt('démarrage du serveur', () => startPreview());
  const results: CaptureResult[] = [];
  const browser = yield* attempt('lancement de Chromium', () => chromium.launch());
  try {
    if (!ONLY_MODULE && existsSync(OUT)) {
      for (const d of readdirSync(OUT)) if (statSync(join(OUT, d)).isDirectory()) rmSync(join(OUT, d), { recursive: true, force: true });
    }
    mkdirSync(OUT, { recursive: true });
    const contexts = new Map<string, BrowserContext>();
    const ctxFor = async (profile: ScreenshotProfile, mobile: boolean) => {
      const key = `${profile}:${mobile ? 'm' : 'd'}`;
      let ctx = contexts.get(key);
      if (!ctx) {
        ctx = await prepareContext(browser, mobile);
        if (profile !== 'anonymous') await signIn(ctx, server.baseUrl, ACCOUNTS[profile]);
        contexts.set(key, ctx);
      }
      return ctx;
    };
    for (const mod of modules) {
      for (const entry of mod.pages) {
        const ctx = yield* attempt(`contexte ${entry.profile}`, () => ctxFor(entry.profile, entry.mobile ?? false));
        const r = yield* attempt(`capture ${mod.module}/${entry.id}`, () => capture(ctx, server.baseUrl, mod, entry));
        results.push(r);
        console.log(`${r.status === 'captured' ? '✔' : '∅'} ${mod.module}/${entry.id} ${entry.route}${r.reason ? ` (${r.reason})` : ''}`);
      }
    }
  } finally {
    yield* Effect.promise(() => browser.close().catch(() => undefined));
    server.stop();
  }
  if (!ONLY_MODULE) {
    const { md, json } = renderIndex(results, modules);
    writeFileSync(join(OUT, 'README.md'), md);
    writeFileSync(join(OUT, 'index.json'), JSON.stringify(json, null, 2) + '\n');
  }
  const summary = renderSummary(results);
  const summaryFile = flag('summary') ?? process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) appendFileSync(summaryFile, summary + '\n');
  const missing = results.filter((r) => r.status === 'missing').length;
  console.log(`[screenshots] ${results.length - missing} captures, ${missing} non disponibles → ${OUT}`);
  return 0;
});

Effect.runPromiseExit(program).then((exit) => {
  if (exit._tag === 'Success') process.exit(exit.value);
  console.error('[screenshots] échec :', Cause.pretty(exit.cause));
  process.exit(INFORMATIONAL ? 0 : 1);
});
