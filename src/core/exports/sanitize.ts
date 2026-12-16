/**
 * Anti-injection de formules **unique et centralisée** (E10, OWASP « CSV injection ») et nettoyage
 * des cellules texte, pour tous les formats :
 * - caractères de contrôle (sauf tab/LF/CR utiles au contenu) et marques bidirectionnelles
 *   (U+202A–202E, U+2066–2069, U+200E/F, U+061C) supprimés : pas d'inversion visuelle trompeuse ;
 * - longueur bornée à 32 767 caractères (limite d'une cellule Excel) ;
 * - CSV : toute cellule texte commençant par `=`, `+`, `-`, `@`, tabulation ou retour chariot est
 *   préfixée d'une apostrophe. Exemptions limitées : cellule *typée* nombre (jamais une chaîne qui
 *   ressemble à un nombre), téléphone typé au format international (`+33 6 12…`).
 * XLSX/ODS : les textes sont des cellules chaîne (`inlineStr` / `office:value-type="string"`),
 * structurellement non évaluables — jamais de formule écrite.
 */
export const MAX_CELL_LENGTH = 32_767;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const BIDI = /[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g;
const DANGEROUS = /^[=+\-@\t\r]/;
const PHONE = /^\+\d[\d\s().-]{3,30}$/;

/** Nettoyage commun à tous les formats (contrôle, bidi, longueur). */
export const cleanText = (value: string): string => {
  const cleaned = value.replace(CONTROL, "").replace(BIDI, "");
  return cleaned.length > MAX_CELL_LENGTH ? cleaned.slice(0, MAX_CELL_LENGTH) : cleaned;
};

/** Neutralise une cellule texte de tableur (CSV). `kind = "phone"` autorise `+33 …`. */
export const neutralizeFormula = (value: string, kind: "text" | "phone" = "text"): string => {
  if (!DANGEROUS.test(value)) return value;
  if (kind === "phone" && PHONE.test(value)) return value;
  return `'${value}`;
};

export const safeTextCell = (value: string, kind: "text" | "phone" = "text"): string => {
  const cleaned = cleanText(value);
  const result = neutralizeFormula(cleaned, kind);
  return result.length > MAX_CELL_LENGTH ? result.slice(0, MAX_CELL_LENGTH) : result;
};

/** Nom de fichier sûr pour `Content-Disposition` (ASCII, sans séparateur ni guillemet). */
export const safeFileName = (name: string, fallback = "export"): string => {
  const base = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[.-]+|-+$/g, "").slice(0, 120);
  return base || fallback;
};

export const contentDisposition = (name: string): string => {
  const ascii = safeFileName(name);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(ascii)}`;
};
