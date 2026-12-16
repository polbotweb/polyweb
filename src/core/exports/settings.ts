/**
 * Réglages d'export / import par organisation (E13), avec défauts sensés : tout ce qui peut varier
 * selon le métier est réglable (« prêt-à-porter sur mesure »). Pur : valide et complète un JSON
 * stocké (`export_settings.config`), toute valeur hors bornes revient au défaut.
 */
import { BOOL_STYLES, CSV_DELIMITERS, CSV_ENCODINGS, DATE_FORMATS, DIGIT_STYLES, EXPORT_FORMATS, EXPORT_LOCALES, HEADER_MODES, MONEY_MODES, PII_POLICIES, THOUSANDS, UNREPRESENTABLE, defaultFormatOptions, type ExportFormat, type ExportLocale, type FormatOptions, type PiiPolicy } from "./types";

export interface ExportSettings {
  readonly defaultFormat: ExportFormat;
  readonly timeZone: string;
  /** Défauts de format par langue de l'utilisateur. */
  readonly formats: Readonly<Record<ExportLocale, FormatOptions>>;
  readonly syncMaxRows: number;
  readonly syncMaxBytes: number;
  readonly maxRows: number;
  readonly maxBytes: number;
  readonly pageSize: number;
  readonly maxConcurrentJobs: number;
  readonly maxJobsPerHour: number;
  readonly expiryHours: number;
  readonly maxDownloads: number | null;
  readonly attachments: { readonly enabled: boolean; readonly maxMb: number };
  readonly externalRecipients: boolean;
  readonly piiPolicy: PiiPolicy;
  readonly metadataRetentionDays: number;
  readonly disabledExports: readonly string[];
  readonly api: { readonly enabled: boolean };
  readonly scheduleMaxFailures: number;
  readonly imports: { readonly enabled: boolean; readonly maxRows: number; readonly approvalThreshold: number; readonly batchSize: number };
}

const int = (value: unknown, fallback: number, min: number, max: number): number => {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback);
const bool = (value: unknown, fallback: boolean): boolean => (typeof value === "boolean" ? value : value === "true" ? true : value === "false" ? false : fallback);
const obj = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

export const isValidTimeZone = (tz: unknown): tz is string => {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

/** Options de format validées (champ par champ, défaut de la langue sinon). */
export const resolveFormatOptions = (raw: unknown, locale: ExportLocale, timeZone: string): FormatOptions => {
  const base = defaultFormatOptions(locale, timeZone);
  const o = obj(raw);
  return {
    locale,
    delimiter: oneOf(o.delimiter, CSV_DELIMITERS, base.delimiter),
    encoding: oneOf(o.encoding, CSV_ENCODINGS, base.encoding),
    unrepresentable: oneOf(o.unrepresentable, UNREPRESENTABLE, base.unrepresentable),
    eol: oneOf(o.eol, ["crlf", "lf"] as const, base.eol),
    quoting: oneOf(o.quoting, ["minimal", "all"] as const, base.quoting),
    header: oneOf(o.header, HEADER_MODES, base.header),
    decimal: oneOf(o.decimal, [",", "."] as const, base.decimal),
    thousands: oneOf(o.thousands, THOUSANDS, base.thousands),
    dateFormat: oneOf(o.dateFormat, DATE_FORMATS, base.dateFormat),
    timeZone: isValidTimeZone(o.timeZone) ? o.timeZone : timeZone,
    digits: oneOf(o.digits, DIGIT_STYLES, base.digits),
    money: oneOf(o.money, MONEY_MODES, base.money),
    bool: oneOf(o.bool, BOOL_STYLES, base.bool),
  };
};

export const resolveExportSettings = (raw: unknown): ExportSettings => {
  const o = obj(raw);
  const timeZone = isValidTimeZone(o.timeZone) ? o.timeZone : "Europe/Paris";
  const formatsRaw = obj(o.formats);
  const formats = Object.fromEntries(EXPORT_LOCALES.map((locale) => [locale, resolveFormatOptions(formatsRaw[locale], locale, timeZone)])) as Record<ExportLocale, FormatOptions>;
  const attachments = obj(o.attachments);
  const imports = obj(o.imports);
  const maxDownloads = o.maxDownloads === null || o.maxDownloads === undefined || o.maxDownloads === "" ? null : int(o.maxDownloads, 0, 1, 1_000) || null;
  return {
    defaultFormat: oneOf(o.defaultFormat, EXPORT_FORMATS, "xlsx"),
    timeZone,
    formats,
    syncMaxRows: int(o.syncMaxRows, 5_000, 100, 50_000),
    syncMaxBytes: int(o.syncMaxBytes, 10 * 1024 * 1024, 1024 * 1024, 100 * 1024 * 1024),
    maxRows: int(o.maxRows, 1_000_000, 1_000, 5_000_000),
    maxBytes: int(o.maxBytes, 500 * 1024 * 1024, 10 * 1024 * 1024, 2 * 1024 * 1024 * 1024),
    pageSize: int(o.pageSize, 1_000, 100, 5_000),
    maxConcurrentJobs: int(o.maxConcurrentJobs, 2, 1, 10),
    maxJobsPerHour: int(o.maxJobsPerHour, 30, 1, 500),
    expiryHours: int(o.expiryHours, 168, 1, 720),
    maxDownloads,
    attachments: { enabled: bool(attachments.enabled, false), maxMb: int(attachments.maxMb, 5, 1, 20) },
    externalRecipients: bool(o.externalRecipients, false),
    piiPolicy: oneOf(o.piiPolicy, PII_POLICIES, "omit"),
    metadataRetentionDays: int(o.metadataRetentionDays, 365, 30, 3_650),
    disabledExports: Array.isArray(o.disabledExports) ? o.disabledExports.filter((v): v is string => typeof v === "string").slice(0, 500) : [],
    api: { enabled: bool(obj(o.api).enabled, false) },
    scheduleMaxFailures: int(o.scheduleMaxFailures, 5, 1, 20),
    imports: { enabled: bool(imports.enabled, true), maxRows: int(imports.maxRows, 100_000, 100, 500_000), approvalThreshold: int(imports.approvalThreshold, 1_000, 0, 500_000), batchSize: int(imports.batchSize, 500, 50, 5_000) },
  };
};

export const DEFAULT_EXPORT_SETTINGS = resolveExportSettings({});
