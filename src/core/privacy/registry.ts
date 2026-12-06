/**
 * Registre des données personnelles (H18, D2). Chaque module déclare, table par table, ce que
 * contient l'export RGPD d'un utilisateur et ce que devient la ligne à la suppression du compte :
 *
 * - `delete`    : donnée privée de l'utilisateur, supprimée (explicitement avant la suppression du
 *                 compte, puis par la cascade de la clé étrangère) ;
 * - `anonymize` : contenu public ou attribution (article, avis, fiche, « créé par ») conservé,
 *                 lien vers l'utilisateur mis à NULL (affiché « Compte supprimé ») ; colonnes
 *                 `scrub` éventuellement vidées ;
 * - `retain`    : pièce soumise à une obligation légale (facture, commande, paiement, journal de
 *                 sécurité) conservée et détachée du compte ; `reason` obligatoire.
 *
 * Projection d'export par colonne : `full` (la ligne, colonnes sensibles retirées) ou `reference`
 * (table, identifiant, date — pour une simple attribution sur une donnée d'organisation, afin de ne
 * pas exporter les données de tiers). Le test de contrat vérifie que toute table liée à `user.id`
 * est déclarée et que le mode d'effacement est cohérent avec la clé étrangère.
 */
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";

export type EraseMode = "delete" | "anonymize" | "retain";
export type ExportProjection = "full" | "reference";

export interface PersonalDataDeclaration {
  readonly module: string;
  readonly table: PgTable;
  readonly erase: EraseMode;
  /** Base légale de conservation (obligatoire pour `retain`). */
  readonly reason?: string;
  /** Colonnes vidées (NULL) lors de l'anonymisation. */
  readonly scrub?: readonly string[];
  /** Colonne SQL d'adresse e-mail : lignes rattachées par l'adresse du compte (sans clé étrangère). */
  readonly byEmail?: string;
  /** `false` : rien d'exporté (verrous techniques…). */
  readonly export?: false | { readonly omit?: readonly string[]; readonly projection?: Readonly<Record<string, ExportProjection>> };
}

export interface ResolvedPersonalData {
  readonly module: string;
  readonly table: PgTable;
  readonly tableName: string;
  readonly erase: EraseMode;
  readonly reason: string | null;
  readonly scrub: readonly string[];
  /** Colonnes SQL liées à `user.id`, avec la projection d'export de chacune. */
  readonly userColumns: readonly { readonly name: string; readonly onDelete: string; readonly projection: ExportProjection | null }[];
  readonly omit: readonly string[];
  readonly byEmail: string | null;
}

/** Colonnes jamais exportées (secrets, jetons, empreintes). */
export const SENSITIVE_COLUMN = /(password|secret|token|hash|_key$|^key$|public_key|otp|backup_codes|credential|signature|iban|bic)/i;
/** Colonnes d'attribution : projection `reference` par défaut. */
const ATTRIBUTION = /^(created_by|updated_by|locked_by|generated_by|sent_by|validated_by|counted_by|checked_by|decided_by|requested_by|reversed_by|revoked_by|invited_by|approved_by|received_by|inspected_by|resolved_by|actor_id|inviter_id)$/;

export const defaultProjection = (column: string): ExportProjection => (ATTRIBUTION.test(column) ? "reference" : "full");

const registry = new Map<string, ResolvedPersonalData>();

/** Clés étrangères vers `user.id` d'une table (nom de colonne SQL + règle ON DELETE). */
export function userForeignKeys(table: PgTable): { name: string; onDelete: string }[] {
  const cfg = getTableConfig(table);
  return cfg.foreignKeys.flatMap((fk) => {
    const ref = fk.reference();
    if (getTableConfig(ref.foreignTable).name !== "user") return [];
    return ref.columns.map((c) => ({ name: c.name, onDelete: fk.onDelete ?? "no action" }));
  });
}

export function registerPersonalData(...declarations: readonly PersonalDataDeclaration[]): void {
  for (const d of declarations) {
    const tableName = getTableConfig(d.table).name;
    if (registry.has(tableName)) {
      if (registry.get(tableName)!.module !== d.module) throw new Error(`[privacy] table déclarée deux fois : ${tableName}`);
      continue;
    }
    if (d.erase === "retain" && !d.reason) throw new Error(`[privacy] ${tableName} : « retain » exige une base légale (reason)`);
    const projection = d.export === false ? null : (d.export?.projection ?? {});
    registry.set(tableName, {
      module: d.module,
      table: d.table,
      tableName,
      erase: d.erase,
      reason: d.reason ?? null,
      scrub: d.scrub ?? [],
      userColumns: userForeignKeys(d.table).map((fk) => ({ ...fk, projection: projection === null ? null : (projection[fk.name] ?? defaultProjection(fk.name)) })),
      omit: d.export ? (d.export.omit ?? []) : [],
      byEmail: d.byEmail ?? null,
    });
  }
}

export const listPersonalData = (): ResolvedPersonalData[] => [...registry.values()].sort((a, b) => a.module.localeCompare(b.module) || a.tableName.localeCompare(b.tableName));
export const getPersonalData = (tableName: string) => registry.get(tableName);

/** Incohérences entre la déclaration et la clé étrangère (test de contrat). */
export function personalDataIssues(entry: ResolvedPersonalData): string[] {
  const issues: string[] = [];
  if (entry.userColumns.length === 0 && !entry.byEmail) issues.push(`${entry.tableName} : ni clé étrangère vers user.id ni colonne e-mail`);
  if ((entry.erase === "anonymize" || entry.erase === "retain") && entry.userColumns.some((c) => c.onDelete !== "set null")) {
    issues.push(`${entry.tableName} : « ${entry.erase} » exige ON DELETE SET NULL (la cascade supprimerait la ligne)`);
  }
  return issues;
}
