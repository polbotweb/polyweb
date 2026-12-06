/**
 * Réglages d'exploitation et de sécurité (H1, H4, H7, H9, H11, H13, H17, H18) : « prêt-à-porter sur
 * mesure ». Pur : valide un JSON stocké (`ops_settings.config`) champ par champ ; toute valeur absente
 * ou hors bornes revient au défaut (plateforme) ou à la valeur héritée (organisation).
 *
 * Héritage plateforme → organisation :
 * - sections héritées puis surchargées : `maintenance`, `media`, `deliverability`, `retention`,
 *   `rateLimits`, `escalation`, `security.sessionMaxDays` (plafonnée par la plateforme) et `cspReporting` ;
 * - non héritée : `security.requireTwoFactor` (chaque portée décide pour elle-même, `off` par défaut —
 *   décision D4 : la 2FA n'est jamais imposée d'office) ;
 * - réservées à la plateforme : `health`, `backup`, `dataExport`, `cache` ;
 * - drapeaux : voir `flags.ts` (`resolveFlag`).
 */
import { LOCALES, type Locale } from "@/i18n/config";

export const TWO_FACTOR_REQUIREMENTS = ["off", "admins", "all"] as const;
export type TwoFactorRequirement = (typeof TWO_FACTOR_REQUIREMENTS)[number];
export const CSP_REPORTING = ["auto", "on", "off"] as const;
export const DMARC_POLICIES = ["none", "quarantine", "reject"] as const;
export type DmarcPolicy = (typeof DMARC_POLICIES)[number];
export const BACKUP_ENCRYPTION = ["auto", "age", "gpg", "off"] as const;

export interface RateLimitOverride { readonly window: number; readonly max: number }
export interface OpsSettings {
  readonly security: {
    readonly requireTwoFactor: TwoFactorRequirement;
    /** Date d'activation de l'exigence (ISO) : point de départ du délai de grâce. */
    readonly requireTwoFactorSince: string | null;
    readonly twoFactorGraceDays: number;
    readonly sessionMaxDays: number;
    readonly cspReporting: (typeof CSP_REPORTING)[number];
  };
  readonly maintenance: { readonly message: Readonly<Partial<Record<Locale, string>>>; readonly retryAfterMinutes: number };
  readonly media: { readonly maxUploadMb: number };
  readonly deliverability: {
    readonly domain: string | null;
    readonly dkimSelectors: readonly string[];
    readonly dmarcMinPolicy: DmarcPolicy;
    readonly requireListUnsubscribeSigned: boolean;
  };
  readonly health: { readonly smtpRequired: boolean };
  readonly retention: {
    readonly emailOutboxDays: number;
    readonly webhookDeliveriesDays: number;
    readonly cronRunsDays: number;
    readonly cspReportsDays: number;
    readonly consentProofDays: number;
    readonly personalDataExportHours: number;
    readonly formSubmissionsDays: number;
  };
  readonly rateLimits: Readonly<Record<string, RateLimitOverride>>;
  readonly escalation: { readonly name: string; readonly email: string; readonly phone: string };
  readonly backup: { readonly enabled: boolean; readonly time: string; readonly timeZone: string; readonly keep: number; readonly encryption: (typeof BACKUP_ENCRYPTION)[number] };
  readonly dataExport: { readonly asyncThresholdRows: number };
  /** Cache de bord des pages publiques anonymes (H14) ; 0 = désactivé. */
  readonly cache: { readonly publicSMaxAge: number; readonly staleWhileRevalidate: number };
  readonly flags: Readonly<Record<string, boolean>>;
}

/** Bornes (planchers légaux / techniques) exposées à l'admin et aux tests. */
export const OPS_LIMITS = {
  twoFactorGraceDays: [0, 90],
  sessionMaxDays: [1, 30],
  retryAfterMinutes: [1, 1440],
  maxUploadMb: [1, 20],
  emailOutboxDays: [7, 3650],
  webhookDeliveriesDays: [7, 3650],
  cronRunsDays: [7, 3650],
  cspReportsDays: [1, 3650],
  // Preuve du consentement : au moins 13 mois (durée de validité recommandée par la CNIL).
  consentProofDays: [395, 3650],
  personalDataExportHours: [1, 720],
  formSubmissionsDays: [0, 3650],
  backupKeep: [1, 365],
  asyncThresholdRows: [100, 1_000_000],
  publicSMaxAge: [0, 3600],
  staleWhileRevalidate: [0, 86_400],
  rateWindow: [1, 86_400],
  rateMax: [1, 100_000],
} as const;

export const DEFAULT_OPS_SETTINGS: OpsSettings = {
  security: { requireTwoFactor: "off", requireTwoFactorSince: null, twoFactorGraceDays: 7, sessionMaxDays: 7, cspReporting: "auto" },
  maintenance: { message: {}, retryAfterMinutes: 30 },
  media: { maxUploadMb: 2 },
  deliverability: { domain: null, dkimSelectors: [], dmarcMinPolicy: "quarantine", requireListUnsubscribeSigned: true },
  health: { smtpRequired: false },
  retention: { emailOutboxDays: 90, webhookDeliveriesDays: 90, cronRunsDays: 30, cspReportsDays: 30, consentProofDays: 1825, personalDataExportHours: 72, formSubmissionsDays: 0 },
  rateLimits: {},
  escalation: { name: "", email: "", phone: "" },
  backup: { enabled: true, time: "02:30", timeZone: "Europe/Paris", keep: 14, encryption: "auto" },
  dataExport: { asyncThresholdRows: 5_000 },
  cache: { publicSMaxAge: 60, staleWhileRevalidate: 600 },
  flags: {},
};

const obj = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const has = (o: Record<string, unknown>, k: string) => Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined && o[k] !== "";
const int = (value: unknown, fallback: number, [min, max]: readonly [number, number]): number => {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback);
const bool = (value: unknown, fallback: boolean): boolean => (typeof value === "boolean" ? value : value === "true" || value === "on" ? true : value === "false" || value === "off" ? false : fallback);
const text = (value: unknown, fallback: string, max: number): string => (typeof value === "string" ? value.trim().slice(0, max) : fallback);

export const isTimeZone = (tz: unknown): tz is string => {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
};
export const isHhMm = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const HOST = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export const isDomain = (v: unknown): v is string => typeof v === "string" && HOST.test(v.trim().toLowerCase());
const SELECTOR = /^[a-z0-9](?:[a-z0-9._-]{0,62})$/i;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const SCOPE = /^[a-z][a-z0-9_-]{0,39}$/;

function resolveRateLimits(raw: unknown, base: Readonly<Record<string, RateLimitOverride>>): Record<string, RateLimitOverride> {
  const out: Record<string, RateLimitOverride> = { ...base };
  for (const [scope, value] of Object.entries(obj(raw)).slice(0, 50)) {
    if (!SCOPE.test(scope)) continue;
    if (value === null) { delete out[scope]; continue; }
    const v = obj(value);
    const window = int(v.window, 0, OPS_LIMITS.rateWindow);
    const max = int(v.max, 0, OPS_LIMITS.rateMax);
    if (window && max) out[scope] = { window, max };
  }
  return out;
}

function resolveSection(o: Record<string, unknown>, base: OpsSettings, scope: "platform" | "organization"): OpsSettings {
  const security = obj(o.security);
  const maintenance = obj(o.maintenance);
  const messages = obj(maintenance.message);
  const media = obj(o.media);
  const deliv = obj(o.deliverability);
  const retention = obj(o.retention);
  const escalation = obj(o.escalation);
  const health = obj(o.health);
  const backup = obj(o.backup);
  const dataExport = obj(o.dataExport);
  const cache = obj(o.cache);
  const flags = obj(o.flags);
  const platform = scope === "platform";
  const r = base.retention;
  const sessionMaxDays = int(security.sessionMaxDays, base.security.sessionMaxDays, OPS_LIMITS.sessionMaxDays);
  return {
    security: {
      requireTwoFactor: oneOf(security.requireTwoFactor, TWO_FACTOR_REQUIREMENTS, "off"),
      requireTwoFactorSince: typeof security.requireTwoFactorSince === "string" && !Number.isNaN(Date.parse(security.requireTwoFactorSince)) ? new Date(security.requireTwoFactorSince).toISOString() : null,
      twoFactorGraceDays: int(security.twoFactorGraceDays, platform ? base.security.twoFactorGraceDays : DEFAULT_OPS_SETTINGS.security.twoFactorGraceDays, OPS_LIMITS.twoFactorGraceDays),
      // Une organisation peut raccourcir la durée des sessions, jamais dépasser le plafond plateforme.
      sessionMaxDays: platform ? sessionMaxDays : Math.min(sessionMaxDays, base.security.sessionMaxDays),
      cspReporting: oneOf(security.cspReporting, CSP_REPORTING, base.security.cspReporting),
    },
    maintenance: {
      message: Object.fromEntries(LOCALES.map((l) => [l, has(messages, l) ? text(messages[l], "", 500) : base.maintenance.message[l] ?? ""]).filter(([, v]) => v)) as Partial<Record<Locale, string>>,
      retryAfterMinutes: int(maintenance.retryAfterMinutes, base.maintenance.retryAfterMinutes, OPS_LIMITS.retryAfterMinutes),
    },
    media: { maxUploadMb: int(media.maxUploadMb, base.media.maxUploadMb, OPS_LIMITS.maxUploadMb) },
    deliverability: {
      domain: has(deliv, "domain") ? (isDomain(deliv.domain) ? String(deliv.domain).trim().toLowerCase() : null) : base.deliverability.domain,
      dkimSelectors: Array.isArray(deliv.dkimSelectors)
        ? [...new Set(deliv.dkimSelectors.filter((s): s is string => typeof s === "string" && SELECTOR.test(s.trim())).map((s) => s.trim().toLowerCase()))].slice(0, 5)
        : typeof deliv.dkimSelectors === "string"
          ? [...new Set(deliv.dkimSelectors.split(/[\s,]+/).filter((s) => SELECTOR.test(s)).map((s) => s.toLowerCase()))].slice(0, 5)
          : base.deliverability.dkimSelectors,
      dmarcMinPolicy: oneOf(deliv.dmarcMinPolicy, DMARC_POLICIES, base.deliverability.dmarcMinPolicy),
      requireListUnsubscribeSigned: bool(deliv.requireListUnsubscribeSigned, base.deliverability.requireListUnsubscribeSigned),
    },
    health: platform ? { smtpRequired: bool(health.smtpRequired, base.health.smtpRequired) } : base.health,
    retention: {
      emailOutboxDays: int(retention.emailOutboxDays, r.emailOutboxDays, OPS_LIMITS.emailOutboxDays),
      webhookDeliveriesDays: int(retention.webhookDeliveriesDays, r.webhookDeliveriesDays, OPS_LIMITS.webhookDeliveriesDays),
      cronRunsDays: int(retention.cronRunsDays, r.cronRunsDays, OPS_LIMITS.cronRunsDays),
      cspReportsDays: int(retention.cspReportsDays, r.cspReportsDays, OPS_LIMITS.cspReportsDays),
      consentProofDays: int(retention.consentProofDays, r.consentProofDays, OPS_LIMITS.consentProofDays),
      personalDataExportHours: int(retention.personalDataExportHours, r.personalDataExportHours, OPS_LIMITS.personalDataExportHours),
      formSubmissionsDays: int(retention.formSubmissionsDays, r.formSubmissionsDays, OPS_LIMITS.formSubmissionsDays),
    },
    rateLimits: resolveRateLimits(o.rateLimits, platform ? {} : base.rateLimits),
    escalation: {
      name: has(escalation, "name") ? text(escalation.name, "", 120) : base.escalation.name,
      email: has(escalation, "email") ? (EMAIL.test(String(escalation.email).trim()) ? String(escalation.email).trim().slice(0, 200) : "") : base.escalation.email,
      phone: has(escalation, "phone") ? text(escalation.phone, "", 40).replace(/[^\d+().\s-]/g, "") : base.escalation.phone,
    },
    backup: platform
      ? {
          enabled: bool(backup.enabled, base.backup.enabled),
          time: isHhMm(backup.time) ? backup.time : base.backup.time,
          timeZone: isTimeZone(backup.timeZone) ? backup.timeZone : base.backup.timeZone,
          keep: int(backup.keep, base.backup.keep, OPS_LIMITS.backupKeep),
          encryption: oneOf(backup.encryption, BACKUP_ENCRYPTION, base.backup.encryption),
        }
      : base.backup,
    dataExport: platform ? { asyncThresholdRows: int(dataExport.asyncThresholdRows, base.dataExport.asyncThresholdRows, OPS_LIMITS.asyncThresholdRows) } : base.dataExport,
    cache: platform
      ? { publicSMaxAge: int(cache.publicSMaxAge, base.cache.publicSMaxAge, OPS_LIMITS.publicSMaxAge), staleWhileRevalidate: int(cache.staleWhileRevalidate, base.cache.staleWhileRevalidate, OPS_LIMITS.staleWhileRevalidate) }
      : base.cache,
    flags: Object.fromEntries(Object.entries(flags).filter(([k, v]) => /^[a-z][a-z0-9_]{1,39}$/.test(k) && typeof v === "boolean")) as Record<string, boolean>,
  };
}

/** Réglages de la plateforme (`organization_id` nul). */
export const resolvePlatformOpsSettings = (raw: unknown): OpsSettings => resolveSection(obj(raw), DEFAULT_OPS_SETTINGS, "platform");

/** Réglages effectifs d'une organisation : plateforme résolue, puis surcharges de l'organisation. */
export const resolveOrgOpsSettings = (platformRaw: unknown, orgRaw: unknown): OpsSettings => resolveSection(obj(orgRaw), resolvePlatformOpsSettings(platformRaw), "organization");

/**
 * Normalise un formulaire / JSON saisi en configuration stockable : seules les clés connues et
 * valides sont gardées (le reste est ignoré, jamais stocké tel quel).
 */
export function sanitizeOpsConfig(raw: unknown, scope: "platform" | "organization"): Record<string, unknown> {
  const o = obj(raw);
  const resolved = resolveSection(o, DEFAULT_OPS_SETTINGS, scope);
  const pick = <K extends keyof OpsSettings>(section: K, keys: readonly string[]) => {
    const src = obj(o[section]);
    const out: Record<string, unknown> = {};
    for (const k of keys) if (has(src, k)) out[k] = (resolved[section] as Record<string, unknown>)[k];
    return Object.keys(out).length ? out : undefined;
  };
  const config: Record<string, unknown> = {
    security: pick("security", ["requireTwoFactor", "requireTwoFactorSince", "twoFactorGraceDays", "sessionMaxDays", "cspReporting"]),
    maintenance: pick("maintenance", ["message", "retryAfterMinutes"]),
    media: pick("media", ["maxUploadMb"]),
    deliverability: pick("deliverability", ["domain", "dkimSelectors", "dmarcMinPolicy", "requireListUnsubscribeSigned"]),
    retention: pick("retention", Object.keys(DEFAULT_OPS_SETTINGS.retention)),
    escalation: pick("escalation", ["name", "email", "phone"]),
    rateLimits: Object.keys(resolved.rateLimits).length ? resolved.rateLimits : undefined,
    flags: Object.keys(resolved.flags).length ? resolved.flags : undefined,
    ...(scope === "platform"
      ? { health: pick("health", ["smtpRequired"]), backup: pick("backup", ["enabled", "time", "timeZone", "keep", "encryption"]), dataExport: pick("dataExport", ["asyncThresholdRows"]), cache: pick("cache", ["publicSMaxAge", "staleWhileRevalidate"]) }
      : {}),
  };
  return Object.fromEntries(Object.entries(config).filter(([, v]) => v !== undefined));
}

/** La 2FA est-elle exigée pour ce rôle dans cette portée ? (`owner`/`admin` = rôles d'administration). */
export function twoFactorRequiredFor(requirement: TwoFactorRequirement, role: string | null | undefined): boolean {
  if (requirement === "off" || !role) return false;
  if (requirement === "all") return true;
  return role.split(",").map((r) => r.trim()).some((r) => r === "owner" || r === "admin");
}

/** Fin du délai de grâce (depuis la plus tardive de : activation de l'exigence, entrée dans l'espace). */
export function twoFactorGraceEnds(since: Date, graceDays: number): Date {
  return new Date(since.getTime() + graceDays * 86_400_000);
}
