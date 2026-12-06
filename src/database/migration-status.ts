/**
 * État des migrations au runtime (H7, H8) : liste attendue embarquée au build (noms de fichiers
 * `src/database/migrations/*.sql`, sans leur contenu) comparée à `__drizzle_migrations`.
 * `/api/health/ready` reste en 503 tant qu'une migration est en attente.
 */
import { sql } from 'drizzle-orm';
import type { DrizzleDB } from './drizzle';

const files = import.meta.glob('./migrations/*.sql', { query: '?raw', import: 'default' });

/** Identifiants attendus (`0060_hardening`…), triés. */
export const expectedMigrations: readonly string[] = Object.keys(files)
  .map((f) => f.split('/').pop()!.replace(/\.sql$/, ''))
  .sort();

/** Migrations embarquées non encore appliquées sur la base. */
export async function pendingMigrations(db: DrizzleDB): Promise<string[]> {
  const result = await db.execute(sql`select id from __drizzle_migrations`);
  const applied = new Set(((Array.isArray(result) ? result : result.rows) as { id: string }[]).map((r) => r.id));
  return expectedMigrations.filter((id) => !applied.has(id));
}
