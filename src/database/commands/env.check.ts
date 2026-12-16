/**
 * `pnpm env:check` — validation de l'environnement (H3) pour la CI/CD : code de sortie 1 si la
 * configuration de production est invalide. `--production` force le mode production (contrôle d'un
 * fichier d'environnement de déploiement sur une machine de build).
 */
import { Effect } from 'effect';
import { validateEnv } from '@/lib/effect/boot';
import { ScriptError, runScript } from './_effect';
import { c } from './_utils';

const force = process.argv.includes('--production');
const env = force ? { ...process.env, NODE_ENV: 'production', DB_ENV: process.env.DB_ENV ?? 'PROD' } : process.env;

runScript(
  'env:check',
  Effect.gen(function* () {
    const report = validateEnv(env);
    console.log(c.bold(`Mode : ${report.production ? 'production' : 'développement / test'}`));
    for (const e of report.errors) console.log(c.red(`  ✗ ${e.key} : ${e.message}`));
    for (const w of report.warnings) console.log(c.yellow(`  ! ${w.key} : ${w.message}`));
    if (report.errors.length === 0) console.log(c.green(`  ✓ ${report.warnings.length} avertissement(s), aucune erreur bloquante`));
    if (report.errors.length > 0) return yield* new ScriptError({ step: `${report.errors.length} erreur(s) bloquante(s)` });
  }),
);
