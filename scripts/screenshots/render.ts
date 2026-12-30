/** Rendu de l'index de la galerie (README.md + index.json) et du résumé CI informatif. */
import type { ScreenshotModule, ScreenshotPage, ScreenshotArea } from './manifest';

export interface CaptureResult {
  readonly module: string;
  readonly moduleLabel: string;
  readonly page: ScreenshotPage;
  readonly file: string;
  readonly status: 'captured' | 'missing';
  readonly httpStatus?: number;
  readonly reason?: string;
  readonly bytes?: number;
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
