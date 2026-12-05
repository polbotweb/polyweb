/**
 * Registre déclaratif des exports (E1) — générique, aucun domaine dans le core.
 * Chaque module déclare ses exports dans `src/modules/<m>/exports.ts` (gabarit `pnpm module:new`),
 * agrégés par `src/modules/exports.ts`. Le registre valide au chargement (fail-fast) : identifiants
 * uniques, colonnes uniques, libellés dans les 4 langues, permission `<ns>:export` déclarée,
 * filtres conformes au contrat de liste admin (`core/admin/filter-contract` : on n'écrit jamais
 * deux fois un filtre). La source reçoit `ctx.organizationId` tiré **uniquement** de la session.
 */
import type { Effect } from "effect";
import { assertAdminResourceListDefinition, type AdminResourceListDefinition } from "@/core/admin/filter-contract";
import type { DbError } from "@/lib/effect/errors";
import { EXPORT_LOCALES, type ExportColumn, type Labels, type PiiLevel } from "./types";
import type { ValidFilters } from "./filters";

export interface ExportContext {
  readonly organizationId: string | null;
  readonly userId: string;
  readonly locale: string;
  /** Fuseau IANA de l'org (plages `from`/`to` en jours locaux). */
  readonly timeZone?: string;
}

/** Page d'une lecture keyset : `next` = curseur opaque de la page suivante (null = fin). */
export interface ExportPage<Row> {
  readonly rows: readonly Row[];
  readonly next: string | null;
}

export interface ExportPermission {
  readonly namespace: string;
  readonly action: string;
}

/** Modèle livré par le module (E5) : « Complet », « Compact », « Aller-retour », « Comptable », « Historique »… */
export interface BuiltinTemplate {
  readonly id: string;
  readonly label: Labels;
  readonly columns: readonly string[];
  readonly options?: Readonly<Record<string, unknown>>;
  readonly format?: "csv" | "xlsx" | "ods" | "json" | "ndjson";
}

/** Import de données de référence (E14) : même registre de colonnes, clé naturelle, application par lot. */
export interface ImportDefinition {
  /** Colonnes acceptées (clés du registre) et obligatoires. */
  readonly columns: readonly string[];
  readonly required: readonly string[];
  /** Clé naturelle d'idempotence (`id`, `sku`, `email`, `siren`…). */
  readonly naturalKey: readonly string[];
  readonly permission: ExportPermission;
  /** Valide une ligne (valeurs texte normalisées) → valeur à appliquer ou erreurs par colonne. */
  readonly validate: (row: Readonly<Record<string, string>>) => { readonly ok: true; readonly value: Readonly<Record<string, unknown>> } | { readonly ok: false; readonly errors: readonly { readonly column: string; readonly message: string }[] };
  /**
   * Applique un lot dans une transaction (fournie par le moteur) : crée ou met à jour sur la clé
   * naturelle, renvoie pour chaque ligne l'action effectuée et l'état précédent (annulation).
   */
  readonly apply: (ctx: ExportContext, rows: readonly Readonly<Record<string, unknown>>[], tx: unknown) => Effect.Effect<readonly ImportOutcome[], DbError>;
  /** Annule une ligne appliquée (restaure `before`, ou supprime si créée). */
  readonly revert: (ctx: ExportContext, outcome: ImportOutcome, tx: unknown) => Effect.Effect<void, DbError>;
}

export interface ImportOutcome {
  readonly key: string;
  readonly action: "created" | "updated" | "unchanged";
  readonly id: string;
  readonly before?: Readonly<Record<string, unknown>> | null;
}

export interface ExportDefinition<Row = any> {
  /** `<module>.<entité>` (ex. `sales.invoices`). */
  readonly id: string;
  readonly module: string;
  readonly label: Labels;
  readonly permission: ExportPermission;
  readonly columns: readonly ExportColumn<Row>[];
  /** Filtres et tris : MÊME définition que la liste admin de l'entité. */
  readonly list?: AdminResourceListDefinition;
  /** Champ date utilisé par les plages relatives des exports planifiés (`from`/`to`). */
  readonly dateFilter?: boolean;
  /** Seuil synchrone propre (défaut : réglage de l'org, 5 000). */
  readonly syncMaxRows?: number;
  readonly source: (ctx: ExportContext, filters: ValidFilters, cursor: string | null, limit: number) => Effect.Effect<ExportPage<Row>, DbError>;
  /** Compte borné (≤ `cap`) pour choisir synchrone / asynchrone et afficher « Exporter (N) ». */
  readonly count: (ctx: ExportContext, filters: ValidFilters, cap: number) => Effect.Effect<number, DbError>;
  readonly templates?: readonly BuiltinTemplate[];
  readonly import?: ImportDefinition;
  /** Organisation propriétaire d'une ligne (test d'isolation généré depuis le registre). */
  readonly tenantOf?: (row: Row) => string | null | undefined;
  /** SQL de la lecture (sans exécution) : test d'isolation tenant généré depuis le registre. */
  readonly inspect?: (ctx: ExportContext, filters: ValidFilters) => { readonly sql: string; readonly params: readonly unknown[] };
}

const definitions = new Map<string, ExportDefinition>();
const ID = /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/;
const KEY = /^[a-z][a-zA-Z0-9_]*$/;

export const assertLabels = (labels: Labels, where: string): void => {
  for (const locale of EXPORT_LOCALES) if (!labels?.[locale]?.trim()) throw new Error(`[exports] libellé ${locale} manquant : ${where}`);
};

export function assertExportDefinition(definition: ExportDefinition): void {
  if (!ID.test(definition.id)) throw new Error(`[exports] identifiant invalide : ${definition.id}`);
  if (!definition.id.startsWith(`${definition.module}.`)) throw new Error(`[exports] ${definition.id} n'appartient pas au module ${definition.module}`);
  assertLabels(definition.label, definition.id);
  if (!definition.permission.namespace || !definition.permission.action) throw new Error(`[exports] permission manquante : ${definition.id}`);
  if (!definition.columns.length) throw new Error(`[exports] aucune colonne : ${definition.id}`);
  const keys = new Set<string>();
  for (const column of definition.columns) {
    if (!KEY.test(column.key)) throw new Error(`[exports] clé de colonne invalide : ${definition.id}.${column.key}`);
    if (keys.has(column.key)) throw new Error(`[exports] colonne en double : ${definition.id}.${column.key}`);
    keys.add(column.key);
    assertLabels(column.label, `${definition.id}.${column.key}`);
    for (const [value, labels] of Object.entries(column.enumLabels ?? {})) assertLabels(labels, `${definition.id}.${column.key}=${value}`);
  }
  if (definition.list) assertAdminResourceListDefinition(definition.list);
  for (const template of definition.templates ?? []) {
    assertLabels(template.label, `${definition.id}#${template.id}`);
    for (const key of template.columns) if (!keys.has(key)) throw new Error(`[exports] modèle ${template.id} : colonne inconnue ${key}`);
  }
  if (definition.import) {
    for (const key of [...definition.import.columns, ...definition.import.naturalKey]) if (!keys.has(key)) throw new Error(`[exports] import ${definition.id} : colonne inconnue ${key}`);
    for (const key of definition.import.required) if (!definition.import.columns.includes(key)) throw new Error(`[exports] import ${definition.id} : obligatoire hors colonnes ${key}`);
  }
}

export function registerExport(definition: ExportDefinition): void {
  assertExportDefinition(definition);
  if (definitions.has(definition.id)) throw new Error(`[exports] export déjà enregistré : ${definition.id}`);
  definitions.set(definition.id, definition);
}

export const registerExports = (list: readonly ExportDefinition[]): void => list.forEach(registerExport);
export const getExport = (id: string): ExportDefinition | undefined => definitions.get(id);
export const listExports = (): readonly ExportDefinition[] => [...definitions.values()];
export const listImports = (): readonly ExportDefinition[] => listExports().filter((d) => d.import);
export const clearExportsForTests = (): void => definitions.clear();

/** Colonnes sensibles d'une définition. */
export const sensitiveColumns = (definition: ExportDefinition): readonly string[] => definition.columns.filter((c) => (c.pii ?? "none") !== "none").map((c) => c.key);
export const isSensitive = (level: PiiLevel | undefined): boolean => (level ?? "none") !== "none";

/** Modèles effectifs : « Complet », « Compact », « Aller-retour » (si import) + ceux du module. */
export const builtinTemplates = (definition: ExportDefinition): readonly BuiltinTemplate[] => {
  const all = definition.columns.map((c) => c.key);
  const compact = definition.columns.filter((c) => c.default !== false).map((c) => c.key);
  const out: BuiltinTemplate[] = [
    { id: "full", label: { fr: "Complet", en: "Full", es: "Completo", ar: "كامل" }, columns: all },
    { id: "compact", label: { fr: "Compact", en: "Compact", es: "Compacto", ar: "مختصر" }, columns: compact.length ? compact : all },
  ];
  if (definition.import) out.push({ id: "roundtrip", label: { fr: "Aller-retour (réimportable)", en: "Round-trip (re-importable)", es: "Ida y vuelta (reimportable)", ar: "ذهاب وإياب (قابل لإعادة الاستيراد)" }, columns: definition.import.columns, options: { header: "keys" } });
  return [...out, ...(definition.templates ?? [])];
};
