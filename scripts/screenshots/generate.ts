#!/usr/bin/env tsx
/**
 * Galerie de captures d'écran par module : pnpm screenshots:generate.
 * Interface principale : pnpm qa:report --screenshots.
 *
 * Options :
 *   --base-url=<url>   serveur déjà démarré (sinon build + preview sur SCREENSHOTS_PORT, défaut 4337)
 *   --skip-build       réutilise dist/ existant
 *   --out=<dir>        dossier de sortie (défaut docs/screenshots)
 *   --module=<id>      capture un module et conserve les autres
 *   --informational    ne sort jamais en erreur (mode CI informatif)
 *   --require-complete conserve la galerie précédente si une capture est indisponible
 *   --summary=<file>   écrit un résumé Markdown (GITHUB_STEP_SUMMARY)
 */
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Cause, Effect } from 'effect';
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import sharp from 'sharp';
import { renderSummary, type CaptureResult } from './render';
import { loadManifestEffect, validateManifest, type ScreenshotModule, type ScreenshotPage, type ScreenshotProfile } from './manifest';
import { prepareDemoMedia } from './media';
import { mergePrevious, publishGallery, writeStable } from './storage';

const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith('--' + name + '='))?.slice(name.length + 3);
const has = (name: string) => args.includes('--' + name);
const OUT = resolve(process.cwd(), flag('out') ?? 'docs/screenshots');
const PORT = Number(process.env.SCREENSHOTS_PORT ?? 4337);
const INFORMATIONAL = has('informational') || process.env.SCREENSHOTS_INFORMATIONAL === '1';
const ONLY_MODULE = flag('module');
const FIXED_TIME = new Date('2026-06-15T10:00:00.000Z');
// Compte de démonstration du seed Annecy, identique aux fixtures E2E.
const DEMO_PASSWORD = process.env.SCREENSHOTS_DEMO_PASSWORD ?? 'DemoBlog1234!';

const ACCOUNTS: Record<Exclude<ScreenshotProfile, 'anonymous'>, string> = {
  member: 'annecy-reader-demo@polyweb.local',
  'org-admin': 'thierry.delacroix@mairie.annecy.example.test',
  'super-admin': 'helene.vasseur@mairie.annecy.example.test',
};

class GenError extends Error {}
const attempt = <A>(name: string, f: () => Promise<A>) =>
  Effect.tryPromise({ try: f, catch: (cause) => new GenError(name + ' : ' + (cause instanceof Error ? cause.message : String(cause))) });

async function waitForServer(url: string, timeoutMs: number, child?: ChildProcess) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (child && (child.exitCode !== null || child.signalCode !== null)) throw new Error('le serveur preview s\'est arrêté');
    try { const r = await fetch(url); if (r.status < 500) return; } catch { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('serveur injoignable : ' + url);
}

async function assertPortFree(port: number) {
  await new Promise<void>((ok, fail) => {
    const probe = createServer();
    probe.once('error', () => fail(new Error('port ' + port + ' déjà utilisé : définir SCREENSHOTS_PORT ou --base-url')));
    probe.listen(port, 'localhost', () => probe.close(() => ok()));
  });
}

const cleanup: (() => void | Promise<void>)[] = [];
let cleaned = false;
async function cleanupAll() {
  if (cleaned) return;
  cleaned = true;
  for (const fn of cleanup.splice(0).reverse()) {
    try { await fn(); } catch { /* nettoyage au mieux */ }
  }
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { void cleanupAll().finally(() => process.exit(INFORMATIONAL ? 0 : 1)); });
}

async function startPreview(refreshMedia: () => Promise<unknown>): Promise<string> {
  const given = flag('base-url') ?? process.env.SCREENSHOTS_BASE_URL;
  if (given) { await waitForServer(given, 60_000); return given.replace(/\/$/, ''); }
  await assertPortFree(PORT);
  if (!has('skip-build') || !existsSync(join(process.cwd(), 'dist'))) {
    execSync('pnpm build', { stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production', PAYMENTS_ENABLED: 'true' }, timeout: 10 * 60_000 });
  }
  await refreshMedia();
  const baseUrl = 'http://localhost:' + PORT;
  const child: ChildProcess = spawn('pnpm', ['preview', '--host', 'localhost', '--port', String(PORT)], {
    stdio: 'ignore', detached: true,
    // better-auth refuse une origine différente de BETTER_AUTH_URL / SITE_URL.
    // Serveur temporaire de démonstration : le module de paiement facultatif utilise le fournisseur simulé.
    env: { ...process.env, NODE_ENV: 'production', BETTER_AUTH_URL: baseUrl, SITE_URL: baseUrl, PAYMENTS_ENABLED: 'true', PAYMENT_PROVIDER: 'mock', PAYMENTS_ALLOW_MOCK: 'true' },
  });
  cleanup.push(() => { try { if (child.pid) process.kill(-child.pid, 'SIGTERM'); } catch { /* déjà arrêté */ } });
  await waitForServer(baseUrl + '/fr/', 90_000, child);
  return baseUrl;
}

const DETERMINISTIC_CSS =
  '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; scroll-behavior: auto !important; }' +
  'astro-dev-toolbar { display: none !important; } video { visibility: hidden !important; }';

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
      await page.goto(baseUrl + '/fr/auth/connexion', { waitUntil: 'networkidle' });
      await page.locator('#sign-in-form input[name="email"]').fill(email);
      await page.locator('#sign-in-form input[name="password"]').fill(DEMO_PASSWORD);
      const resp = page.waitForResponse((r) => r.url().includes('/sign-in/email'), { timeout: 15_000 }).catch(() => null);
      await page.locator('#sign-in-btn').click();
      const r = await resp;
      if (r?.status() === 429) { await page.waitForTimeout(10_500); continue; }
      try { await page.waitForURL(/tableau-de-bord|dashboard|organizations|organisations/, { timeout: 15_000 }); return; } catch { /* nouvel essai */ }
    }
    throw new Error('connexion impossible pour ' + email);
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
        await target.waitFor({ state: 'visible', timeout: 5_000 });
        await target.evaluate((el) => {
          const top = window.scrollY + el.getBoundingClientRect().top - 100;
          window.scrollTo(0, Math.max(0, top));
        });
      } else await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    }
  }
}

async function discoverRoute(page: Page, baseUrl: string, entry: ScreenshotPage): Promise<string> {
  if (!entry.discover) return entry.route;
  const d = entry.discover;
  const response = await page.goto(baseUrl + d.from, { waitUntil: 'networkidle', timeout: 45_000 });
  if (!response || response.status() >= 400) throw new Error('liste de découverte indisponible : ' + d.from);
  const hrefs = await page.locator('main a[href]').evaluateAll((els) => els.map((el) => (el as HTMLAnchorElement).href));
  for (const href of hrefs) {
    const url = new URL(href);
    if (url.origin !== new URL(baseUrl).origin) continue;
    const path = url.pathname.replace(/\/$/, '');
    if (!path.startsWith(d.prefix)) continue;
    const tail = path.slice(d.prefix.length).split('/').filter(Boolean);
    if (tail.length === (d.depth ?? 1)) return path + url.search;
  }
  throw new Error('aucun lien trouvé depuis ' + d.from);
}

async function capture(context: BrowserContext, baseUrl: string, mod: ScreenshotModule, original: ScreenshotPage, staging: string): Promise<CaptureResult> {
  const file = mod.module + '/' + original.id + '.png';
  let entry = original;
  const page = await context.newPage();
  try {
    if (entry.discover) entry = { ...entry, route: await discoverRoute(page, baseUrl, entry) };
    const response = await page.goto(baseUrl + entry.route, { waitUntil: 'networkidle', timeout: 45_000 });
    const base = { module: mod.module, moduleLabel: mod.label, page: entry, file };
    const httpStatus = response?.status() ?? 0;
    if (httpStatus >= 400 || httpStatus === 0) return { ...base, status: 'missing', httpStatus, reason: 'HTTP ' + httpStatus };
    const wanted = new URL(entry.route, baseUrl).pathname.replace(/\/$/, '');
    const landed = new URL(page.url()).pathname.replace(/\/$/, '');
    if (landed !== wanted) return { ...base, status: 'missing', httpStatus, reason: 'redirigé vers ' + landed };
    const body = await page.locator('body').innerText();
    if (/\bInternal server error\b/i.test(body)) return { ...base, status: 'missing', httpStatus, reason: 'erreur de rendu de la page' };
    await applyInteractions(page, entry);
    await page.addStyleTag({ content: DETERMINISTIC_CSS });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const visible = Array.from(document.images).filter((img) => {
        const r = img.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
      });
      await Promise.all(visible.map((img) => img.complete ? undefined : new Promise<void>((done) => {
        img.addEventListener('load', () => done(), { once: true });
        img.addEventListener('error', () => done(), { once: true });
        setTimeout(done, 3_000);
      })));
    });
    await page.waitForTimeout(300);
    const mask = (entry.hide ?? []).map((s) => page.locator(s));
    const raw = await page.screenshot({ fullPage: entry.fullPage ?? false, animations: 'disabled', caret: 'hide', mask, maskColor: '#e5e7eb' });
    const optimized = await sharp(raw).png({ palette: true, quality: 90, compressionLevel: 9, effort: 7 }).toBuffer();
    mkdirSync(dirname(join(staging, file)), { recursive: true });
    writeFileSync(join(staging, file), optimized);
    return { ...base, status: 'captured', httpStatus, bytes: optimized.length };
  } catch (err) {
    return { ...{ module: mod.module, moduleLabel: mod.label, page: entry, file }, status: 'missing', reason: err instanceof Error ? err.message.split('\n')[0] : String(err) };
  } finally {
    await page.close();
  }
}

function writeSummary(results: readonly CaptureResult[], note?: string) {
  const summary = renderSummary(results) + (note ? '\n' + note + '\n' : '');
  const summaryFile = flag('summary') ?? process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) appendFileSync(summaryFile, summary + '\n');
  const reportsDir = resolve(process.cwd(), 'tests/reports');
  if (existsSync(reportsDir)) {
    const content = summary.replace(/[#*\x60|]/g, '').replace(/\n{3,}/g, '\n\n');
    writeStable(join(reportsDir, 'screenshots-report.txt'), content);
    const captured = results.filter((r) => r.status === 'captured').length;
    writeStable(join(reportsDir, 'screenshots-report.json'), JSON.stringify({
      captured, missing: results.length - captured, total: results.length, ...(note ? { note } : {}),
    }, null, 2) + '\n');
  }
}

const program = Effect.gen(function* () {
  const all = yield* loadManifestEffect();
  const modules = all.filter((m) => !ONLY_MODULE || m.module === ONLY_MODULE);
  const errors = validateManifest(all);
  if (ONLY_MODULE && modules.length === 0) errors.push('module inconnu : ' + ONLY_MODULE);
  if (errors.length) return yield* Effect.fail(new GenError('manifeste invalide : ' + errors.join(' ; ')));

  const staging = mkdtempSync(join(tmpdir(), 'polyweb-screenshots-'));
  cleanup.push(() => rmSync(staging, { recursive: true, force: true }));
  const media = yield* prepareDemoMedia(process.cwd(), Boolean(flag('base-url') ?? process.env.SCREENSHOTS_BASE_URL));
  cleanup.push(media.cleanup);
  const baseUrl = yield* attempt('démarrage du serveur', () => startPreview(() => Effect.runPromise(media.refresh())));
  const browser = yield* attempt('lancement de Chromium', () => chromium.launch());
  cleanup.push(() => browser.close());
  const contexts = new Map<string, BrowserContext>();
  const loginErrors = new Map<string, string>();
  const results: CaptureResult[] = [];

  for (const mod of modules) {
    for (const entry of mod.pages) {
      const key = entry.profile + ':' + (entry.mobile ? 'm' : 'd');
      let ctx = contexts.get(key);
      if (!ctx && !loginErrors.has(key)) {
        const profile = entry.profile;
        const opened = yield* Effect.result(attempt('contexte ' + profile, async () => {
          const context = await prepareContext(browser, entry.mobile ?? false);
          try {
            if (profile !== 'anonymous') await signIn(context, baseUrl, ACCOUNTS[profile]);
            return context;
          } catch (error) {
            await context.close();
            throw error;
          }
        }));
        if (opened._tag === 'Success') { ctx = opened.success; contexts.set(key, ctx); }
        else loginErrors.set(key, String(opened.failure.message));
      }
      let r: CaptureResult;
      if (!ctx) {
        r = { module: mod.module, moduleLabel: mod.label, page: entry, file: mod.module + '/' + entry.id + '.png', status: 'missing', reason: loginErrors.get(key) ?? 'connexion impossible' };
      } else {
        const context = ctx;
        r = yield* attempt('capture ' + mod.module + '/' + entry.id, () => capture(context, baseUrl, mod, entry, staging));
        // Un nouvel essai pour les erreurs réseau ou de chargement transitoires.
        if (r.status === 'missing' && /timeout|net::ERR/i.test(r.reason ?? '')) {
          r = yield* attempt('nouvel essai ' + mod.module + '/' + entry.id, () => capture(context, baseUrl, mod, entry, staging));
        }
      }
      results.push(r);
      console.log((r.status === 'captured' ? 'OK ' : '-- ') + mod.module + '/' + entry.id + ' ' + r.page.route + (r.reason ? ' (' + r.reason + ')' : ''));
    }
  }

  const missing = results.filter((r) => r.status === 'missing').length;
  // Un module tout juste créé peut ne pas encore avoir enregistré ses pages :
  // ses captures manquantes sont indiquées dans l'index sans bloquer les autres modules.
  const blocking = results.filter((r) => r.status === 'missing' && !all.find((m) => m.module === r.module)?.stub).length;
  if ((has('require-complete') && blocking > 0) || results.length === 0 || results.length === missing) {
    writeSummary(ONLY_MODULE && existsSync(join(OUT, 'index.json')) ? mergePrevious(OUT, all, results, ONLY_MODULE) : results, 'Génération incomplète : la galerie précédente est conservée.');
    console.log('[screenshots] génération incomplète, galerie précédente conservée');
    process.env.SCREENSHOTS_PUBLISHED = '0';
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'published=false\n');
    return INFORMATIONAL ? 0 : 1;
  }
  const published = yield* publishGallery({ staging, out: OUT, results, all, ...(ONLY_MODULE ? { only: ONLY_MODULE } : {}) });
  writeSummary(published);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'published=true\n');
  console.log('[screenshots] ' + (results.length - missing) + ' captures, ' + missing + ' non disponibles -> ' + OUT);
  return 0;
});

async function main() {
  const exit = await Effect.runPromiseExit(program);
  await cleanupAll();
  if (exit._tag === 'Success') return exit.value;
  const message = Cause.pretty(exit.cause);
  console.log('[screenshots] génération interrompue : ' + message);
  const summaryFile = flag('summary') ?? process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) {
    try { appendFileSync(summaryFile, '\n## Galerie des captures (informatif)\n\nGénération non terminée. La galerie précédente est conservée sauf erreur pendant la publication.\n'); } catch { /* résumé indisponible */ }
  }
  return INFORMATIONAL ? 0 : 1;
}
void main().then((code) => process.exit(code), () => process.exit(INFORMATIONAL ? 0 : 1));
