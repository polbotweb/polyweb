/**
 * Mise en forme des valeurs pour les formats texte (CSV) et d'échange (JSON) selon les options
 * de l'organisation / du modèle (E3) : décimale, milliers, dates et fuseau IANA, chiffres latins ou
 * arabo-indiens, montants (colonne unique ou montant + devise), booléens localisés.
 * Pur et déterministe (testé sur les changements d'heure Europe/Paris).
 */
import { type CellValue, type ColumnType, type ExportLocale, type FormatOptions, isMoney } from "./types";

const BOOL_WORDS: Readonly<Record<ExportLocale, readonly [string, string, string, string]>> = {
  fr: ["oui", "non", "vrai", "faux"],
  en: ["yes", "no", "true", "false"],
  es: ["sí", "no", "verdadero", "falso"],
  ar: ["نعم", "لا", "صحيح", "خطأ"],
};
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const toArabicDigits = (text: string): string => text.replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)]!);

/** Composantes date/heure locales dans le fuseau `timeZone` (Intl, DST correct). */
export const zonedParts = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
};

const asDate = (value: CellValue): Date | null => {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === "string" && value) {
    // Date pure AAAA-MM-JJ : jour calendaire, sans fuseau (midi UTC évite tout décalage de jour).
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00Z`);
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
};

export const formatDateValue = (value: CellValue, type: "date" | "datetime", options: Pick<FormatOptions, "dateFormat" | "timeZone" | "locale">): string => {
  const date = asDate(value);
  if (!date) return "";
  const pureDay = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const p = zonedParts(date, pureDay ? "UTC" : options.timeZone);
  const time = type === "datetime" ? ` ${p.hour}:${p.minute}:${p.second}` : "";
  switch (options.dateFormat) {
    case "dmy": return `${p.day}/${p.month}/${p.year}${time}`;
    case "mdy": return `${p.month}/${p.day}/${p.year}${time}`;
    case "long":
      return new Intl.DateTimeFormat(options.locale, { timeZone: pureDay ? "UTC" : options.timeZone, dateStyle: "long", ...(type === "datetime" ? { timeStyle: "medium" } : {}), numberingSystem: "latn" }).format(date);
    default:
      return type === "datetime" ? `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}` : `${p.year}-${p.month}-${p.day}`;
  }
};

/** Chaîne décimale exacte (« -1234.5 ») → séparateurs de l'organisation, sans passer par un flottant. */
export const formatDecimalString = (raw: string, options: Pick<FormatOptions, "decimal" | "thousands">, fractionDigits?: number): string => {
  const match = /^(-)?(\d*)(?:\.(\d*))?$/.exec(raw.trim());
  if (!match) return raw;
  const [, sign = "", intRaw = "0", fracRaw = ""] = match;
  let frac = fracRaw;
  if (fractionDigits !== undefined) {
    const padded = frac.padEnd(fractionDigits, "0");
    const significant = padded.replace(/0+$/, "");
    frac = significant.length <= fractionDigits ? padded.slice(0, fractionDigits) : significant;
  }
  const intPart = (intRaw.replace(/^0+(?=\d)/, "") || "0").replace(/\B(?=(\d{3})+(?!\d))/g, options.thousands);
  return `${sign}${intPart}${frac ? `${options.decimal}${frac}` : ""}`;
};

/** Nombre JS (entier ou décimal) → chaîne décimale exacte sans notation scientifique. */
export const numberToDecimalString = (value: number | bigint): string => {
  if (typeof value === "bigint") return value.toString();
  if (!Number.isFinite(value)) return "";
  if (Number.isInteger(value)) return BigInt(value).toString();
  return value.toFixed(10).replace(/0+$/, "").replace(/\.$/, "");
};

const finish = (text: string, options: Pick<FormatOptions, "digits">) => (options.digits === "arab" ? toArabicDigits(text) : text);

/**
 * Valeur → texte (CSV/JSON « lisible »). `money` en mode `split` : seul le montant ici, la devise
 * étant écrite par l'appelant dans une colonne `<clé>_currency`.
 */
export const formatValue = (value: CellValue, type: ColumnType, options: FormatOptions, enumLabels?: Readonly<Record<string, string>>): string => {
  if (value === null || value === undefined) return "";
  switch (type) {
    case "bool": {
      const words = BOOL_WORDS[options.locale];
      const truthy = value === true || value === "true" || value === 1;
      return options.bool === "10" ? (truthy ? "1" : "0") : options.bool === "truefalse" ? (truthy ? words[2] : words[3]) : truthy ? words[0] : words[1];
    }
    case "date":
    case "datetime":
      return finish(formatDateValue(value, type, options), options);
    case "int":
    case "decimal":
    case "percent": {
      const raw = typeof value === "number" || typeof value === "bigint" ? numberToDecimalString(value) : String(value);
      return finish(formatDecimalString(raw, options), options);
    }
    case "money": {
      if (isMoney(value)) {
        const amount = formatDecimalString(value.amount, options, 2);
        return finish(options.money === "split" ? amount : `${amount} ${value.currency}`, options);
      }
      const raw = typeof value === "number" || typeof value === "bigint" ? numberToDecimalString(value) : String(value);
      return finish(formatDecimalString(raw, options, 2), options);
    }
    case "enum":
      return enumLabels?.[String(value)] ?? String(value);
    default:
      return value instanceof Date ? value.toISOString() : String(value);
  }
};

/** Valeur JSON typée (intégrations) : nombres exacts en chaîne pour les montants, ISO 8601 pour les dates. */
export const jsonValue = (value: CellValue, type: ColumnType): unknown => {
  if (value === null || value === undefined) return null;
  if (isMoney(value)) return { amount: value.amount, currency: value.currency };
  if (type === "date" || type === "datetime") {
    const date = asDate(value);
    if (!date) return null;
    if (type === "date" && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    return type === "date" ? date.toISOString().slice(0, 10) : date.toISOString();
  }
  if (typeof value === "bigint") return value.toString();
  if (type === "bool") return value === true || value === "true" || value === 1;
  if ((type === "int" || type === "decimal" || type === "percent") && typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)) return value.includes(".") ? value : Number(value);
  return value instanceof Date ? value.toISOString() : value;
};
