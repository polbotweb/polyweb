import { createHmac } from "node:crypto";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import {
  AFNOR_STATUS_CODES,
  buildFacturXml,
  buildUblXml,
  canTransitionLifecycle,
  createPAProvider,
  FACTURX_PROFILE_GUIDELINES,
  FACTURX_PROFILES,
  formatPeppolParticipantId,
  isLikelyPublicSiren,
  isValidFrenchLegalId,
  lookupPPFDirectory,
  parseIncomingInvoiceXml,
  PEPPOL_BIS3_CUSTOMIZATION,
  renderEReportingXml,
  statusFromAfnorCode,
  type EInvoice,
  type FetchLike,
} from "@/core/einvoice";

const sampleInvoice: EInvoice = {
  typeCode: "380",
  number: "FAC-2026-0001",
  issueDate: "2026-09-02",
  dueDate: "2026-10-02",
  currency: "EUR",
  seller: {
    name: "Boulangerie du Pâquier",
    vatId: "FR12882451209",
    legalId: { value: "882451209", scheme: "0002" },
    address: { line1: "12 Rue du Pâquier", postcode: "74000", city: "Annecy", country: "FR" },
    email: "compta@boulangerie-paquier.fr",
  },
  buyer: {
    name: "Mairie d'Annecy",
    vatId: "FR64217400100",
    legalId: { value: "217400100", scheme: "0002" },
    address: { line1: "Esplanade de l'Hôtel de Ville", postcode: "74000", city: "Annecy", country: "FR" },
    email: "finances@annecy.fr",
  },
  lines: [
    { id: "1", name: "Viennoiseries réception", quantity: "100", unitCode: "C62", unitPriceMinor: 150, netMinor: 15000, vatCategory: "S", vatRatePercent: "5.5" },
    { id: "2", name: "Prestation traiteur", quantity: "1", unitCode: "C62", unitPriceMinor: 50000, netMinor: 50000, vatCategory: "S", vatRatePercent: "20" },
  ],
  payeeIban: "FR7630006000011234567890189",
  paymentReference: "FAC-2026-0001",
  paymentTerms: "30 jours fin de mois",
  deliveryAddress: { line1: "Salle Pierre Lamy, 12 Rue de la République", postcode: "74000", city: "Annecy", country: "FR" },
  operationNature: "mixed",
  vatOnDebits: true,
};

const jsonResponse = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

describe("core/einvoice : Factur-X profils & UBL 2.1 (France 2026)", () => {
  it("sérialise tous les profils Factur-X (Minimum, Basic, EN 16931, Extended) avec les bons URN", () => {
    for (const profile of FACTURX_PROFILES) {
      const { xml, totals } = Effect.runSync(buildFacturXml(sampleInvoice, profile));
      expect(xml).toContain(FACTURX_PROFILE_GUIDELINES[profile]);
      expect(totals.taxBasisMinor).toBe(65000);
      expect(totals.taxMinor).toBe(10825);
      expect(totals.grandTotalMinor).toBe(75825);
      if (profile === "minimum") {
        expect(xml).not.toContain("IncludedSupplyChainTradeLineItem");
      } else {
        expect(xml).toContain("IncludedSupplyChainTradeLineItem");
      }
    }
  });

  it("sérialise une facture UBL 2.1 EN 16931 avec mentions B2B 2026 et la relit en round-trip", () => {
    const { xml, totals } = Effect.runSync(buildUblXml(sampleInvoice));
    expect(xml).toContain('xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"');
    expect(xml).toContain('<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>');
    expect(xml).toContain('schemeID="0002">217400100<');
    expect(xml).toContain("<cac:Delivery>");
    expect(xml).toContain("livraison de biens et prestation de services");
    expect(xml).toContain("paiement de la taxe d&apos;après les débits");

    const parsed = Effect.runSync(parseIncomingInvoiceXml(xml));
    expect(parsed.format).toBe("ubl");
    expect(parsed.typeCode).toBe("380");
    expect(parsed.number).toBe("FAC-2026-0001");
    expect(parsed.sellerSiren).toBe("882451209");
    expect(parsed.netMinor).toBe(totals.taxBasisMinor);
    expect(parsed.taxMinor).toBe(totals.taxMinor);
    expect(parsed.grossMinor).toBe(totals.grandTotalMinor);
    expect(parsed.lines).toHaveLength(2);
  });

  it("sérialise et relit un avoir UBL 2.1 (CreditNote 381) avec profil Peppol BIS 3.0", () => {
    const creditNote: EInvoice = {
      ...sampleInvoice,
      typeCode: "381",
      number: "AV-2026-0001",
      dueDate: null,
      precedingInvoice: { number: "FAC-2026-0001", issueDate: "2026-09-02" },
    };
    const { xml } = Effect.runSync(buildUblXml(creditNote, { peppolProfile: true }));
    expect(xml).toContain('xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"');
    expect(xml).toContain(PEPPOL_BIS3_CUSTOMIZATION);
    expect(xml).toContain("<cac:BillingReference>");

    const parsed = Effect.runSync(parseIncomingInvoiceXml(xml));
    expect(parsed.format).toBe("ubl");
    expect(parsed.typeCode).toBe("381");
    expect(parsed.number).toBe("AV-2026-0001");
    expect(parsed.lines).toHaveLength(2);
  });
});

describe("core/einvoice : cycle de vie AFNOR XP Z12-012 et e-reporting", () => {
  it("mappe les codes AFNOR XP Z12-012 et valide les transitions", () => {
    expect(AFNOR_STATUS_CODES.DEPOSITED).toBe("200");
    expect(AFNOR_STATUS_CODES.PAID).toBe("212");
    expect(statusFromAfnorCode("205")).toBe("APPROVED");
    expect(statusFromAfnorCode("210")).toBe("REFUSED");
    expect(statusFromAfnorCode("999")).toBeNull();
    expect(canTransitionLifecycle("DRAFT", "DEPOSITED")).toBe(true);
    expect(canTransitionLifecycle("DEPOSITED", "AVAILABLE")).toBe(true);
    expect(canTransitionLifecycle("PAID", "DRAFT")).toBe(false);
  });

  it("génère un XML e-reporting et son empreinte SHA-256", () => {
    const { xml, sha256 } = renderEReportingXml({
      batchId: "EREP-2026-09-D1",
      sellerSiren: "882451209",
      sellerName: "Boulangerie du Pâquier",
      flowType: "b2c_transactions",
      periodStart: "2026-09-01",
      periodEnd: "2026-09-10",
      currency: "EUR",
      transactionCount: 42,
      netMinor: 250000,
      taxMinor: 13750,
      grossMinor: 263750,
      vatBreakdown: [{ category: "S", ratePercent: "5.5", baseMinor: 250000, taxMinor: 13750 }],
    });
    expect(xml).toContain("<FlowTypeCode>10</FlowTypeCode>");
    expect(xml).toContain("<SIREN>882451209</SIREN>");
    expect(xml).toContain("<TransactionCount>42</TransactionCount>");
    expect(sha256).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("core/einvoice : connecteurs PA (Sandbox, Chorus Pro, Peppol, PA générique) et Annuaire PPF", () => {
  it("exécute le cycle complet sur la PA Sandbox", async () => {
    const provider = createPAProvider({ provider: "sandbox", environment: "sandbox", webhookSecret: "sec123" });
    const testRes = await Effect.runPromise(provider.testConnection());
    expect(testRes.ok).toBe(true);

    const { xml } = Effect.runSync(buildFacturXml(sampleInvoice));
    const submitted = await Effect.runPromise(provider.submitInvoice({
      transmissionId: "tx-1",
      documentNumber: sampleInvoice.number,
      format: "facturx",
      xml,
      sha256: "a".repeat(64),
      sellerSiren: "882451209",
      buyerSiren: "217400100",
    }));
    expect(submitted.status).toBe("DEPOSITED");

    const s1 = await Effect.runPromise(provider.fetchStatus(submitted.externalId));
    expect(s1.status).toBe("AVAILABLE");

    const incoming = await Effect.runPromise(provider.fetchIncoming());
    expect(incoming.length).toBeGreaterThan(0);
    const parsedIn = Effect.runSync(parseIncomingInvoiceXml(incoming[0]!.xml));
    expect(parsedIn.number).toBe("FRN-ANNECY-2026-0042");

    const sig = createHmac("sha256", "sec123").update('{"event":"status"}').digest("hex");
    expect(await Effect.runPromise(provider.verifyWebhook('{"event":"status"}', `sha256=${sig}`))).toBe(true);
    expect(await Effect.runPromise(provider.verifyWebhook('{"event":"status"}', "bad"))).toBe(false);
  });

  it("pilote Chorus Pro (PISTE OAuth2 + dépôt flux + statut)", async () => {
    const calls: string[] = [];
    const fetchFn: FetchLike = async (url) => {
      const s = String(url);
      calls.push(s);
      if (s.includes("/oauth/token")) return jsonResponse({ access_token: "tok-piste" });
      if (s.includes("/deposer/flux")) return jsonResponse({ numeroFluxDepot: "CP-FLUX-99", libelle: "OK" });
      if (s.includes("/consulter")) return jsonResponse({ statut: "PAYEE", codeRetour: 0 });
      return jsonResponse({}, 404);
    };
    const provider = createPAProvider({
      provider: "chorus_pro",
      environment: "sandbox",
      clientId: "cid",
      clientSecret: "csec",
      chorusTechUser: "tech@annecy.fr",
      chorusTechPassword: "pwd",
      fetchFn,
    });
    const { xml } = Effect.runSync(buildFacturXml(sampleInvoice));
    const sub = await Effect.runPromise(provider.submitInvoice({
      transmissionId: "tx-cp",
      documentNumber: "FAC-2026-0001",
      format: "facturx",
      xml,
      sha256: "b".repeat(64),
      sellerSiren: "882451209",
      buyerSiren: "217400100",
    }));
    expect(sub.externalId).toBe("CP-FLUX-99");
    const st = await Effect.runPromise(provider.fetchStatus("CP-FLUX-99"));
    expect(st.status).toBe("PAID");
    expect(calls.some((c) => c.includes("/deposer/flux"))).toBe(true);
  });

  it("pilote Peppol Access Point (envoi UBL + statut + e-reporting)", async () => {
    expect(formatPeppolParticipantId("217400100")).toBe("0002:217400100");
    expect(formatPeppolParticipantId("21740010000018")).toBe("0009:21740010000018");
    const fetchFn: FetchLike = async (url) => {
      const s = String(url);
      if (s.endsWith("/v1/documents")) return jsonResponse({ messageId: "PEP-MSG-1" });
      if (s.includes("/status")) return jsonResponse({ afnorCode: "205" });
      if (s.endsWith("/v1/health")) return jsonResponse({ ok: true });
      return jsonResponse({}, 404);
    };
    const provider = createPAProvider({
      provider: "peppol",
      environment: "sandbox",
      baseUrl: "https://ap.peppol.test",
      apiKey: "pep-key",
      fetchFn,
    });
    const { xml } = Effect.runSync(buildUblXml(sampleInvoice, { peppolProfile: true }));
    const sub = await Effect.runPromise(provider.submitInvoice({
      transmissionId: "tx-pep",
      documentNumber: "FAC-2026-0001",
      format: "ubl",
      xml,
      sha256: "c".repeat(64),
      sellerSiren: "882451209",
      buyerSiren: "217400100",
    }));
    expect(sub.externalId).toBe("PEP-MSG-1");
    expect((await Effect.runPromise(provider.fetchStatus("PEP-MSG-1"))).status).toBe("APPROVED");
    expect((await Effect.runPromise(provider.testConnection())).ok).toBe(true);
  });

  it("pilote la PA générique (preset Pennylane / OAuth2 / Bearer + e-reporting)", async () => {
    const fetchFn: FetchLike = async (url) => {
      const s = String(url);
      if (s.endsWith("/invoices")) return jsonResponse({ externalId: "PNL-42", afnorCode: "200" });
      if (s.endsWith("/ereporting")) return jsonResponse({ id: "PNL-EREP-1", status: "ACCEPTED" });
      if (s.endsWith("/health")) return jsonResponse({ ok: true });
      return jsonResponse({}, 404);
    };
    const provider = createPAProvider({
      provider: "pdp_generic",
      preset: "pennylane",
      environment: "sandbox",
      apiKey: "pnl-token",
      fetchFn,
    });
    const { xml } = Effect.runSync(buildFacturXml(sampleInvoice));
    const sub = await Effect.runPromise(provider.submitInvoice({
      transmissionId: "tx-pnl",
      documentNumber: "FAC-2026-0001",
      format: "facturx",
      xml,
      sha256: "d".repeat(64),
      sellerSiren: "882451209",
    }));
    expect(sub.externalId).toBe("PNL-42");
    const erep = await Effect.runPromise(provider.submitEReporting({
      batchId: "b1",
      flowType: "b2c_transactions",
      periodStart: "2026-09-01",
      periodEnd: "2026-09-10",
      xml: "<Report/>",
      sha256: "e".repeat(64),
    }));
    expect(erep.status).toBe("ACCEPTED");
  });

  it("interroge l'annuaire PPF (détection B2G Annecy → Chorus Pro + contrôle Luhn)", async () => {
    expect(isValidFrenchLegalId("732829320")).toBe(true);
    expect(isValidFrenchLegalId("123456789")).toBe(false);
    expect(isLikelyPublicSiren("217400100")).toBe(true);

    const mairie = await Effect.runPromise(lookupPPFDirectory({ sirenOrSiret: "217400100", environment: "sandbox" }));
    expect(mairie.isPublicEntity).toBe(true);
    expect(mairie.recommendedProvider).toBe("chorus_pro");
    expect(mairie.paId).toBe("CHORUS-PRO");
  });
});
