/**
 * Export et effacement génériques des données personnelles (H18, D2), pilotés par le registre :
 * - `countPersonalData` / `collectPersonalData` : lignes liées à l'utilisateur (clés étrangères vers
 *   `user.id` et colonnes e-mail déclarées), colonnes sensibles retirées, projection `reference`
 *   pour les simples attributions ;
 * - `erasePersonalData` : avant la suppression du compte, supprime les données privées et détache
 *   le contenu public / les pièces légales (dans une transaction) ; la cascade fait le reste.
 * SQL paramétré ; identifiants tirés du schéma Drizzle (jamais de l'entrée utilisateur).
 */
import type { PoolClient } from "pg";
import { getTableConfig } from "drizzle-orm/pg-core";
import { withDbActorContext } from "@database/drizzle";
import { listPersonalData, SENSITIVE_COLUMN, type ResolvedPersonalData } from "../registry";
import { ensurePersonalDataRegistered } from "@/modules/privacy";

const q = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;

export interface PersonalDataSection {
  readonly module: string;
  readonly table: string;
  readonly erase: string;
  readonly reason: string | null;
  readonly rows: readonly Record<string, unknown>[];
  readonly truncated: boolean;
}

export interface UserIdentity {
  readonly id: string;
  readonly email: string;
}

const whereFor = (entry: ResolvedPersonalData, columns: readonly string[], params: unknown[], user: UserIdentity) => {
  const clauses = columns.map((c) => {
    params.push(user.id);
    return `${q(c)} = $${params.length}`;
  });
  if (entry.byEmail) {
    params.push(user.email.toLowerCase());
    clauses.push(`lower(${q(entry.byEmail)}) = $${params.length}`);
  }
  return clauses.length ? clauses.join(" or ") : "false";
};

const exportColumns = (entry: ResolvedPersonalData) => {
  const all = getTableConfig(entry.table).columns.map((c) => c.name);
  return all.filter((c) => !SENSITIVE_COLUMN.test(c) && !entry.omit.includes(c));
};

const hasColumn = (entry: ResolvedPersonalData, name: string) => getTableConfig(entry.table).columns.some((c) => c.name === name);

async function sectionRows(client: PoolClient, entry: ResolvedPersonalData, user: UserIdentity, limit: number) {
  const full = entry.userColumns.filter((c) => c.projection === "full").map((c) => c.name);
  const refs = entry.userColumns.filter((c) => c.projection === "reference").map((c) => c.name);
  const out: Record<string, unknown>[] = [];
  let truncated = false;
  if (full.length || entry.byEmail) {
    const params: unknown[] = [];
    const cols = exportColumns(entry).map(q).join(", ");
    const res = await client.query(`select ${cols} from ${q(entry.tableName)} where ${whereFor(entry, full, params, user)} limit ${limit + 1}`, params);
    truncated = res.rows.length > limit;
    out.push(...res.rows.slice(0, limit));
  }
  if (refs.length && hasColumn(entry, "id")) {
    const params: unknown[] = [];
    const created = hasColumn(entry, "created_at") ? `, ${q("created_at")}` : "";
    const roles = refs.map((c) => `case when ${q(c)} = $1 then '${c}' end`).join(", ");
    params.push(user.id);
    const where = refs.map((c) => `${q(c)} = $1`).join(" or ");
    const res = await client.query(`select ${q("id")}${created}, array_remove(array[${roles}], null) as "attributedAs" from ${q(entry.tableName)} where ${where} limit ${limit + 1}`, params);
    truncated = truncated || res.rows.length > limit;
    out.push(...res.rows.slice(0, limit).map((r) => ({ reference: true, ...r })));
  }
  return { rows: out, truncated };
}

/** Nombre de lignes liées à l'utilisateur (choix synchrone / asynchrone). */
export async function countPersonalData(user: UserIdentity): Promise<number> {
  ensurePersonalDataRegistered();
  return withDbActorContext({ userId: user.id, isAdmin: true }, async (_db, client) => {
    let total = 0;
    for (const entry of listPersonalData()) {
      if (entry.userColumns.every((c) => c.projection === null) && !entry.byEmail) continue;
      const params: unknown[] = [];
      const cols = entry.userColumns.filter((c) => c.projection !== null).map((c) => c.name);
      const res = await client.query<{ n: string }>(`select count(*) as n from ${q(entry.tableName)} where ${whereFor(entry, cols, params, user)}`, params);
      total += Number(res.rows[0]?.n ?? 0);
    }
    return total;
  }, { statementTimeoutMs: 60_000 });
}

/** Toutes les sections d'export (au plus `limit` lignes par table, marquées `truncated` sinon). */
export async function collectPersonalData(user: UserIdentity, limit = 10_000): Promise<PersonalDataSection[]> {
  ensurePersonalDataRegistered();
  return withDbActorContext({ userId: user.id, isAdmin: true }, async (_db, client) => {
    const sections: PersonalDataSection[] = [];
    for (const entry of listPersonalData()) {
      if (entry.userColumns.every((c) => c.projection === null) && !entry.byEmail) continue;
      const { rows, truncated } = await sectionRows(client, entry, user, limit);
      if (rows.length) sections.push({ module: entry.module, table: entry.tableName, erase: entry.erase, reason: entry.reason, rows, truncated });
    }
    return sections;
  }, { statementTimeoutMs: 300_000 });
}

export interface EraseReport {
  readonly deleted: Record<string, number>;
  readonly anonymized: Record<string, number>;
  readonly retained: Record<string, number>;
}

/**
 * Effacement avant suppression du compte : `delete` → DELETE explicite (données privées, y compris
 * par adresse e-mail) ; `anonymize` / `retain` → lien mis à NULL (+ colonnes `scrub`). Transaction.
 */
export async function erasePersonalData(user: UserIdentity): Promise<EraseReport> {
  ensurePersonalDataRegistered();
  return withDbActorContext({ userId: user.id, isAdmin: true }, async (_db, client) => {
    const report: EraseReport = { deleted: {}, anonymized: {}, retained: {} };
    for (const entry of listPersonalData()) {
      const cols = entry.userColumns.map((c) => c.name);
      const params: unknown[] = [];
      if (entry.erase === "delete") {
        const res = await client.query(`delete from ${q(entry.tableName)} where ${whereFor(entry, cols, params, user)}`, params);
        if (res.rowCount) report.deleted[entry.tableName] = res.rowCount;
        continue;
      }
      let n = 0;
      for (const col of cols) {
        const scrub = entry.erase === "anonymize" ? entry.scrub.map((s) => `, ${q(s)} = null`).join("") : "";
        const res = await client.query(`update ${q(entry.tableName)} set ${q(col)} = null${scrub} where ${q(col)} = $1`, [user.id]);
        n += res.rowCount ?? 0;
      }
      if (n) (entry.erase === "retain" ? report.retained : report.anonymized)[entry.tableName] = n;
    }
    return report;
  }, { statementTimeoutMs: 300_000 });
}
