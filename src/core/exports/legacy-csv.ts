/**
 * Dialectes CSV « historiques » (E12) : les 5 anciens générateurs (banque, audit d'organisation,
 * formulaires, comptabilité générique, audit plateforme hérité) gardent leurs URL et leur sortie
 * octet pour octet — séparateur, guillemets, BOM, fins de ligne, en-tête — mais passent tous par
 * l'anti-injection **centralisée** de `sanitize.ts` (`safeTextCell` : caractères de contrôle et
 * marques bidi retirés, formules `= + - @ tab CR` préfixées d'une apostrophe).
 *
 * Exemption `exemptNumbers` : valeur typée nombre / bigint et chaîne décimale pure signée (`-12,50`)
 * laissées telles quelles — banque (comme avant), comptabilité et audit hérité (qui n'avaient aucune
 * protection : leurs montants restent lisibles). Audit d'organisation et formulaires neutralisaient
 * déjà tout signe initial : inchangé.
 */
import { safeTextCell } from "./sanitize";

export interface LegacyCsvDialect {
  readonly delimiter: string;
  readonly eol: "\r\n" | "\n";
  readonly bom: boolean;
  /** Fin de ligne après la dernière ligne. */
  readonly trailingEol: boolean;
  /** `"all"` : chaque cellule entre guillemets ; sinon, guillemets si le texte correspond au motif. */
  readonly quote: "all" | RegExp;
  /** En-tête passé par le même échappement que les cellules (sinon joint tel quel : clés techniques). */
  readonly escapeHeader: boolean;
  /** Nombres (typés ou décimaux purs) laissés tels quels (sinon `-5` devient `'-5`). */
  readonly exemptNumbers?: boolean;
  /** Conversion d'une valeur non textuelle (défaut : Date → ISO, null/undefined → vide, sinon String). */
  readonly stringify?: (value: unknown) => string;
}

const PURE_NUMBER = /^-?\d+([.,]\d+)?$/;

const defaultStringify = (value: unknown): string => (value instanceof Date ? value.toISOString() : value === null || value === undefined ? "" : String(value));

/** Cellule sûre selon le dialecte. */
export const legacyCsvCell = (value: unknown, dialect: LegacyCsvDialect): string => {
  const raw = (dialect.stringify ?? defaultStringify)(value);
  const typedNumber = typeof value === "number" || typeof value === "bigint";
  const text = dialect.exemptNumbers && (typedNumber || PURE_NUMBER.test(raw)) ? raw : safeTextCell(raw);
  const quoted = dialect.quote === "all" || dialect.quote.test(text);
  return quoted ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Document CSV complet (en mémoire : ces exports historiques sont bornés par leurs appelants). */
export const legacyCsv = (header: readonly string[] | null, rows: Iterable<readonly unknown[]>, dialect: LegacyCsvDialect): string => {
  const lines: string[] = [];
  if (header) lines.push(dialect.escapeHeader ? header.map((h) => legacyCsvCell(h, dialect)).join(dialect.delimiter) : header.join(dialect.delimiter));
  for (const row of rows) lines.push(row.map((value) => legacyCsvCell(value, dialect)).join(dialect.delimiter));
  return `${dialect.bom ? "\uFEFF" : ""}${lines.join(dialect.eol)}${dialect.trailingEol ? dialect.eol : ""}`;
};

/** Banque (B14) : `;`, BOM UTF-8, CRLF, guillemets minimaux. */
export const BANKING_CSV: LegacyCsvDialect = { delimiter: ";", eol: "\r\n", bom: true, trailingEol: true, quote: /[";\r\n]/, escapeHeader: true, exemptNumbers: true };
/** Journal d'audit d'organisation (C6-A) : `,`, BOM, CRLF, cellules toujours entre guillemets, en-tête technique brut. */
export const ORG_AUDIT_CSV: LegacyCsvDialect = { delimiter: ",", eol: "\r\n", bom: true, trailingEol: true, quote: "all", escapeHeader: false };
/** Soumissions de formulaires : `,`, BOM, CRLF, tout entre guillemets ; listes jointes par `; `, objets en JSON. */
export const FORMS_CSV: LegacyCsvDialect = {
  delimiter: ",", eol: "\r\n", bom: true, trailingEol: true, quote: "all", escapeHeader: true,
  stringify: (v) => (v === undefined || v === null ? "" : Array.isArray(v) ? v.join("; ") : typeof v === "object" ? JSON.stringify(v) : String(v)),
};
/** Comptabilité générique : séparateur réglable (`;` par défaut), sans BOM, CRLF, guillemets minimaux. */
export const accountingCsvDialect = (separator = ";"): LegacyCsvDialect => ({ delimiter: separator, eol: "\r\n", bom: false, trailingEol: true, quote: /[",;\r\n]/, escapeHeader: false, exemptNumbers: true });
/** Audit plateforme hérité (`/api/audit-export`) : `,`, LF, sans BOM ni fin de ligne finale. */
export const PLATFORM_AUDIT_CSV: LegacyCsvDialect = { delimiter: ",", eol: "\n", bom: false, trailingEol: false, quote: /[,"\n]/, escapeHeader: false, exemptNumbers: true };
