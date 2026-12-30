/** Exonérations de TVA France / UE (EN 16931, CEF VATEX, Factur-X CII XSD 1.09, UBL 2.1, parse round-trip, mentions HTML). */
import { Effect, Exit } from "effect";
import { describe, expect, it } from "vitest";
import {
  buildFacturXml,
  buildUblXml,
  parseIncomingInvoiceXml,
  resolveExemptionReason,
  validateEInvoice,
  VATEX_CATALOG,
  type EInvoice,
} from "@/core/einvoice";
import { salesFacturXml, salesToEInvoice, type SalesEInvoiceSource } from "@/modules/sales/domain/einvoice";
import type { SellerProfile } from "@/modules/sales/domain/seller-profile";
import { renderSalesDocumentHtml, type PrintableSalesDocument } from "@/modules/sales/documents/template";
import { validateFacturXsd } from "../helpers/factur-x-xsd";

const run = <A, E>(e: Effect.Effect<A, E>) => Effect.runPromise(e);
const ruleOf = async (inv: EInvoice) => {
  const exit = await Effect.runPromiseExit(validateEInvoice(inv));
  return Exit.isFailure(exit) ? JSON.stringify(exit.cause).match(/"rule":"([^"]+)"/)?.[1] : null;
};

const bakerySeller: SellerProfile = {
  legalName: "Camille Mercier - Boulangerie Solitaire de Meythet",
  vatNumber: null,
  legalId: "900700709",
  legalIdScheme: "0002",
  addressLine1: "22 Route de Frangy",
  addressLine2: null,
  postcode: "74960",
  city: "Meythet",
  country: "FR",
  email: "camille@boulangerie-meythet.demo",
  iban: null,
  bic: null,
  vatRegime: "franchise_293b",
};

const normalSeller: SellerProfile = {
  legalName: "Librairie des Arcades Sainte-Claire SARL",
  vatNumber: "FR68900500505",
  legalId: "900500505",
  legalIdScheme: "0002",
  addressLine1: "14 Rue Sainte-Claire",
  addressLine2: null,
  postcode: "74000",
  city: "Annecy",
  country: "FR",
  email: "contact@librairie-arcades.demo",
  iban: "FR7630006000011234567890189",
  bic: "AGRIFRPP",
  vatRegime: "normal",
};

const baseDoc: SalesEInvoiceSource = {
  kind: "invoice",
  status: "issued",
  number: "FAC-2026-0001",
  issueDate: "2026-09-15",
  dueDate: "2026-10-15",
  currency: "EUR",
  customerName: "Fromagerie des Alpages de Pringy",
  customerEmail: "romain@alpages.demo",
  customerAddress: "6 Route d'Annecy\n74370 Pringy",
  customerCountry: "FR",
  customerVatNumber: null,
  customerSiren: "900600602",
  operationNature: "goods",
  vatOnDebits: false,
  netMinor: 36000,
  taxMinor: 0,
  grossMinor: 36000,
  taxMention: null,
  notes: null,
  sourceDocumentId: null,
  lines: [{ description: "Pain au levain 500 g", quantity: "120", unitPriceMinor: 300, taxCategory: "exempt", ratePercent: "0", netMinor: 36000 }],
};

describe("core/einvoice & sales : franchise en base (art. 293 B) et exonérations TVA France/UE", () => {
  it("franchise en base (art. 293 B) sans n° TVA : catégorie E, VATEX-FR-FRANCHISE, BT-30 + BT-32 FC, XSD + UBL + round-trip + HTML", async () => {
    const { invoice, xml, totals } = await run(salesFacturXml(baseDoc, bakerySeller, "fr"));
    expect(totals.taxMinor).toBe(0);
    expect(totals.grandTotalMinor).toBe(36000);
    expect(invoice.seller.vatId).toBeNull();
    expect(invoice.seller.legalId).toEqual({ value: "900700709", scheme: "0002" });
    expect(invoice.seller.taxRegistrationId).toBe("900700709");
    expect(invoice.exemptionReasons?.E).toEqual({
      code: "VATEX-FR-FRANCHISE",
      text: "TVA non applicable, art. 293 B du CGI",
    });

    // CII Factur-X 1.09 EN 16931 XSD
    expect(xml).toContain('<ram:ID schemeID="0002">900700709</ram:ID>');
    expect(xml).toContain('<ram:ID schemeID="FC">900700709</ram:ID>');
    expect(xml).not.toContain('schemeID="VA"');
    expect(xml).toContain("<ram:CategoryCode>E</ram:CategoryCode>");
    expect(xml).toContain("<ram:ExemptionReasonCode>VATEX-FR-FRANCHISE</ram:ExemptionReasonCode>");
    expect(xml).toContain("TVA non applicable, art. 293 B du CGI");
    const xsd = await validateFacturXsd(xml);
    expect(xsd.errors).toEqual([]);
    expect(xsd.valid).toBe(true);

    // Round-trip CII
    const parsedCii = await run(parseIncomingInvoiceXml(xml));
    expect(parsedCii.sellerVat).toBeNull();
    expect(parsedCii.sellerSiren).toBe("900700709");
    expect(parsedCii.sellerTaxRegistrationId).toBe("900700709");
    expect(parsedCii.lines[0]?.vatCategory).toBe("E");
    expect(parsedCii.exemptionReasons).toContainEqual({
      category: "E",
      code: "VATEX-FR-FRANCHISE",
      text: "TVA non applicable, art. 293 B du CGI",
    });

    // UBL 2.1 + round-trip
    const { xml: ublXml } = await run(buildUblXml(invoice, { peppolProfile: true }));
    expect(ublXml).toContain("<cbc:TaxExemptionReasonCode>VATEX-FR-FRANCHISE</cbc:TaxExemptionReasonCode>");
    expect(ublXml).toContain("<cbc:ID>FC</cbc:ID>");
    const parsedUbl = await run(parseIncomingInvoiceXml(ublXml));
    expect(parsedUbl.sellerVat).toBeNull();
    expect(parsedUbl.sellerTaxRegistrationId).toBe("900700709");
    expect(parsedUbl.lines[0]?.vatCategory).toBe("E");
    expect(parsedUbl.exemptionReasons).toContainEqual({
      category: "E",
      code: "VATEX-FR-FRANCHISE",
      text: "TVA non applicable, art. 293 B du CGI",
    });

    // Mention PDF/HTML automatique
    const printable: PrintableSalesDocument = {
      kind: "invoice", number: "FAC-2026-0001", title: "Livraison pains", status: "ISSUED", currency: "EUR",
      customerName: baseDoc.customerName, customerAddress: baseDoc.customerAddress, customerVatNumber: null,
      customerEmail: baseDoc.customerEmail, issueDate: baseDoc.issueDate, dueDate: baseDoc.dueDate, validUntil: null,
      netMinor: 36000, taxMinor: 0, grossMinor: 36000, paidMinor: 36000, creditedMinor: 0, taxMention: null, notes: null,
      lines: [{ description: "Pain au levain", quantity: "120", unitPriceMinor: 300, discountPercent: "0", ratePercent: "0", netMinor: 36000 }],
    };
    const html = renderSalesDocumentHtml(printable, { locale: "fr", seller: bakerySeller });
    expect(html).toContain("TVA non applicable, art. 293 B du CGI");
  });

  it("exonération art. 261 CGI (collectivité / enseignement) configurable par organisation : XSD + UBL + round-trip", async () => {
    const publicSeller: SellerProfile = { ...bakerySeller, legalName: "Commune d'Annecy", legalId: "200063402", vatRegime: "exempt" };
    const overrides = { E: { code: "VATEX-FR-CGI261-4", text: "Exonération de TVA, art. 261-4 du CGI (formation)" } };
    const { invoice, xml } = await run(salesFacturXml(baseDoc, publicSeller, "fr", overrides));
    expect(invoice.exemptionReasons?.E).toEqual(overrides.E);
    expect(xml).toContain("<ram:ExemptionReasonCode>VATEX-FR-CGI261-4</ram:ExemptionReasonCode>");
    expect((await validateFacturXsd(xml)).valid).toBe(true);
    const parsed = await run(parseIncomingInvoiceXml(xml));
    expect(parsed.exemptionReasons?.[0]?.code).toBe("VATEX-FR-CGI261-4");
  });

  it("livraison intracommunautaire (K / VATEX-EU-IC), export hors UE (G / VATEX-EU-G), autoliquidation (AE / VATEX-EU-AE) : XSD + UBL + round-trip", async () => {
    const cases = [
      {
        label: "K",
        doc: { ...baseDoc, customerCountry: "DE", customerVatNumber: "DE123456789", taxMention: "intra-eu-goods-exempt" },
        expectedCode: "VATEX-EU-IC",
      },
      {
        label: "G",
        doc: { ...baseDoc, customerCountry: "CH", customerVatNumber: null, taxMention: "export-exempt" },
        expectedCode: "VATEX-EU-G",
      },
      {
        label: "AE",
        doc: { ...baseDoc, customerCountry: "BE", customerVatNumber: "BE0123456789", taxMention: "reverse-charge-services" },
        expectedCode: "VATEX-EU-AE",
      },
    ] as const;

    for (const c of cases) {
      const { invoice, xml } = await run(salesFacturXml(c.doc, normalSeller, "fr"));
      expect(invoice.lines[0]?.vatCategory).toBe(c.label);
      expect(invoice.exemptionReasons?.[c.label]?.code).toBe(c.expectedCode);
      expect((await validateFacturXsd(xml)).valid, c.label).toBe(true);
      const parsedCii = await run(parseIncomingInvoiceXml(xml));
      expect(parsedCii.exemptionReasons?.[0]?.code).toBe(c.expectedCode);
      const { xml: ublXml } = await run(buildUblXml(invoice));
      const parsedUbl = await run(parseIncomingInvoiceXml(ublXml));
      expect(parsedUbl.exemptionReasons?.[0]?.code).toBe(c.expectedCode);
    }
  });

  it("hors champ TVA (O / VATEX-EU-O) : interdit BT-31 et BT-48 (BR-O-02), valide XSD + UBL", async () => {
    const inv: EInvoice = {
      typeCode: "380", number: "FAC-O-1", issueDate: "2026-09-15", dueDate: "2026-10-15", currency: "EUR",
      seller: { name: "Association Annecy", legalId: { value: "900700709", scheme: "0002" }, address: { country: "FR" } },
      buyer: { name: "Membre", address: { country: "FR" } },
      lines: [{ id: "1", name: "Cotisation hors champ", quantity: "1", unitPriceMinor: 5000, netMinor: 5000, vatCategory: "O", vatRatePercent: "0" }],
      exemptionReasons: { O: resolveExemptionReason("O", { locale: "fr" }) },
    };
    const { xml } = await run(buildFacturXml(inv));
    expect((await validateFacturXsd(xml)).valid).toBe(true);
    expect(xml).toContain("<ram:ExemptionReasonCode>VATEX-EU-O</ram:ExemptionReasonCode>");
    const { xml: ubl } = await run(buildUblXml(inv));
    expect((await run(parseIncomingInvoiceXml(ubl))).exemptionReasons?.[0]?.code).toBe("VATEX-EU-O");
    // BR-O-02 interdit vatId vendeur ET vatId acheteur
    expect(await ruleOf({ ...inv, seller: { ...inv.seller, vatId: "FR68900500505" } })).toBe("BR-O-02");
    expect(await ruleOf({ ...inv, buyer: { ...inv.buyer, vatId: "FR68900500505" } })).toBe("BR-O-02");
  });

  it("contrôles négatifs EN 16931 : BR-E-02, BR-E-05, BR-E-10, BR-IC-02, BR-IC-05, BR-G-02, BR-AE-02", async () => {
    const baseInv = await run(salesToEInvoice(baseDoc, bakerySeller, "fr"));
    // Sans vatId ET sans taxRegistrationId → BR-E-02
    expect(await ruleOf({ ...baseInv, seller: { ...baseInv.seller, vatId: null, taxRegistrationId: null } })).toBe("BR-E-02");
    // Taux non nul en catégorie E → BR-E-05
    expect(await ruleOf({ ...baseInv, lines: [{ ...baseInv.lines[0]!, vatRatePercent: "5.5" }] })).toBe("BR-E-05");
    // Sans motif en catégorie E → BR-E-10
    expect(await ruleOf({ ...baseInv, exemptionReasons: {} })).toBe("BR-E-10");
    // Catégorie K : BT-32 seul ne suffit pas (BR-IC-02 exige BT-31 + BT-48), taux > 0 → BR-IC-05
    const invK: EInvoice = {
      ...baseInv,
      buyer: { ...baseInv.buyer, vatId: "DE123456789" },
      lines: [{ ...baseInv.lines[0]!, vatCategory: "K", vatRatePercent: "0" }],
      exemptionReasons: { K: { code: "VATEX-EU-IC", text: VATEX_CATALOG["VATEX-EU-IC"].defaultText.fr } },
    };
    expect(await ruleOf(invK)).toBe("BR-IC-02");
    expect(await ruleOf({ ...invK, seller: { ...invK.seller, vatId: "FR68900500505" }, lines: [{ ...invK.lines[0]!, vatRatePercent: "20" }] })).toBe("BR-IC-05");
    // Catégorie G : BT-32 seul ne suffit pas (BR-G-02 exige BT-31)
    const invG: EInvoice = { ...baseInv, lines: [{ ...baseInv.lines[0]!, vatCategory: "G", vatRatePercent: "0" }], exemptionReasons: { G: { code: "VATEX-EU-G" } } };
    expect(await ruleOf(invG)).toBe("BR-G-02");
    // Catégorie AE : acheteur sans vatId → BR-AE-02
    const invAE: EInvoice = { ...baseInv, lines: [{ ...baseInv.lines[0]!, vatCategory: "AE", vatRatePercent: "0" }], exemptionReasons: { AE: { code: "VATEX-EU-AE" } } };
    expect(await ruleOf(invAE)).toBe("BR-AE-02");
  });
});
