/**
 * Export CSV des lignes et écritures (B14) : RFC 4180, séparateur `;` (Excel FR), BOM UTF-8, et
 * neutralisation des formules (OWASP « CSV injection ») : toute cellule commençant par `=`, `+`,
 * `-`, `@`, tabulation ou retour chariot est préfixée d'une apostrophe — sauf un nombre signé pur.
 * Implémentation : dialecte `BANKING_CSV` de `core/exports/legacy-csv` (sortie inchangée).
 */
import { BANKING_CSV, legacyCsv, legacyCsvCell } from "@/core/exports/legacy-csv";

/** Cellule sûre (dialecte banque, anti-injection centralisée de core/exports). */
export const csvCell = (value: string | number | null | undefined): string => legacyCsvCell(value, BANKING_CSV);

export const toCsv = (header: readonly string[], rows: readonly (readonly (string | number | null | undefined)[])[]): string => legacyCsv(header, rows, BANKING_CSV);

/** Montant en unités mineures → décimal à virgule (export FR). */
export const minorToDecimal = (minor: number, exponent = 2): string => {
  const negative = minor < 0;
  const digits = String(Math.abs(minor)).padStart(exponent + 1, "0");
  const value = exponent === 0 ? digits : `${digits.slice(0, -exponent)},${digits.slice(-exponent)}`;
  return negative ? `-${value}` : value;
};
