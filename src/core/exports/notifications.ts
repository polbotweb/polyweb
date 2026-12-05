/**
 * Notifications de core/exports et core/imports (registre `core/notifications`) : export prêt (avec
 * lien), échec, planification désactivée après échecs répétés, import simulé / appliqué / en échec /
 * à approuver. Catégorie « exports ». E-mail `exports.ready` : **lien** signé (jeton + session +
 * re-contrôle de permission), pièce jointe seulement si l'organisation l'active (défaut : non).
 */
import { defineEmailTemplate } from "@/core/notifications/email-templates";
import { defineModuleNotifications } from "@/core/notifications/registry";
import type { Locale } from "@i18n/config";

export const EXPORTS_NOTIFICATION_TYPES = {
  ready: "EXPORT_READY",
  failed: "EXPORT_FAILED",
  scheduleDisabled: "SCHEDULE_DISABLED",
  importSimulated: "IMPORT_SIMULATED",
  importApplied: "IMPORT_APPLIED",
  importFailed: "IMPORT_FAILED",
  importApproval: "IMPORT_APPROVAL",
} as const;

export const EXPORT_READY_TEMPLATE = "exports.ready";

type ReadyData = { readonly name: string; readonly rows: number; readonly url: string; readonly expiresAt: string };

const STRINGS: Record<Locale, { subject: string; heading: string; greeting: string; body: string; button: string; extra: string; footnote: string }> = {
  fr: { subject: "Votre export « {name} » est prêt", heading: "Export prêt", greeting: "Bonjour,", body: "Votre export « {name} » ({rows} ligne(s)) est prêt. Le lien exige d'être connecté avec votre compte.", button: "Télécharger", extra: "Lien valable jusqu'au {expiresAt}.", footnote: "Vous recevez cet e-mail car vous avez demandé ou êtes destinataire de cet export." },
  en: { subject: "Your export “{name}” is ready", heading: "Export ready", greeting: "Hello,", body: "Your export “{name}” ({rows} row(s)) is ready. The link requires you to be signed in with your account.", button: "Download", extra: "Link valid until {expiresAt}.", footnote: "You receive this email because you requested or are a recipient of this export." },
  es: { subject: "Su exportación «{name}» está lista", heading: "Exportación lista", greeting: "Hola:", body: "Su exportación «{name}» ({rows} fila(s)) está lista. El enlace requiere iniciar sesión con su cuenta.", button: "Descargar", extra: "Enlace válido hasta el {expiresAt}.", footnote: "Recibe este correo porque solicitó o es destinatario de esta exportación." },
  ar: { subject: "تصديرك «{name}» جاهز", heading: "التصدير جاهز", greeting: "مرحبًا،", body: "تصديرك «{name}» ({rows} صف) جاهز. يتطلب الرابط تسجيل الدخول بحسابك.", button: "تنزيل", extra: "الرابط صالح حتى {expiresAt}.", footnote: "تتلقى هذا البريد لأنك طلبت هذا التصدير أو أنك من مستلميه." },
};
const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);

export const exportReadyEmail = defineEmailTemplate<ReadyData>({
  id: EXPORT_READY_TEMPLATE,
  parse: (d) => (typeof d.name === "string" && typeof d.url === "string" && d.url.startsWith("/") && typeof d.expiresAt === "string" ? { name: d.name.slice(0, 200), rows: Number(d.rows) || 0, url: d.url, expiresAt: d.expiresAt } : null),
  render: (data, ctx) => {
    const s = STRINGS[ctx.locale];
    const values = { name: data.name, rows: String(data.rows), expiresAt: data.expiresAt };
    return { subject: fill(s.subject, values), heading: s.heading, greeting: s.greeting, body: fill(s.body, values), buttonText: s.button, buttonUrl: `${ctx.siteUrl.replace(/\/$/, "")}${data.url}`, extra: fill(s.extra, values), footnote: s.footnote };
  },
});

export const exportsNotifications = defineModuleNotifications(
  "exports",
  [
    { type: EXPORTS_NOTIFICATION_TYPES.ready, category: "exports", channels: ["in_app", "email"] as const, emailTemplate: EXPORT_READY_TEMPLATE },
    ...[EXPORTS_NOTIFICATION_TYPES.failed, EXPORTS_NOTIFICATION_TYPES.scheduleDisabled, EXPORTS_NOTIFICATION_TYPES.importSimulated, EXPORTS_NOTIFICATION_TYPES.importApplied, EXPORTS_NOTIFICATION_TYPES.importFailed, EXPORTS_NOTIFICATION_TYPES.importApproval]
      .map((type) => ({ type, category: "exports", channels: ["in_app"] as const })),
  ],
  [exportReadyEmail],
);
