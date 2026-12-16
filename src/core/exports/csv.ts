/**
 * Écrivain CSV en flux (E2/E3) : RFC 4180, séparateur / encodage / fins de ligne / guillemets /
 * en-tête réglables, anti-injection centralisée (`sanitize.ts`). Mémoire constante : les lignes
 * sont encodées par blocs d'environ 64 Kio.
 */
import { byteOrderMark, encodeText } from "./encoding";
import { formatValue } from "./format";
import { cleanText, safeTextCell } from "./sanitize";
import { type CellValue, type ExportLocale, type FormatOptions, type ResolvedColumn, type SheetSpec, isMoney } from "./types";

const CURRENCY_WORD: Readonly<Record<ExportLocale, string>> = { fr: "devise", en: "currency", es: "moneda", ar: "العملة" };
const CHUNK = 64 * 1024;

export const csvField = (text: string, options: Pick<FormatOptions, "delimiter" | "quoting">): string => {
  const mustQuote = options.quoting === "all" || text.includes(options.delimiter) || /["\r\n]/.test(text) || /^\s|\s$/.test(text);
  return mustQuote ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Texte d'une cellule CSV : valeur mise en forme puis neutralisée (sauf nombres typés). */
const NUMERIC_TYPES = new Set(["int", "decimal", "percent", "money", "date", "datetime", "bool"]);
const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;

/** Valeur réellement typée (jamais une chaîne libre qui « ressemble » à un nombre, sauf décimal exact). */
const isTypedValue = (value: CellValue): boolean =>
  typeof value === "number" || typeof value === "bigint" || typeof value === "boolean" || value instanceof Date || isMoney(value) || (typeof value === "string" && (DECIMAL_STRING.test(value) || /^\d{4}-\d{2}-\d{2}/.test(value)));

/** Texte d'une cellule CSV : valeur mise en forme puis neutralisée (exemptions : nombre typé, téléphone). */
export const csvCellText = (value: CellValue, column: ResolvedColumn, options: FormatOptions): string => {
  const text = formatValue(value, column.type, options, column.enumLabels);
  if (NUMERIC_TYPES.has(column.type) && isTypedValue(value)) return cleanText(text);
  return safeTextCell(text, column.type === "phone" ? "phone" : "text");
};

/** En-têtes effectifs (le mode `split` ajoute une colonne devise après chaque montant). */
export const csvHeaders = (columns: readonly ResolvedColumn[], options: FormatOptions): string[] =>
  columns.flatMap((column) => {
    const header = options.header === "keys" ? column.key : column.header;
    if (column.type === "money" && options.money === "split") return [header, options.header === "keys" ? `${column.key}_currency` : `${column.header} (${CURRENCY_WORD[options.locale]})`];
    return [header];
  });

export const csvLine = (values: readonly CellValue[], columns: readonly ResolvedColumn[], options: FormatOptions): string => {
  const out: string[] = [];
  columns.forEach((column, index) => {
    const value = values[index];
    out.push(csvField(csvCellText(value, column, options), options));
    if (column.type === "money" && options.money === "split") out.push(csvField(isMoney(value) ? safeTextCell(value.currency) : "", options));
  });
  return out.join(options.delimiter);
};

export async function* writeCsv(sheet: SheetSpec, rows: AsyncIterable<readonly CellValue[]>, options: FormatOptions): AsyncGenerator<Uint8Array> {
  const eol = options.eol === "lf" ? "\n" : "\r\n";
  const bom = byteOrderMark(options.encoding);
  if (bom.length) yield bom;
  let buffer = options.header === "none" ? "" : `${csvHeaders(sheet.columns, options).map((h) => csvField(safeTextCell(h), options)).join(options.delimiter)}${eol}`;
  for await (const values of rows) {
    buffer += csvLine(values, sheet.columns, options) + eol;
    if (buffer.length >= CHUNK) {
      yield encodeText(buffer, options.encoding, options.unrepresentable);
      buffer = "";
    }
  }
  if (buffer) yield encodeText(buffer, options.encoding, options.unrepresentable);
}
