/**
 * Registre déclaratif de la recherche globale ADMIN (S1/S2) — générique, aucun domaine dans le core.
 * Chaque module déclare ses entités dans `src/modules/<m>/search.ts` (gabarit `pnpm module:new`),
 * agrégées par `src/modules/search.ts`. Une définition décrit, en SQL, comment projeter une ligne de
 * la table source vers `search_entries` : titre (poids A), sous-titre et identifiants exacts (B),
 * corps (C), étiquettes (D), statut, chemin admin, tenant et permission de lecture.
 *
 * La messagerie privée n'est JAMAIS déclarée (garde-fou testé : `FORBIDDEN_TABLES`).
 */
import { getTableColumns, getTableName, sql, type AnyColumn, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { EXPORT_LOCALES, type Labels } from "@/core/exports/types";

export interface SearchableOptions<T extends PgTable> {
  /** `<module>.<entité>` (ex. `sales.document`). */
  readonly entity: string;
  readonly label: Labels;
  readonly table: T;
  /** Permission de lecture `<ns>:<action>` (vérifiée à la requête, cache 60 s). */
  readonly permission: string;
  readonly title: SQL | AnyColumn;
  readonly subtitle?: SQL | AnyColumn;
  readonly body?: SQL | AnyColumn;
  /** Identifiants recherchés à l'identique : numéro, code, SKU, e-mail, IBAN… */
  readonly keys?: readonly (SQL | AnyColumn)[];
  readonly tags?: SQL | AnyColumn;
  readonly status?: SQL | AnyColumn;
  /** Chemin admin relatif sans langue (`/admin/sales/<id>`), en SQL. */
  readonly path: SQL;
  /** Organisation de la ligne : défaut colonne `organization_id` ; sinon sous-requête parente. */
  readonly organization?: SQL;
  /** Le chemin existe aussi sous `/organizations/<slug>` (sinon : résultats plateforme seulement). */
  readonly orgPath?: boolean;
  /** Conditions toujours appliquées (ex. hors sujets privés, hors brouillons supprimés). */
  readonly where?: SQL;
  /** Le sous-titre contient des données personnelles : masqué sans `exports:pii`. */
  readonly sensitive?: boolean;
  /** Langue de l'entrée (défaut `fr`), pour la configuration plein texte. */
  readonly locale?: SQL;
  /** Événements du bus déclenchant une réindexation immédiate de la ligne (`payload.id`). */
  readonly events?: readonly string[];
  /** Champ du payload portant l'identifiant (défaut `id`). */
  readonly eventIdField?: string;
  /** Icône (nom Lucide) pour la palette. */
  readonly icon?: string;
}

export interface SearchableDefinition {
  readonly entity: string;
  readonly module: string;
  readonly label: Labels;
  readonly table: PgTable;
  readonly tableName: string;
  readonly idColumn: PgColumn;
  readonly updatedColumn: PgColumn | null;
  readonly permission: { readonly namespace: string; readonly action: string; readonly key: string };
  readonly select: {
    readonly organization: SQL;
    readonly title: SQL;
    readonly subtitle: SQL;
    readonly body: SQL;
    readonly keys: SQL;
    readonly tags: SQL;
    readonly status: SQL;
    readonly path: SQL;
    readonly locale: SQL;
  };
  readonly where: SQL | null;
  readonly orgPath: boolean;
  readonly sensitive: boolean;
  readonly events: readonly string[];
  readonly eventIdField: string;
  readonly icon: string;
}

/** Tables jamais indexées (messagerie privée, secrets, jetons). */
export const FORBIDDEN_TABLES = /^(messag.*|conversation.*|direct_message.*|private_message.*|session|account|verification|api_tokens?|two_factor|passkey)$/;
const ENTITY = /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/;

const text = (value: SQL | AnyColumn | undefined): SQL => (value === undefined ? sql`null::text` : sql`(${value})::text`);

export function defineSearchable<T extends PgTable>(options: SearchableOptions<T>): SearchableDefinition {
  if (!ENTITY.test(options.entity)) throw new Error(`[search] entité invalide : ${options.entity}`);
  const tableName = getTableName(options.table);
  if (FORBIDDEN_TABLES.test(tableName)) throw new Error(`[search] ${options.entity} : la table ${tableName} ne peut pas être indexée`);
  for (const locale of EXPORT_LOCALES) if (!options.label[locale]?.trim()) throw new Error(`[search] ${options.entity} : libellé ${locale} manquant`);
  const [namespace, action] = options.permission.split(":");
  if (!namespace || !action) throw new Error(`[search] ${options.entity} : permission invalide ${options.permission}`);
  const columns = getTableColumns(options.table) as Record<string, PgColumn>;
  const idColumn = columns.id;
  if (!idColumn) throw new Error(`[search] ${options.entity} : colonne id requise`);
  const organization = options.organization ?? (columns.organizationId ? sql`${columns.organizationId}` : undefined);
  if (!organization) throw new Error(`[search] ${options.entity} : aucune portée tenant`);
  const keys = options.keys?.length ? sql`array[${sql.join(options.keys.map((k) => text(k)), sql`, `)}]` : sql`array[]::text[]`;
  return {
    entity: options.entity,
    module: options.entity.split(".")[0]!,
    label: options.label,
    table: options.table,
    tableName,
    idColumn,
    updatedColumn: columns.updatedAt ?? columns.createdAt ?? null,
    permission: { namespace, action, key: options.permission },
    select: {
      organization: sql`(${organization})::text`,
      title: text(options.title),
      subtitle: text(options.subtitle),
      body: text(options.body),
      keys,
      tags: text(options.tags),
      status: text(options.status),
      path: sql`(${options.path})::text`,
      locale: options.locale ? sql`(${options.locale})::text` : sql`'fr'`,
    },
    where: options.where ?? null,
    orgPath: options.orgPath ?? false,
    sensitive: options.sensitive ?? false,
    events: options.events ?? [],
    eventIdField: options.eventIdField ?? "id",
    icon: options.icon ?? "file-text",
  };
}

/** Chemin admin : `/admin/x/` || id (sécurisé : préfixe littéral, identifiant encodé côté SQL). */
export const adminPath = (prefix: string, id: AnyColumn, suffix = ""): SQL => sql`${prefix} || ${id}::text || ${suffix}`;

const registry = new Map<string, SearchableDefinition>();

export function registerSearchables(definitions: readonly SearchableDefinition[]): void {
  for (const d of definitions) {
    if (registry.has(d.entity)) throw new Error(`[search] entité déjà déclarée : ${d.entity}`);
    registry.set(d.entity, d);
  }
}
export const getSearchable = (entity: string) => registry.get(entity);
export const listSearchables = (): readonly SearchableDefinition[] => [...registry.values()];
export const clearSearchablesForTests = () => registry.clear();
