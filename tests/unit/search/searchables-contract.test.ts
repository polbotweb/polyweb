/** Contrat du registre de recherche admin (S2, S6) + briques pures (surlignage, requête, normalisation). */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/core/search/server/indexer', () => ({ installSearchSubscriber: () => undefined }));

import { FORBIDDEN_TABLES, defineSearchable, listSearchables } from '@/core/search/searchable';
import { escapeHtml, highlight, markParts, maskPii, queryTerms, snippet } from '@/core/search/highlight';
import { buildPrefixTsQuery, expand, tokenize } from '@/core/search/query-parse';
import { escapeLike, normalizeQuery } from '@/core/search/match';
import { L } from '@/core/exports/labels';
import { ensureSearchRegistered } from '@/modules/search';
import { pgTable, text } from 'drizzle-orm/pg-core';

ensureSearchRegistered();
const all = listSearchables();

describe('registre de recherche admin — contrat', () => {
  it('entités inscrites, uniques, libellés 4 langues, permission `ns:action`', () => {
    expect(all.length).toBeGreaterThan(20);
    const ids = all.map((d) => d.entity);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of all) {
      expect(d.entity.startsWith(`${d.module}.`)).toBe(true);
      for (const l of ['fr', 'en', 'es', 'ar'] as const) expect(d.label[l], `${d.entity} ${l}`).toBeTruthy();
      expect(d.permission.key).toBe(`${d.permission.namespace}:${d.permission.action}`);
      expect(FORBIDDEN_TABLES.test(d.tableName), d.tableName).toBe(false);
    }
  });

  it('aucune messagerie privée indexée', () => {
    for (const d of all) expect(d.tableName).not.toMatch(/messag|conversation/);
  });

  it('refuse une table interdite', () => {
    const messages = pgTable('messages', { id: text('id').primaryKey(), body: text('body') });
    expect(() => defineSearchable({ entity: 'x.messages', label: L('a', 'b', 'c', 'd'), table: messages, permission: 'x:read', title: messages.body, path: messages.id as never })).toThrow();
  });
});

describe('surlignage et extraits', () => {
  it('échappe le HTML avant de surligner (aucune injection)', () => {
    expect(escapeHtml('<b>"x"</b>')).toBe('&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
    const html = highlight('<script>Facture café</script>', queryTerms('cafe'));
    expect(html).not.toContain('<script>');
    expect(html).toContain('<mark>café</mark>');
  });

  it('extrait centré sur le terme et découpage en parties', () => {
    const text = `${'lorem '.repeat(60)}facture 2026 ${'ipsum '.repeat(60)}`;
    const s = snippet(text, queryTerms('facture'), 80);
    expect(s).toContain('<mark>facture</mark>');
    expect(markParts('a <mark>b</mark> c')).toEqual([{ text: 'a ', mark: false }, { text: 'b', mark: true }, { text: ' c', mark: false }]);
  });

  it('masque les données personnelles', () => {
    expect(maskPii('jean.dupont@example.com')).not.toContain('dupont@example');
    expect(maskPii(null)).toBeNull();
  });
});

describe('analyse de requête', () => {
  it('normalise accents, casse et arabe (tachkil, tatwil, alef, ya, ta marbuta)', () => {
    expect(normalizeQuery('ÉLÈVE Café')).toBe('eleve cafe');
    expect(normalizeQuery('مُـحَمَّد')).toBe(normalizeQuery('محمد'));
    expect(normalizeQuery('أحمد')).toBe(normalizeQuery('احمد'));
    expect(normalizeQuery('مدرسة')).toBe(normalizeQuery('مدرسه'));
    expect(normalizeQuery('مستشفى')).toBe(normalizeQuery('مستشفي'));
  });

  it('assainit LIKE et tsquery', () => {
    expect(escapeLike('50%_\\')).toBe('50\\%\\_\\\\');
    const ts = buildPrefixTsQuery("fac' & | ! : * ( ) <-> client");
    expect(ts).not.toMatch(/['!()<>]/);
    expect(ts).toContain(':*');
    expect(buildPrefixTsQuery('   ')).toBeNull();
  });

  it('synonymes (équivalence et sens unique) et jetons bornés', () => {
    expect(tokenize('a b c d e f g h i j k l').length).toBeLessThanOrEqual(10);
    const rules = [{ term: 'facture', synonyms: ['invoice'], mode: 'equivalent' as const }, { term: 'tva', synonyms: ['vat'], mode: 'oneway' as const }];
    expect(expand('invoice', rules)).toEqual(expect.arrayContaining(['invoice', 'facture']));
    expect(expand('tva', rules)).toEqual(expect.arrayContaining(['tva', 'vat']));
    expect(expand('vat', rules)).toEqual(['vat']);
  });
});
