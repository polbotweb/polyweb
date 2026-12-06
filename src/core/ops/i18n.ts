/** Libellés de l'exploitation (H1–H19) : maintenance, sessions, 2FA, écrans d'exploitation (fr/en/es/ar). */
const fr = {
  maintenance: {
    title: 'Maintenance en cours',
    message: 'Le site est momentanément indisponible pour maintenance. Merci de votre patience.',
    retry: (m: number) => `Réessayez dans environ ${m} minute${m > 1 ? 's' : ''}.`,
  },
};
type OpsI18n = typeof fr;
const en: OpsI18n = {
  maintenance: {
    title: 'Maintenance in progress',
    message: 'The site is temporarily unavailable for maintenance. Thank you for your patience.',
    retry: (m: number) => `Please try again in about ${m} minute${m > 1 ? 's' : ''}.`,
  },
};
const es: OpsI18n = {
  maintenance: {
    title: 'Mantenimiento en curso',
    message: 'El sitio no está disponible temporalmente por mantenimiento. Gracias por su paciencia.',
    retry: (m: number) => `Vuelva a intentarlo dentro de unos ${m} minuto${m > 1 ? 's' : ''}.`,
  },
};
const ar: OpsI18n = {
  maintenance: {
    title: 'الصيانة جارية',
    message: 'الموقع غير متاح مؤقتًا بسبب الصيانة. شكرًا لصبركم.',
    retry: (m: number) => `يرجى المحاولة مرة أخرى بعد حوالي ${m} دقيقة.`,
  },
};
const ALL: Record<string, OpsI18n> = { fr, en, es, ar };
export const opsI18n = (locale: string): OpsI18n => ALL[locale] ?? fr;
export type { OpsI18n };
