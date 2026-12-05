/**
 * Import générique de données de référence sur une table Drizzle (E14) : mêmes clés de colonnes
 * que l'export « aller-retour » (montants : `price` ↔ `priceMinor`), validation dérivée du schéma
 * (types, énumérations, longueurs, obligatoires), application **idempotente** sur clé naturelle
 * dans le tenant de la session (création ou mise à jour, état précédent conservé pour l'annulation).
 * Les colonnes techniques (id interne, organisation, dates système) ne sont jamais écrites.
 */
import { and, eq, getTableColumns, isNull, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { Effect } from "effect";
import { CURRENCY_EXPONENTS } from "@/core/money/currency";
import type { DbTransaction } from "@/lib/effect/transaction";
import { dbTry } from "@/lib/effect/run";
import { DbError } from "@/lib/effect/errors";
import type { ExportContext, ExportPermission, ImportDefinition, ImportOutcome } from "@/core/exports/registry";

const SYSTEM = new Set(["id", "organizationId", "createdAt", "updatedAt", "createdBy", "updatedBy", "lockedBy", "lockedAt"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface TableImportOptions<T extends PgTable> {
  readonly table: T;
  readonly permission: ExportPermission;
  /** Clés de colonnes acceptées (clés d'export : `price` pour `priceMinor`). */
  readonly columns: readonly string[];
  readonly required: readonly string[];
  readonly naturalKey: readonly string[];
  /** Valeurs fixées à la création (ex. `siteId` résolu, statut par défaut). */
  readonly defaults?: (ctx: ExportContext) => Readonly<Record<string, unknown>>;
  /** Validation métier supplémentaire (après celle du schéma). */
  readonly check?: (value: Readonly<Record<string, unknown>>) => readonly { readonly column: string; readonly message: string }[];
  /** Portée tenant si la table n'a pas `organizationId` (ex. via le site). */
  readonly tenant?: (ctx: ExportContext) => SQL;
  readonly tenantValues?: (ctx: ExportContext) => Readonly<Record<string, unknown>>;
  /** Valeurs dérivées (ex. clé de dédoublonnage) calculées après validation. */
  readonly derive?: (value: Readonly<Record<string, unknown>>) => Readonly<Record<string, unknown>>;
  /** Références parentes vérifiées DANS le tenant avant écriture (aucune écriture inter-organisations). */
  readonly parents?: readonly { readonly key: string; readonly table: PgTable; readonly id: PgColumn; readonly tenant: (ctx: ExportContext) => SQL }[];
}

type Errors = { column: string; message: string }[];

const parseValue = (key: string, column: PgColumn, raw: string, errors: Errors): unknown => {
  const text = raw.trim();
  if (text === "") return null;
  const enumValues = (column as unknown as { enumValues?: readonly string[] }).enumValues;
  if (enumValues?.length) {
    const match = enumValues.find((v) => v.toLowerCase() === text.toLowerCase());
    if (!match) errors.push({ column: key, message: `valeur non autorisée (${enumValues.join(", ")})` });
    return match ?? null;
  }
  switch (column.columnType) {
    case "PgInteger": case "PgSmallInt": case "PgBigInt53": {
      const n = Number(text.replace(/\s/g, ""));
      if (!Number.isInteger(n)) errors.push({ column: key, message: "entier attendu" });
      return Number.isInteger(n) ? n : null;
    }
    case "PgNumeric": {
      const normalized = text.replace(/\s/g, "").replace(",", ".");
      if (!/^-?\d+(\.\d+)?$/.test(normalized)) errors.push({ column: key, message: "nombre décimal attendu" });
      return normalized;
    }
    case "PgBoolean": {
      const v = text.toLowerCase();
      if (["1", "true", "oui", "yes", "sí", "si", "vrai", "نعم"].includes(v)) return true;
      if (["0", "false", "non", "no", "faux", "لا"].includes(v)) return false;
      errors.push({ column: key, message: "booléen attendu (oui/non, 1/0)" });
      return null;
    }
    case "PgDateString": case "PgDate": {
      const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
      const iso = dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : text.slice(0, 10);
      if (!DATE.test(iso)) errors.push({ column: key, message: "date attendue (AAAA-MM-JJ ou JJ/MM/AAAA)" });
      return iso;
    }
    default: {
      if (/email$/i.test(key) && !EMAIL.test(text)) errors.push({ column: key, message: "adresse e-mail invalide" });
      const max = (column as unknown as { length?: number }).length;
      if (max && text.length > max) errors.push({ column: key, message: `${max} caractères maximum` });
      if (text.length > 10_000) errors.push({ column: key, message: "10 000 caractères maximum" });
      return text;
    }
  }
};

/** Montant décimal → unités mineures exactes (« 12,50 » EUR → 1250). */
export const decimalToMinor = (raw: string, currency: string): number | null => {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".");
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) return null;
  const exponent = (CURRENCY_EXPONENTS as Record<string, number>)[currency.toUpperCase()] ?? 2;
  const frac = (match[3] ?? "").padEnd(exponent, "0");
  if (frac.length > exponent && /[1-9]/.test(frac.slice(exponent))) return null;
  const value = Number(`${match[2]}${frac.slice(0, exponent)}`);
  return match[1] ? -value : value;
};

export function tableImport<T extends PgTable>(options: TableImportOptions<T>): ImportDefinition {
  const cols = getTableColumns(options.table) as Record<string, PgColumn>;
  const physical = (key: string) => (cols[key] ? key : cols[`${key}Minor`] ? `${key}Minor` : null);
  for (const key of options.columns) {
    const p = physical(key);
    if (!p) throw new Error(`[imports] colonne inconnue : ${key}`);
    if (SYSTEM.has(p) && p !== "id" && !options.naturalKey.includes(key)) throw new Error(`[imports] colonne système non importable : ${key}`);
  }
  const hasOrg = "organizationId" in cols;
  const tenantWhere = (ctx: ExportContext): SQL =>
    options.tenant ? options.tenant(ctx) : hasOrg ? (ctx.organizationId === null ? isNull(cols.organizationId!) : eq(cols.organizationId!, ctx.organizationId)) : (() => { throw new Error("[imports] portée tenant requise"); })();

  const validate: ImportDefinition["validate"] = (row) => {
    const errors: Errors = [];
    const value: Record<string, unknown> = {};
    const currency = (row.currency ?? "EUR").trim() || "EUR";
    for (const key of options.columns) {
      const raw = row[key] ?? "";
      if (options.required.includes(key) && !raw.trim()) { errors.push({ column: key, message: "obligatoire" }); continue; }
      const p = physical(key)!;
      if (p !== key) {
        if (!raw.trim()) { value[p] = null; continue; }
        const minor = decimalToMinor(raw, currency);
        if (minor === null) errors.push({ column: key, message: "montant invalide" });
        else value[p] = minor;
        continue;
      }
      if (key === "id" && raw.trim() && !/^[A-Za-z0-9_-]{1,64}$/.test(raw.trim())) { errors.push({ column: key, message: "identifiant invalide" }); continue; }
      value[p] = key === "id" ? raw.trim() || null : parseValue(key, cols[p]!, raw, errors);
    }
    for (const extra of options.check?.(value) ?? []) errors.push({ ...extra });
    return errors.length ? { ok: false, errors } : { ok: true, value: { ...value, ...(options.derive?.(value) ?? {}) } };
  };

  const keyOf = (value: Readonly<Record<string, unknown>>) => options.naturalKey.map((k) => String(value[physical(k)!] ?? "")).join("|");
  const naturalWhere = (value: Readonly<Record<string, unknown>>) => and(...options.naturalKey.map((k) => {
    const p = physical(k)!;
    return value[p] === null || value[p] === undefined ? isNull(cols[p]!) : eq(cols[p]!, value[p] as never);
  }));

  return {
    columns: options.columns,
    required: options.required,
    naturalKey: options.naturalKey,
    permission: options.permission,
    validate,
    apply: (ctx, rows, txRaw) =>
      Effect.gen(function* () {
        const tx = txRaw as DbTransaction;
        const outcomes: ImportOutcome[] = [];
        for (const value of rows) {
          for (const parent of options.parents ?? []) {
            const ref = value[parent.key];
            if (ref === null || ref === undefined || ref === "") continue;
            const [found] = yield* dbTry("imports.parent", () => tx.select({ id: parent.id }).from(parent.table).where(and(eq(parent.id, ref as string), parent.tenant(ctx))).limit(1));
            if (!found) return yield* Effect.fail(new DbError({ operation: "imports.parent", cause: new Error(`${parent.key} « ${String(ref)} » introuvable dans l'organisation`) }));
          }
          const keyed = options.naturalKey.every((k) => value[physical(k)!] !== null && value[physical(k)!] !== undefined && value[physical(k)!] !== "");
          const [existing] = keyed ? yield* dbTry("imports.find", () => tx.select().from(options.table as PgTable).where(and(tenantWhere(ctx), naturalWhere(value))).limit(2)) : [];
          const writable = Object.fromEntries(Object.entries(value).filter(([k]) => !SYSTEM.has(k)));
          if (existing) {
            const before = Object.fromEntries(Object.keys(writable).map((k) => [k, (existing as Record<string, unknown>)[k]]));
            const changed = Object.keys(writable).some((k) => String(before[k] ?? "") !== String(writable[k] ?? ""));
            const id = String((existing as Record<string, unknown>).id ?? keyOf(value));
            if (changed) {
              yield* dbTry("imports.update", () => tx.update(options.table as PgTable).set({ ...writable, ...("updatedAt" in cols ? { updatedAt: new Date() } : {}) } as never).where(and(tenantWhere(ctx), eq(cols.id!, id))));
              outcomes.push({ key: keyOf(value), action: "updated", id, before });
            } else outcomes.push({ key: keyOf(value), action: "unchanged", id, before: null });
          } else {
            const id = (value.id as string | null) || crypto.randomUUID();
            const insert = {
              ...(options.defaults?.(ctx) ?? {}), ...writable, id,
              ...(hasOrg ? { organizationId: ctx.organizationId } : {}),
              ...(options.tenantValues?.(ctx) ?? {}),
              ...("createdBy" in cols ? { createdBy: ctx.userId } : {}),
            };
            yield* dbTry("imports.insert", () => tx.insert(options.table as PgTable).values(insert as never));
            outcomes.push({ key: keyOf(value), action: "created", id, before: null });
          }
        }
        return outcomes;
      }),
    revert: (ctx, outcome, txRaw) =>
      Effect.gen(function* () {
        const tx = txRaw as DbTransaction;
        if (outcome.action === "created") yield* dbTry("imports.revert.delete", () => tx.delete(options.table as PgTable).where(and(tenantWhere(ctx), eq(cols.id!, outcome.id))));
        else if (outcome.action === "updated" && outcome.before) yield* dbTry("imports.revert.update", () => tx.update(options.table as PgTable).set(outcome.before as never).where(and(tenantWhere(ctx), eq(cols.id!, outcome.id))));
      }),
  };
}
