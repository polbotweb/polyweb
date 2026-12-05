/**
 * Analyse de requête pure (S3/S9) : jetons sûrs, expansion par synonymes, tsquery préfixe.
 * Aucun caractère de l'utilisateur n'atteint `to_tsquery` hors lettres / chiffres.
 */
import { normalizeQuery } from "./match";

export interface SynonymRule {
  readonly term: string;
  readonly synonyms: readonly string[];
  readonly mode: "equivalent" | "oneway";
}

/** Jetons (lettres / chiffres Unicode) normalisés, au plus 10. */
export const tokenize = (q: string): string[] => normalizeQuery(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 10);

const tsWord = (phrase: string, prefix: boolean): string | null => {
  const words = tokenize(phrase);
  if (!words.length) return null;
  return words.map((w, i) => (prefix && i === words.length - 1 ? `${w}:*` : w)).join(" <-> ");
};

/** Variantes d'un jeton selon les règles (équivalence dans les deux sens, sens unique terme → synonymes). */
export const expand = (token: string, rules: readonly SynonymRule[]): string[] => {
  const out = new Set<string>([token]);
  for (const rule of rules) {
    const term = normalizeQuery(rule.term);
    const syns = rule.synonyms.map(normalizeQuery);
    if (term === token) syns.forEach((s) => out.add(s));
    else if (rule.mode === "equivalent" && syns.includes(token)) { out.add(term); syns.forEach((s) => out.add(s)); }
  }
  return [...out].slice(0, 6);
};

/** tsquery : ET entre jetons, OU entre variantes, préfixe sur le dernier jeton. `null` si vide. */
export const buildPrefixTsQuery = (q: string, rules: readonly SynonymRule[] = []): string | null => {
  const tokens = tokenize(q);
  if (!tokens.length) return null;
  const parts = tokens.map((token, i) => {
    const last = i === tokens.length - 1;
    const variants = expand(token, rules).map((v) => tsWord(v, last && v === token)).filter((v): v is string => !!v);
    return variants.length > 1 ? `(${variants.map((v) => `(${v})`).join(" | ")})` : variants[0]!;
  });
  return parts.join(" & ");
};
