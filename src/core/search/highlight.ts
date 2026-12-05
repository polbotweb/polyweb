/**
 * Extraits et surlignage sûrs (S4) : le texte est échappé AVANT l'insertion de `<mark>`, la
 * correspondance est insensible aux accents / à la casse (même normalisation que `search_norm`).
 */
import { normalizeQuery } from "./match";

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);

/** Termes de la requête (≥ 2 caractères, normalisés, dédoublonnés, au plus 8). */
export const queryTerms = (q: string): string[] => [...new Set(normalizeQuery(q).split(/[^\p{L}\p{N}@.\-_]+/u).filter((t) => t.length >= 2))].slice(0, 8);

/** Normalise caractère par caractère en gardant la correspondance d'index avec l'original. */
const foldWithMap = (text: string) => {
  let folded = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const n = normalizeQuery(text[i]!) || (text[i] === " " ? " " : "");
    for (const ch of n) { folded += ch; map.push(i); }
  }
  return { folded, map };
};

/** Plages [début, fin) des termes dans `text`, fusionnées. */
export const matchRanges = (text: string, terms: readonly string[]): [number, number][] => {
  if (!text || !terms.length) return [];
  const { folded, map } = foldWithMap(text);
  const ranges: [number, number][] = [];
  for (const term of terms) {
    let from = 0;
    for (;;) {
      const at = folded.indexOf(term, from);
      if (at < 0) break;
      ranges.push([map[at]!, (map[at + term.length - 1] ?? text.length - 1) + 1]);
      from = at + term.length;
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  return merged;
};

/** HTML sûr : texte échappé, termes entourés de `<mark>`. */
export const highlight = (text: string | null | undefined, terms: readonly string[]): string => {
  const value = text ?? "";
  const ranges = matchRanges(value, terms);
  let out = "";
  let at = 0;
  for (const [s, e] of ranges) {
    out += escapeHtml(value.slice(at, s)) + "<mark>" + escapeHtml(value.slice(s, e)) + "</mark>";
    at = e;
  }
  return out + escapeHtml(value.slice(at));
};

/** Extrait de `length` caractères centré sur la première correspondance, surligné. */
export const snippet = (text: string | null | undefined, terms: readonly string[], length = 160): string => {
  const value = (text ?? "").replace(/\s+/g, " ").trim();
  if (value.length <= length) return highlight(value, terms);
  const first = matchRanges(value, terms)[0];
  const start = first ? Math.max(0, Math.min(first[0] - Math.floor(length / 3), value.length - length)) : 0;
  const cut = value.slice(start, start + length);
  return (start > 0 ? "… " : "") + highlight(cut, terms) + (start + length < value.length ? " …" : "");
};

/** Masque e-mails et téléphones (sous-titres sensibles sans permission PII). */
export const maskPii = (text: string | null | undefined): string | null => {
  if (text == null) return null;
  return text
    .replace(/([\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]*@([\p{L}\p{N}.-]+)/gu, "$1•••@$2")
    .replace(/\+?\d[\d .-]{6,}\d/g, (m) => m.slice(0, 3) + "•••" + m.slice(-2))
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9 ]{10,30}\b/g, (m) => m.slice(0, 4) + " •••• " + m.replace(/\s/g, "").slice(-4));
};

const UNESC: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
/** Découpe un extrait surligné (sortie de `highlight`/`snippet`) en segments texte, sans HTML. */
export const markParts = (html: string): { readonly text: string; readonly mark: boolean }[] =>
  html.split(/(<mark>[\s\S]*?<\/mark>)/).filter(Boolean).map((part) => {
    const mark = part.startsWith("<mark>");
    const raw = mark ? part.slice(6, -7) : part;
    // `highlight`/`snippet` échappent tout le texte : les seules balises possibles sont <mark>.
    return { text: raw.replace(/<\/?mark>/g, "").replace(/&(amp|lt|gt|quot|#39);/g, (m) => UNESC[m]!), mark };
  });
