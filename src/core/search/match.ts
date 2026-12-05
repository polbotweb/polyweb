/**
 * Helper unique de recherche textuelle des listes (S12) — remplace les `ILIKE '%q%'` maison :
 * insensible à la casse ET aux accents (`search_norm` = lower + unaccent, migration 0059), tolérant
 * aux fautes (`word_similarity` pg_trgm, seuil réglable) et classable (`textRank`). L'entrée est
 * assainie (jokers LIKE échappés, longueur bornée) : aucune injection LIKE / SQL possible.
 */
import { sql, type SQL } from "drizzle-orm";
import type { AnyColumn } from "drizzle-orm";

export const MAX_QUERY_LENGTH = 200;
/** Seuil de similarité mot à mot (0–1) au-delà duquel une faute de frappe est tolérée. */
export const DEFAULT_TYPO_THRESHOLD = 0.45;

/** Normalisation JS équivalente à `search_norm` pour l'affichage / la comparaison côté serveur. */
export const normalizeQuery = (q: string): string =>
  q.normalize("NFKD").replace(/\p{M}+/gu, "").replace(/[\u0640]/g, "").replace(/[\u0671]/g, "\u0627").replace(/\u0649/g, "\u064A").replace(/\u0629/g, "\u0647").toLowerCase().replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);

export const escapeLike = (value: string): string => value.replace(/[\\%_]/g, (c) => `\\${c}`);

type Field = AnyColumn | SQL;
const haystack = (fields: readonly Field[]): SQL =>
  sql`search_norm(${sql.join(fields.map((f) => sql`coalesce(${f}::text, '')`), sql` || ' ' || `)})`;

/**
 * Condition de correspondance : sous-chaîne sans accents OU mot proche (fautes de frappe) dès 3 car.
 * Une requête contenant un chiffre est traitée comme un identifiant (n° de commande, de facture,
 * code, e-mail…) : sous-chaîne exacte seulement — « CMD-0012 » ne doit pas ramener « CMD-0013 ».
 * Renvoie `undefined` pour une requête vide (aucun filtre).
 */
export const textMatch = (fields: readonly Field[], raw: string | null | undefined, options: { readonly typos?: boolean; readonly threshold?: number } = {}): SQL | undefined => {
  const q = (raw ?? "").trim().slice(0, MAX_QUERY_LENGTH);
  if (!q || !fields.length) return undefined;
  const text = haystack(fields);
  const like = sql`${text} like '%' || ${escapeLike(normalizeQuery(q))} || '%' escape '\\'`;
  if (options.typos === false || q.length < 3 || /\p{N}/u.test(q)) return like;
  const threshold = options.threshold ?? DEFAULT_TYPO_THRESHOLD;
  return sql`(${like} or word_similarity(search_norm(${q}), ${text}) >= ${threshold})`;
};

/** Score de pertinence (0–1+) pour trier une liste filtrée par `textMatch`. */
export const textRank = (fields: readonly Field[], raw: string): SQL<number> => {
  const q = raw.trim().slice(0, MAX_QUERY_LENGTH);
  const text = haystack(fields);
  return sql<number>`(case when ${text} like ${escapeLike(normalizeQuery(q))} || '%' escape '\\' then 1 else 0 end + word_similarity(search_norm(${q}), ${text}))`;
};
