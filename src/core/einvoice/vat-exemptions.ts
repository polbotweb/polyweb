/**
 * Référentiel officiel des motifs et codes d'exonération de TVA (CEF VATEX + CGI France).
 *
 * Sources normatives :
 * - EN 16931-1 (règles BR-E-02/05/10, BR-AE-02/05/10, BR-IC-02/05/10, BR-G-02/05/10, BR-O-02/05/10)
 * - Liste de codes CEF VATEX (Connecting Europe Facility / Peppol BIS Billing 3.0)
 * - Spécifications externes de la facturation électronique France (DGFiP / AFNOR XP Z12-012 / FNFE-MPE Factur-X)
 * - Code général des impôts (art. 293 B, 261, 262 I, 262 ter I, 283-2)
 */
import type { VatCategoryCode } from "./model";

export const EXEMPT_VAT_CATEGORIES = ["E", "AE", "K", "G", "O"] as const;
export type ExemptVatCategory = (typeof EXEMPT_VAT_CATEGORIES)[number];

/** Sous-ensemble officiel CEF VATEX utilisé en France et en Union européenne. */
export const VATEX_CODES = [
  "VATEX-FR-FRANCHISE",
  "VATEX-FR-CGI261-1",
  "VATEX-FR-CGI261-4",
  "VATEX-FR-CGI261-7",
  "VATEX-FR-CGI261D-1",
  "VATEX-FR-CGI261D-2",
  "VATEX-FR-CGI261D-3",
  "VATEX-FR-CGI261D-4",
  "VATEX-FR-CGI275",
  "VATEX-FR-CNWVAT",
  "VATEX-EU-IC",
  "VATEX-EU-G",
  "VATEX-EU-AE",
  "VATEX-FR-AE",
  "VATEX-EU-O",
] as const;
export type VatexCode = (typeof VATEX_CODES)[number];

export interface VatexMeta {
  readonly code: VatexCode;
  readonly category: ExemptVatCategory;
  readonly cgiArticle: string | null;
  readonly defaultText: Record<"fr" | "en" | "es" | "ar", string>;
}

export const VATEX_CATALOG: Record<VatexCode, VatexMeta> = {
  "VATEX-FR-FRANCHISE": {
    code: "VATEX-FR-FRANCHISE",
    category: "E",
    cgiArticle: "CGI art. 293 B",
    defaultText: {
      fr: "TVA non applicable, art. 293 B du CGI",
      en: "VAT not applicable, art. 293 B of the French General Tax Code (CGI)",
      es: "IVA no aplicable, art. 293 B del CGI francés",
      ar: "ضريبة القيمة المضافة غير مطبقة، المادة 293 B من قانون الضرائب العام الفرنسي",
    },
  },
  "VATEX-FR-CGI261-1": {
    code: "VATEX-FR-CGI261-1",
    category: "E",
    cgiArticle: "CGI art. 261-1",
    defaultText: {
      fr: "Exonération de TVA, art. 261-1 du CGI",
      en: "VAT exempt, art. 261-1 of the French General Tax Code (CGI)",
      es: "Exención de IVA, art. 261-1 del CGI francés",
      ar: "إعفاء من ضريبة القيمة المضافة، المادة 261-1 من قانون الضرائب العام الفرنسي",
    },
  },
  "VATEX-FR-CGI261-4": {
    code: "VATEX-FR-CGI261-4",
    category: "E",
    cgiArticle: "CGI art. 261-4",
    defaultText: {
      fr: "Exonération de TVA, art. 261-4 du CGI (enseignement, santé, organismes sans but lucratif)",
      en: "VAT exempt, art. 261-4 of the French General Tax Code (CGI)",
      es: "Exención de IVA, art. 261-4 del CGI francés",
      ar: "إعفاء من ضريبة القيمة المضافة، المادة 261-4 من قانون الضرائب العام الفرنسي",
    },
  },
  "VATEX-FR-CGI261-7": {
    code: "VATEX-FR-CGI261-7",
    category: "E",
    cgiArticle: "CGI art. 261-7",
    defaultText: {
      fr: "Exonération de TVA, art. 261-7 du CGI (organismes d'utilité générale et collectivités)",
      en: "VAT exempt, art. 261-7 of the French General Tax Code (CGI)",
      es: "Exención de IVA, art. 261-7 del CGI francés",
      ar: "إعفاء من ضريبة القيمة المضافة، المادة 261-7 من قانون الضرائب العام الفرنسي",
    },
  },
  "VATEX-FR-CGI261D-1": {
    code: "VATEX-FR-CGI261D-1",
    category: "E",
    cgiArticle: "CGI art. 261 D-1°",
    defaultText: {
      fr: "Exonération de TVA, art. 261 D-1° du CGI",
      en: "VAT exempt, art. 261 D-1° of the French General Tax Code (CGI)",
      es: "Exención de IVA, art. 261 D-1° del CGI francés",
      ar: "إعفاء من ضريبة القيمة المضافة، المادة 261 D-1 من قانون الضرائب العام الفرنسي",
    },
  },
  "VATEX-FR-CGI261D-2": {
    code: "VATEX-FR-CGI261D-2",
    category: "E",
    cgiArticle: "CGI art. 261 D-2°",
    defaultText: {
      fr: "Exonération de TVA, art. 261 D-2° du CGI",
      en: "VAT exempt, art. 261 D-2° of the French General Tax Code (CGI)",
      es: "Exención de IVA, art. 261 D-2° del CGI francés",
      ar: "إعفاء من ضريبة القيمة المضافة، المادة 261 D-2 من قانون الضرائب العام الفرنسي",
    },
  },
  "VATEX-FR-CGI261D-3": {
    code: "VATEX-FR-CGI261D-3",
    category: "E",
    cgiArticle: "CGI art. 261 D-3°",
    defaultText: {
      fr: "Exonération de TVA, art. 261 D-3° du CGI",
      en: "VAT exempt, art. 261 D-3° of the French General Tax Code (CGI)",
      es: "Exención de IVA, art. 261 D-3° del CGI francés",
      ar: "إعفاء من ضريبة القيمة المضافة، المادة 261 D-3 من قانون الضرائب العام الفرنسي",
    },
  },
  "VATEX-FR-CGI261D-4": {
    code: "VATEX-FR-CGI261D-4",
    category: "E",
    cgiArticle: "CGI art. 261 D-4°",
    defaultText: {
      fr: "Exonération de TVA, art. 261 D-4° du CGI",
      en: "VAT exempt, art. 261 D-4° of the French General Tax Code (CGI)",
      es: "Exención de IVA, art. 261 D-4° del CGI francés",
      ar: "إعفاء من ضريبة القيمة المضافة، المادة 261 D-4 من قانون الضرائب العام الفرنسي",
    },
  },
  "VATEX-FR-CGI275": {
    code: "VATEX-FR-CGI275",
    category: "E",
    cgiArticle: "CGI art. 275",
    defaultText: {
      fr: "Exonération de TVA, achats en franchise (art. 275 du CGI)",
      en: "VAT exempt, duty-free purchases (art. 275 of the French CGI)",
      es: "Exención de IVA, compras en franquicia (art. 275 del CGI francés)",
      ar: "إعفاء من ضريبة القيمة المضافة، مشتريات معفاة (المادة 275 من قانون الضرائب العام الفرنسي)",
    },
  },
  "VATEX-FR-CNWVAT": {
    code: "VATEX-FR-CNWVAT",
    category: "E",
    cgiArticle: "CGI art. 272",
    defaultText: {
      fr: "Avoir net de TVA (renonciation à la récupération de la TVA)",
      en: "Credit note net of VAT",
      es: "Nota de crédito neta de IVA",
      ar: "إشعار دائن صافٍ من ضريبة القيمة المضافة",
    },
  },
  "VATEX-EU-IC": {
    code: "VATEX-EU-IC",
    category: "K",
    cgiArticle: "CGI art. 262 ter I",
    defaultText: {
      fr: "Exonération de TVA, livraison intracommunautaire (art. 262 ter I du CGI)",
      en: "VAT exempt, intra-Community supply (Directive 2006/112/EC art. 138)",
      es: "Exención de IVA, entrega intracomunitaria (Directiva 2006/112/CE art. 138)",
      ar: "إعفاء من ضريبة القيمة المضافة، توريد داخل الاتحاد الأوروبي",
    },
  },
  "VATEX-EU-G": {
    code: "VATEX-EU-G",
    category: "G",
    cgiArticle: "CGI art. 262 I",
    defaultText: {
      fr: "Exonération de TVA, exportation hors UE (art. 262 I du CGI)",
      en: "VAT exempt, export outside the EU (art. 262 I of the French CGI)",
      es: "Exención de IVA, exportación fuera de la UE (art. 262 I del CGI)",
      ar: "إعفاء من ضريبة القيمة المضافة، تصدير خارج الاتحاد الأوروبي",
    },
  },
  "VATEX-EU-AE": {
    code: "VATEX-EU-AE",
    category: "AE",
    cgiArticle: "CGI art. 283-2 / Dir. 2006/112/CE art. 196",
    defaultText: {
      fr: "Autoliquidation de la TVA par le preneur (art. 283-2 du CGI)",
      en: "Reverse charge, VAT due by the recipient (Directive 2006/112/EC art. 196)",
      es: "Inversión del sujeto pasivo, IVA debido por el destinatario (Directiva 2006/112/CE art. 196)",
      ar: "الاحتساب العكسي لضريبة القيمة المضافة على المستلم",
    },
  },
  "VATEX-FR-AE": {
    code: "VATEX-FR-AE",
    category: "AE",
    cgiArticle: "CGI art. 283-2",
    defaultText: {
      fr: "Autoliquidation de la TVA (art. 283-2 du CGI)",
      en: "Domestic reverse charge (art. 283-2 of the French CGI)",
      es: "Inversión del sujeto pasivo nacional (art. 283-2 del CGI francés)",
      ar: "الاحتساب العكسي المحلي لضريبة القيمة المضافة (المادة 283-2)",
    },
  },
  "VATEX-EU-O": {
    code: "VATEX-EU-O",
    category: "O",
    cgiArticle: null,
    defaultText: {
      fr: "Non soumis à la TVA (opération hors champ)",
      en: "Not subject to VAT (out of scope)",
      es: "No sujeto a IVA (operación fuera de ámbito)",
      ar: "غير خاضع لضريبة القيمة المضافة",
    },
  },
};

export interface VatExemptionOverride {
  readonly code?: string | null;
  readonly text?: string | null;
}

/** Surcharges de motifs d'exonération configurables par organisation (prêt-à-porter sur mesure). */
export type OrgVatExemptionOverrides = Partial<Record<ExemptVatCategory, VatExemptionOverride>>;

const langOf = (locale?: string): "fr" | "en" | "es" | "ar" =>
  locale === "en" || locale === "es" || locale === "ar" ? locale : "fr";

export const isKnownVatexCode = (value: string | null | undefined): value is VatexCode =>
  Boolean(value && value in VATEX_CATALOG);

export const isVatexCompatibleWithCategory = (code: string, category: VatCategoryCode): boolean => {
  if (!isKnownVatexCode(code)) return true; // code personnalisé ou nouvellement ajouté au référentiel CEF
  return VATEX_CATALOG[code].category === category;
};

/** Motif et code VATEX par défaut pour une catégorie d'exonération, enrichis par les réglages de l'organisation. */
export const resolveExemptionReason = (
  category: ExemptVatCategory,
  options: {
    readonly vatRegime?: string | null;
    readonly locale?: string;
    readonly overrides?: OrgVatExemptionOverrides | null;
    readonly fallbackText?: string | null;
  } = {},
): { readonly code: string; readonly text: string } => {
  const lang = langOf(options.locale);
  const override = options.overrides?.[category];

  let defaultCode: VatexCode;
  switch (category) {
    case "E":
      defaultCode = options.vatRegime === "franchise_293b" ? "VATEX-FR-FRANCHISE" : "VATEX-FR-CGI261-7";
      break;
    case "K":
      defaultCode = "VATEX-EU-IC";
      break;
    case "G":
      defaultCode = "VATEX-EU-G";
      break;
    case "AE":
      defaultCode = "VATEX-EU-AE";
      break;
    case "O":
      defaultCode = "VATEX-EU-O";
      break;
  }

  const code = override?.code?.trim() || defaultCode;
  const meta = isKnownVatexCode(code) ? VATEX_CATALOG[code] : VATEX_CATALOG[defaultCode];
  const text = override?.text?.trim() || options.fallbackText?.trim() || meta.defaultText[lang];
  return { code, text };
};

/** Mention légale par défaut liée au régime TVA du vendeur (franchise 293 B ou exonération art. 261). */
export const sellerRegimeExemption = (
  vatRegime: string | null | undefined,
  locale = "fr",
  overrides?: OrgVatExemptionOverrides | null,
): { readonly code: string; readonly text: string } | null => {
  if (vatRegime !== "franchise_293b" && vatRegime !== "exempt") return null;
  return resolveExemptionReason("E", { vatRegime, locale, overrides });
};
