/** H9 — sauvegarde planifiée : échéance à l'heure locale, chiffrement age/gpg sans dépendance. */
import { describe, expect, it } from 'vitest';
import { isBackupDue, localClock } from '@/core/ops/server/backup';
import { encryptionArgs, resolveEncryption } from '@/lib/backup/encrypt';

describe('backup schedule (H9)', () => {
  it('computes the local clock in the configured time zone', () => {
    expect(localClock(new Date('2026-07-01T00:45:00Z'), 'Europe/Paris')).toEqual({ date: '2026-07-01', time: '02:45' });
    expect(localClock(new Date('2026-01-01T01:15:00Z'), 'Europe/Paris')).toEqual({ date: '2026-01-01', time: '02:15' });
  });
  it('is due once per local day after the configured time', () => {
    expect(isBackupDue({ date: '2026-07-01', time: '02:29' }, '02:30', null)).toBe(false);
    expect(isBackupDue({ date: '2026-07-01', time: '02:30' }, '02:30', '2026-06-30')).toBe(true);
    expect(isBackupDue({ date: '2026-07-01', time: '09:00' }, '02:30', '2026-07-01')).toBe(false);
  });
  it('resolves the encryption mode from the configured keys', () => {
    expect(resolveEncryption('auto', {})).toBe('off');
    expect(resolveEncryption('auto', { BACKUP_GPG_RECIPIENT: 'ops@example.org' })).toBe('gpg');
    expect(resolveEncryption('auto', { BACKUP_AGE_RECIPIENT: 'age1x', BACKUP_GPG_RECIPIENT: 'x' })).toBe('age');
    expect(resolveEncryption('off', { BACKUP_AGE_RECIPIENT: 'age1x' })).toBe('off');
  });
  it('builds age/gpg commands without shell interpolation', () => {
    expect(encryptionArgs('age', '/b/p.tar.gz', { BACKUP_AGE_RECIPIENT: 'age1a, age1b' })).toEqual({ cmd: 'age', args: ['-r', 'age1a', '-r', 'age1b', '-o', '/b/p.tar.gz.age', '/b/p.tar.gz'], output: '/b/p.tar.gz.age' });
    expect(encryptionArgs('gpg', '/b/p.tar.gz', { BACKUP_GPG_RECIPIENT: 'K1' })?.args).toContain('--encrypt');
    expect(encryptionArgs('age', '/b/p.tar.gz', {})).toBeNull();
  });
});
