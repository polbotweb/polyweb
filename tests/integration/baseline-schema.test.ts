/**
 * Vérification de la baseline unique pré-production (0000_baseline.sql + src/database/infra/*).
 * Remplace les anciens tests de chaînes de migrations incrémentales (0052..0059) :
 * - vérifie qu'une seule baseline existe dans meta/_journal.json (règle pré-production),
 * - vérifie la présence des tables clés, contraintes CHECK, fonctions de recherche, cascades triggers et politiques RLS.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sql } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';

const dir = resolve(process.cwd(), 'src/database/migrations');
const journal = JSON.parse(readFileSync(resolve(dir, 'meta/_journal.json'), 'utf8')) as {
  entries: { idx: number; tag: string; when: number }[];
};

class Rollback extends Error {}
type Tx = Parameters<Parameters<ReturnType<typeof getDrizzle>['transaction']>[0]>[0];
const rows = async (tx: Tx, query: ReturnType<typeof sql>) =>
  (await tx.execute(query)).rows as Record<string, unknown>[];

describe('baseline schema & infra (pré-production)', () => {
  it('journal : une seule baseline 0000_baseline (pas de pile incrémentale)', () => {
    expect(journal.entries).toHaveLength(1);
    expect(journal.entries[0]?.idx).toBe(0);
    expect(journal.entries[0]?.tag).toBe('0000_baseline');
  });

  it('tables clés, politiques RLS et fonctions SQL présentes', async () => {
    const db = getDrizzle();
    const expectedTables = [
      'organization', 'member', 'org_governance', 'org_module_settings', 'platform_deployment_settings',
      'purchasing_orders', 'purchasing_order_lines', 'purchasing_invoices', 'purchasing_payments',
      'bank_accounts', 'bank_transactions', 'bank_reconciliations',
      'classified_ads', 'classified_categories', 'attribute_definitions',
      'forums', 'forum_topics', 'forum_posts', 'forum_votes', 'forum_reactions',
      'search_entries', 'export_jobs', 'moderation_reports', 'notifications',
    ];
    const res = await db.execute(sql`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name IN (${sql.join(expectedTables.map((t) => sql`${t}`), sql`, `)})
    `);
    const found = new Set((res.rows as { table_name: string }[]).map((r) => r.table_name));
    for (const t of expectedTables) expect(found.has(t), `table manquante: ${t}`).toBe(true);

    const rlsCount = await db.execute(sql`SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public' AND policyname = 'polyweb_tenant_isolation'`);
    expect((rlsCount.rows[0] as { n: number }).n).toBeGreaterThanOrEqual(129);

    const norm = await db.execute(sql`SELECT search_norm('Été à Annecy — Café') AS n`);
    expect((norm.rows[0] as { n: string }).n).toContain('ete a annecy');
  });

  it('contrainte purchasing_order_lines_kind_item_ck : stock impose item_id, service autorise NULL', async () => {
    const db = getDrizzle();
    const res = await db.execute(sql`
      SELECT pg_get_constraintdef(oid) AS def
      FROM pg_constraint
      WHERE conname = 'purchasing_order_lines_kind_item_ck'
    `);
    expect(res.rows).toHaveLength(1);
    expect(String((res.rows[0] as { def: string }).def)).toContain('stock');
  });

  it('cascades forums : suppression de post nettoie votes/réactions et accepted_post_id', async () => {
    const tag = `bf${Date.now()}`;
    const U = `${tag}-u`, S = `${tag}-s`, F = `${tag}-f`, CAT = `${tag}-c`, T = `${tag}-t`, P = `${tag}-p`;
    await expect(getDrizzle().transaction(async (tx) => {
      await tx.execute(sql`insert into "user" (id, name, email, email_verified) values (${U}, 'U', ${`${tag}@example.test`}, true)`);
      await tx.execute(sql`insert into sites (id, slug, name) values (${S}, ${tag}, 'S')`);
      await tx.execute(sql`insert into forums (id, site_id, slug, title) values (${F}, ${S}, 'f', 'F')`);
      await tx.execute(sql`insert into forum_categories (id, forum_id, slug, translations) values (${CAT}, ${F}, 'c', '{}'::jsonb)`);
      await tx.execute(sql`insert into forum_topics (id, forum_id, category_id, site_id, author_id, title, body, body_html) values (${T}, ${F}, ${CAT}, ${S}, ${U}, 'Titre', 'corps', '<p>corps</p>')`);
      await tx.execute(sql`insert into forum_posts (id, topic_id, site_id, author_id, body, body_html) values (${P}, ${T}, ${S}, ${U}, 'r', '<p>r</p>')`);
      await tx.execute(sql`update forum_topics set accepted_post_id = ${P} where id = ${T}`);
      await tx.execute(sql`insert into forum_votes (target_type, target_id, user_id, value) values ('post', ${P}, ${U}, 1), ('topic', ${T}, ${U}, 1)`);
      await tx.execute(sql`insert into forum_reactions (target_type, target_id, user_id, reaction) values ('post', ${P}, ${U}, 'like')`);
      await tx.execute(sql`delete from forum_posts where id = ${P}`);
      expect(await rows(tx, sql`select 1 from forum_votes where target_id = ${P}`)).toEqual([]);
      expect(await rows(tx, sql`select 1 from forum_reactions where target_id = ${P}`)).toEqual([]);
      expect((await rows(tx, sql`select accepted_post_id from forum_topics where id = ${T}`))[0].accepted_post_id).toBeNull();
      expect(await rows(tx, sql`select 1 from forum_votes where target_id = ${T}`)).toHaveLength(1);
      await tx.execute(sql`delete from forums where id = ${F}`);
      expect(await rows(tx, sql`select 1 from forum_votes where target_id = ${T}`)).toEqual([]);
      throw new Rollback();
    })).rejects.toBeInstanceOf(Rollback);
  });
});
