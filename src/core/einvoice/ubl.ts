/**
 * Sérialisation OASIS UBL 2.1 conforme EN 16931 (Invoice-2 pour code 380, CreditNote-2 pour code 381)
 * et Peppol BIS Billing 3.0. Zéro dépendance externe, toutes les valeurs sont échappées XML 1.0.
 */
import { Effect } from "effect";
import { toDecimalString } from "@/core/money";
import { escapeXml, FACTURX_EN16931_GUIDELINE, OPERATION_NATURE_NOTES, VAT_ON_DEBITS_NOTE } from "./cii";
import type { EInvoiceValidationError } from "./errors";
import type { EInvoice, EInvoiceAddress, EInvoiceParty, EInvoiceTotals } from "./model";
import { canonicalPercent, validateEInvoice } from "./validate";

export const UBL_INVOICE_NS = "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2";
export const UBL_CREDIT_NOTE_NS = "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2";
export const UBL_CAC_NS = "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2";
export const UBL_CBC_NS = "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2";
export const PEPPOL_BIS3_CUSTOMIZATION = "urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0";
export const PEPPOL_BIS3_PROFILE = "urn:fdc:peppol.eu:2017:poacc:billing:01:1.0";

const el = (name: string, content: string | null | undefined, attrs: Record<string, string> = {}) => {
  if (content === null || content === undefined || content === "") return "";
  const attributes = Object.entries(attrs).map(([key, value]) => ` ${key}="${escapeXml(value)}"`).join("");
  return `<${name}${attributes}>${content}</${name}>`;
};
const text = (name: string, value: string | null | undefined, attrs?: Record<string, string>) =>
  value?.trim() ? el(name, escapeXml(value.trim()), attrs) : "";

export interface UblRenderOptions {
  /** Utilise les identifiants Peppol BIS Billing 3.0 au lieu du profil EN 16931 nu. */
  readonly peppolProfile?: boolean;
}

export const renderUblXml = (invoice: EInvoice, totals: EInvoiceTotals, options: UblRenderOptions = {}): string => {
  const isCreditNote = invoice.typeCode === "381";
  const rootTag = isCreditNote ? "CreditNote" : "Invoice";
  const rootNs = isCreditNote ? UBL_CREDIT_NOTE_NS : UBL_INVOICE_NS;
  const lineTag = isCreditNote ? "cac:CreditNoteLine" : "cac:InvoiceLine";
  const qtyTag = isCreditNote ? "cbc:CreditedQuantity" : "cbc:InvoicedQuantity";
  const typeTag = isCreditNote ? "cbc:CreditNoteTypeCode" : "cbc:InvoiceTypeCode";
  const cur = { currencyID: invoice.currency };
  const amount = (minor: number) => toDecimalString({ amountMinor: minor, currency: invoice.currency });

  const address = (tag: string, value: EInvoiceAddress) => el(tag,
    text("cbc:StreetName", value.line1)
    + text("cbc:AdditionalStreetName", value.line2)
    + text("cbc:CityName", value.city)
    + text("cbc:PostalZone", value.postcode)
    + el("cac:Country", text("cbc:IdentificationCode", value.country)));

  const party = (wrapper: string, value: EInvoiceParty) => {
    const endpoint = value.legalId?.value.trim()
      ? text("cbc:EndpointID", value.legalId.value, { schemeID: value.legalId.scheme ?? "0002" })
      : (value.email?.trim() ? text("cbc:EndpointID", value.email, { schemeID: "EM" }) : "");
    return el(wrapper, el("cac:Party",
      endpoint
      + el("cac:PartyName", text("cbc:Name", value.name))
      + address("cac:PostalAddress", value.address)
      + (value.vatId?.trim()
        ? el("cac:PartyTaxScheme", text("cbc:CompanyID", value.vatId) + el("cac:TaxScheme", el("cbc:ID", "VAT")))
        : "")
      + (value.taxRegistrationId?.trim()
        ? el("cac:PartyTaxScheme", text("cbc:CompanyID", value.taxRegistrationId) + el("cac:TaxScheme", el("cbc:ID", "FC")))
        : "")
      + el("cac:PartyLegalEntity",
        text("cbc:RegistrationName", value.name)
        + (value.legalId?.value.trim()
          ? text("cbc:CompanyID", value.legalId.value, value.legalId.scheme ? { schemeID: value.legalId.scheme } : {})
          : ""))
      + (value.email?.trim() ? el("cac:Contact", text("cbc:ElectronicMail", value.email)) : "")));
  };

  const extraNotes: string[] = [];
  if (invoice.operationNature) extraNotes.push(OPERATION_NATURE_NOTES[invoice.operationNature]);
  if (invoice.vatOnDebits) extraNotes.push(VAT_ON_DEBITS_NOTE);
  const allNotes = [...(invoice.notes ?? []), ...extraNotes.filter((n) => !(invoice.notes ?? []).includes(n))];
  const notesXml = allNotes.filter((n) => n.trim()).map((n) => text("cbc:Note", n)).join("");

  const billingRef = invoice.precedingInvoice
    ? el("cac:BillingReference", el("cac:InvoiceDocumentReference",
      text("cbc:ID", invoice.precedingInvoice.number)
      + text("cbc:IssueDate", invoice.precedingInvoice.issueDate)))
    : "";

  const deliveryXml = invoice.deliveryAddress
    ? el("cac:Delivery", el("cac:DeliveryLocation", address("cac:Address", invoice.deliveryAddress)))
    : "";

  const paymentMeans = invoice.payeeIban?.trim()
    ? el("cac:PaymentMeans",
      el("cbc:PaymentMeansCode", "58")
      + text("cbc:PaymentID", invoice.paymentReference)
      + el("cac:PayeeFinancialAccount", text("cbc:ID", invoice.payeeIban.replace(/\s+/g, ""))))
    : "";

  const paymentTerms = invoice.paymentTerms?.trim()
    ? el("cac:PaymentTerms", text("cbc:Note", invoice.paymentTerms))
    : "";

  const taxSubtotals = totals.vat.map((group) => {
    const reason = invoice.exemptionReasons?.[group.category];
    return el("cac:TaxSubtotal",
      el("cbc:TaxableAmount", amount(group.baseMinor), cur)
      + el("cbc:TaxAmount", amount(group.taxMinor), cur)
      + el("cac:TaxCategory",
        el("cbc:ID", group.category)
        + el("cbc:Percent", group.ratePercent)
        + text("cbc:TaxExemptionReasonCode", reason?.code)
        + text("cbc:TaxExemptionReason", reason?.text)
        + el("cac:TaxScheme", el("cbc:ID", "VAT"))));
  }).join("");

  const taxTotal = el("cac:TaxTotal", el("cbc:TaxAmount", amount(totals.taxMinor), cur) + taxSubtotals);

  const monetaryTotal = el("cac:LegalMonetaryTotal",
    el("cbc:LineExtensionAmount", amount(totals.lineTotalMinor), cur)
    + el("cbc:TaxExclusiveAmount", amount(totals.taxBasisMinor), cur)
    + el("cbc:TaxInclusiveAmount", amount(totals.grandTotalMinor), cur)
    + el("cbc:PayableAmount", amount(totals.duePayableMinor), cur));

  const linesXml = invoice.lines.map((line) => el(lineTag,
    text("cbc:ID", line.id)
    + text(qtyTag, line.quantity, { unitCode: line.unitCode ?? "C62" })
    + el("cbc:LineExtensionAmount", amount(line.netMinor), cur)
    + (line.allowanceMinor && line.allowanceMinor > 0
      ? el("cac:AllowanceCharge",
        el("cbc:ChargeIndicator", "false")
        + el("cbc:AllowanceChargeReasonCode", "95")
        + el("cbc:Amount", amount(line.allowanceMinor), cur))
      : "")
    + el("cac:Item",
      text("cbc:Name", line.name)
      + el("cac:ClassifiedTaxCategory",
        el("cbc:ID", line.vatCategory)
        + el("cbc:Percent", canonicalPercent(line.vatRatePercent))
        + el("cac:TaxScheme", el("cbc:ID", "VAT"))))
    + el("cac:Price", el("cbc:PriceAmount", amount(line.unitPriceMinor), cur)))).join("");

  const customization = options.peppolProfile ? PEPPOL_BIS3_CUSTOMIZATION : FACTURX_EN16931_GUIDELINE;
  const profileXml = options.peppolProfile ? el("cbc:ProfileID", PEPPOL_BIS3_PROFILE) : "";

  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + `<${rootTag} xmlns="${rootNs}" xmlns:cac="${UBL_CAC_NS}" xmlns:cbc="${UBL_CBC_NS}">`
    + el("cbc:CustomizationID", customization)
    + profileXml
    + text("cbc:ID", invoice.number)
    + text("cbc:IssueDate", invoice.issueDate)
    + (!isCreditNote && invoice.dueDate ? text("cbc:DueDate", invoice.dueDate) : "")
    + el(typeTag, invoice.typeCode)
    + notesXml
    + el("cbc:DocumentCurrencyCode", invoice.currency)
    + billingRef
    + party("cac:AccountingSupplierParty", invoice.seller)
    + party("cac:AccountingCustomerParty", invoice.buyer)
    + deliveryXml
    + paymentMeans
    + paymentTerms
    + taxTotal
    + monetaryTotal
    + linesXml
    + `</${rootTag}>\n`;
};

/** Valide (EN 16931) puis sérialise en UBL 2.1 (Invoice-2 ou CreditNote-2). */
export const buildUblXml = (
  invoice: EInvoice,
  options: UblRenderOptions = {},
): Effect.Effect<{ readonly xml: string; readonly totals: EInvoiceTotals }, EInvoiceValidationError> =>
  Effect.map(validateEInvoice(invoice), (totals) => ({ xml: renderUblXml(invoice, totals, options), totals }));
