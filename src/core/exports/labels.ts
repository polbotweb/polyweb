/**
 * Libellés i18n (fr/en/es/ar) des colonnes et valeurs d'énumération des exports (E1/E12).
 * Une colonne prend d'abord le libellé exact de sa clé (`KEY_LABELS`), sinon un libellé composé
 * mot à mot (`WORDS`, ordre inversé en fr/es/ar : « customerName » → « Nom client »). Un mot
 * inconnu fait échouer l'enregistrement de l'export (fail-fast, test de complétude).
 */
import type { Labels } from "./types";
import { KEY_LABELS, WORDS, ENUM_LABELS } from "./labels-data";

export const L = (fr: string, en: string, es: string, ar: string): Labels => ({ fr, en, es, ar });

export const splitKey = (key: string): string[] =>
  key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[\s_]+/).filter(Boolean).map((w) => w.toLowerCase());

export class MissingLabelError extends Error {}

/** Mode audit (scripts / tests de complétude) : collecte les mots manquants au lieu d'échouer. */
export const labelAudit = { enabled: false, missing: new Map<string, Set<string>>() };

const capitalize = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

export const columnLabel = (key: string): Labels => {
  const exact = KEY_LABELS[key];
  if (exact) return exact;
  const words = splitKey(key);
  const missing = words.filter((w) => !WORDS[w]);
  if (missing.length && labelAudit.enabled) {
    for (const w of missing) labelAudit.missing.set(w, (labelAudit.missing.get(w) ?? new Set()).add(key));
    return { fr: key, en: key, es: key, ar: key };
  }
  if (missing.length) throw new MissingLabelError(`[exports] libellé manquant pour la colonne « ${key} » (mots : ${missing.join(", ")})`);
  const parts = words.map((w) => WORDS[w]!);
  const join = (locale: keyof Labels, reverse: boolean) => capitalize((reverse ? [...parts].reverse() : parts).map((p) => p[locale]).join(" "));
  return { en: join("en", false), fr: join("fr", true), es: join("es", true), ar: join("ar", true) };
};

/** Libellés des valeurs d'énumération connues (les autres restent brutes, lisibles). */
export const enumLabelsFor = (values: readonly string[]): Readonly<Record<string, Labels>> => {
  const out: Record<string, Labels> = {};
  for (const value of values) {
    const labels = ENUM_LABELS[value] ?? ENUM_LABELS[value.toUpperCase()];
    if (labels) out[value] = labels;
  }
  return out;
};
