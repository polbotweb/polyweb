/**
 * core/exports — types du registre déclaratif d'exports (E1) et des options de format (E3).
 * Aucun import serveur : partagé par le moteur, les pages et les tests de contrat.
 */
export const EXPORT_LOCALES = ["fr", "en", "es", "ar"] as const;
export type ExportLocale = (typeof EXPORT_LOCALES)[number];
/** Libellé dans les 4 langues (test de contrat : aucune langue manquante). */
export type Labels = Readonly<Record<ExportLocale, string>>;

export const COLUMN_TYPES = ["text", "int", "decimal", "money", "percent", "date", "datetime", "bool", "enum", "id", "phone", "email"] as const;
export type ColumnType = (typeof COLUMN_TYPES)[number];

/** Sensibilité d'une colonne (E10) : `personal` / `financial` exigent `exports:pii`. */
export const PII_LEVELS = ["none", "personal", "financial"] as const;
export type PiiLevel = (typeof PII_LEVELS)[number];

/** Montant exact (chaîne décimale, jamais de flottant) et sa devise ISO 4217. */
export interface MoneyValue {
  readonly amount: string;
  readonly currency: string;
}

export type CellValue = string | number | bigint | boolean | Date | MoneyValue | null | undefined;

export interface ExportColumn<Row = Record<string, unknown>> {
  readonly key: string;
  readonly label: Labels;
  readonly type: ColumnType;
  readonly pii?: PiiLevel;
  /** Sélectionnée par défaut (modèle « Complet » = toutes ; « Compact » = celles-ci). */
  readonly default?: boolean;
  /** Libellés des valeurs d'une énumération (sinon la valeur brute). */
  readonly enumLabels?: Readonly<Record<string, Labels>>;
  readonly value: (row: Row) => CellValue;
}

export const EXPORT_FORMATS = ["csv", "xlsx", "ods", "json", "ndjson"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];
/** `zip` : pack multi-entités (E2), chaque entité dans le format choisi. */
export const PACK_FORMAT = "zip" as const;

export const CSV_DELIMITERS = [";", ",", "\t", "|"] as const;
export const CSV_ENCODINGS = ["utf8bom", "utf8", "windows1252", "iso885915", "utf16le"] as const;
export type CsvEncoding = (typeof CSV_ENCODINGS)[number];
export const HEADER_MODES = ["labels", "keys", "none"] as const;
export const DATE_FORMATS = ["iso", "dmy", "mdy", "long"] as const;
export const THOUSANDS = ["", " ", "\u00a0", ".", ",", "'"] as const;
export const BOOL_STYLES = ["yesno", "10", "truefalse"] as const;
export const MONEY_MODES = ["single", "split"] as const;
export const DIGIT_STYLES = ["latn", "arab"] as const;
export const UNREPRESENTABLE = ["replace", "fail"] as const;
export const PII_POLICIES = ["omit", "mask", "pseudonymize"] as const;
export type PiiPolicy = (typeof PII_POLICIES)[number];

export interface FormatOptions {
  readonly locale: ExportLocale;
  readonly delimiter: (typeof CSV_DELIMITERS)[number];
  readonly encoding: CsvEncoding;
  readonly unrepresentable: (typeof UNREPRESENTABLE)[number];
  readonly eol: "crlf" | "lf";
  readonly quoting: "minimal" | "all";
  readonly header: (typeof HEADER_MODES)[number];
  readonly decimal: "," | ".";
  readonly thousands: (typeof THOUSANDS)[number];
  readonly dateFormat: (typeof DATE_FORMATS)[number];
  readonly timeZone: string;
  readonly digits: (typeof DIGIT_STYLES)[number];
  readonly money: (typeof MONEY_MODES)[number];
  readonly bool: (typeof BOOL_STYLES)[number];
}

/** Défauts sensés par langue de l'organisation (E3), modifiables par réglage et par modèle. */
export const defaultFormatOptions = (locale: ExportLocale, timeZone = "Europe/Paris"): FormatOptions => {
  const comma = locale === "fr" || locale === "es";
  return {
    locale,
    delimiter: comma ? ";" : ",",
    encoding: "utf8bom",
    unrepresentable: "replace",
    eol: "crlf",
    quoting: "minimal",
    header: "labels",
    decimal: comma ? "," : ".",
    thousands: "",
    dateFormat: comma ? "dmy" : "iso",
    timeZone,
    digits: "latn",
    money: "single",
    bool: "yesno",
  };
};

/** Colonne résolue pour l'écriture (libellé localisé, éventuellement renommé par un modèle). */
export interface ResolvedColumn {
  readonly key: string;
  readonly header: string;
  readonly type: ColumnType;
  readonly enumLabels?: Readonly<Record<string, string>>;
}

export interface SheetSpec {
  readonly name: string;
  readonly columns: readonly ResolvedColumn[];
  readonly rtl: boolean;
}

export const isMoney = (value: unknown): value is MoneyValue =>
  typeof value === "object" && value !== null && !(value instanceof Date) && typeof (value as MoneyValue).amount === "string" && typeof (value as MoneyValue).currency === "string";

export const labelOf = (labels: Labels, locale: string): string => labels[(EXPORT_LOCALES as readonly string[]).includes(locale) ? (locale as ExportLocale) : "fr"] || labels.fr;
