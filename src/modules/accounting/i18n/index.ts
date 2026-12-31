import { accountingFr, type AccountingTranslations } from "./fr";
import { accountingEn } from "./en";
import { accountingEs } from "./es";
import { accountingAr } from "./ar";

const MAP: Readonly<Record<string, AccountingTranslations>> = {
  fr: accountingFr,
  en: accountingEn,
  es: accountingEs,
  ar: accountingAr,
};

export function getAccountingTranslations(locale: string): AccountingTranslations {
  return MAP[locale] ?? accountingFr;
}

export type { AccountingTranslations };
