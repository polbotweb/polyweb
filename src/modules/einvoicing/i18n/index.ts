import type { Locale } from "@i18n/config";
import { einvoicingAr } from "./ar";
import { einvoicingEn } from "./en";
import { einvoicingEs } from "./es";
import { einvoicingFr, type EInvoicingTranslations } from "./fr";

export const getEInvoicingTranslations = (locale: Locale | string): EInvoicingTranslations => {
  switch (locale) {
    case "en":
      return einvoicingEn;
    case "es":
      return einvoicingEs;
    case "ar":
      return einvoicingAr;
    case "fr":
    default:
      return einvoicingFr;
  }
};
