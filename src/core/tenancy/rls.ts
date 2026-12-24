/**
 * Défense en profondeur PostgreSQL Row-Level Security (D1).
 *
 * Positionne par transaction (SET LOCAL, jamais de fuite dans le pool) :
 * - app.rls_enforced = 'true'
 * - app.current_org_id = <organizationId> ou '__platform__' (pour organization_id IS NULL)
 * - optionnellement SET LOCAL ROLE polyweb_tenant (NOBYPASSRLS) afin que PostgreSQL
 *   applique réellement les politiques RLS même si le pool se connecte en superuser.
 */
import { Effect } from 'effect';
import { sql } from 'drizzle-orm';
import { getDrizzle, getPgClient, type DrizzleDB } from '@/database/drizzle';
import { DbError } from '@/lib/effect/errors';
import type { PoolClient } from 'pg';

export const RLS_PLATFORM_SENTINEL = '__platform__';
export const RLS_TENANT_ROLE = 'polyweb_tenant';

export interface TenantTransactionOptions {
  /** Active SET LOCAL ROLE polyweb_tenant (NOBYPASSRLS) pour forcer RLS même en connexion superuser. */
  readonly enforceRole?: boolean;
}

/** Type de transaction Drizzle passée au callback de withTenantTransaction. */
export type DrizzleTx = Parameters<Parameters<DrizzleDB['transaction']>[0]>[0];

/** Identifiant de contexte SQL pour app.current_org_id. */
export function rlsOrgValue(organizationId: string | null): string {
  if (organizationId === null) return RLS_PLATFORM_SENTINEL;
  const trimmed = organizationId.trim();
  if (!trimmed) throw new Error('Invalid empty organizationId for RLS context');
  return trimmed;
}

/**
 * Exécute un traitement dans une transaction PostgreSQL cloisonnée par RLS.
 * SET LOCAL garantit la remise à zéro automatique au COMMIT ou ROLLBACK.
 */
export function withTenantTransaction<A>(
  organizationId: string | null,
  fn: (tx: DrizzleTx) => Promise<A>,
  options: TenantTransactionOptions = {},
): Effect.Effect<A, DbError> {
  const orgValue = rlsOrgValue(organizationId);
  return Effect.tryPromise({
    try: () =>
      getDrizzle().transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('app.rls_enforced', 'true', true)`);
        await tx.execute(sql`SELECT set_config('app.current_org_id', ${orgValue}, true)`);
        if (options.enforceRole) {
          await tx.execute(sql.raw(`SET LOCAL ROLE ${RLS_TENANT_ROLE}`));
        }
        return fn(tx);
      }),
    catch: (cause) => new DbError({ operation: 'tenancy.withTenantTransaction', cause }),
  });
}

/**
 * Bas niveau (tests / requêtes SQL directes) : exécute un callback sur un PoolClient
 * dans une transaction avec SET LOCAL app.rls_enforced / app.current_org_id / ROLE.
 */
export async function withRlsClient<A>(
  organizationId: string | null,
  fn: (client: PoolClient) => Promise<A>,
  options: TenantTransactionOptions = { enforceRole: true },
): Promise<A> {
  const orgValue = rlsOrgValue(organizationId);
  const client = await getPgClient();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.rls_enforced', 'true', true)");
    await client.query("SELECT set_config('app.current_org_id', $1, true)", [orgValue]);
    if (options.enforceRole !== false) {
      await client.query(`SET LOCAL ROLE ${RLS_TENANT_ROLE}`);
    }
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
