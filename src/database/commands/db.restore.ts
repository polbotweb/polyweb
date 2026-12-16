/**
 * pnpm db:restore <archive.tar.gz[.age|.gpg]> [--media] [--yes] [--verify-only]
 * Vérifie l'archive (manifest, sha256, compatibilité des migrations) puis
 * REMPLACE le schéma public de la base cible. Demande confirmation (sauf --yes ;
 * en production CONFIRM_PROD=oui reste exigé).
 */
import 'dotenv/config';
import { rm } from 'node:fs/promises';
import { Effect } from 'effect';
import { getDbUrl, isProd } from '../env';
import { confirmDestructive, confirmProd, logTarget } from './_utils';
import { appRuntime } from '@/lib/effect/runtime';
import { runScript, step } from './_effect';
import { inspectBackup, restoreBackup } from '@/lib/backup/backup';
import { knownMigrations } from '@/lib/backup/migrations';
import { decryptArchive } from '@/lib/backup/encrypt';

const archive = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!archive) {
  console.error('Usage : pnpm db:restore <archive.tar.gz> [--media] [--yes] [--verify-only]');
  process.exit(2);
}

const program = Effect.gen(function* () {
  logTarget();
  // H9 : archives chiffrées (.age / .gpg) déchiffrées d'abord (clair supprimé en fin de programme).
  const plain = yield* decryptArchive(archive!);
  if (plain !== archive) yield* Effect.addFinalizer(() => Effect.promise(() => rm(plain, { force: true })));
  const checked = yield* inspectBackup(plain);
  yield* Effect.promise(() => rm(checked.work, { recursive: true, force: true }));
  const m = checked.manifest;
  console.log(`Archive valide : ${m.createdAt}, ${m.database.migrations.length} migrations, médias ${m.media.count}.`);
  if (process.argv.includes('--verify-only')) return;
  if (isProd()) yield* step('confirmation', () => confirmProd('la restauration (écrasement complet de la base)'));
  else if (!process.argv.includes('--yes')) yield* step('confirmation', () => confirmDestructive('La base cible va être ENTIÈREMENT remplacée'));
  const r = yield* restoreBackup({ archive: plain, databaseUrl: getDbUrl(), restoreMedia: process.argv.includes('--media'), knownMigrations: knownMigrations() });
  console.log(`[db:restore] terminé. Médias restaurés : ${r.mediaRestored}. Lancez « pnpm db:migrate » si le code est plus récent que la sauvegarde.`);
});

runScript('db:restore', step('restauration', () => appRuntime.runPromise(Effect.scoped(program))), { dispose: () => appRuntime.dispose() });
