/** Libellés des notifications (cloche, page, préférences, désinscription) — 4 locales. */
import type { Locale } from "@i18n/config";
import type { NotificationChannel } from "./registry";

export type NotificationsTranslations = {
  title: string; intro: string; empty: string; unread: string; read: string; markAllRead: string; markRead: string;
  unreadCount: string; filterAll: string; filterUnread: string; filterLabel: string; previous: string; next: string; pagination: string;
  receivedAt: string; preferences: string; preferencesIntro: string; category: string; save: string; saved: string; noCategories: string;
  channels: Record<NotificationChannel, string>;
  categories: Record<string, string>;
  /** Libellés par `module:TYPE`, avec variables `{nom}` tirées de `notifications.data`. */
  types: Record<string, string>;
  status: string; actions: string; notificationsLink: string;
  unsubscribe: {
    title: string; confirm: string; button: string; done: string; invalid: string; manage: string;
  };
};

const fr: NotificationsTranslations = {
  title: "Notifications", intro: "Les dernières activités qui vous concernent.", empty: "Aucune notification.", unread: "Non lue", read: "Lue",
  markAllRead: "Tout marquer comme lu", markRead: "Marquer comme lue", unreadCount: "{count} non lue(s)",
  filterAll: "Toutes", filterUnread: "Non lues", filterLabel: "Filtrer les notifications", previous: "Page précédente", next: "Page suivante", pagination: "Pagination des notifications",
  receivedAt: "Reçue le", preferences: "Préférences de notification", preferencesIntro: "Choisissez, pour chaque catégorie, comment être prévenu.",
  category: "Catégorie", save: "Enregistrer les préférences", saved: "Préférences enregistrées.", noCategories: "Aucune catégorie de notification n'est disponible.",
  channels: { in_app: "Dans l'application", email: "Par e-mail" },
  categories: { comments: "Commentaires", reviews: "Avis", publishing: "Publications", mentions: "Mentions", billing: "Facturation", system: "Système", messaging: "Messagerie", forums: "Forums", classifieds: "Petites annonces", moderation: "Modération", banking: "Banque", exports: "Exports et imports" },
  types: { "messaging:MESSAGE_RECEIVED": "Nouveau message privé.", "forums:TOPIC_REPLY": "Nouvelle réponse dans un sujet que vous suivez.", "forums:MENTION": "Vous avez été mentionné dans un forum.", "forums:BADGE_AWARDED": "Nouveau badge de forum obtenu ({badge}).", "forums:SANCTION_APPLIED": "Votre participation aux forums est restreinte jusqu'au {endsAt}.", "forums:SANCTION_LIFTED": "Votre restriction de participation aux forums a été levée.", "moderation:CONTENT_HIDDEN": "Un de vos contenus a été masqué par la modération.", "moderation:CONTENT_RESTORED": "Un de vos contenus a été rétabli par la modération.", "classifieds:AD_APPROVED": "Votre annonce a été acceptée.", "classifieds:AD_REJECTED": "Votre annonce a été renvoyée en brouillon.", "classifieds:AD_EXPIRING": "Votre annonce expire bientôt ({expiresAt}).", "classifieds:AD_EXPIRED": "Votre annonce a expiré.", "classifieds:SAVED_SEARCH_MATCH": "Une nouvelle annonce correspond à une de vos recherches.", "banking:IMPORT_DONE": "Relevé importé sur {account} : {inserted} ligne(s), {autoMatched} rapprochée(s).", "banking:IMPORT_FAILED": "Échec de l'import du relevé sur {account} ({reason}).", "banking:CONTINUITY_BREAK": "Rupture de solde sur {account} : écart de {delta}.", "banking:DAILY_DIGEST": "Banque : {unmatched} ligne(s) à rapprocher, {suggested} suggestion(s).", "banking:AGING": "{count} ligne(s) bancaire(s) non rapprochée(s) depuis plus de {days} jours.", "banking:WRITE_OFF_APPROVAL": "Passage en perte ou profit de {amount} à approuver.", "banking:SEPA_RETURN": "Retour de virement SEPA {reference} ({reason}).", "banking:FEED_ERROR": "Flux bancaire {account} en erreur : {reason}.", "sales:INVOICE_REMINDER_SENT": "Relance n°{level} envoyée pour la facture {number} ({daysOverdue} jours de retard)", "exports:EXPORT_READY": "Votre export « {name} » est prêt ({rows} ligne(s)).", "exports:EXPORT_FAILED": "Échec de l'export ({reason}).", "exports:SCHEDULE_DISABLED": "Planification « {name} » désactivée après {failures} échecs.", "exports:IMPORT_SIMULATED": "Simulation d'import « {name} » : {valid} ligne(s) valide(s), {errors} erreur(s).", "exports:IMPORT_APPLIED": "Import « {name} » appliqué : {created} créée(s), {updated} mise(s) à jour.", "exports:IMPORT_FAILED": "Échec de l'import ({reason}).", "exports:IMPORT_APPROVAL": "Import de {rows} ligne(s) en attente d'approbation.", "core:PERSONAL_DATA_READY": "L'export de vos données personnelles est prêt ({rows} enregistrement(s)).", "core:EVENT_DEAD": "Événement « {name} » en file morte après {attempts} essais.", "core:BACKUP_FAILED": "Échec de la sauvegarde planifiée ({reason})." },
  status: "État", actions: "Actions", notificationsLink: "Notifications ({count} non lue(s))",
  unsubscribe: {
    title: "Se désinscrire", confirm: "Ne plus recevoir les e-mails de la catégorie « {category} » ?", button: "Confirmer la désinscription",
    done: "C'est fait : vous ne recevrez plus d'e-mails de la catégorie « {category} ».", invalid: "Ce lien de désinscription est invalide ou a expiré.",
    manage: "Gérer toutes mes préférences",
  },
};
const en: NotificationsTranslations = {
  title: "Notifications", intro: "Latest activity that concerns you.", empty: "No notifications.", unread: "Unread", read: "Read",
  markAllRead: "Mark all as read", markRead: "Mark as read", unreadCount: "{count} unread",
  filterAll: "All", filterUnread: "Unread", filterLabel: "Filter notifications", previous: "Previous page", next: "Next page", pagination: "Notifications pagination",
  receivedAt: "Received on", preferences: "Notification preferences", preferencesIntro: "Choose, for each category, how you want to be notified.",
  category: "Category", save: "Save preferences", saved: "Preferences saved.", noCategories: "No notification category is available.",
  channels: { in_app: "In the app", email: "By email" },
  categories: { comments: "Comments", reviews: "Reviews", publishing: "Publishing", mentions: "Mentions", billing: "Billing", system: "System", messaging: "Messaging", forums: "Forums", classifieds: "Classifieds", moderation: "Moderation", banking: "Banking", exports: "Exports and imports" },
  types: { "messaging:MESSAGE_RECEIVED": "New private message.", "forums:TOPIC_REPLY": "New reply in a topic you follow.", "forums:MENTION": "You were mentioned in a forum.", "forums:BADGE_AWARDED": "New forum badge earned ({badge}).", "forums:SANCTION_APPLIED": "Your forum participation is restricted until {endsAt}.", "forums:SANCTION_LIFTED": "Your forum participation restriction was lifted.", "moderation:CONTENT_HIDDEN": "One of your contributions was hidden by moderation.", "moderation:CONTENT_RESTORED": "One of your contributions was restored by moderation.", "classifieds:AD_APPROVED": "Your ad was approved.", "classifieds:AD_REJECTED": "Your ad was sent back to draft.", "classifieds:AD_EXPIRING": "Your ad expires soon ({expiresAt}).", "classifieds:AD_EXPIRED": "Your ad has expired.", "classifieds:SAVED_SEARCH_MATCH": "A new ad matches one of your saved searches.", "banking:IMPORT_DONE": "Statement imported on {account}: {inserted} line(s), {autoMatched} reconciled.", "banking:IMPORT_FAILED": "Statement import failed on {account} ({reason}).", "banking:CONTINUITY_BREAK": "Balance break on {account}: gap of {delta}.", "banking:DAILY_DIGEST": "Banking: {unmatched} line(s) to reconcile, {suggested} suggestion(s).", "banking:AGING": "{count} bank line(s) unreconciled for more than {days} days.", "banking:WRITE_OFF_APPROVAL": "Write-off of {amount} awaiting approval.", "banking:SEPA_RETURN": "SEPA transfer returned {reference} ({reason}).", "banking:FEED_ERROR": "Bank feed {account} failed: {reason}.", "sales:INVOICE_REMINDER_SENT": "Reminder #{level} sent for invoice {number} ({daysOverdue} days overdue)", "exports:EXPORT_READY": "Your export “{name}” is ready ({rows} row(s)).", "exports:EXPORT_FAILED": "Export failed ({reason}).", "exports:SCHEDULE_DISABLED": "Schedule “{name}” disabled after {failures} failures.", "exports:IMPORT_SIMULATED": "Import simulation “{name}”: {valid} valid row(s), {errors} error(s).", "exports:IMPORT_APPLIED": "Import “{name}” applied: {created} created, {updated} updated.", "exports:IMPORT_FAILED": "Import failed ({reason}).", "exports:IMPORT_APPROVAL": "Import of {rows} row(s) awaiting approval.", "core:PERSONAL_DATA_READY": "Your personal data export is ready ({rows} record(s)).", "core:EVENT_DEAD": "Event “{name}” moved to the dead-letter queue after {attempts} attempts.", "core:BACKUP_FAILED": "Scheduled backup failed ({reason})." },
  status: "Status", actions: "Actions", notificationsLink: "Notifications ({count} unread)",
  unsubscribe: {
    title: "Unsubscribe", confirm: "Stop receiving emails in the “{category}” category?", button: "Confirm unsubscribe",
    done: "Done: you will no longer receive emails in the “{category}” category.", invalid: "This unsubscribe link is invalid or has expired.",
    manage: "Manage all my preferences",
  },
};
const es: NotificationsTranslations = {
  title: "Notificaciones", intro: "La actividad más reciente que le concierne.", empty: "Ninguna notificación.", unread: "No leída", read: "Leída",
  markAllRead: "Marcar todo como leído", markRead: "Marcar como leída", unreadCount: "{count} sin leer",
  filterAll: "Todas", filterUnread: "No leídas", filterLabel: "Filtrar notificaciones", previous: "Página anterior", next: "Página siguiente", pagination: "Paginación de notificaciones",
  receivedAt: "Recibida el", preferences: "Preferencias de notificación", preferencesIntro: "Elija, para cada categoría, cómo quiere ser avisado.",
  category: "Categoría", save: "Guardar preferencias", saved: "Preferencias guardadas.", noCategories: "No hay ninguna categoría de notificación disponible.",
  channels: { in_app: "En la aplicación", email: "Por correo" },
  categories: { comments: "Comentarios", reviews: "Opiniones", publishing: "Publicaciones", mentions: "Menciones", billing: "Facturación", system: "Sistema", messaging: "Mensajería", forums: "Foros", classifieds: "Anuncios", moderation: "Moderación", banking: "Banco", exports: "Exportaciones e importaciones" },
  types: { "messaging:MESSAGE_RECEIVED": "Nuevo mensaje privado.", "forums:TOPIC_REPLY": "Nueva respuesta en un tema que sigue.", "forums:MENTION": "Le han mencionado en un foro.", "forums:BADGE_AWARDED": "Nueva insignia de foro obtenida ({badge}).", "forums:SANCTION_APPLIED": "Su participación en los foros está restringida hasta el {endsAt}.", "forums:SANCTION_LIFTED": "Se ha levantado la restricción de su participación en los foros.", "moderation:CONTENT_HIDDEN": "La moderación ha ocultado una de sus contribuciones.", "moderation:CONTENT_RESTORED": "La moderación ha restablecido una de sus contribuciones.", "classifieds:AD_APPROVED": "Su anuncio ha sido aceptado.", "classifieds:AD_REJECTED": "Su anuncio ha sido devuelto a borrador.", "classifieds:AD_EXPIRING": "Su anuncio caduca pronto ({expiresAt}).", "classifieds:AD_EXPIRED": "Su anuncio ha caducado.", "classifieds:SAVED_SEARCH_MATCH": "Un nuevo anuncio coincide con una de sus búsquedas.", "banking:IMPORT_DONE": "Extracto importado en {account}: {inserted} línea(s), {autoMatched} conciliada(s).", "banking:IMPORT_FAILED": "Error al importar el extracto en {account} ({reason}).", "banking:CONTINUITY_BREAK": "Ruptura de saldo en {account}: diferencia de {delta}.", "banking:DAILY_DIGEST": "Banco: {unmatched} línea(s) por conciliar, {suggested} sugerencia(s).", "banking:AGING": "{count} línea(s) bancaria(s) sin conciliar desde hace más de {days} días.", "banking:WRITE_OFF_APPROVAL": "Ajuste a pérdidas o ganancias de {amount} pendiente de aprobación.", "banking:SEPA_RETURN": "Devolución de transferencia SEPA {reference} ({reason}).", "banking:FEED_ERROR": "Error en el flujo bancario {account}: {reason}.", "sales:INVOICE_REMINDER_SENT": "Recordatorio n.º {level} enviado para la factura {number} ({daysOverdue} días de retraso)", "exports:EXPORT_READY": "Su exportación «{name}» está lista ({rows} fila(s)).", "exports:EXPORT_FAILED": "Error en la exportación ({reason}).", "exports:SCHEDULE_DISABLED": "Programación «{name}» desactivada tras {failures} fallos.", "exports:IMPORT_SIMULATED": "Simulación de importación «{name}»: {valid} fila(s) válida(s), {errors} error(es).", "exports:IMPORT_APPLIED": "Importación «{name}» aplicada: {created} creada(s), {updated} actualizada(s).", "exports:IMPORT_FAILED": "Error en la importación ({reason}).", "exports:IMPORT_APPROVAL": "Importación de {rows} fila(s) pendiente de aprobación.", "core:PERSONAL_DATA_READY": "La exportación de sus datos personales está lista ({rows} registro(s)).", "core:EVENT_DEAD": "Evento «{name}» en cola de mensajes muertos tras {attempts} intentos.", "core:BACKUP_FAILED": "Error en la copia de seguridad programada ({reason})." },
  status: "Estado", actions: "Acciones", notificationsLink: "Notificaciones ({count} sin leer)",
  unsubscribe: {
    title: "Darse de baja", confirm: "¿Dejar de recibir correos de la categoría «{category}»?", button: "Confirmar la baja",
    done: "Hecho: ya no recibirá correos de la categoría «{category}».", invalid: "Este enlace de baja no es válido o ha caducado.",
    manage: "Gestionar todas mis preferencias",
  },
};
const ar: NotificationsTranslations = {
  title: "الإشعارات", intro: "آخر الأنشطة التي تخصك.", empty: "لا توجد إشعارات.", unread: "غير مقروء", read: "مقروء",
  markAllRead: "تعليم الكل كمقروء", markRead: "تعليم كمقروء", unreadCount: "{count} غير مقروء",
  filterAll: "الكل", filterUnread: "غير المقروءة", filterLabel: "تصفية الإشعارات", previous: "الصفحة السابقة", next: "الصفحة التالية", pagination: "ترقيم صفحات الإشعارات",
  receivedAt: "تاريخ الاستلام", preferences: "تفضيلات الإشعارات", preferencesIntro: "اختر لكل فئة طريقة إعلامك.",
  category: "الفئة", save: "حفظ التفضيلات", saved: "تم حفظ التفضيلات.", noCategories: "لا توجد فئة إشعارات متاحة.",
  channels: { in_app: "داخل التطبيق", email: "عبر البريد الإلكتروني" },
  categories: { comments: "التعليقات", reviews: "المراجعات", publishing: "النشر", mentions: "الإشارات", billing: "الفوترة", system: "النظام", messaging: "الرسائل", forums: "المنتديات", classifieds: "الإعلانات المبوبة", moderation: "الإشراف", banking: "البنك", exports: "التصدير والاستيراد" },
  types: { "messaging:MESSAGE_RECEIVED": "رسالة خاصة جديدة.", "forums:TOPIC_REPLY": "رد جديد في موضوع تتابعه.", "forums:MENTION": "تمت الإشارة إليك في منتدى.", "forums:BADGE_AWARDED": "حصلت على شارة منتدى جديدة ({badge}).", "forums:SANCTION_APPLIED": "مشاركتك في المنتديات مقيدة حتى {endsAt}.", "forums:SANCTION_LIFTED": "تم رفع القيد عن مشاركتك في المنتديات.", "moderation:CONTENT_HIDDEN": "أخفى الإشراف إحدى مساهماتك.", "moderation:CONTENT_RESTORED": "أعاد الإشراف إحدى مساهماتك.", "classifieds:AD_APPROVED": "تم قبول إعلانك.", "classifieds:AD_REJECTED": "أُعيد إعلانك إلى المسودة.", "classifieds:AD_EXPIRING": "ينتهي إعلانك قريباً ({expiresAt}).", "classifieds:AD_EXPIRED": "انتهت صلاحية إعلانك.", "classifieds:SAVED_SEARCH_MATCH": "إعلان جديد يطابق إحدى عمليات بحثك.", "banking:IMPORT_DONE": "تم استيراد الكشف على {account}: {inserted} سطر، {autoMatched} تمت مطابقته.", "banking:IMPORT_FAILED": "فشل استيراد الكشف على {account} ({reason}).", "banking:CONTINUITY_BREAK": "انقطاع في الرصيد على {account}: فرق قدره {delta}.", "banking:DAILY_DIGEST": "البنك: {unmatched} سطر للمطابقة، {suggested} اقتراح.", "banking:AGING": "{count} سطر بنكي غير مطابق منذ أكثر من {days} يومًا.", "banking:WRITE_OFF_APPROVAL": "شطب بمبلغ {amount} بانتظار الموافقة.", "banking:SEPA_RETURN": "إرجاع تحويل SEPA {reference} ({reason}).", "banking:FEED_ERROR": "خطأ في التدفق البنكي {account}: {reason}.", "sales:INVOICE_REMINDER_SENT": "تم إرسال التذكير رقم {level} للفاتورة {number} (تأخير {daysOverdue} يومًا)", "exports:EXPORT_READY": "تصديرك «{name}» جاهز ({rows} صف).", "exports:EXPORT_FAILED": "فشل التصدير ({reason}).", "exports:SCHEDULE_DISABLED": "تم تعطيل الجدولة «{name}» بعد {failures} إخفاقات.", "exports:IMPORT_SIMULATED": "محاكاة الاستيراد «{name}»: {valid} صف صالح، {errors} خطأ.", "exports:IMPORT_APPLIED": "تم تطبيق الاستيراد «{name}»: {created} مُنشأ، {updated} مُحدَّث.", "exports:IMPORT_FAILED": "فشل الاستيراد ({reason}).", "exports:IMPORT_APPROVAL": "استيراد {rows} صف بانتظار الموافقة.", "core:PERSONAL_DATA_READY": "تصدير بياناتك الشخصية جاهز ({rows} سجل).", "core:EVENT_DEAD": "الحدث «{name}» في قائمة الرسائل الميتة بعد {attempts} محاولات.", "core:BACKUP_FAILED": "فشل النسخ الاحتياطي المجدول ({reason})." },
  status: "الحالة", actions: "الإجراءات", notificationsLink: "الإشعارات ({count} غير مقروء)",
  unsubscribe: {
    title: "إلغاء الاشتراك", confirm: "هل تريد التوقف عن تلقي رسائل فئة «{category}»؟", button: "تأكيد إلغاء الاشتراك",
    done: "تم: لن تتلقى بعد الآن رسائل فئة «{category}».", invalid: "رابط إلغاء الاشتراك هذا غير صالح أو منتهي الصلاحية.",
    manage: "إدارة جميع تفضيلاتي",
  },
};

const dictionaries: Record<Locale, NotificationsTranslations> = { fr, en, es, ar };

export const getNotificationsTranslations = (locale: Locale): NotificationsTranslations => dictionaries[locale];

export const categoryLabel = (t: NotificationsTranslations, category: string) => t.categories[category] ?? category;

export const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));

/** Libellé d'une notification : type traduit (variables de `data`), sinon titre stocké, sinon catégorie. */
export function notificationLabel(t: NotificationsTranslations, n: { module: string; type: string; category: string; title?: string | null; data?: unknown }) {
  const template = t.types[`${n.module}:${n.type}`];
  if (template) {
    const values: Record<string, string | number> = {};
    for (const [k, v] of Object.entries((n.data ?? {}) as Record<string, unknown>)) if (typeof v === "string" || typeof v === "number") values[k] = v;
    return fill(template, values);
  }
  return n.title || categoryLabel(t, n.category);
}
