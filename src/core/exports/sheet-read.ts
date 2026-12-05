/**
 * Lecture des fichiers d'import (E14) : CSV (RFC 4180, séparateur détecté, encodage détecté),
 * XLSX et ODS (première feuille) via le lecteur ZIP borné et le parseur XML sûr `core/xml`
 * (pas de DOCTYPE/entités externes : XXE impossible). Valeurs restituées en texte normalisé :
 * nombres en décimal à point, dates en AAAA-MM-JJ (ou ISO avec heure), booléens `true/false`.
 */
import { Data, Effect } from "effect";
import { child, childrenOf, descendants, parseXml, type XmlElement } from "@/core/xml";
import { decodeBytes } from "./encoding";
import { DEFAULT_ZIP_LIMITS, listZipEntries, readZipEntry, type ZipLimits } from "./zip-read";
import type { CsvEncoding } from "./types";

export class SheetReadError extends Data.TaggedError("SheetReadError")<{ readonly reason: "format" | "limits" | "empty"; readonly detail: string }> {
  override get message() {
    return `Fichier illisible (${this.reason}) : ${this.detail}`;
  }
}

export interface SheetTable {
  readonly headers: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

export interface ReadLimits {
  readonly maxRows: number;
  readonly maxColumns: number;
  readonly zip: ZipLimits;
}
export const DEFAULT_READ_LIMITS: ReadLimits = { maxRows: 100_000, maxColumns: 200, zip: DEFAULT_ZIP_LIMITS };

const tooMany = (detail: string) => new SheetReadError({ reason: "limits", detail });

/** Détection du séparateur sur la première ligne (hors guillemets). */
export const detectDelimiter = (text: string): string => {
  const line = text.split(/\r?\n/, 1)[0] ?? "";
  let best = ",";
  let bestCount = -1;
  for (const candidate of [";", ",", "\t", "|"]) {
    let count = 0;
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      else if (!quoted && ch === candidate) count++;
    }
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
};

/** Analyse CSV RFC 4180 (guillemets doublés, retours ligne dans les champs). */
export const parseCsv = (text: string, delimiter = detectDelimiter(text), limits: ReadLimits = DEFAULT_READ_LIMITS): Effect.Effect<SheetTable, SheetReadError> =>
  Effect.suspend(() => {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;
    let i = 0;
    const pushRow = () => {
      row.push(field);
      field = "";
      if (!(row.length === 1 && row[0] === "")) rows.push(row);
      row = [];
    };
    while (i < text.length) {
      const ch = text[i]!;
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else quoted = false;
        } else field += ch;
      } else if (ch === '"' && field === "") quoted = true;
      else if (ch === delimiter) {
        row.push(field);
        field = "";
        if (row.length > limits.maxColumns) return Effect.fail(tooMany("trop de colonnes"));
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        pushRow();
        if (rows.length > limits.maxRows + 1) return Effect.fail(tooMany(`plus de ${limits.maxRows} lignes`));
      } else field += ch;
      i++;
    }
    if (field !== "" || row.length) pushRow();
    if (!rows.length) return Effect.fail(new SheetReadError({ reason: "empty", detail: "aucune ligne" }));
    const [headers, ...data] = rows;
    // Une apostrophe ajoutée par l'anti-injection d'un export Polyweb est retirée à la relecture.
    const unprotect = (value: string) => (/^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value);
    return Effect.succeed({ headers: headers!.map((h) => h.trim()), rows: data.map((r) => r.map(unprotect)) });
  });

export const readCsvBytes = (bytes: Uint8Array, encoding: CsvEncoding | "auto" = "auto", delimiter?: string, limits: ReadLimits = DEFAULT_READ_LIMITS) =>
  Effect.suspend(() => {
    const text = decodeBytes(bytes, encoding);
    return parseCsv(text, delimiter ?? detectDelimiter(text), limits);
  });

const XML_LIMITS = { maxBytes: 200 * 1024 * 1024, maxDepth: 32, maxNodes: 20_000_000 };

const zipXml = (bytes: Uint8Array, name: string, limits: ReadLimits) =>
  Effect.gen(function* () {
    const entries = yield* listZipEntries(bytes, limits.zip);
    const entry = entries.find((e) => e.name === name);
    if (!entry) return null;
    const data = yield* readZipEntry(bytes, entry, limits.zip);
    return yield* parseXml(Buffer.from(data).toString("utf8"), XML_LIMITS);
  }).pipe(Effect.mapError((e) => (e._tag === "SheetReadError" ? e : new SheetReadError({ reason: e._tag === "ZipReadError" && e.reason === "limits" ? "limits" : "format", detail: e.message }))));

const columnIndex = (ref: string): number => {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? "A";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

const serialToIso = (serial: number): string => {
  const ms = Math.round((serial - 25_569) * 86_400_000);
  const iso = new Date(ms).toISOString();
  return Math.abs(serial - Math.floor(serial)) < 1e-9 ? iso.slice(0, 10) : iso.slice(0, 19);
};

const finishTable = (matrix: string[][]): Effect.Effect<SheetTable, SheetReadError> => {
  const rows = matrix.filter((r) => r.some((v) => v !== ""));
  if (!rows.length) return Effect.fail(new SheetReadError({ reason: "empty", detail: "aucune ligne" }));
  const [headers, ...data] = rows;
  const width = headers!.length;
  return Effect.succeed({ headers: headers!.map((h) => h.trim()), rows: data.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? "")) });
};

/** Première feuille d'un classeur XLSX. */
export const readXlsxBytes = (bytes: Uint8Array, limits: ReadLimits = DEFAULT_READ_LIMITS): Effect.Effect<SheetTable, SheetReadError> =>
  Effect.gen(function* () {
    const workbook = yield* zipXml(bytes, "xl/workbook.xml", limits);
    if (!workbook) return yield* new SheetReadError({ reason: "format", detail: "classeur XLSX invalide" });
    const firstSheet = descendants(workbook, "sheet")[0];
    const relId = firstSheet ? Object.entries(firstSheet.attrs).find(([k]) => k.endsWith(":id"))?.[1] : undefined;
    const rels = yield* zipXml(bytes, "xl/_rels/workbook.xml.rels", limits);
    const target = rels ? childrenOf(rels, "Relationship").find((r) => r.attrs.Id === relId)?.attrs.Target : undefined;
    const sheetPath = target ? (target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`) : "xl/worksheets/sheet1.xml";
    const sheet = yield* zipXml(bytes, sheetPath, limits);
    if (!sheet) return yield* new SheetReadError({ reason: "format", detail: "feuille introuvable" });
    const sharedXml = yield* zipXml(bytes, "xl/sharedStrings.xml", limits);
    const shared = sharedXml ? childrenOf(sharedXml, "si").map((si) => descendants(si, "t").map((t) => t.text).join("")) : [];
    const stylesXml = yield* zipXml(bytes, "xl/styles.xml", limits);
    const customDates = new Set<number>();
    if (stylesXml) for (const fmt of descendants(stylesXml, "numFmt")) if (/[dmy]/i.test((fmt.attrs.formatCode ?? "").replace(/"[^"]*"|\[[^\]]*\]/g, ""))) customDates.add(Number(fmt.attrs.numFmtId));
    const xfs = stylesXml ? childrenOf(child(stylesXml, "cellXfs"), "xf").map((xf) => Number(xf.attrs.numFmtId ?? 0)) : [];
    const isDateStyle = (s: string | undefined) => {
      const fmt = xfs[Number(s ?? 0)] ?? 0;
      return BUILTIN_DATE_FORMATS.has(fmt) || customDates.has(fmt);
    };
    const rowsEl = childrenOf(child(sheet, "sheetData"), "row");
    if (rowsEl.length > limits.maxRows + 1) return yield* tooMany(`plus de ${limits.maxRows} lignes`);
    const matrix: string[][] = [];
    for (const rowEl of rowsEl) {
      const out: string[] = [];
      let next = 0;
      for (const c of childrenOf(rowEl, "c")) {
        const index = c.attrs.r ? columnIndex(c.attrs.r) : next;
        next = index + 1;
        if (index >= limits.maxColumns) return yield* tooMany("trop de colonnes");
        const v = child(c, "v")?.text ?? "";
        let value: string;
        switch (c.attrs.t) {
          case "s": value = shared[Number(v)] ?? ""; break;
          case "inlineStr": value = descendants(c, "t").map((t) => t.text).join(""); break;
          case "b": value = v === "1" ? "true" : "false"; break;
          case "str": case "e": value = v; break;
          default: value = v !== "" && isDateStyle(c.attrs.s) && Number.isFinite(Number(v)) ? serialToIso(Number(v)) : v;
        }
        out[index] = value;
      }
      matrix.push(Array.from(out, (v) => v ?? ""));
    }
    return yield* finishTable(matrix);
  });

const odsCellText = (cell: XmlElement): string => {
  const type = cell.attrs["office:value-type"];
  if (type === "float" || type === "percentage" || type === "currency") return cell.attrs["office:value"] ?? "";
  if (type === "date") return cell.attrs["office:date-value"] ?? "";
  if (type === "boolean") return cell.attrs["office:boolean-value"] ?? "";
  return childrenOf(cell, "p").map((p) => [p.text, ...descendants(p, "span").map((s) => s.text)].join("")).join("\n");
};

/** Première table d'un classeur ODS. */
export const readOdsBytes = (bytes: Uint8Array, limits: ReadLimits = DEFAULT_READ_LIMITS): Effect.Effect<SheetTable, SheetReadError> =>
  Effect.gen(function* () {
    const content = yield* zipXml(bytes, "content.xml", limits);
    const table = content ? descendants(content, "table")[0] : undefined;
    if (!table) return yield* new SheetReadError({ reason: "format", detail: "classeur ODS invalide" });
    const matrix: string[][] = [];
    const rows = [...childrenOf(child(table, "table-header-rows"), "table-row"), ...childrenOf(table, "table-row")];
    for (const row of rows) {
      const repeatRows = Math.min(Number(row.attrs["table:number-rows-repeated"] ?? 1), limits.maxRows + 1);
      const out: string[] = [];
      for (const cell of row.children.filter((c) => c.local === "table-cell" || c.local === "covered-table-cell")) {
        const repeat = Math.min(Number(cell.attrs["table:number-columns-repeated"] ?? 1), limits.maxColumns);
        const text = odsCellText(cell);
        for (let k = 0; k < repeat && out.length < limits.maxColumns; k++) out.push(text);
      }
      while (out.length && out[out.length - 1] === "") out.pop();
      if (!out.length) continue;
      for (let k = 0; k < repeatRows; k++) matrix.push(out);
      if (matrix.length > limits.maxRows + 1) return yield* tooMany(`plus de ${limits.maxRows} lignes`);
    }
    return yield* finishTable(matrix);
  });

/** Lecture selon le type de fichier (signature ZIP + extension). */
export const readTable = (bytes: Uint8Array, fileName: string, options: { readonly encoding?: CsvEncoding | "auto"; readonly delimiter?: string } = {}, limits: ReadLimits = DEFAULT_READ_LIMITS) => {
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (isZip && /\.ods$/i.test(fileName)) return readOdsBytes(bytes, limits);
  if (isZip) return readXlsxBytes(bytes, limits);
  return readCsvBytes(bytes, options.encoding ?? "auto", options.delimiter, limits);
};
