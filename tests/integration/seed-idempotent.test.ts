/**
 * `pnpm db:seed` est idempotent : sur une base jetable (migrate → infra → seed ×2), le second seed
 * n'ajoute aucune ligne (ex. menus de navigation dupliqués qui cassaient la régression visuelle).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import pg from 'pg';
import { getDbUrl } from '@database/env';

const baseUrl = new URL(getDbUrl());
const scratchName = `${baseUrl.pathname.slice(1)}_seedidem_${Date.now().toString(36)}`;
const scratchUrl = new URL(baseUrl.href);
scratchUrl.pathname = `/${scratchName}`;
const env = { ...process.env, DB_ENV: 'LOCAL', DATABASE_URL_LOCAL: scratchUrl.href, NODE_ENV: 'test' };

const admin = () => new pg.Client({ connectionString: baseUrl.href });
const run = (cmd: string, extra: string[] = []) =>
  execFileSync('pnpm', ['exec', 'tsx', `src/database/commands/${cmd}.ts`, ...extra], { env, stdio: 'pipe', timeout: 180_000 });

async function tableCounts(): Promise<Record<string, number>> {
  const client = new pg.Client({ connectionString: scratchUrl.href });
  await client.connect();
  try {
    const { rows } = await client.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1");
    const out: Record<string, number> = {};
    for (const { table_name } of rows) {
      const r = await client.query<{ n: string }>(`select count(*)::text as n from "${table_name}"`);
      out[table_name] = Number(r.rows[0]!.n);
    }
    return out;
  } finally { await client.end(); }
}

beforeAll(async () => {
  const c = admin(); await c.connect();
  try { await c.query(`create database "${scratchName}"`); } finally { await c.end(); }
  run('db.migrate');
  run('db.infra');
}, 300_000);

afterAll(async () => {
  const c = admin(); await c.connect();
  try { await c.query(`drop database if exists "${scratchName}" with (force)`); } finally { await c.end(); }
}, 60_000);

describe('db:seed idempotent', () => {
  it('un second seed ne crée aucune ligne', () => tableCounts().then(async () => {
    run('db.seed');
    const first = await tableCounts();
    expect(first.navigation_menus ?? 0).toBeGreaterThan(0);
    run('db.seed');
    const second = await tableCounts();
    const grown = Object.keys(second).filter((t) => second[t] !== first[t]).map((t) => `${t}: ${first[t]} → ${second[t]}`);
    expect(grown).toEqual([]);
  }), 300_000);

  it('indexe la recherche publique et fournit assez de contenus pour la deuxième page des listes', async () => {
    const client = new pg.Client({ connectionString: scratchUrl.href });
    await client.connect();
    try {
      const docs = await client.query<{ kind: string; site_id: string; entity_id: string; title: string; is_default: boolean }>(
        'select d.kind, d.site_id, d.entity_id, d.title, s.is_default from search_documents d join sites s on s.id = d.site_id where d.locale = $1', ['fr']);
      const blog = await client.query<{ id: string }>(
        "select bp.id from blog_posts bp join blog_post_translations t on t.post_id = bp.id and t.locale = 'fr' where bp.organization_id is null and bp.status = 'PUBLISHED' and bp.published_at <= now() order by bp.id");
      const services = await client.query<{ id: string }>(
        "select s.id from services s join service_translations t on t.service_id = s.id and t.locale = 'fr' where s.organization_id is null and s.status = 'PUBLISHED' order by s.id");
      expect(blog.rows.length).toBeGreaterThan(9);
      expect(services.rows.length).toBeGreaterThan(20);
      for (const [kind, expected] of [['blog_post', blog.rows], ['service', services.rows]] as const) {
        const actual = docs.rows.filter((d) => d.kind === kind);
        expect(actual.map((d) => d.entity_id).sort()).toEqual(expected.map((r) => r.id));
        expect(actual.every((d) => d.is_default && d.title.length > 0)).toBe(true);
      }
      const unpublished = await client.query(
        "select d.id from search_documents d join services s on d.kind = 'service' and s.id = d.entity_id where s.status <> 'PUBLISHED'");
      expect(unpublished.rows).toEqual([]);
      const adminIndex = await client.query<{ n: number }>('select count(*)::int as n from search_entries');
      expect(adminIndex.rows[0]!.n).toBeGreaterThan(0);

      const counts = await client.query<{ blog: number; services: number; classifieds: number; classifieds_category: number }>(
        'select ' +
        "(select count(*)::int from blog_posts p join blog_post_categories l on l.post_id = p.id join blog_categories c on c.id = l.category_id where c.slug = 'annecy-experiences' and p.status = 'PUBLISHED') as blog, " +
        "(select count(*)::int from services s join service_category_links l on l.service_id = s.id join service_categories c on c.id = l.category_id where c.slug = 'experiences' and s.status = 'PUBLISHED') as services, " +
        "(select count(*)::int from classified_ads where lifecycle = 'published' and moderation_status = 'visible') as classifieds, " +
        "(select count(*)::int from classified_ads where category_id = 'ccat-velos-lac' and lifecycle = 'published' and moderation_status = 'visible') as classifieds_category");
      expect(counts.rows[0]).toEqual({ blog: 11, services: 23, classifieds: 25, classifieds_category: 25 });
    } finally {
      await client.end();
    }
  }, 60_000);
});
