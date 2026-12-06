/**
 * H18 — contrat du registre des données personnelles : toute table liée à `user.id` est déclarée par
 * son module, avec un mode d'effacement cohérent avec la clé étrangère (D2).
 */
import { describe, expect, it } from 'vitest';
import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import * as schemas from '@database/schemas';
import { listPersonalData, personalDataIssues, userForeignKeys, SENSITIVE_COLUMN, defaultProjection } from '@/core/privacy/registry';
import { ensurePersonalDataRegistered } from '@/modules/privacy';

ensurePersonalDataRegistered();
const linked = new Map<string, PgTable>();
for (const t of Object.values(schemas)) {
  if (!is(t, PgTable)) continue;
  const table = t as PgTable;
  if (userForeignKeys(table).length) linked.set(getTableConfig(table).name, table);
}

describe('personal data registry (H18)', () => {
  it('declares every table referencing user.id', () => {
    const declared = new Set(listPersonalData().map((e) => e.tableName));
    const missing = [...linked.keys()].filter((t) => !declared.has(t));
    expect(missing).toEqual([]);
    expect(linked.size).toBeGreaterThan(100);
  });
  it('erase modes are consistent with the foreign keys', () => {
    expect(listPersonalData().flatMap(personalDataIssues)).toEqual([]);
  });
  it('public content is anonymized, private data deleted, legal records retained (D2)', () => {
    const mode = (t: string) => listPersonalData().find((e) => e.tableName === t)?.erase;
    expect(mode('blog_posts')).toBe('anonymize');
    expect(mode('services')).toBe('anonymize');
    expect(mode('forum_posts')).toBe('anonymize');
    expect(mode('session')).toBe('delete');
    expect(mode('messaging_messages')).toBe('delete');
    expect(mode('email_outbox')).toBe('delete');
    expect(mode('blog_subscribers')).toBe('delete');
    expect(mode('sales_documents')).toBe('retain');
    expect(mode('orders')).toBe('retain');
    for (const e of listPersonalData().filter((x) => x.erase === 'retain')) expect(e.reason, e.tableName).toBeTruthy();
  });
  it('never exports secrets; attributions are references', () => {
    for (const c of ['password', 'token', 'access_token', 'secret', 'backup_codes', 'public_key', 'token_hash', 'credential_id']) expect(SENSITIVE_COLUMN.test(c), c).toBe(true);
    for (const c of ['email', 'name', 'created_at', 'user_id']) expect(SENSITIVE_COLUMN.test(c), c).toBe(false);
    expect(defaultProjection('created_by')).toBe('reference');
    expect(defaultProjection('customer_user_id')).toBe('full');
  });
});
