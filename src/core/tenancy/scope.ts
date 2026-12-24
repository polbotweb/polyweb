/**
 * Helper central d'isolation multi-organisations (D1).
 *
 * Règle obligatoire dans tous les services :
 * - organizationId = null -> uniquement les données plateforme (organization_id IS NULL) ;
 * - organizationId = string -> uniquement les données de cette organisation (organization_id = id).
 */
import { Effect } from 'effect';
import { and, eq, isNull, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { ForbiddenError } from '@/lib/effect/errors';

/** Condition Drizzle stricte sur une colonne organization_id (null = plateforme). */
export function tenantScope(column: PgColumn, organizationId: string | null): SQL {
  return organizationId === null ? isNull(column) : eq(column, organizationId);
}

/** Combine tenantScope avec des filtres additionnels optionnels. */
export function tenantScopeFilter(column: PgColumn, organizationId: string | null, ...extra: (SQL | undefined | null | false)[]): SQL {
  const parts: SQL[] = [tenantScope(column, organizationId)];
  for (const cond of extra) {
    if (cond) parts.push(cond);
  }
  return parts.length === 1 ? parts[0]! : and(...parts)!;
}

/** Vérification pure d'appartenance d'une ligne à un tenant. */
export function isOwnedByTenant(rowOrganizationId: string | null | undefined, expectedOrganizationId: string | null): boolean {
  return (rowOrganizationId ?? null) === expectedOrganizationId;
}

/** Garde Effect : échoue en ForbiddenError si la ressource n'appartient pas au tenant attendu. */
export const assertTenantOwnership = (
  rowOrganizationId: string | null | undefined,
  expectedOrganizationId: string | null,
  reason = 'Cross-organization access denied',
): Effect.Effect<void, ForbiddenError> =>
  isOwnedByTenant(rowOrganizationId, expectedOrganizationId)
    ? Effect.void
    : Effect.fail(new ForbiddenError({ reason }));
