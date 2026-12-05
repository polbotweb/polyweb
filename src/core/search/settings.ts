/**
 * Réglages de recherche par organisation (S14) avec défauts sensés. Pur (aucun accès base) :
 * la lecture / écriture est dans `server/settings.ts`.
 */
export const SEARCH_LOCALES = ["fr", "en", "es", "ar"] as const;
export type SearchLocale = (typeof SEARCH_LOCALES)[number];

export interface SearchSettings {
  /** Entités indexées (vide = toutes celles du registre). */
  readonly disabledEntities: readonly string[];
  /** Boost multiplicatif par entité (1 = neutre, 0,1–5). */
  readonly boosts: Readonly<Record<string, number>>;
  /** Configuration Postgres par langue (`french`, `english`, `spanish`, `arabic`, `simple`). */
  readonly regconfig: Readonly<Record<SearchLocale, string>>;
  /** Lemmatisation par langue (false → `simple` + normalisation). */
  readonly stemming: Readonly<Record<SearchLocale, boolean>>;
  readonly snippetLength: number;
  readonly minQueryLength: number;
  /** Seuil de tolérance aux fautes (similarité trigramme mot à mot, 0,1–0,9). */
  readonly typoThreshold: number;
  readonly pageSize: number;
  readonly recencyHalfLifeDays: number;
  readonly analytics: { readonly enabled: boolean; readonly retentionDays: number; readonly respectDnt: boolean };
  /** Actions de la palette Cmd/Ctrl-K (navigation, création) activées. */
  readonly paletteActions: boolean;
}

export const DEFAULT_SEARCH_SETTINGS: SearchSettings = {
  disabledEntities: [],
  boosts: {},
  regconfig: { fr: "french", en: "english", es: "spanish", ar: "arabic" },
  stemming: { fr: true, en: true, es: true, ar: true },
  snippetLength: 160,
  minQueryLength: 2,
  typoThreshold: 0.35,
  pageSize: 20,
  recencyHalfLifeDays: 180,
  analytics: { enabled: true, retentionDays: 90, respectDnt: true },
  paletteActions: true,
};

const REGCONFIGS = new Set(["french", "english", "spanish", "arabic", "simple"]);
const clamp = (n: unknown, min: number, max: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export const resolveSearchSettings = (raw: unknown): SearchSettings => {
  const r = obj(raw);
  const d = DEFAULT_SEARCH_SETTINGS;
  const regconfig = { ...d.regconfig };
  const stemming = { ...d.stemming };
  for (const locale of SEARCH_LOCALES) {
    const c = obj(r.regconfig)[locale];
    if (typeof c === "string" && REGCONFIGS.has(c)) regconfig[locale] = c;
    const s = obj(r.stemming)[locale];
    if (typeof s === "boolean") stemming[locale] = s;
  }
  const boosts: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(r.boosts))) if (/^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/.test(k)) boosts[k] = clamp(v, 0.1, 5, 1);
  const analytics = obj(r.analytics);
  return {
    disabledEntities: Array.isArray(r.disabledEntities) ? r.disabledEntities.filter((e): e is string => typeof e === "string").slice(0, 200) : d.disabledEntities,
    boosts,
    regconfig,
    stemming,
    snippetLength: clamp(r.snippetLength, 60, 400, d.snippetLength),
    minQueryLength: clamp(r.minQueryLength, 1, 5, d.minQueryLength),
    typoThreshold: clamp(r.typoThreshold, 0.1, 0.9, d.typoThreshold),
    pageSize: clamp(r.pageSize, 5, 50, d.pageSize),
    recencyHalfLifeDays: clamp(r.recencyHalfLifeDays, 7, 3650, d.recencyHalfLifeDays),
    analytics: {
      enabled: typeof analytics.enabled === "boolean" ? analytics.enabled : d.analytics.enabled,
      retentionDays: clamp(analytics.retentionDays, 1, 730, d.analytics.retentionDays),
      respectDnt: typeof analytics.respectDnt === "boolean" ? analytics.respectDnt : d.analytics.respectDnt,
    },
    paletteActions: typeof r.paletteActions === "boolean" ? r.paletteActions : d.paletteActions,
  };
};
