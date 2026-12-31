/** Formatage d'un montant en unités mineures (centimes) vers la locale. */
export function formatMinor(minor: number, locale = "fr", currency = "EUR"): string {
  const loc = locale === "ar" ? "ar-EG" : locale === "en" ? "en-GB" : locale === "es" ? "es-ES" : "fr-FR";
  return new Intl.NumberFormat(loc, { style: "currency", currency }).format(minor / 100);
}
