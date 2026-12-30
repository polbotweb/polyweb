import { PATHS, listTree, getScriptsByPrefix } from './utils';
import { i18n, type Lang } from './i18n';
import { promises as fs } from 'fs';

const PIPELINE_DESC: Record<Lang, string> = {
  en: [
    'GitHub Actions pipeline on every push/PR to `main`:',
    '',
    '1. **Lint & Type Check** — ESLint + `astro check` + `pnpm audit`',
    '2. **Unit & Integration** — Vitest + coverage (PostgreSQL 16)',
    '3. **E2E** — Playwright (Chromium + Firefox + WebKit)',
    '4. **Accessibility & Performance** — Pa11y + Lighthouse CI',
    '5. **Build** — production artefact on `main`',
  ].join('\n'),
  fr: [
    "Pipeline GitHub Actions sur chaque push/PR vers `main` :",
    '',
    '1. **Lint & Type Check** — ESLint + `astro check` + `pnpm audit`',
    '2. **Unit & Integration** — Vitest + coverage (PostgreSQL 16)',
    '3. **E2E** — Playwright (Chromium + Firefox + WebKit)',
    '4. **Accessibilité & Performance** — Pa11y + Lighthouse CI',
    '5. **Build** — artefact de production sur `main`',
  ].join('\n'),
  ar: [
    'خط أنابيب GitHub Actions على كل push/PR نحو `main`:',
    '',
    '1. **Lint & Type Check**',
    '2. **Unit & Integration** — Vitest',
    '3. **E2E** — Playwright',
    '4. **Accessibility & Performance** — Pa11y + Lighthouse CI',
    '5. **Build**',
  ].join('\n'),
  es: [
    'Pipeline de GitHub Actions en cada push/PR hacia `main`:',
    '',
    '1. **Lint & Type Check** — ESLint + `astro check` + `pnpm audit`',
    '2. **Unit & Integration** — Vitest + coverage (PostgreSQL 16)',
    '3. **E2E** — Playwright (Chromium + Firefox + WebKit)',
    '4. **Accesibilidad & Performance** — Pa11y + Lighthouse CI',
    '5. **Build**',
  ].join('\n'),
};

const SCREENSHOTS_TITLE: Record<Lang, string> = {
  en: "Screenshots gallery per module",
  fr: "Galerie de captures d'écran par module",
  ar: "معرض لقطات الشاشة لكل وحدة",
  es: "Galería de capturas de pantalla por módulo",
};

const SCREENSHOTS_DESC: Record<Lang, string> = {
  en: "Living, benevolent proof of the UI: `pnpm screenshots:generate` captures every page declared in `scripts/screenshots/manifest.ts` (public front, Annecy organisation back-office, Super-Admin) into [`docs/screenshots`](docs/screenshots/README.md), with a JSON index. New modules created with `pnpm module:new` get a `screenshots.ts` stub. An informational CI job regenerates and syncs the gallery on `main` after CI passes, and uploads it as a private artifact on pull requests.",
  fr: "Preuve vivante et bienveillante de l'interface : `pnpm screenshots:generate` capture chaque page déclarée dans `scripts/screenshots/manifest.ts` (front public, back-office de l'organisation Annecy, Super-Admin) dans [`docs/screenshots`](docs/screenshots/README.md), avec un index JSON. Les nouveaux modules créés par `pnpm module:new` reçoivent une ébauche `screenshots.ts`. Un job CI informatif régénère et synchronise la galerie sur `main` après le succès de la CI, et la publie en artefact privé sur les pull requests.",
  ar: "دليل حي ولطيف على الواجهة: يلتقط `pnpm screenshots:generate` كل صفحة معلنة في `scripts/screenshots/manifest.ts` (الواجهة العامة، لوحة منظمة أنسي، المشرف العام) في [`docs/screenshots`](docs/screenshots/README.md) مع فهرس JSON. تحصل الوحدات الجديدة المنشأة عبر `pnpm module:new` على مسودة `screenshots.ts`. مهمة CI إعلامية تعيد توليد المعرض وتزامنه على `main` بعد نجاح CI، وتنشره كملف مرفق خاص في طلبات السحب.",
  es: "Prueba viva y benevolente de la interfaz: `pnpm screenshots:generate` captura cada página declarada en `scripts/screenshots/manifest.ts` (front público, back-office de la organización Annecy, Super-Admin) en [`docs/screenshots`](docs/screenshots/README.md), con un índice JSON. Los nuevos módulos creados con `pnpm module:new` reciben un borrador `screenshots.ts`. Un trabajo de CI informativo regenera y sincroniza la galería en `main` tras el éxito de la CI y la publica como artefacto privado en las pull requests.",
};

const A11Y_DESC: Record<Lang, string> = {
  en: '- **Pa11y** — WCAG AAA compliance\n- **Lighthouse CI** — performance, accessibility, best practices, SEO',
  fr: '- **Pa11y** — conformité WCAG AAA\n- **Lighthouse CI** — performance, accessibilité, bonnes pratiques, SEO',
  ar: '- **Pa11y** — توافق WCAG AAA\n- **Lighthouse CI** — الأداء وإمكانية الوصول والأفضليات و SEO',
  es: '- **Pa11y** — conformidad WCAG AAA\n- **Lighthouse CI** — rendimiento, accesibilidad, buenas prácticas, SEO',
};

export async function generateQuality(lang: Lang): Promise<string> {
  const s = i18n.sections;
  const sub = i18n.subsections;

  let out = `## ${s.quality[lang]}\n\n`;

  // ── Files (exclude reports/ — too many generated files) ─────────────────
  out += `### ${sub.files[lang]}\n\n`;
  out += '```\n';
  // List tests/ top level, excluding the reports/ dir
  try {
    const entries = await fs.readdir(PATHS.tests, { withFileTypes: true });
    out += 'tests/\n';
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'reports') continue;
      out += `  ${e.name}${e.isDirectory() ? '/' : ''}\n`;
    }
  } catch { /* ignore */ }
  const githubTree = await listTree(PATHS.github, 0, 3);
  if (githubTree) out += `.github/\n${githubTree}`;
  out += '```\n\n';

  // ── CI/CD Pipeline ───────────────────────────────────────────────────────
  out += `### ${sub.pipeline[lang]}\n\n${PIPELINE_DESC[lang]}\n\n`;

  // ── Accessibility & Performance ──────────────────────────────────────────
  out += `### ${sub.accessibility[lang]}\n\n${A11Y_DESC[lang]}\n\n`;

  // ── Galerie de captures : preuve vivante de l interface ──
  out += `### ${SCREENSHOTS_TITLE[lang]}\n\n${SCREENSHOTS_DESC[lang]}\n\n`;

  // ── Commands ─────────────────────────────────────────────────────────────
  const commands = await getScriptsByPrefix(['test', 'a11y', 'qa', 'lint', 'check', 'screenshots']);
  if (commands) out += `### ${sub.commands[lang]}\n\n${commands}\n\n`;

  return out;
}
