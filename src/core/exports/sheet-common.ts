/** Briques communes des écrivains tableur (XLSX/ODS) : XML, références, largeurs, découpage. */
import { numberToDecimalString, zonedParts } from "./format";
import { cleanText } from "./sanitize";
import type { CellValue, ColumnType, ResolvedColumn } from "./types";

/** Limite de lignes d'une feuille Excel / LibreOffice (en-tête compris). */
export const MAX_SHEET_ROWS = 1_048_576;

export const escapeXml = (text: string): string =>
  cleanText(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "");

export const columnLetters = (index: number): string => {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
};

/** Nom de feuille valide (≤ 31 car., sans `[]:*?/\`), suffixé « (2) »… au découpage. */
export const sheetName = (name: string, index: number): string => {
  const base = cleanText(name).replace(/[[\]:*?/\\']/g, " ").trim() || "Export";
  const suffix = index > 1 ? ` (${index})` : "";
  return base.slice(0, 31 - suffix.length) + suffix;
};

const WIDTH_BY_TYPE: Readonly<Partial<Record<ColumnType, number>>> = { int: 10, decimal: 14, money: 16, percent: 10, date: 12, datetime: 20, bool: 8, id: 38, email: 30, phone: 18 };
/** Largeur (caractères) estimée avant flux : type + longueur du libellé. */
export const columnWidth = (column: ResolvedColumn): number => Math.min(Math.max(WIDTH_BY_TYPE[column.type] ?? 24, column.header.length + 2), 60);

/** Décale la virgule d'une chaîne décimale exacte (pourcentage 20 → 0.2). */
export const shiftDecimal = (raw: string, places: number): string => {
  const match = /^(-)?(\d*)(?:\.(\d*))?$/.exec(raw.trim());
  if (!match) return raw;
  const [, sign = "", intPart = "", frac = ""] = match;
  let digits = intPart + frac;
  let point = intPart.length + places;
  if (point <= 0) {
    digits = "0".repeat(1 - point) + digits;
    point = 1;
  }
  if (point > digits.length) digits = digits.padEnd(point, "0");
  const int = digits.slice(0, point).replace(/^0+(?=\d)/, "") || "0";
  const dec = digits.slice(point).replace(/0+$/, "");
  return `${sign}${int}${dec ? `.${dec}` : ""}`;
};

export const decimalOf = (value: CellValue): string | null => {
  if (typeof value === "number" || typeof value === "bigint") return numberToDecimalString(value) || null;
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())) return value.trim();
  return null;
};

/** Heure murale locale (fuseau de l'org) d'une date, ou jour calendaire pour AAAA-MM-JJ. */
export const wallClock = (value: CellValue, timeZone: string): { y: number; m: number; d: number; h: number; mi: number; s: number } | null => {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-").map(Number) as [number, number, number];
    return { y, m, d, h: 0, mi: 0, s: 0 };
  }
  const date = value instanceof Date ? value : typeof value === "string" && value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  const p = zonedParts(date, timeZone);
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second) };
};

/** Itérateur avec regard en avant (évite une feuille vide quand le total tombe pile sur la limite). */
export const peekable = <T>(source: AsyncIterable<T>) => {
  const iterator = source[Symbol.asyncIterator]();
  let buffered: IteratorResult<T> | null = null;
  return {
    async peek(): Promise<IteratorResult<T>> {
      buffered ??= await iterator.next();
      return buffered;
    },
    async next(): Promise<IteratorResult<T>> {
      const result = buffered ?? (await iterator.next());
      buffered = null;
      return result;
    },
  };
};

export const CURRENCIES_WITH_STYLE = ["EUR", "USD", "GBP", "CHF", "CAD", "MAD", "TND", "DZD", "XOF", "XAF", "JPY", "AED", "SAR"] as const;
