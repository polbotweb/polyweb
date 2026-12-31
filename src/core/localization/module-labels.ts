import type { Locale } from "@i18n/config";

export type ModuleId = "blog" | "services" | "tax" | "sales" | "crm" | "logistics" | "purchasing" | "banking" | "einvoicing" | "accounting" | "subscriptions" | "bookings" | "events" | "formations" | "courses" | "shop" | "forums" | "classifieds";

const labels: Record<ModuleId, Record<Locale, string>> = {
  blog: { fr: "Blog", en: "Blog", es: "Blog", ar: "المدونة" },
  services: { fr: "Services", en: "Services", es: "Servicios", ar: "الخدمات" },
  tax: { fr: "TVA", en: "VAT", es: "IVA", ar: "ضريبة القيمة المضافة" },
  sales: { fr: "Ventes", en: "Sales", es: "Ventas", ar: "المبيعات" },
  crm: { fr: "CRM", en: "CRM", es: "CRM", ar: "إدارة العملاء" },
  logistics: { fr: "Logistique", en: "Logistics", es: "Logística", ar: "الخدمات اللوجستية" },
  purchasing: { fr: "Achats", en: "Purchasing", es: "Compras", ar: "المشتريات" },
  banking: { fr: "Banque", en: "Banking", es: "Banca", ar: "البنوك" },
  einvoicing: { fr: "Facturation électronique", en: "E-Invoicing", es: "Facturación electrónica", ar: "الفوترة الإلكترونية" },
  accounting: { fr: "Comptabilité", en: "Accounting", es: "Contabilidad", ar: "المحاسبة" },
  subscriptions: { fr: "Abonnements", en: "Subscriptions", es: "Suscripciones", ar: "الاشتراكات" },
  bookings: { fr: "Réservations", en: "Bookings", es: "Reservas", ar: "الحجوزات" },
  events: { fr: "Événements", en: "Events", es: "Eventos", ar: "الفعاليات" },
  formations: { fr: "Formations", en: "Training", es: "Formaciones", ar: "التدريب" },
  courses: { fr: "Cours", en: "Courses", es: "Cursos", ar: "الدورات" },
  shop: { fr: "Boutique", en: "Shop", es: "Tienda", ar: "المتجر" },
  forums: { fr: "Forums", en: "Forums", es: "Foros", ar: "المنتديات" },
  classifieds: { fr: "Petites annonces", en: "Classifieds", es: "Anuncios", ar: "الإعلانات المبوبة" },
};

export const isModuleId = (value: string): value is ModuleId => Object.hasOwn(labels, value);

export function getModuleLabel(moduleId: ModuleId, locale: Locale): string {
  return labels[moduleId][locale];
}
