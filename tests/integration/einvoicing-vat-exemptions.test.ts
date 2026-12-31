/** Intégration : émission réelle Franchise en base (art. 293 B, solo Boulangerie) et Exonération art. 261 (Mairie d'Annecy) + XSD Factur-X + surcharges par organisation. */
import { describe, it, expect, vi } from "vitest";
vi.mock("astro:actions", () => ({
  ActionError: class ActionError extends Error {
    code: string;
    constructor(opts: { code: string; message: string }) { super(opts.message); this.code = opts.code; }
  },
  defineAction: (x: unknown) => x,
}));
import { Effect } from "effect";
import { eq } from "drizzle-orm";
import { getDrizzle } from "@/database/drizzle";
import { organization } from "@/database/schemas/auth.schema";
import { parseIncomingInvoiceXml } from "@/core/einvoice";
import { einvoiceTransmissions } from "@/modules/einvoicing/schema";
import { einvoiceSettingsService } from "@/modules/einvoicing/services/settings.service";
import { einvoiceTransmissionService } from "@/modules/einvoicing/services/transmission.service";
import { validateFacturXsd } from "../helpers/factur-x-xsd";

const orgId = async (slug: string) => {
  const [row] = await getDrizzle().select().from(organization).where(eq(organization.slug, slug)).limit(1);
  expect(row, slug).toBeDefined();
  return row!.id;
};

describe("Facturation électronique : franchise en base (art. 293 B) et exonération art. 261 en base réelle", () => {
  it("la Boulangerie Solitaire de Meythet (solo, franchise 293 B sans n° TVA) émet automatiquement une facture Factur-X valide XSD", async () => {
    const boulangerie = await orgId("perso-boulangerie-meythet");
    const created = await Effect.runPromise(
      einvoiceTransmissionService.createDraftFromSalesDocument(boulangerie, "sale-boul-001", null),
    );
    try {
      expect(created.organizationId).toBe(boulangerie);
      expect(created.taxMinor).toBe(0);
      expect(created.grossMinor).toBe(36000);
      expect(created.lifecycleStatus).not.toBe("DRAFT");
      expect(created.externalId).toBeTruthy();

      const archive = await Effect.runPromise(einvoiceTransmissionService.downloadArchive(boulangerie, created.id));
      const xml = Buffer.from(archive.bytes).toString("utf8");
      expect(xml).toContain("<ram:CategoryCode>E</ram:CategoryCode>");
      expect(xml).toContain("<ram:ExemptionReasonCode>VATEX-FR-FRANCHISE</ram:ExemptionReasonCode>");
      expect(xml).toContain("TVA non applicable, art. 293 B du CGI");
      expect(xml).toContain('<ram:ID schemeID="FC">900700709</ram:ID>');
      expect(xml).not.toContain('schemeID="VA"');

      const xsd = await validateFacturXsd(xml);
      expect(xsd.errors).toEqual([]);
      expect(xsd.valid).toBe(true);

      const parsed = await Effect.runPromise(parseIncomingInvoiceXml(xml));
      expect(parsed.sellerVat).toBeNull();
      expect(parsed.sellerSiren).toBe("900700709");
      expect(parsed.sellerTaxRegistrationId).toBe("900700709");
      expect(parsed.exemptionReasons?.[0]?.code).toBe("VATEX-FR-FRANCHISE");
    } finally {
      await getDrizzle().delete(einvoiceTransmissions).where(eq(einvoiceTransmissions.id, created.id));
    }
  });

  it("la Mairie d'Annecy (exonérée art. 261 sans n° TVA) génère un brouillon Factur-X valide XSD avec surcharge organisation", async () => {
    const mairie = await orgId("mairie-annecy");
    const before = await Effect.runPromise(einvoiceSettingsService.get(mairie));
    let createdId: string | null = null;
    try {
      const customMention = "Exonération de TVA, art. 261-7 du CGI (Commune d'Annecy)";
      await Effect.runPromise(einvoiceSettingsService.upsert(mairie, {
        vatExemptionOverrides: { E: { code: "VATEX-FR-CGI261-7", text: customMention } },
      }, null));

      const draft = await Effect.runPromise(
        einvoiceTransmissionService.createDraftFromSalesDocument(mairie, "sale-mairie-001", null),
      );
      createdId = draft.id;
      expect(draft.lifecycleStatus).toBe("DRAFT");
      expect(draft.taxMinor).toBe(0);
      expect(draft.grossMinor).toBe(25000);

      const archive = await Effect.runPromise(einvoiceTransmissionService.downloadArchive(mairie, draft.id));
      const xml = Buffer.from(archive.bytes).toString("utf8");
      expect(xml).toContain("<ram:ExemptionReasonCode>VATEX-FR-CGI261-7</ram:ExemptionReasonCode>");
      expect(xml).toContain("Commune d&apos;Annecy");
      expect(xml).toContain('<ram:ID schemeID="FC">200063402</ram:ID>');
      expect((await validateFacturXsd(xml)).valid).toBe(true);
    } finally {
      if (createdId) await getDrizzle().delete(einvoiceTransmissions).where(eq(einvoiceTransmissions.id, createdId));
      await Effect.runPromise(einvoiceSettingsService.upsert(mairie, { vatExemptionOverrides: before.vatExemptionOverrides }, null));
    }
  });
});
