
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'fs';
import { c, logTarget } from './_utils';
import { Effect } from 'effect';
import { runScript, ScriptError, step } from './_effect';

const schemaDir = path.resolve(process.cwd(), 'src', 'database');
const schemaFile = path.resolve(schemaDir, 'schemas.ts');
const schemasFolder = path.resolve(schemaDir, 'schemas');

// ─── Validations ─────────────────────────────────────────────────────
/** Arborescence attendue : src/database, schemas.ts, schemas/ — sinon ScriptError. */
const validateSchemaStructure = Effect.gen(function* () {
  for (const [what, target] of [['Dossier introuvable', schemaDir], ['Fichier introuvable', schemaFile], ['Dossier de schémas introuvable', schemasFolder]] as const) {
    if (!fs.existsSync(target)) {
      console.error(c.red(`[ERREUR] ${what} : ${target}`));
      return yield* Effect.fail(new ScriptError({ step: 'structure des schémas', cause: `${what} : ${target}` }));
    }
  }
});

function getSchemaFiles(): string[] {
  return fs.readdirSync(schemasFolder).filter(f => f.endsWith('.ts') || f.endsWith('.js'));
}

function getNotImported(schemasFiles: string[]): string[] {
  const names = schemasFiles.map(f => f.replace(/\.(ts|js)$/, ''));
  const content = fs.readFileSync(schemaFile, 'utf8');
  return names.filter(name => !new RegExp(`['"\`]\\.\/schemas\\/${name}['"\`]`).test(content));
}

// ─── Interactive import helper ───────────────────────────────────────
async function promptAddImports(notImported: string[]): Promise<string[]> {
  const readline = await import('node:readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    console.log(c.yellow(`\n[INTERACTIF] Fichiers non importés dans schemas.ts :`));
    notImported.forEach((f, i) => console.log(`  [${i + 1}] ${f}.ts`));
    rl.question(`Ajouter des exports ? (ex: 1,2 ou Enter pour ignorer) : `, (answer) => {
      rl.close();
      const selected = answer.split(',')
        .map(s => parseInt(s.trim(), 10) - 1)
        .filter(i => i >= 0 && i < notImported.length);
      resolve(selected.map(i => notImported[i]));
    });
  });
}

async function maybeAddImports(notImported: string[]): Promise<void> {
  if (notImported.length === 0) return;
  const toAdd = await promptAddImports(notImported);
  if (toAdd.length === 0) {
    console.warn(c.yellow(`[AVERTISSEMENT] Fichiers non importés :`));
    notImported.forEach(f => console.warn(`  - ${f}.ts`));
    return;
  }
  let content = fs.readFileSync(schemaFile, 'utf8');
  content = content.replace(/^export \{\};?\s*$/gm, '');
  const toInsert = toAdd.map(f => `export * from './schemas/${f}';`).join('\n') + '\n';
  // Append after last export/import or at end
  const lines = content.split('\n');
  const lastExportIdx = lines.findLastIndex(l => l.startsWith('export ') || l.startsWith('import '));
  if (lastExportIdx >= 0) {
    lines.splice(lastExportIdx + 1, 0, toInsert);
  } else {
    lines.push(toInsert);
  }
  fs.writeFileSync(schemaFile, lines.join('\n'), 'utf8');
  console.log(c.green(`[OK] Exports ajoutés à schemas.ts :`));
  toAdd.forEach(f => console.log(`  - ${f}.ts`));
}

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: 'inherit', shell: true });
    proc.on('exit', (code) => {
      if (code === 0) resolve(); else reject(new Error(`${cmd} ${args.join(' ')} exited with ${code}`));
    });
    proc.on('error', reject);
  });
}

// ─── Main (mode pré-production : baseline unique 0000_baseline.sql) ──
const BASELINE_HEADER = [
  '-- Baseline pré-production générée depuis les schémas Drizzle (src/database/schemas.ts).',
  '-- Règle : avant mise en production, modifier les schémas et régénérer cette baseline (pas de migrations incrémentales).',
  'CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint',
  'CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint',
  '',
].join('\n');

const program = Effect.gen(function* () {
  yield* validateSchemaStructure;

  const schemasFiles = yield* step('lecture des schémas', async () => getSchemaFiles());
  if (schemasFiles.length === 0) {
    console.log(c.yellow('[INFO] Aucun fichier de schéma dans src/database/schemas/'));
    console.log(`  Créez un schéma, puis relancez : ${c.cyan('pnpm db:generate')}`);
    return;
  }

  const schemaContent = yield* step('lecture de schemas.ts', async () => fs.readFileSync(schemaFile, 'utf8').trim());
  const hasExports = schemaContent.split('\n').some(l => l.trim() && !l.trim().startsWith('//'));
  if (!hasExports) {
    console.log(c.yellow('[INFO] schemas.ts ne contient aucun export.'));
    console.log('  Les fichiers dans schemas/ doivent être exportés depuis schemas.ts');
  }

  const notImported = yield* step('exports manquants', async () => getNotImported(schemasFiles));
  yield* step('ajout des exports', () => maybeAddImports(notImported));

  const migrationsDir = path.resolve(process.cwd(), process.env.DRIZZLE_OUT_DIR || path.join('src', 'database', 'migrations'));
  const configPath = path.resolve(process.cwd(), 'drizzle.config.ts');
  logTarget();
  console.log(c.cyan(`[génération] Mode pré-production (baseline unique) — Config: ${configPath} (DB_ENV=${process.env.DB_ENV ?? 'LOCAL'})`));

  // Avant mise en production : repartir d'une baseline unique propre (pas de pile incrémentale).
  yield* step('nettoyage des migrations précédentes', async () => {
    fs.rmSync(migrationsDir, { recursive: true, force: true });
    fs.mkdirSync(migrationsDir, { recursive: true });
  });

  yield* step('drizzle-kit generate --name baseline', () =>
    run('npx', ['drizzle-kit', 'generate', '--name', 'baseline', '--config', configPath]),
  );

  yield* step('en-tête extensions baseline', async () => {
    const baselinePath = path.join(migrationsDir, '0000_baseline.sql');
    // Un seul descripteur pour lire puis réécrire : pas de course check-then-use (CodeQL js/file-system-race).
    let fd: number;
    try {
      fd = fs.openSync(baselinePath, 'r+');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }
    try {
      const body = fs.readFileSync(fd, 'utf8');
      if (!body.includes('CREATE EXTENSION IF NOT EXISTS pg_trgm')) {
        const content = Buffer.from(BASELINE_HEADER + body, 'utf8');
        fs.ftruncateSync(fd, 0);
        fs.writeSync(fd, content, 0, content.length, 0);
      }
    } finally {
      fs.closeSync(fd);
    }
  });

  console.log(c.green(c.bold('\nBaseline unique générée :')));
  console.log(c.green('  ➜ src/database/migrations/0000_baseline.sql'));
  console.log(`\nPour réinitialiser et appliquer : ${c.cyan('pnpm db:reset && pnpm db:migrate && pnpm db:infra && pnpm db:seed')}\n`);
});

// Entrée Effect : erreurs typées (ScriptError), code de sortie et journalisation communs.
runScript('db:generate', program);
