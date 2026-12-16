/**
 * Revalidation des filtres d'un export contre la définition de liste (E6) : seules les clés
 * déclarées, les valeurs autorisées (select / multi-select), les dates AAAA-MM-JJ, les bornes
 * numériques et une recherche bornée (200 car.) passent ; toute autre valeur est ignorée. Le
 * résultat est figé dans le job — jamais l'URL brute. `from`/`to` (plage de dates) et `ids`
 * (sélection de lignes, ≤ 1 000) sont des filtres communs à tous les exports.
 */
import type { AdminResourceListDefinition } from "@/core/admin/filter-contract";

export type FilterValue = string | readonly string[] | boolean | { readonly min?: number; readonly max?: number };
export type ValidFilters = Readonly<Record<string, FilterValue>>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_IDS = 1_000;

type Raw = URLSearchParams | Readonly<Record<string, unknown>>;
const getAll = (raw: Raw, key: string): string[] => {
  if (raw instanceof URLSearchParams) return raw.getAll(key);
  const value = (raw as Record<string, unknown>)[key];
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string");
  return typeof value === "string" ? [value] : typeof value === "boolean" || typeof value === "number" ? [String(value)] : [];
};

export const validateFilters = (list: AdminResourceListDefinition | undefined, raw: Raw, options: { readonly dateFilter?: boolean } = {}): ValidFilters => {
  const out: Record<string, FilterValue> = {};
  for (const filter of list?.filters ?? []) {
    const values = getAll(raw, filter.queryParam).map((v) => v.trim()).filter(Boolean);
    if (!values.length) continue;
    switch (filter.kind) {
      case "search": out[filter.id] = values[0]!.slice(0, 200); break;
      case "select": if (!filter.options || filter.options.includes(values[0]!)) out[filter.id] = values[0]!.slice(0, 120); break;
      case "multi-select": {
        const allowed = values.flatMap((v) => v.split(",")).filter((v) => !filter.options || filter.options.includes(v)).slice(0, 50);
        if (allowed.length) out[filter.id] = allowed;
        break;
      }
      case "boolean": if (values[0] === "true" || values[0] === "false" || values[0] === "1" || values[0] === "0") out[filter.id] = values[0] === "true" || values[0] === "1"; break;
      case "date": if (DATE.test(values[0]!)) out[filter.id] = values[0]!; break;
      case "number-range": {
        const [minRaw, maxRaw] = values[0]!.split("..");
        const clamp = (n: number) => Math.min(Math.max(n, filter.min ?? -Number.MAX_SAFE_INTEGER), filter.max ?? Number.MAX_SAFE_INTEGER);
        const min = minRaw ? Number(minRaw) : undefined;
        const max = maxRaw ? Number(maxRaw) : undefined;
        const range = { ...(min !== undefined && Number.isFinite(min) ? { min: clamp(min) } : {}), ...(max !== undefined && Number.isFinite(max) ? { max: clamp(max) } : {}) };
        if (Object.keys(range).length) out[filter.id] = range;
        break;
      }
    }
  }
  if (options.dateFilter !== false) {
    const [from] = getAll(raw, "from");
    const [to] = getAll(raw, "to");
    if (from && DATE.test(from)) out.from = from;
    if (to && DATE.test(to)) out.to = to;
  }
  const ids = getAll(raw, "ids").flatMap((v) => v.split(",")).filter((v) => ID.test(v)).slice(0, MAX_IDS);
  if (ids.length) out.ids = ids;
  return out;
};

export const filterString = (filters: ValidFilters, key: string): string | null => (typeof filters[key] === "string" ? (filters[key] as string) : null);
export const filterList = (filters: ValidFilters, key: string): readonly string[] => (Array.isArray(filters[key]) ? (filters[key] as readonly string[]) : []);
export const filterBool = (filters: ValidFilters, key: string): boolean | null => (typeof filters[key] === "boolean" ? (filters[key] as boolean) : null);
