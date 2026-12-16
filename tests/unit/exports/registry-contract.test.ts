/**
 * Contrat du registre d'exports (E1, E10) généré depuis le registre réel : libellés 4 langues,
 * identifiants, permissions `<ns>:export`, et isolation tenant vérifiée sur le SQL compilé
 * (sans base) — l'organisation de la session apparaît en paramètre, jamais une autre.
 */
import { describe, expect, it } from 'vitest';
import { listExports } from '@/core/exports/registry';
import { ensureExportsRegistered } from '@/modules/exports';

ensureExportsRegistered();
const LOCALES = ['fr', 'en', 'es', 'ar'] as const;
const ORG = 'org-isolation-probe-0001';
const all = listExports();

describe('registre des exports — contrat', () => {
  it('couvre tous les modules attendus', () => {
    const modules = new Set(all.map((d) => d.module));
    for (const m of ['core', 'blog', 'forums', 'classifieds', 'sales', 'purchasing', 'banking', 'tax', 'shop', 'crm', 'bookings', 'events', 'courses', 'formations', 'services', 'subscriptions', 'logistics']) expect(modules, m).toContain(m);
    expect(all.length).toBeGreaterThan(60);
  });

  it.each(all.map((d) => [d.id, d] as const))('%s : libellés complets (4 langues) pour l’export et chaque colonne', (_id, d) => {
    for (const l of LOCALES) expect(d.label[l], `${d.id} label ${l}`).toBeTruthy();
    expect(d.columns.length).toBeGreaterThan(0);
    const keys = new Set<string>();
    for (const c of d.columns) {
      expect(keys.has(c.key), `${d.id} colonne en double ${c.key}`).toBe(false);
      keys.add(c.key);
      for (const l of LOCALES) expect(c.label[l], `${d.id}.${c.key} ${l}`).toBeTruthy();
    }
  });

  it('identifiants uniques `<module>.<entité>` et permission explicite', () => {
    const ids = all.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of all) {
      expect(d.id.startsWith(`${d.module}.`)).toBe(true);
      expect(d.permission.namespace).toMatch(/^[a-z][a-zA-Z-]*$/);
      expect(d.permission.action).toMatch(/^[a-z]+$/);
    }
  });

  it('aucune colonne de secret (mot de passe, jeton, hash) n’est exportée', () => {
    for (const d of all) for (const c of d.columns) expect(c.key, d.id).not.toMatch(/password|secret|tokenHash|token_hash|apiKey|privateKey/i);
  });

  it('messagerie privée jamais exportée', () => {
    for (const d of all) expect(d.id).not.toMatch(/messag|conversation/i);
  });

  it.each(all.filter((d) => d.inspect).map((d) => [d.id, d] as const))('%s : SQL borné à l’organisation de la session', (_id, d) => {
    const compiled = d.inspect!({ organizationId: ORG, userId: 'u1', locale: 'fr' }, {});
    if (d.id === 'core.permissionMatrix') return; // matrice statique des rôles (code, aucune donnée)
    expect(compiled.params, compiled.sql).toContain(ORG);
    expect(compiled.sql).toMatch(/organization_id/);
    const platform = d.inspect!({ organizationId: null, userId: 'u1', locale: 'fr' }, {});
    // Plateforme (`null`) : jamais l'organisation sondée ; les membres de plateforme = comptes (admin global).
    expect(platform.params).not.toContain(ORG);
  });

  it('la majorité des exports est inspectable (test d’isolation généré)', () => {
    expect(all.filter((d) => d.inspect).length / all.length).toBeGreaterThan(0.8);
  });
});
