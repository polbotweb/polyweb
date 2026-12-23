import { listFiles, readFile, PATHS, listTree, getScriptsByPrefix, claimTestsByPattern } from './utils';
import path from 'path';
import { i18n, type Lang } from './i18n';

/**
 * Extracts pgTable definitions using brace-counting instead of a lazy regex,
 * which correctly handles nested objects like .references(() => t.id, { onDelete: 'cascade' }).
 */
function extractTableDefinitions(content: string): Array<{
  constName: string; tableName: string; fields: string[];
}> {
  const results: Array<{ constName: string; tableName: string; fields: string[] }> = [];
  const headerRe = /(?:export\s+)?const\s+(\w+)\s*=\s*pgTable\(\s*['"]([^'"]+)['"]\s*,\s*/g;
  let h: RegExpExecArray | null;

  while ((h = headerRe.exec(content)) !== null) {
    const pos = h.index + h[0].length;
    if (content[pos] !== '{') continue;

    // Balance braces to find the matching '}'
    let depth = 0, end = -1;
    for (let i = pos; i < content.length; i++) {
      const ch = content[i];
      if (ch === '{') depth++;
      else if (ch === '}') { if (--depth === 0) { end = i; break; } }
    }
    if (end === -1) continue;

    const block = content.slice(pos + 1, end);

    // Find field names at the minimum indentation level (= top-level fields only)
    const lines = block.split('\n');
    let minIndent = Infinity;
    for (const ln of lines) {
      const m = ln.match(/^(\s+)[a-zA-Z0-9_]+\s*:/);
      if (m) minIndent = Math.min(minIndent, m[1].length);
    }

    const fields: string[] = [];
    if (minIndent !== Infinity) {
      for (const ln of lines) {
        const m = ln.match(/^(\s+)([a-zA-Z0-9_]+)\s*:/);
        if (m && m[1].length === minIndent) fields.push(m[2]);
      }
    }

    results.push({ constName: h[1], tableName: h[2], fields });
    headerRe.lastIndex = end + 1;
  }
  return results;
}

export async function generateDatabase(lang: Lang = 'en', assigned: Set<string> = new Set()): Promise<string> {
  const s = i18n.sections;
  const sub = i18n.subsections;

  let section = `## ${s.database[lang]}\n\n`;

  // ── Files ────────────────────────────────────────────────────────────────
  section += `### ${sub.files[lang]}\n\n`;
  section += '```\n';
  const dbTree = await listTree(PATHS.database, 0, 2);
  if (dbTree) section += `src/database/\n${dbTree}`;
  section += '```\n\n';

  // ── Schemas & Tables ─────────────────────────────────────────────────────
  section += `### ${sub.schemas[lang]}\n\n`;

  const barrelPath = path.join(PATHS.schemas, '..', 'schemas.ts');
  const schemaFiles = (await listFiles(PATHS.schemas)).filter(f => f.endsWith('.ts'));
  const barrelContent = await readFile(barrelPath);

  const exportRegex = /export\s*\*\s*from\s*['"]\.\/schemas\/([^'"]+)['"]/g;
  const exportedFiles: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = exportRegex.exec(barrelContent)) !== null) {
    let file = match[1];
    if (!file.endsWith('.ts')) file += '.ts';
    exportedFiles.push(file);
  }

  const normalize = (f: string) =>
    f.replace(/\.schema/, '').replace(/\.ts$/, '').replace(/[-_]/g, '').toLowerCase();

  const schemaMap = new Map<string, string>();
  for (const f of schemaFiles) schemaMap.set(normalize(f), f);
  const exportedMap = new Map<string, string>();
  for (const f of exportedFiles) exportedMap.set(normalize(f), f);

  const realExportedFiles: string[] = [];
  for (const [norm] of exportedMap.entries()) {
    if (schemaMap.has(norm)) realExportedFiles.push(schemaMap.get(norm)!);
  }

  if (realExportedFiles.length === 0) {
    section += i18n.databaseNoExported[lang] + '\n\n';
  } else {
    // Parse relations (simple arrow-function bodies, no deeply nested braces)
    const relMap = new Map<string, { name: string; type: string }[]>();
    for (const file of realExportedFiles) {
      const content = await readFile(path.join(PATHS.schemas, file));
      const relRegex = /export\s+const\s+\w+Relations\s*=\s*relations\(\s*(\w+)\s*,[^=]*=>\s*\(\{([\s\S]*?)\}\)\s*\)/gm;
      let relMatch: RegExpExecArray | null;
      while ((relMatch = relRegex.exec(content)) !== null) {
        const tableVar = relMatch[1];
        const body = relMatch[2];
        const rels: { name: string; type: string }[] = [];
        const rfRe = /([a-zA-Z0-9_]+)\s*:\s*(one|many)\s*\(/g;
        let rf: RegExpExecArray | null;
        while ((rf = rfRe.exec(body)) !== null) rels.push({ name: rf[1], type: rf[2] });
        relMap.set(tableVar, rels);
      }
    }

    for (const file of realExportedFiles) {
      const content = await readFile(path.join(PATHS.schemas, file));
      const tables = extractTableDefinitions(content);

      if (tables.length > 0) {
        section += `**${file}**\n`;
        for (const t of tables) {
          const rels = (relMap.get(t.constName) ?? []);
          const relPart = rels.length > 0
            ? ` _(${rels.map(r => `${r.name}: ${r.type}`).join(', ')})_`
            : '';
          section += `- \`${t.tableName}\`: ${t.fields.map(f => `\`${f}\``).join(', ')}${relPart}\n`;
        }
        section += '\n';
      }
    }
  }

  // ── Migrations (baseline unique pré-production) & Seed Cité d'Annecy ─────
  const migrationsDir = path.join(PATHS.database, 'migrations');
  const migrationFiles = (await listFiles(migrationsDir)).filter(f => f.endsWith('.sql')).sort();
  if (migrationFiles.length > 0) {
    section += `### ${sub.migrations[lang]}\n\n`;
    const baselinePolicy: Record<Lang, string> = {
      fr: '> **Règle pré-production (baseline unique)** : tant que Polyweb n’est pas en production, aucune migration incrémentale n’est empilée. Modifiez les schémas Drizzle dans `src/database/schemas/` puis régénérez la baseline unique `0000_baseline.sql` avec `pnpm db:generate`. Les extensions, fonctions, triggers, contraintes et politiques PostgreSQL RLS (`src/database/infra/04-rls.sql`) s’appliquent via `pnpm db:infra`.',
      en: '> **Pre-production rule (single baseline)**: until Polyweb is in production, do not stack incremental migrations. Edit Drizzle schemas in `src/database/schemas/` and regenerate the single baseline `0000_baseline.sql` with `pnpm db:generate`. Extensions, functions, triggers, constraints, and PostgreSQL RLS policies (`src/database/infra/04-rls.sql`) are applied via `pnpm db:infra`.',
      es: '> **Regla de preproducción (línea base única)**: hasta la puesta en producción, no apile migraciones incrementales. Edite los esquemas Drizzle en `src/database/schemas/` y regenere la línea base única `0000_baseline.sql` con `pnpm db:generate`. Extensiones, funciones, triggers, restricciones y políticas PostgreSQL RLS (`src/database/infra/04-rls.sql`) se aplican con `pnpm db:infra`.',
      ar: '> **قاعدة ما قبل الإنتاج (خط أساس واحد)**: قبل الإطلاق الإنتاجي، لا تُكدّس ترحيلات تزايدية. عدّل مخططات Drizzle في `src/database/schemas/` وأعد توليد خط الأساس الوحيد `0000_baseline.sql` عبر `pnpm db:generate`. تُطبّق الإضافات والدوال والمُشغّلات والقيود وسياسات PostgreSQL RLS (`src/database/infra/04-rls.sql`) عبر `pnpm db:infra`.',
    };
    const annecySeedDoc: Record<Lang, string> = {
      fr: '#### Jeu de données de démonstration : Cité d’Annecy (`pnpm db:seed`, idempotent)\n\nProfil de déploiement `hybrid` : **Mairie d’Annecy** (organisation principale : services municipaux, agents et rôles, réservations de salles municipales, événements, formulaires, forum citoyen, petites annonces, CRM, achats, ventes, comptabilité, banque, TVA, logistique, abonnements, formations), complétée par l’Office de Tourisme du Lac d’Annecy, des associations, clubs sportifs, commerces et artisans ancrés dans la géographie réelle d’Annecy (Vieille Ville, Seynod, Cran-Gevrier, Meythet, Pringy, Annecy-le-Vieux) et des espaces personnels en **Mode Solo** (ex. Boulangerie Solitaire de Meythet). Toutes les personnes, entreprises, SIREN (plages de test valides Luhn) et adresses e-mail (`.example.test`) sont 100 % fictives, avec contenus localisés en `fr` / `en` / `es` / `ar`.',
      en: '#### Demo seed: City of Annecy (`pnpm db:seed`, idempotent)\n\nDeployment profile `hybrid`: **Mairie d’Annecy** (main organization: municipal departments, staff & roles, municipal room bookings, events, forms, citizen forum, classifieds, CRM, purchasing, sales, accounting, banking, tax, logistics, subscriptions, trainings), alongside the Lake Annecy Tourism Office, associations, sports clubs, shops and artisans set in real Annecy geography (Vieille Ville, Seynod, Cran-Gevrier, Meythet, Pringy, Annecy-le-Vieux), plus **Solo personal workspaces** (e.g. Boulangerie Solitaire de Meythet running shop, sales, tax, accounting). All people, companies, Luhn-valid test SIRENs and `.example.test` emails are 100% fictional, with `fr` / `en` / `es` / `ar` localized content.',
      es: '#### Semilla de demostración: Ciudad de Annecy (`pnpm db:seed`, idempotente)\n\nPerfil de despliegue `hybrid`: **Mairie d’Annecy** (organización principal con servicios municipales, agentes, reservas de salas, eventos, formularios, foro ciudadano, anuncios y módulos ERP), junto a oficina de turismo, asociaciones, clubes deportivos, comercios y espacios personales en **Modo Solo** (p. ej. panadería independiente en Meythet). Geografía real de Annecy con personas, empresas, SIREN de prueba (Luhn) y correos `.example.test` 100 % ficticios, localizados en `fr` / `en` / `es` / `ar`.',
      ar: '#### بيانات البذرة التجريبية: مدينة أنسي (`pnpm db:seed`، قابلة لإعادة التشغيل بأمان)\n\nملف النشر `hybrid`: **بلدية أنسي (Mairie d’Annecy)** كمؤسسة رئيسية (أقسام وموظفون وأدوار وحجز قاعات بلدية وفعاليات ونماذج ومنتدى مواطنين وإعلانات وكافة الوحدات)، إلى جانب مكتب السياحة والجمعيات والأندية الرياضية والمتاجر ومساحات العمل الشخصية في **الوضع الفردي Solo** (مثل مخبز ميثيه المستقل). جغرافيا أنسي الحقيقية مع أشخاص وشركات وأرقام SIREN تجريبية (Luhn) وبريد `.example.test` خيالية بالكامل ومحتوى مترجم إلى `fr` / `en` / `es` / `ar`.',
    };
    section += baselinePolicy[lang] + '\n\n';
    section += migrationFiles.map(f => `- \`${f}\``).join('\n') + '\n\n';
    section += annecySeedDoc[lang] + '\n\n';
  }

  // ── Commands ─────────────────────────────────────────────────────────────
  const commands = await getScriptsByPrefix(['db']);
  if (commands) section += `### ${sub.commands[lang]}\n\n${commands}\n\n`;

  // ── Tests ────────────────────────────────────────────────────────────────
  const testFiles = await claimTestsByPattern([
    'db-env', 'db-health', 'cache', 'cli-utils', 'schema-validation',
    'cms-schemas', 'cms-seeds', 'loaders', 'navigation-loader',
    'site-loader', 'search-fts',
  ], assigned);
  if (testFiles.length > 0) {
    section += `### ${sub.tests[lang]}\n\n`;
    for (const f of testFiles) section += `- \`${f}\`\n`;
    section += '\n';
  }

  return section;
}