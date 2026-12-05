/**
 * Moteur d'export générique (E2/E7/E10) : plan (colonnes du modèle, PII, options) → flux d'octets
 * dans le format demandé, en lisant la source **keyset** par lots (mémoire constante), avec
 * plafonds de lignes et d'octets, empreinte SHA-256 et compte de lignes. Aucune connaissance de
 * domaine : tout vient du registre. Les sources sont des Effect (`dbTry`) exécutés lot par lot.
 */
import { createHash, createHmac } from "node:crypto";
import { Data, Effect } from "effect";
import { writeCsv } from "./csv";
import { writeJson } from "./json";
import { writeOds } from "./ods";
import { writeXlsx } from "./xlsx";
import { ZipWriter, textBytes } from "./zip";
import { safeFileName } from "./sanitize";
import type { ExportContext, ExportDefinition } from "./registry";
import type { ValidFilters } from "./filters";
import { type CellValue, type ExportColumn, type ExportFormat, type FormatOptions, type PiiPolicy, type ResolvedColumn, isMoney, labelOf } from "./types";

export class ExportLimitError extends Data.TaggedError("ExportLimitError")<{ readonly limit: "rows" | "bytes"; readonly max: number }> {
  override get message() {
    return this.limit === "rows" ? `Plafond de ${this.max} lignes atteint` : `Plafond de ${this.max} octets atteint`;
  }
}
export class ExportSourceError extends Data.TaggedError("ExportSourceError")<{ readonly exportId: string; readonly cause: unknown }> {
  override get message() {
    return `Lecture de la source ${this.exportId} impossible`;
  }
}

export const MIME: Readonly<Record<ExportFormat | "zip", string>> = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  json: "application/json; charset=utf-8",
  ndjson: "application/x-ndjson; charset=utf-8",
  zip: "application/zip",
};
export const EXTENSION: Readonly<Record<ExportFormat | "zip", string>> = { csv: "csv", xlsx: "xlsx", ods: "ods", json: "json", ndjson: "ndjson", zip: "zip" };

interface PlannedColumn extends ResolvedColumn {
  readonly source: ExportColumn;
  readonly transform: "none" | "mask" | "pseudonymize";
}

export interface ExportPlan {
  readonly definition: ExportDefinition;
  readonly columns: readonly PlannedColumn[];
  readonly omitted: readonly string[];
  readonly format: ExportFormat;
  readonly options: FormatOptions;
  readonly filters: ValidFilters;
  readonly sheetName: string;
  readonly fileBase: string;
  readonly pii: boolean;
  readonly maxRows: number;
  readonly maxBytes: number;
  readonly pageSize: number;
  readonly rowsPerSheet?: number;
}

export interface PlanInput {
  readonly columns?: readonly string[];
  readonly headers?: Readonly<Record<string, string>>;
  readonly format: ExportFormat;
  readonly options: FormatOptions;
  readonly filters: ValidFilters;
  readonly piiAllowed: boolean;
  readonly piiPolicy: PiiPolicy;
  readonly pseudonymKey: string;
  readonly maxRows: number;
  readonly maxBytes: number;
  readonly pageSize?: number;
  readonly rowsPerSheet?: number;
  readonly fileBase?: string;
}

/** Résout les colonnes (modèle, ordre, renommage) et applique la politique PII (E10). */
export const planExport = (definition: ExportDefinition, input: PlanInput): ExportPlan => {
  const byKey = new Map(definition.columns.map((c) => [c.key, c] as const));
  const wanted = (input.columns?.length ? input.columns : definition.columns.map((c) => c.key)).filter((key, i, all) => byKey.has(key) && all.indexOf(key) === i);
  const columns: PlannedColumn[] = [];
  const omitted: string[] = [];
  let pii = false;
  for (const key of wanted) {
    const source = byKey.get(key)!;
    const sensitive = (source.pii ?? "none") !== "none";
    let transform: PlannedColumn["transform"] = "none";
    if (sensitive && !input.piiAllowed) {
      if (input.piiPolicy === "omit") {
        omitted.push(key);
        continue;
      }
      transform = input.piiPolicy === "mask" ? "mask" : "pseudonymize";
    }
    if (sensitive && transform === "none") pii = true;
    const header = input.headers?.[key]?.trim().slice(0, 120) || labelOf(source.label, input.options.locale);
    const enumLabels = source.enumLabels ? Object.fromEntries(Object.entries(source.enumLabels).map(([value, labels]) => [value, labelOf(labels, input.options.locale)])) : undefined;
    columns.push({ key, header, type: transform === "none" ? source.type : "text", ...(enumLabels ? { enumLabels } : {}), source, transform });
  }
  return {
    definition,
    columns,
    omitted,
    format: input.format,
    options: input.options,
    filters: input.filters,
    sheetName: labelOf(definition.label, input.options.locale),
    fileBase: safeFileName(input.fileBase ?? `${definition.id.replace(".", "-")}-${new Date().toISOString().slice(0, 10)}`),
    pii,
    maxRows: input.maxRows,
    maxBytes: input.maxBytes,
    pageSize: Math.min(Math.max(input.pageSize ?? 1_000, 50), 5_000),
    ...(input.rowsPerSheet ? { rowsPerSheet: input.rowsPerSheet } : {}),
  };
};

/** Masquage lisible (E10) : e-mail `j•••@d•••.fr`, autres valeurs : 4 derniers caractères. */
export const maskValue = (value: CellValue): string => {
  if (value === null || value === undefined || value === "") return "";
  const text = isMoney(value) ? `${value.amount} ${value.currency}` : value instanceof Date ? value.toISOString() : String(value);
  const at = text.indexOf("@");
  if (at > 0) {
    const [user, domain = ""] = [text.slice(0, at), text.slice(at + 1)];
    const dot = domain.lastIndexOf(".");
    return `${user[0]}•••@${domain[0] ?? ""}•••${dot > 0 ? domain.slice(dot) : ""}`;
  }
  const clean = text.replace(/\s+/g, "");
  return clean.length <= 4 ? "••••" : `••••${clean.slice(-4)}`;
};

/** Pseudonyme stable par organisation (HMAC) : jointures possibles sans révéler la valeur. */
export const pseudonymize = (value: CellValue, key: string): string => {
  if (value === null || value === undefined || value === "") return "";
  const text = isMoney(value) ? `${value.amount} ${value.currency}` : value instanceof Date ? value.toISOString() : String(value);
  return `psd_${createHmac("sha256", `polyweb:export-pseudonym:${key}`).update(text.trim().toLowerCase()).digest("base64url").slice(0, 16)}`;
};

export const fileNameOf = (plan: Pick<ExportPlan, "fileBase" | "format">): string => `${plan.fileBase}.${EXTENSION[plan.format]}`;

export interface RunStats {
  rows: number;
  bytes: number;
  sha256: string;
}

const runSource = <A>(effect: Effect.Effect<A, unknown>, exportId: string): Promise<A> =>
  Effect.runPromise(effect.pipe(Effect.mapError((cause) => new ExportSourceError({ exportId, cause }))));

/** Lignes (valeurs alignées sur les colonnes) lues par lots keyset, avec plafond de lignes. */
export async function* planRows(plan: ExportPlan, ctx: ExportContext, stats: RunStats, pseudonymKey: string, onPage?: (rows: number) => Promise<void> | void): AsyncGenerator<readonly CellValue[]> {
  let cursor: string | null = null;
  do {
    const page: { readonly rows: readonly unknown[]; readonly next: string | null } = await runSource(plan.definition.source(ctx, plan.filters, cursor, plan.pageSize), plan.definition.id);
    for (const row of page.rows) {
      if (stats.rows >= plan.maxRows) throw new ExportLimitError({ limit: "rows", max: plan.maxRows });
      stats.rows++;
      yield plan.columns.map((column) => {
        const value = column.source.value(row as Record<string, unknown>);
        return column.transform === "mask" ? maskValue(value) : column.transform === "pseudonymize" ? pseudonymize(value, pseudonymKey) : value;
      });
    }
    cursor = page.next;
    if (onPage) await onPage(stats.rows);
  } while (cursor);
}

/** Octets du fichier d'une entité (format du plan). */
export function encodePlan(plan: ExportPlan, rows: AsyncIterable<readonly CellValue[]>): AsyncGenerator<Uint8Array> {
  const sheet = { name: plan.sheetName, columns: plan.columns, rtl: plan.options.locale === "ar" };
  switch (plan.format) {
    case "csv": return writeCsv(sheet, rows, plan.options);
    case "xlsx": return writeXlsx(sheet, rows, { ...plan.options, title: plan.sheetName, ...(plan.rowsPerSheet ? { rowsPerSheet: plan.rowsPerSheet } : {}) });
    case "ods": return writeOds(sheet, rows, { ...plan.options, title: plan.sheetName, ...(plan.rowsPerSheet ? { rowsPerSheet: plan.rowsPerSheet } : {}) });
    case "json": return writeJson(sheet, rows, "json");
    case "ndjson": return writeJson(sheet, rows, "ndjson");
  }
}

/** Compte et hache les octets, plafond d'octets compris. */
export async function* measure(source: AsyncIterable<Uint8Array>, stats: RunStats, maxBytes: number): AsyncGenerator<Uint8Array> {
  const hash = createHash("sha256");
  for await (const chunk of source) {
    stats.bytes += chunk.length;
    if (stats.bytes > maxBytes) throw new ExportLimitError({ limit: "bytes", max: maxBytes });
    hash.update(chunk);
    yield chunk;
  }
  stats.sha256 = hash.digest("hex");
}

/** Export d'une entité : flux d'octets mesuré. */
export const streamExport = (plan: ExportPlan, ctx: ExportContext, pseudonymKey: string, onPage?: (rows: number) => Promise<void> | void) => {
  const stats: RunStats = { rows: 0, bytes: 0, sha256: "" };
  return { stats, body: measure(encodePlan(plan, planRows(plan, ctx, stats, pseudonymKey, onPage)), stats, plan.maxBytes) };
};

const README: Readonly<Record<string, (lines: string) => string>> = {
  fr: (l) => `Export complet Polyweb\n\nContenu :\n${l}\n\nEmpreintes SHA-256 : SHA256SUMS.txt (vérification : sha256sum -c SHA256SUMS.txt).\nDonnées confidentielles : à conserver selon la politique de votre organisation.\n`,
  en: (l) => `Polyweb full export\n\nContents:\n${l}\n\nSHA-256 checksums: SHA256SUMS.txt (verify: sha256sum -c SHA256SUMS.txt).\nConfidential data: keep according to your organisation's policy.\n`,
  es: (l) => `Exportación completa de Polyweb\n\nContenido:\n${l}\n\nHuellas SHA-256: SHA256SUMS.txt (verificación: sha256sum -c SHA256SUMS.txt).\nDatos confidenciales: consérvelos según la política de su organización.\n`,
  ar: (l) => `تصدير كامل من Polyweb\n\nالمحتوى:\n${l}\n\nبصمات SHA-256: SHA256SUMS.txt (للتحقق: sha256sum -c SHA256SUMS.txt).\nبيانات سرية: تُحفظ وفق سياسة مؤسستك.\n`,
};
export const README_NAME: Readonly<Record<string, string>> = { fr: "LISEZMOI.txt", en: "README.txt", es: "LEAME.txt", ar: "README.txt" };

/** Pack ZIP multi-entités (E2) : un fichier par entité + LISEZMOI + SHA256SUMS. */
export const streamPack = (plans: readonly ExportPlan[], ctx: ExportContext, pseudonymKey: string, maxBytes: number, onPage?: (rows: number) => Promise<void> | void) => {
  const stats: RunStats = { rows: 0, bytes: 0, sha256: "" };
  const perFile: { name: string; rows: number; sha256: string }[] = [];
  async function* body(): AsyncGenerator<Uint8Array> {
    const zip = new ZipWriter();
    for (const plan of plans) {
      const fileStats: RunStats = { rows: 0, bytes: 0, sha256: "" };
      const name = fileNameOf(plan);
      const before = stats.rows;
      yield* zip.entry(name, measure(encodePlan(plan, planRows(plan, ctx, fileStats, pseudonymKey, onPage ? (n) => onPage(before + n) : undefined)), fileStats, maxBytes));
      stats.rows += fileStats.rows;
      perFile.push({ name, rows: fileStats.rows, sha256: fileStats.sha256 });
    }
    const locale = plans[0]?.options.locale ?? "fr";
    const lines = perFile.map((f) => `- ${f.name} (${f.rows})`).join("\n");
    yield* zip.known(README_NAME[locale] ?? "README.txt", textBytes((README[locale] ?? README.fr!)(lines)));
    yield* zip.known("SHA256SUMS.txt", textBytes(perFile.map((f) => `${f.sha256}  ${f.name}`).join("\n") + "\n"));
    yield* zip.finish();
  }
  return { stats, perFile, body: measure(body(), stats, maxBytes) };
};
