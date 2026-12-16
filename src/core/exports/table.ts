/**
 * Source d'export générique sur une table Drizzle (E1/E12) : colonnes dérivées des métadonnées de la
 * table (type, PII par convention de nommage, montants mineurs → monnaie exacte), lecture **keyset**
 * sur la clé primaire, filtre tenant obligatoire (colonne `organization_id` ou table parente), filtres
 * de la liste admin appliqués génériquement, compte borné, SQL inspectable (test d'isolation).
 *
 * Colonnes jamais exportées (secrets, empreintes techniques, HTML dupliqué, vecteurs de recherche) :
 * voir `ALWAYS_EXCLUDED`. Les colonnes JSON ne sont exportées que si elles sont listées dans `include`.
 */
import { and, asc, eq, getTableColumns, gte, inArray, isNull, lt, lte, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { PgDialect, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import { textMatch } from "@/core/search/match";
import type { AdminResourceListDefinition } from "@/core/admin/filter-contract";
import { CURRENCY_EXPONENTS } from "@/core/money/currency";
import { columnLabel, enumLabelsFor } from "./labels";
import { shiftDecimal } from "./sheet-common";
import type { BuiltinTemplate, ExportContext, ExportDefinition, ExportPermission, ImportDefinition } from "./registry";
import type { FilterValue, ValidFilters } from "./filters";
import type { CellValue, ColumnType, ExportColumn, Labels, PiiLevel } from "./types";

/** Colonnes jamais exportées, quel que soit le module. */
export const ALWAYS_EXCLUDED = /^(password|.*Token|.*Secret|secret|.*Hash|hash|searchVector|bodyHtml|contentHtml|idempotencyKey|fingerprint|storageKey|fileKey|dedupKey|dedupeKey|ipHash|punchout.*|lockedBy|lockedAt|lockedUntil|providerCustomerId|checkoutSessionId)$/;
const PERSONAL = /^(email|phone|.*Email|.*Phone|ipAddress|userAgent|address|.*Address|addressLine\d|postcode|postalCode|firstName|lastName|customerName|guestName|recipientName|counterpartyName|reporterKey|buyerId|sellerId)$/;
const FINANCIAL = /^(iban|bic|accountNumber|counterpartyIban|.*Iban|sepaName|vatNumber|customerVatNumber)$/;
const HIDDEN_BY_DEFAULT = /^(createdBy|updatedBy|.*Id|position|sortOrder|.*Count|seoScore|metadata)$/;

type Row = Record<string, unknown>;
type TenantSpec = "organizationId" | ((organizationId: string | null) => SQL);

export interface TableExportOptions<T extends PgTable> {
  readonly id: string;
  readonly label: Labels;
  readonly permission: ExportPermission;
  readonly table: T;
  /** Tenant : colonne `organizationId` (défaut) ou condition (table parente via `viaParent`). */
  readonly tenant?: TenantSpec;
  /** Clé(s) de pagination keyset — uniques et triables (défaut `id`). */
  readonly keys?: readonly string[];
  /** Colonnes à inclure (ordre conservé) ; défaut : toutes sauf exclusions. */
  readonly include?: readonly string[];
  readonly exclude?: readonly string[];
  /** Ajustements par colonne (libellé, type, PII, défaut, valeur). */
  readonly overrides?: Readonly<Record<string, Partial<ExportColumn<Row>>>>;
  /** Colonnes calculées en SQL (sous-requêtes de libellés, traductions…). */
  readonly computed?: Readonly<Record<string, { readonly sql: SQL | ((ctx: ExportContext) => SQL); readonly type?: ColumnType; readonly label?: Labels; readonly pii?: PiiLevel; readonly default?: boolean }>>;
  /** Champ date des plages `from`/`to` (défaut `createdAt`, `false` pour aucun). */
  readonly dateColumn?: string | false;
  /** Champs de la recherche texte (filtre `search` de la liste). */
  readonly searchColumns?: readonly string[];
  /** Conditions toujours appliquées (ex. entités hors messagerie privée). */
  readonly where?: (ctx: ExportContext) => SQL | undefined;
  /** Correspondance filtre de liste → condition (sinon : colonne de même nom). */
  readonly filters?: Readonly<Record<string, (value: FilterValue) => SQL | undefined>>;
  readonly list?: AdminResourceListDefinition;
  readonly templates?: readonly BuiltinTemplate[];
  readonly import?: ImportDefinition;
  readonly syncMaxRows?: number;
}

const typeOf = (key: string, column: PgColumn): ColumnType => {
  const ct = column.columnType;
  if (key === "id" || /Id$/.test(key)) return "id";
  if ((column as unknown as { enumValues?: readonly string[] }).enumValues?.length) return "enum";
  if (/Email$|^email$/.test(key)) return "email";
  if (/Phone$|^phone$/.test(key)) return "phone";
  if (/(Percent|Rate100)$/.test(key) || key === "probability") return "percent";
  switch (ct) {
    case "PgInteger": case "PgSmallInt": case "PgBigInt53": case "PgBigInt64": case "PgSerial": return "int";
    case "PgNumeric": case "PgReal": case "PgDoublePrecision": return "decimal";
    case "PgTimestamp": case "PgTimestampString": return "datetime";
    case "PgDate": case "PgDateString": return "date";
    case "PgBoolean": return "bool";
    default: return /Date$/.test(key) && key !== "exchangeRateDate" ? "date" : "text";
  }
};

const piiOf = (key: string): PiiLevel => (FINANCIAL.test(key) ? "financial" : PERSONAL.test(key) ? "personal" : "none");

/** Devise associée à un montant mineur : `<préfixe>Currency`, `baseCurrency` pour `*Base*`, sinon `currency`. */
const currencyKeyFor = (key: string, columns: Readonly<Record<string, unknown>>): string | null => {
  const prefix = key.replace(/Minor$/, "");
  if (`${prefix}Currency` in columns) return `${prefix}Currency`;
  if (/Base/.test(prefix) && "baseCurrency" in columns) return "baseCurrency";
  if ("currency" in columns) return "currency";
  return null;
};

export const minorToMoney = (minor: unknown, currency: unknown): CellValue => {
  if (minor === null || minor === undefined || minor === "") return null;
  const code = typeof currency === "string" && currency ? currency.toUpperCase() : "EUR";
  const exponent = (CURRENCY_EXPONENTS as Record<string, number>)[code] ?? 2;
  return { amount: shiftDecimal(String(minor), -exponent), currency: code };
};

/** Condition tenant via la table parente (`fk IN (SELECT id FROM parent WHERE organization_id = …)`). */
export const viaParent = (fk: AnyColumn, parent: PgTable, parentKey: AnyColumn, parentTenant: AnyColumn) => (organizationId: string | null): SQL =>
  sql`${fk} in (select ${parentKey} from ${parent} where ${organizationId === null ? sql`${parentTenant} is null` : sql`${parentTenant} = ${organizationId}`})`;

const encodeCursor = (values: readonly unknown[]) => Buffer.from(JSON.stringify(values)).toString("base64url");
const decodeCursor = (cursor: string | null, size: number): unknown[] | null => {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    return Array.isArray(parsed) && parsed.length === size ? parsed : null;
  } catch {
    return null;
  }
};

const genericFilter = (column: AnyColumn | undefined, value: FilterValue): SQL | undefined => {
  if (!column) return undefined;
  if (typeof value === "boolean") return eq(column, value);
  if (typeof value === "string") return eq(column, value);
  if (Array.isArray(value)) return value.length ? inArray(column, value as string[]) : undefined;
  const range = value as { min?: number; max?: number };
  return and(range.min !== undefined ? gte(column, range.min) : undefined, range.max !== undefined ? lte(column, range.max) : undefined);
};

/** Définition d'export complète depuis une table. */
export function tableExport<T extends PgTable>(options: TableExportOptions<T>): ExportDefinition<Row> {
  const tableColumns = getTableColumns(options.table) as Record<string, PgColumn>;
  const module = options.id.split(".")[0]!;
  const keys = options.keys ?? ["id"];
  for (const key of keys) if (!tableColumns[key]) throw new Error(`[exports] ${options.id} : clé keyset inconnue ${key}`);
  const tenant: TenantSpec | undefined = options.tenant ?? ("organizationId" in tableColumns ? "organizationId" : undefined);
  if (!tenant) throw new Error(`[exports] ${options.id} : aucune portée tenant (organizationId ou viaParent requis)`);
  const tenantSql = (organizationId: string | null): SQL =>
    tenant === "organizationId" ? (organizationId === null ? isNull(tableColumns.organizationId!) : eq(tableColumns.organizationId!, organizationId)) : tenant(organizationId);

  const isJson = (c: PgColumn) => c.columnType === "PgJsonb" || c.columnType === "PgJson" || c.columnType === "PgCustomColumn";
  const selectedKeys = (options.include ?? Object.keys(tableColumns)).filter((key) => {
    const column = tableColumns[key];
    if (!column) throw new Error(`[exports] ${options.id} : colonne inconnue ${key}`);
    if (options.exclude?.includes(key) || key === "organizationId") return false;
    if (ALWAYS_EXCLUDED.test(key)) return false;
    if (!options.include && isJson(column)) return false;
    return true;
  });

  const columns: ExportColumn<Row>[] = [];
  const consumedCurrency = new Set<string>();
  for (const key of selectedKeys) {
    const column = tableColumns[key]!;
    if (/Minor$/.test(key) && (column.columnType === "PgBigInt53" || column.columnType === "PgInteger" || column.columnType === "PgBigInt64")) {
      const currencyKey = currencyKeyFor(key, tableColumns);
      if (currencyKey) consumedCurrency.add(currencyKey);
      const outKey = key.replace(/Minor$/, "");
      columns.push({ key: outKey, label: columnLabel(outKey), type: "money", pii: piiOf(key), default: !/Base/.test(key), value: (row) => minorToMoney(row[key], currencyKey ? row[currencyKey] : null), ...options.overrides?.[outKey] });
      continue;
    }
    const type = typeOf(key, column);
    const enumValues = (column as unknown as { enumValues?: readonly string[] }).enumValues;
    columns.push({
      key, label: columnLabel(key), type, pii: piiOf(key), default: key === "id" ? true : !HIDDEN_BY_DEFAULT.test(key),
      ...(type === "enum" && enumValues ? { enumLabels: enumLabelsFor(enumValues) } : {}),
      value: isJson(column) ? (row) => (row[key] === null || row[key] === undefined ? null : JSON.stringify(row[key])) : (row) => row[key] as CellValue,
      ...options.overrides?.[key],
    });
  }
  // Une devise déjà portée par une colonne monétaire reste exportée (tri / filtres tableur), non sélectionnée par défaut.
  for (const column of columns) if (consumedCurrency.has(column.key) && !options.overrides?.[column.key]?.default) (column as { default?: boolean }).default = false;
  for (const [key, spec] of Object.entries(options.computed ?? {})) {
    columns.push({ key, label: spec.label ?? columnLabel(key), type: spec.type ?? "text", pii: spec.pii ?? piiOf(key), default: spec.default ?? true, value: (row) => row[key] as CellValue, ...options.overrides?.[key] });
  }

  const baseFields: Record<string, PgColumn> = {};
  for (const key of new Set([...selectedKeys, ...keys, ...consumedCurrency, ...(tenant === "organizationId" ? ["organizationId"] : [])])) baseFields[key] = tableColumns[key]!;
  const fieldsFor = (ctx: ExportContext): Record<string, PgColumn | SQL.Aliased> => {
    const fields: Record<string, PgColumn | SQL.Aliased> = { ...baseFields };
    for (const [key, spec] of Object.entries(options.computed ?? {})) fields[key] = (typeof spec.sql === "function" ? spec.sql(ctx) : spec.sql).as(key);
    return fields;
  };

  const dateKey = options.dateColumn === false ? null : (options.dateColumn ?? ("createdAt" in tableColumns ? "createdAt" : null));
  const dateCol = dateKey ? tableColumns[dateKey] : undefined;
  const searchCols = (options.searchColumns ?? ["title", "name", "label", "number", "slug", "email", "sku", "code"].filter((k) => k in tableColumns)).map((k) => tableColumns[k]!);

  const conditions = (ctx: ExportContext, filters: ValidFilters): SQL | undefined => {
    const parts: (SQL | undefined)[] = [tenantSql(ctx.organizationId), options.where?.(ctx)];
    for (const filter of options.list?.filters ?? []) {
      const value = filters[filter.id];
      if (value === undefined) continue;
      const custom = options.filters?.[filter.id];
      if (custom) parts.push(custom(value));
      else if (filter.kind === "search") parts.push(textMatch(searchCols, value as string));
      else parts.push(genericFilter(tableColumns[filter.id], value));
    }
    if (dateCol) {
      const tz = ctx.timeZone ?? "UTC";
      const isDay = dateCol.columnType === "PgDateString" || dateCol.columnType === "PgDate";
      const day = isDay ? sql`${dateCol}` : sql`(${dateCol} at time zone ${tz})::date`;
      if (typeof filters.from === "string") parts.push(sql`${day} >= ${filters.from}::date`);
      if (typeof filters.to === "string") parts.push(sql`${day} <= ${filters.to}::date`);
    }
    const ids = filters.ids;
    if (Array.isArray(ids) && ids.length) parts.push(inArray(tableColumns[keys[0]!]!, ids as string[]));
    return and(...parts.filter((p): p is SQL => p !== undefined));
  };

  const keyset = (cursor: string | null): SQL | undefined => {
    const values = decodeCursor(cursor, keys.length);
    if (!values) return undefined;
    if (keys.length === 1) return sql`${tableColumns[keys[0]!]} > ${values[0]}`;
    return sql`(${sql.join(keys.map((k) => sql`${tableColumns[k]}`), sql`, `)}) > (${sql.join(values.map((v) => sql`${v}`), sql`, `)})`;
  };

  const query = (ctx: ExportContext, filters: ValidFilters, cursor: string | null, limit: number) =>
    getDrizzle().select(fieldsFor(ctx)).from(options.table as PgTable).where(and(conditions(ctx, filters), keyset(cursor))).orderBy(...keys.map((k) => asc(tableColumns[k]!))).limit(limit + 1);

  return {
    id: options.id,
    module,
    label: options.label,
    permission: options.permission,
    columns,
    ...(options.list ? { list: options.list } : {}),
    dateFilter: dateKey !== null,
    ...(options.syncMaxRows ? { syncMaxRows: options.syncMaxRows } : {}),
    ...(options.templates ? { templates: options.templates } : {}),
    ...(options.import ? { import: options.import } : {}),
    source: (ctx, filters, cursor, limit) =>
      dbTry(`exports.${options.id}.source`, () => query(ctx, filters, cursor, limit)).pipe(Effect.map((rows) => {
        const list = rows as Row[];
        const more = list.length > limit;
        const page = more ? list.slice(0, limit) : list;
        const last = page[page.length - 1];
        return { rows: page, next: more && last ? encodeCursor(keys.map((k) => last[k])) : null };
      })),
    count: (ctx, filters, cap) =>
      dbTry(`exports.${options.id}.count`, () => getDrizzle().execute(sql`select count(*)::int as n from (select 1 from ${options.table} where ${conditions(ctx, filters) ?? sql`true`} limit ${cap}) t`)).pipe(
        Effect.map((result) => Number((result.rows[0] as { n?: number } | undefined)?.n ?? 0)),
      ),
    ...(tenant === "organizationId" ? { tenantOf: (row: Row) => row.organizationId as string | null } : {}),
    inspect: (ctx, filters) => {
      const compiled = query(ctx, filters, null, 10).toSQL();
      return { sql: compiled.sql, params: compiled.params };
    },
  };
}

/** Lignes enfant : `or` utilitaire pour les filtres personnalisés. */
export const anyOf = (...parts: (SQL | undefined)[]) => or(...parts.filter((p): p is SQL => p !== undefined));
export const before = (column: AnyColumn, value: string) => lt(column, value);

/**
 * Champ traduit (titre, nom…) : première traduction disponible dans l'ordre fr, en, es, ar.
 * Identifiants constants du module (jamais d'entrée utilisateur).
 */
export const translatedField = (translationTable: string, fkColumn: string, outer: AnyColumn, field: string): SQL =>
  sql`(select ${sql.raw(`t.${field}`)} from ${sql.raw(translationTable)} t where ${sql.raw(`t.${fkColumn}`)} = ${outer} order by array_position(array['fr','en','es','ar'], t.locale::text) limit 1)`;

const dialect = new PgDialect();
/** SQL compilé d'une requête brute (inspection d'isolation tenant, sans exécution). */
export const inspectSql = (query: SQL): { readonly sql: string; readonly params: readonly unknown[] } => {
  const compiled = dialect.sqlToQuery(query);
  return { sql: compiled.sql, params: compiled.params };
};
