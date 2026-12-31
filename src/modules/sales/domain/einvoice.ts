/**
 * Document de vente émis (facture / avoir) + profil vendeur → modèle EN 16931 (`@/core/einvoice`).
 * Pur. Catégorie TVA (UNCL 5305) :
 * - mention d'autoliquidation → AE (VATEX-EU-AE / VATEX-FR-AE),
 * - livraison intracommunautaire → K (VATEX-EU-IC),
 * - export hors UE → G (VATEX-EU-G),
 * - taux > 0 → S,
 * - vendeur en franchise en base (art. 293 B du CGI) ou exonéré (art. 261) ou catégorie `exempt` → E
 *   (VATEX-FR-FRANCHISE / VATEX-FR-CGI261-* ; identifiant fiscal BT-32 `FC` = SIREN si pas de n° TVA, conforme BR-E-02),
 * - taux nul sans exonération → Z.
 * Les totaux recalculés par core/einvoice doivent égaler les totaux figés du document : sinon aucun XML.
 */
import { Effect } from "effect";
import {
  buildFacturXml,
  canonicalPercent,
  resolveExemptionReason,
  type EInvoice,
  type EInvoiceLine,
  type ExemptVatCategory,
  type OrgVatExemptionOverrides,
  type VatCategoryCode,
} from "@/core/einvoice";
import { isCurrencyCode, multiply } from "@/core/money";
import { legalMention, type TaxMention } from "@/modules/tax/domain/rules";
import { FacturXUnavailableError } from "./errors";
import type { SellerProfile } from "./seller-profile";

export interface SalesEInvoiceSource {
  readonly kind: string;
  readonly status: string;
  readonly number: string | null;
  readonly issueDate: string | null;
  readonly dueDate: string | null;
  readonly currency: string;
  readonly customerName: string;
  readonly customerEmail: string | null;
  readonly customerAddress: string | null;
  readonly customerCountry: string;
  readonly customerVatNumber: string | null;
  readonly sellerSiren?: string | null;
  readonly customerSiren?: string | null;
  readonly deliveryAddress?: string | null;
  readonly operationNature?: "goods" | "services" | "mixed" | null;
  readonly vatOnDebits?: boolean | null;
  readonly netMinor: number;
  readonly taxMinor: number;
  readonly grossMinor: number;
  readonly taxMention: string | null;
  readonly notes: string | null;
  readonly sourceDocumentId: string | null;
  readonly lines: readonly { readonly description: string; readonly quantity: string; readonly unitPriceMinor: number; readonly taxCategory: string; readonly ratePercent: string; readonly netMinor: number }[];
  readonly related?: readonly { readonly id: string; readonly number: string | null }[];
}

const MENTION_CATEGORY: Record<TaxMention, VatCategoryCode> = {
  "reverse-charge-services": "AE",
  "intra-eu-goods-exempt": "K",
  "export-exempt": "G",
};
/** BT-20 d'un avoir (BR-CO-25 : montant dû positif → échéance ou conditions). */
const CREDIT_TERMS: Record<string, string> = { fr: "Avoir à imputer ou à rembourser", en: "Credit to be offset or refunded", es: "Abono a compensar o reembolsar", ar: "إشعار دائن للخصم أو الاسترداد" };
const NOT_ISSUED = new Set(["DRAFT", "CANCELLED"]);
const EXEMPT_SET = new Set<string>(["E", "AE", "K", "G", "O"]);

const unavailable = (reason: FacturXUnavailableError["reason"], detail?: string) => Effect.fail(new FacturXUnavailableError({ reason, detail }));
const isMention = (value: string | null): value is TaxMention => value !== null && value in MENTION_CATEGORY;
const normalizeVat = (value: string | null) => value?.replace(/[\s.-]/g, "").toUpperCase() || null;

const categoryOf = (
  mention: TaxMention | null,
  line: SalesEInvoiceSource["lines"][number],
  sellerVatRegime?: SellerProfile["vatRegime"],
): VatCategoryCode => {
  if (mention) return MENTION_CATEGORY[mention];
  if (Number(line.ratePercent) > 0) return "S";
  if (line.taxCategory === "exempt" || sellerVatRegime === "franchise_293b" || sellerVatRegime === "exempt") return "E";
  return "Z";
};

const addressOf = (raw: string | null, country: string) => {
  const parts = (raw ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return { line1: parts[0] ?? null, line2: parts[1] ?? null, country: country.toUpperCase() };
};

export const salesToEInvoice = (
  doc: SalesEInvoiceSource,
  seller: SellerProfile | null,
  locale: string,
  exemptionOverrides?: OrgVatExemptionOverrides | null,
): Effect.Effect<EInvoice, FacturXUnavailableError> =>
  Effect.gen(function* () {
    if (doc.kind !== "invoice" && doc.kind !== "credit_note") return yield* unavailable("not-invoice", doc.kind);
    if (!doc.number || !doc.issueDate || NOT_ISSUED.has(doc.status.toUpperCase())) return yield* unavailable("not-issued", doc.status);
    if (!seller) return yield* unavailable("no-seller-profile");
    if (!isCurrencyCode(doc.currency)) return yield* unavailable("unsupported-currency", doc.currency);

    const typeCode = doc.kind === "credit_note" ? "381" : "380";
    const mention = isMention(doc.taxMention) ? doc.taxMention : null;
    const freeTaxMention = !mention && doc.taxMention?.trim() ? doc.taxMention.trim() : null;
    const source = doc.sourceDocumentId ? doc.related?.find((row) => row.id === doc.sourceDocumentId) : undefined;

    const lines: EInvoiceLine[] = [];
    for (const [index, line] of doc.lines.entries()) {
      const gross = yield* multiply({ amountMinor: line.unitPriceMinor, currency: doc.currency }, String(Number(line.quantity)), "half-up").pipe(
        Effect.mapError(() => new FacturXUnavailableError({ reason: "invalid", detail: `line ${index + 1} quantity` })),
      );
      const allowance = gross.amountMinor - line.netMinor;
      lines.push({
        id: String(index + 1),
        name: line.description,
        quantity: String(Number(line.quantity)),
        unitPriceMinor: line.unitPriceMinor,
        allowanceMinor: allowance > 0 ? allowance : undefined,
        netMinor: line.netMinor,
        vatCategory: categoryOf(mention, line, seller.vatRegime),
        vatRatePercent: canonicalPercent(line.ratePercent),
      });
    }

    const exemptionReasons: NonNullable<EInvoice["exemptionReasons"]> = {};
    const exemptionNotes: string[] = [];
    for (const category of new Set(lines.map((line) => line.vatCategory))) {
      if (!EXEMPT_SET.has(category)) continue;
      const resolved = resolveExemptionReason(category as ExemptVatCategory, {
        vatRegime: seller.vatRegime,
        locale,
        overrides: exemptionOverrides,
        fallbackText: mention ? legalMention(mention, locale) : freeTaxMention,
      });
      exemptionReasons[category] = resolved;
      if (resolved.text && !exemptionNotes.includes(resolved.text)) exemptionNotes.push(resolved.text);
    }

    const sellerVatId = normalizeVat(seller.vatNumber);
    const sellerSiren = doc.sellerSiren?.trim() || seller.legalId?.trim() || null;
    const sellerLegalId = sellerSiren ? { value: sellerSiren.replace(/\s+/g, ""), scheme: seller.legalIdScheme ?? "0002" } : null;
    // Conformité EN 16931 BR-E-02 : un vendeur français sans n° de TVA (franchise en base art. 293 B ou exonération art. 261)
    // déclare son identifiant fiscal BT-32 (schéma FC = SIREN/SIRET) en complément de BT-30 (0002).
    const needsTaxRegFallback = !sellerVatId && Boolean(sellerLegalId?.value) && (
      lines.some((l) => l.vatCategory === "E")
      || seller.vatRegime === "franchise_293b"
      || seller.vatRegime === "exempt"
    );

    const baseNotes = [
      ...(mention ? [legalMention(mention, locale)] : []),
      ...exemptionNotes,
      ...(doc.notes?.trim() ? [doc.notes.trim()] : []),
    ];
    const notes = [...new Set(baseNotes)];

    return {
      typeCode,
      number: doc.number,
      issueDate: doc.issueDate,
      currency: doc.currency,
      seller: {
        name: seller.legalName,
        vatId: sellerVatId,
        taxRegistrationId: needsTaxRegFallback ? sellerLegalId!.value : null,
        legalId: sellerLegalId,
        address: { line1: seller.addressLine1, line2: seller.addressLine2, postcode: seller.postcode, city: seller.city, country: seller.country },
        email: seller.email,
      },
      buyer: {
        name: doc.customerName,
        vatId: normalizeVat(doc.customerVatNumber),
        legalId: doc.customerSiren?.trim() ? { value: doc.customerSiren.replace(/\s+/g, ""), scheme: "0002" } : null,
        address: addressOf(doc.customerAddress, doc.customerCountry),
        email: doc.customerEmail,
      },
      lines,
      dueDate: typeCode === "380" ? doc.dueDate : null,
      paymentTerms: typeCode === "381" ? (CREDIT_TERMS[locale] ?? CREDIT_TERMS.fr) : null,
      payeeIban: typeCode === "380" ? seller.iban : null,
      paymentReference: typeCode === "380" ? doc.number : null,
      notes,
      exemptionReasons,
      precedingInvoice: typeCode === "381" && source?.number ? { number: source.number } : null,
      deliveryAddress: doc.deliveryAddress?.trim() && doc.deliveryAddress.trim() !== (doc.customerAddress ?? "").trim() ? addressOf(doc.deliveryAddress, doc.customerCountry) : null,
      operationNature: doc.operationNature ?? null,
      vatOnDebits: Boolean(doc.vatOnDebits),
    } satisfies EInvoice;
  });

/** XML Factur-X d'un document émis ; totaux contrôlés contre les totaux figés du document. */
export const salesFacturXml = (
  doc: SalesEInvoiceSource,
  seller: SellerProfile | null,
  locale: string,
  exemptionOverrides?: OrgVatExemptionOverrides | null,
) =>
  Effect.gen(function* () {
    const invoice = yield* salesToEInvoice(doc, seller, locale, exemptionOverrides);
    const { xml, totals } = yield* buildFacturXml(invoice).pipe(
      Effect.mapError((error) => new FacturXUnavailableError({ reason: "invalid", detail: `${error.rule}: ${error.detail}` })),
    );
    if (totals.taxBasisMinor !== doc.netMinor || totals.taxMinor !== doc.taxMinor || totals.grandTotalMinor !== doc.grossMinor) {
      return yield* unavailable("totals-mismatch", `${totals.taxBasisMinor}/${totals.taxMinor}/${totals.grandTotalMinor} ≠ ${doc.netMinor}/${doc.taxMinor}/${doc.grossMinor}`);
    }
    return { invoice, xml, totals };
  });
