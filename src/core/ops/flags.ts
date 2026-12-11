/**
 * Drapeaux d'exploitation déclaratifs (H17) : clé, module, défaut, portées, règle de combinaison
 * plateforme ↔ organisation et libellés fr/en/es/ar. Un module peut déclarer ses propres drapeaux
 * avec `registerOpsFlag` (même esprit que les registres d'exports et de recherche).
 *
 * Combinaison :
 * - `any` (ex. `maintenance`) : actif si la plateforme OU l'organisation l'active ;
 * - `all` (interrupteurs : `payments`, `plugins`) : actif seulement si la plateforme ET
 *   l'organisation le laissent actif (la plateforme peut tout couper, l'organisation pour elle).
 */
import type { Locale } from "@/i18n/config";

export type OpsFlagScope = "platform" | "organization";
export interface OpsFlagLabel { readonly label: string; readonly description: string }
export interface OpsFlagDefinition {
  readonly key: string;
  readonly module: string;
  readonly default: boolean;
  readonly scopes: readonly OpsFlagScope[];
  readonly combine: "any" | "all";
  readonly labels: Readonly<Record<Locale, OpsFlagLabel>>;
}

const registry = new Map<string, OpsFlagDefinition>();

export function registerOpsFlag(definition: OpsFlagDefinition): void {
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(definition.key)) throw new Error(`Clé de drapeau invalide : ${definition.key}`);
  if (definition.scopes.length === 0) throw new Error(`Drapeau sans portée : ${definition.key}`);
  registry.set(definition.key, definition);
}

export const listOpsFlags = (scope?: OpsFlagScope): OpsFlagDefinition[] =>
  [...registry.values()].filter((f) => !scope || f.scopes.includes(scope)).sort((a, b) => a.key.localeCompare(b.key));
export const getOpsFlag = (key: string) => registry.get(key);

registerOpsFlag({
  key: "maintenance", module: "core", default: false, scopes: ["platform", "organization"], combine: "any",
  labels: {
    fr: { label: "Mode maintenance", description: "Pages publiques remplacées par une page 503 localisée (Retry-After), sonde /ready en échec, tâches planifiées en pause sauf exploitation. Les administrateurs gardent l’accès." },
    en: { label: "Maintenance mode", description: "Public pages replaced by a localized 503 page (Retry-After), /ready probe failing, scheduled jobs paused except operations. Administrators keep access." },
    es: { label: "Modo mantenimiento", description: "Las páginas públicas se sustituyen por una página 503 localizada (Retry-After), la sonda /ready falla y las tareas programadas se pausan salvo las de operación. Los administradores conservan el acceso." },
    ar: { label: "وضع الصيانة", description: "تُستبدل الصفحات العامة بصفحة 503 مترجمة (Retry-After)، ويفشل فحص /ready، وتتوقف المهام المجدولة باستثناء مهام التشغيل. يحتفظ المسؤولون بإمكانية الوصول." },
  },
});
registerOpsFlag({
  key: "payments", module: "core", default: true, scopes: ["platform", "organization"], combine: "all",
  labels: {
    fr: { label: "Paiements en ligne", description: "Autorise le démarrage de nouveaux paiements (les webhooks et remboursements en cours continuent)." },
    en: { label: "Online payments", description: "Allows new payments to start (webhooks and pending refunds keep running)." },
    es: { label: "Pagos en línea", description: "Permite iniciar nuevos pagos (los webhooks y reembolsos en curso continúan)." },
    ar: { label: "المدفوعات الإلكترونية", description: "يسمح ببدء مدفوعات جديدة (تستمر خطافات الويب والمبالغ المستردة الجارية)." },
  },
});
registerOpsFlag({
  key: "public_signups", module: "core", default: true, scopes: ["platform"], combine: "all",
  labels: {
    fr: { label: "Inscriptions publiques", description: "Autorise la création de compte par le formulaire public (les invitations restent possibles)." },
    en: { label: "Public sign-ups", description: "Allows account creation through the public form (invitations remain possible)." },
    es: { label: "Registros públicos", description: "Permite crear cuentas desde el formulario público (las invitaciones siguen siendo posibles)." },
    ar: { label: "التسجيل العام", description: "يسمح بإنشاء الحسابات عبر النموذج العام (تبقى الدعوات ممكنة)." },
  },
});
registerOpsFlag({
  key: "plugins", module: "core", default: true, scopes: ["platform", "organization"], combine: "all",
  labels: {
    fr: { label: "Extensions", description: "Exécute les extensions installées (hooks d’événements). Désactivé : les événements ne sont plus transmis aux extensions." },
    en: { label: "Plugins", description: "Runs installed plugins (event hooks). Disabled: events are no longer passed to plugins." },
    es: { label: "Extensiones", description: "Ejecuta las extensiones instaladas (hooks de eventos). Desactivado: los eventos ya no se envían a las extensiones." },
    ar: { label: "الإضافات", description: "يشغّل الإضافات المثبتة (خطافات الأحداث). عند التعطيل لا تُرسل الأحداث إلى الإضافات." },
  },
});

/** Valeur effective d'un drapeau d'après les surcharges plateforme et organisation. */
export function resolveFlag(key: string, platform: Readonly<Record<string, boolean>>, organization: Readonly<Record<string, boolean>> | null): boolean {
  const def = registry.get(key);
  if (!def) return false;
  const p = def.scopes.includes("platform") && typeof platform[key] === "boolean" ? platform[key]! : def.default;
  if (!organization || !def.scopes.includes("organization")) return p;
  const o = typeof organization[key] === "boolean" ? organization[key]! : def.combine === "any" ? false : def.default;
  return def.combine === "any" ? p || o : p && o;
}
