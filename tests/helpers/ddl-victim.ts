/**
 * Tests de migration (DDL dans une transaction annulée) exécutés en parallèle du reste de la
 * suite : un ALTER/DROP prend un verrou exclusif et peut former un interblocage avec un test
 * voisin (suppression d'organisation en cascade, etc.). Postgres abandonne le processus qui
 * détecte le cycle en premier : en abaissant `deadlock_timeout` pour la seule transaction de
 * migration, c'est elle qui est choisie comme victime (et rejouée), jamais le test voisin.
 * Réservé aux super-utilisateurs (cas des bases de test locales et CI) ; sinon sans effet.
 */
import { sql } from 'drizzle-orm';

type Executor = { execute: (query: ReturnType<typeof sql>) => Promise<{ rows: unknown[] }> };

export async function preferDeadlockVictim(tx: Executor): Promise<void> {
  const { rows } = await tx.execute(sql`select rolsuper from pg_roles where rolname = current_user`);
  if ((rows[0] as { rolsuper?: boolean } | undefined)?.rolsuper) await tx.execute(sql.raw(`SET LOCAL deadlock_timeout = '50ms'`));
}

/** Codes Postgres transitoires justifiant de rejouer une transaction annulée. */
export const TRANSIENT_PG_CODES = new Set(['40P01', '55P03', '40001']);

export const pgErrorCode = (error: unknown): string | undefined => {
  for (let e = error as { code?: unknown; cause?: unknown } | undefined, i = 0; e && typeof e === 'object' && i < 6; e = e.cause as typeof e, i++) if (typeof e.code === 'string') return e.code;
  return undefined;
};
