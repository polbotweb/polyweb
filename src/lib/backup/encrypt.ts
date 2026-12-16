/**
 * Chiffrement et copie externe des sauvegardes (H9) — binaires système uniquement (`age` ou `gpg`),
 * aucune dépendance npm. Clés publiques par variables d'environnement :
 * - `BACKUP_AGE_RECIPIENT` (une ou plusieurs clés `age1…`, séparées par des virgules) ;
 * - `BACKUP_GPG_RECIPIENT` (identifiant ou empreinte de clé publique importée) ;
 * Copie externe : `BACKUP_OFFSITE_CMD` exécutée par `sh -c` avec `BACKUP_FILE` en variable
 * d'environnement (jamais interpolée dans la commande), ex. `rclone copy "$BACKUP_FILE" remote:polyweb/`.
 * Déchiffrement (restauration) : `BACKUP_AGE_IDENTITY` (fichier de clé privée age) ou trousseau gpg.
 */
import { rm } from 'node:fs/promises';
import { Effect } from 'effect';
import { BackupError, runCommand } from './backup';

export type BackupEncryption = 'age' | 'gpg' | 'off';
type Env = Readonly<Record<string, string | undefined>>;

const recipients = (raw: string | undefined) => (raw ?? '').split(',').map((r) => r.trim()).filter(Boolean);

/** Mode effectif : `auto` → age si une clé age est configurée, sinon gpg, sinon aucun. */
export function resolveEncryption(mode: 'auto' | BackupEncryption, env: Env): BackupEncryption {
  if (mode === 'off') return 'off';
  if (mode === 'age') return 'age';
  if (mode === 'gpg') return 'gpg';
  if (recipients(env.BACKUP_AGE_RECIPIENT).length) return 'age';
  if (recipients(env.BACKUP_GPG_RECIPIENT).length) return 'gpg';
  return 'off';
}

export const encryptionArgs = (mode: BackupEncryption, input: string, env: Env): { cmd: string; args: string[]; output: string } | null => {
  if (mode === 'age') {
    const list = recipients(env.BACKUP_AGE_RECIPIENT);
    if (!list.length) return null;
    return { cmd: 'age', args: [...list.flatMap((r) => ['-r', r]), '-o', `${input}.age`, input], output: `${input}.age` };
  }
  if (mode === 'gpg') {
    const list = recipients(env.BACKUP_GPG_RECIPIENT);
    if (!list.length) return null;
    return { cmd: 'gpg', args: ['--batch', '--yes', '--trust-model', 'always', ...list.flatMap((r) => ['-r', r]), '-o', `${input}.gpg`, '--encrypt', input], output: `${input}.gpg` };
  }
  return null;
};

/** Chiffre l'archive (le clair est supprimé) ; renvoie le chemin final. */
export const encryptArchive = (archive: string, mode: BackupEncryption, env: Env = process.env) =>
  Effect.gen(function* () {
    if (mode === 'off') return archive;
    const plan = encryptionArgs(mode, archive, env);
    if (!plan) return yield* new BackupError({ step: 'encrypt', reason: `${mode} : aucune clé destinataire configurée (BACKUP_${mode.toUpperCase()}_RECIPIENT)` });
    yield* runCommand('encrypt', plan.cmd, plan.args, { timeout: '30 minutes' });
    yield* Effect.promise(() => rm(archive, { force: true }));
    return plan.output;
  });

/** Déchiffre une archive `.age` / `.gpg` vers un fichier temporaire ; sinon la renvoie telle quelle. */
export const decryptArchive = (archive: string, env: Env = process.env) =>
  Effect.gen(function* () {
    if (archive.endsWith('.age')) {
      const out = archive.slice(0, -4);
      const identity = env.BACKUP_AGE_IDENTITY;
      if (!identity) return yield* new BackupError({ step: 'decrypt', reason: 'BACKUP_AGE_IDENTITY requis pour déchiffrer une archive .age' });
      yield* runCommand('decrypt', 'age', ['-d', '-i', identity, '-o', out, archive], { timeout: '30 minutes' });
      return out;
    }
    if (archive.endsWith('.gpg')) {
      const out = archive.slice(0, -4);
      yield* runCommand('decrypt', 'gpg', ['--batch', '--yes', '-o', out, '--decrypt', archive], { timeout: '30 minutes' });
      return out;
    }
    return archive;
  });

/** Copie externe (si configurée). */
export const copyOffsite = (file: string, env: Env = process.env) =>
  env.BACKUP_OFFSITE_CMD
    ? runCommand('offsite', 'sh', ['-c', env.BACKUP_OFFSITE_CMD], { env: { BACKUP_FILE: file }, timeout: '60 minutes' }).pipe(Effect.as(true))
    : Effect.succeed(false);
