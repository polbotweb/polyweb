/**
 * Migration 0059 (exports + recherche globale) : extensions et fonctions présentes, retour arrière
 * puis ré-application dans une transaction annulée (tables, colonnes et fonctions recréées).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sql } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import { splitSqlStatements } from '@database/commands/_migration-sql';

const dir = resolve(process.cwd(), 'src/database/migrations');
const up = splitSqlStatements(readFileSync(resolve(dir, '0059_exports_search.sql'), 'utf8'));
const down = splitSqlStatements(readFileSync(resolve(dir, 'down/0059_exports_search.down.sql'), 'utf8'));
const journal = JSON.parse(readFileSync(resolve(dir, 'meta/_journal.json'), 'utf8')) as { entries: { idx: number; tag: string; when: number }[] };

class Rollback extends Error {}
type Tx = Parameters<Parameters<ReturnType<typeof getDrizzle>['transaction']>[0]>[0];
const rows = async (tx: Tx, query: ReturnType<typeof sql>) => (await tx.execute(query)).rows as Record<string, unknown>[];
const tables = (tx: Tx) => rows(tx, sql`select table_name from information_schema.tables where table_schema = 'public' and (table_name like 'export\\_%' or table_name like 'import\\_%' or (table_name like 'search\\_%' and table_name <> 'search_documents')) order by 1`);
const columns = (tx: Tx) => rows(tx, sql`select column_name from information_schema.columns where table_schema = 'public' and table_name = 'search_documents' and column_name in ('norm', 'keys', 'facets') order by 1`);
const functions = (tx: Tx) => rows(tx, sql`select proname from pg_proc where proname in ('immutable_unaccent', 'search_norm', 'search_regconfig', 'search_tsv') order by 1`);

const LOCKED = ['"user"', 'organization', 'search_documents', 'export_jobs', 'export_schedules', 'export_templates', 'export_settings', 'import_jobs', 'import_mappings', 'search_entries', 'search_synonyms', 'search_curations', 'search_queries', 'search_index_state', 'search_settings'];
const pgCode = (e: unknown): string | undefined => { for (let c: unknown = e; c && typeof c === 'object'; c = (c as { cause?: unknown }).cause) { const code = (c as { code?: unknown }).code; if (typeof code === 'string') return code; } return undefined; };
async function exclusive(body: (tx: Tx) => Promise<void>) {
  for (let attempt = 1; ; attempt++) {
    try {
      await getDrizzle().transaction(async (tx) => {
        await tx.execute(sql.raw(`SET LOCAL lock_timeout = '10s'`));
        await tx.execute(sql.raw(`LOCK TABLE ${LOCKED.join(', ')} IN ACCESS EXCLUSIVE MODE`));
        await body(tx);
        throw new Rollback();
      });
    } catch (error) {
      if (error instanceof Rollback) return;
      if (attempt < 5 && ['40P01', '55P03'].includes(pgCode(error) ?? '')) continue;
      throw error;
    }
  }
}

describe('migration 0059 exports + recherche', () => {
  it('journal : 0059 après 0058', () => {
    const e58 = journal.entries.find((e) => e.idx === 58)!;
    const e59 = journal.entries.find((e) => e.idx === 59)!;
    expect(e59.tag).toBe('0059_exports_search');
    expect(e59.when).toBeGreaterThan(e58.when);
  });

  it('extensions unaccent et pg_trgm installées, fonctions immuables opérationnelles', async () => {
    const db = getDrizzle();
    const ext = (await db.execute(sql`select extname from pg_extension where extname in ('unaccent', 'pg_trgm') order by 1`)).rows;
    expect(ext.map((r) => (r as { extname: string }).extname)).toEqual(['pg_trgm', 'unaccent']);
    const [row] = (await db.execute(sql`select search_norm('Élève ÇA') as n, provolatile as v from pg_proc where proname = 'immutable_unaccent'`)).rows as { n: string; v: string }[];
    expect(row!.n).toBe('eleve ca');
    expect(row!.v).toBe('i');
  });

  it('down puis up : tables, colonnes et fonctions recréées à l’identique', async () => {
    await exclusive(async (tx) => {
      const before = await tables(tx);
      const cols = await columns(tx);
      const fns = await functions(tx);
      expect(before.length).toBe(12);
      expect(cols.length).toBe(3);
      expect(fns.length).toBe(4);
      for (const s of down) await tx.execute(sql.raw(s));
      expect(await tables(tx)).toEqual([]);
      expect(await columns(tx)).toEqual([]);
      expect(await functions(tx)).toEqual([]);
      for (const s of up) await tx.execute(sql.raw(s));
      expect(await tables(tx)).toEqual(before);
      expect(await columns(tx)).toEqual(cols);
      expect(await functions(tx)).toEqual(fns);
    });
  });
});
