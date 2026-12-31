import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { deriveKey, openSecret, sealSecret, SecretError } from '@/core/secrets';
import { decryptSecret, encryptSecret } from '@/modules/webhooks/domain/signing';

const SECRET = 'secret-de-signature-de-test';
const PURPOSE = 'einvoicing:pa-api-key';

const seal = (purpose: string, plain: string, secret = SECRET) => Effect.runPromise(sealSecret(purpose, plain, secret));
const open = (purpose: string, sealed: string, secret = SECRET) => Effect.runPromise(openSecret(purpose, sealed, secret));
const fails = (effect: Effect.Effect<string, SecretError>) => Effect.runPromise(Effect.flip(effect));

describe('core/secrets : chiffrement au repos avec HKDF-SHA256', () => {
  it('scelle au format s2 et restitue le secret', async () => {
    const sealed = await seal(PURPOSE, 'clé-api-très-secrète');
    expect(sealed.split(':')).toHaveLength(4);
    expect(sealed.startsWith('s2:')).toBe(true);
    expect(sealed).not.toContain('clé-api');
    expect(await open(PURPOSE, sealed)).toBe('clé-api-très-secrète');
  });

  it('utilise un IV aléatoire : deux scellements du même secret diffèrent', async () => {
    expect(await seal(PURPOSE, 'même')).not.toBe(await seal(PURPOSE, 'même'));
  });

  it('dérive la clé par HKDF-SHA256 avec le secret de signature en IKM, un sel fixe et un info lié à l usage', async () => {
    const expected = Buffer.from(hkdfSync('sha256', SECRET, 'polyweb:secrets:hkdf-sha256:s2', 'polyweb:secret:s2:' + PURPOSE, 32));
    expect(deriveKey(SECRET, PURPOSE).equals(expected)).toBe(true);

    // Déchiffrement indépendant avec la clé HKDF attendue.
    const [version, iv, tag, ct] = (await seal(PURPOSE, 'vérification')).split(':');
    expect(version).toBe('s2');
    const decipher = createDecipheriv('aes-256-gcm', expected, Buffer.from(iv, 'base64url'));
    decipher.setAAD(Buffer.from(PURPOSE, 'utf8'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    expect(Buffer.concat([decipher.update(Buffer.from(ct, 'base64url')), decipher.final()]).toString('utf8')).toBe('vérification');
  });

  it('ne dérive plus la clé par un simple SHA-256', () => {
    const legacy = createHash('sha256').update('polyweb:secret:v1:' + PURPOSE + ':' + SECRET).digest();
    expect(deriveKey(SECRET, PURPOSE).equals(legacy)).toBe(false);
  });

  it('sépare les usages : un secret scellé pour un usage ne se déchiffre pas pour un autre', async () => {
    const sealed = await seal('einvoicing:pa-api-key', 'valeur');
    expect((await fails(openSecret('einvoicing:chorus-password', sealed, SECRET)))._tag).toBe('SecretError');
    expect(deriveKey(SECRET, 'einvoicing:pa-api-key').equals(deriveKey(SECRET, 'einvoicing:chorus-password'))).toBe(false);
  });

  it('échoue avec un autre secret de signature', async () => {
    const sealed = await seal(PURPOSE, 'valeur');
    expect((await fails(openSecret(PURPOSE, sealed, 'autre-secret')))._tag).toBe('SecretError');
  });

  it('détecte toute altération du chiffré, de l étiquette ou de l IV', async () => {
    const parts = (await seal(PURPOSE, 'valeur à protéger')).split(':');
    for (const index of [1, 2, 3]) {
      const bytes = Buffer.from(parts[index], 'base64url');
      bytes[0] ^= 0x01;
      const tampered = parts.map((part, i) => (i === index ? bytes.toString('base64url') : part)).join(':');
      const error = await fails(openSecret(PURPOSE, tampered, SECRET));
      expect(error._tag).toBe('SecretError');
      expect(error.reason).toBe('decrypt');
    }
  });

  it('refuse l ancien format s1 et les formats invalides', async () => {
    const parts = (await seal(PURPOSE, 'valeur')).split(':');
    expect((await fails(openSecret(PURPOSE, ['s1', ...parts.slice(1)].join(':'), SECRET))).reason).toBe('format');
    expect((await fails(openSecret(PURPOSE, 's2:abc', SECRET))).reason).toBe('format');
    expect((await fails(openSecret('X', 'peu importe', SECRET))).reason).toBe('purpose');
  });

  it('refuse un ancien scellement s1 même chiffré avec l ancienne clé SHA-256', async () => {
    const legacyKey = createHash('sha256').update('polyweb:secret:v1:' + PURPOSE + ':' + SECRET).digest();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', legacyKey, iv);
    cipher.setAAD(Buffer.from(PURPOSE, 'utf8'));
    const ct = Buffer.concat([cipher.update('ancien', 'utf8'), cipher.final()]);
    const legacy = ['s1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), ct.toString('base64url')].join(':');
    expect((await fails(openSecret(PURPOSE, legacy, SECRET))).reason).toBe('format');
  });
});

describe('webhooks : secret chiffré au repos avec HKDF-SHA256', () => {
  it('chiffre au format v2 et restitue le secret', () => {
    const enc = encryptSecret('whsec_abc', SECRET);
    expect(enc.startsWith('v2:')).toBe(true);
    expect(decryptSecret(enc, SECRET)).toBe('whsec_abc');
    expect(() => decryptSecret(enc, 'autre')).toThrow();
  });

  it('refuse l ancien format v1', () => {
    const enc = encryptSecret('whsec_abc', SECRET);
    expect(() => decryptSecret('v1' + enc.slice(2), SECRET)).toThrow();
  });

  it('détecte une altération', () => {
    const parts = encryptSecret('whsec_abc', SECRET).split(':');
    const ct = Buffer.from(parts[3], 'base64url');
    ct[0] ^= 0x01;
    parts[3] = ct.toString('base64url');
    expect(() => decryptSecret(parts.join(':'), SECRET)).toThrow();
  });
});
