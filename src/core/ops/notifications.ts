/**
 * Notifications du socle d'exploitation (H12, H18) — module `core`, catégorie « system » :
 * - `PERSONAL_DATA_READY` : export RGPD asynchrone prêt (in-app + e-mail avec lien signé, session exigée) ;
 * - `EVENT_DEAD` : un événement de l'outbox est passé en file morte (administrateurs plateforme) ;
 * - `BACKUP_FAILED` : la sauvegarde planifiée a échoué (administrateurs plateforme).
 */
import { defineEmailTemplate } from "@/core/notifications/email-templates";
import { defineModuleNotifications } from "@/core/notifications/registry";
import type { Locale } from "@i18n/config";

export const OPS_NOTIFICATION_TYPES = { personalDataReady: "PERSONAL_DATA_READY", eventDead: "EVENT_DEAD", backupFailed: "BACKUP_FAILED" } as const;
export const PERSONAL_DATA_READY_TEMPLATE = "privacy.ready";

type ReadyData = { readonly url: string; readonly rows: number; readonly expiresAt: string };
const STRINGS: Record<Locale, { subject: string; heading: string; greeting: string; body: string; button: string; extra: string; footnote: string }> = {
  fr: { subject: "Votre export de données personnelles est prêt", heading: "Vos données sont prêtes", greeting: "Bonjour,", body: "L'export de vos données personnelles ({rows} enregistrement(s)) est prêt. Le lien exige d'être connecté avec votre compte.", button: "Télécharger mes données", extra: "Lien valable jusqu'au {expiresAt}.", footnote: "Vous recevez cet e-mail car vous avez demandé l'export de vos données (RGPD, article 15)." },
  en: { subject: "Your personal data export is ready", heading: "Your data is ready", greeting: "Hello,", body: "Your personal data export ({rows} record(s)) is ready. The link requires you to be signed in with your account.", button: "Download my data", extra: "Link valid until {expiresAt}.", footnote: "You receive this email because you requested an export of your data (GDPR, article 15)." },
  es: { subject: "Su exportación de datos personales está lista", heading: "Sus datos están listos", greeting: "Hola:", body: "La exportación de sus datos personales ({rows} registro(s)) está lista. El enlace requiere iniciar sesión con su cuenta.", button: "Descargar mis datos", extra: "Enlace válido hasta el {expiresAt}.", footnote: "Recibe este correo porque solicitó la exportación de sus datos (RGPD, artículo 15)." },
  ar: { subject: "تصدير بياناتك الشخصية جاهز", heading: "بياناتك جاهزة", greeting: "مرحبًا،", body: "تصدير بياناتك الشخصية ({rows} سجل) جاهز. يتطلب الرابط تسجيل الدخول بحسابك.", button: "تنزيل بياناتي", extra: "الرابط صالح حتى {expiresAt}.", footnote: "تتلقى هذا البريد لأنك طلبت تصدير بياناتك (اللائحة العامة لحماية البيانات، المادة 15)." },
};
const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);

export const personalDataReadyEmail = defineEmailTemplate<ReadyData>({
  id: PERSONAL_DATA_READY_TEMPLATE,
  parse: (d) => (typeof d.url === "string" && d.url.startsWith("/") && typeof d.expiresAt === "string" ? { url: d.url, rows: Number(d.rows) || 0, expiresAt: d.expiresAt } : null),
  render: (data, ctx) => {
    const s = STRINGS[ctx.locale];
    const values = { rows: String(data.rows), expiresAt: data.expiresAt };
    return { subject: s.subject, heading: s.heading, greeting: s.greeting, body: fill(s.body, values), buttonText: s.button, buttonUrl: `${ctx.siteUrl.replace(/\/$/, "")}${data.url}`, extra: fill(s.extra, values), footnote: s.footnote };
  },
});

export const opsNotifications = defineModuleNotifications(
  "core",
  [
    { type: OPS_NOTIFICATION_TYPES.personalDataReady, category: "system", channels: ["in_app", "email"] as const, emailTemplate: PERSONAL_DATA_READY_TEMPLATE },
    { type: OPS_NOTIFICATION_TYPES.eventDead, category: "system", channels: ["in_app"] as const },
    { type: OPS_NOTIFICATION_TYPES.backupFailed, category: "system", channels: ["in_app"] as const },
  ],
  [personalDataReadyEmail],
);
