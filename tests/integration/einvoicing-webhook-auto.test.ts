/** einvoicing : webhook PA signé HMAC (refus non signé, isolation) et émission automatique à la validation (mode solo). */
import { createHmac } from "node:crypto";
import { describe, it, expect, vi } from "vitest";
vi.mock("astro:actions", () => ({
  ActionError: class ActionError extends Error {
    code: string;
    constructor(opts: { code: string; message: string }) { super(opts.message); this.code = opts.code; }
  },
  defineAction: (x: unknown) => x,
}));
import { Effect, Exit } from "effect";
import { and, eq } from "drizzle-orm";
import { getDrizzle } from "@/database/drizzle";
import { organization } from "@/database/schemas/auth.schema";
import { einvoiceTransmissions } from "@/modules/einvoicing/schema";
import { einvoiceSettingsService } from "@/modules/einvoicing/services/settings.service";
import { einvoiceTransmissionService } from "@/modules/einvoicing/services/transmission.service";

const orgId = async (slug: string) => {
  const [row] = await getDrizzle().select().from(organization).where(eq(organization.slug, slug)).limit(1);
  expect(row, slug).toBeDefined();
  return row!.id;
};
const sign = (body: string, secret: string) => `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;

describe("Facturation électronique : webhook PA et émission automatique", () => {
  it("n'accepte que les webhooks signés par le secret de l'organisation et met à jour le cycle de vie", async () => {
    const mairie = await orgId("mairie-annecy");
    const librairie = await orgId("librairie-arcades-sainte-claire");
    const secret = "whsec_annecy_hmac_2026";
    await Effect.runPromise(einvoiceSettingsService.upsert(mairie, { enabled: true, defaultProvider: "sandbox", paWebhookSecret: secret }, null));

    const externalId = `PA-WH-${Date.now()}`;
    const [tx] = await getDrizzle().insert(einvoiceTransmissions).values({
      organizationId: mairie,
      direction: "outbound",
      sourceModule: "manual",
      documentNumber: `FAC-WH-${Date.now()}`,
      documentType: "380",
      provider: "sandbox",
      format: "ubl",
      profile: "en16931",
      lifecycleStatus: "DEPOSITED",
      externalId,
      counterpartyName: "Librairie des Arcades",
      currency: "EUR",
      netMinor: 5000,
      taxMinor: 1000,
      grossMinor: 6000,
      issueDate: "2026-09-20",
    }).returning();
    try {
      const body = JSON.stringify({ externalId, afnorCode: "203", eventId: `evt-${externalId}` });

      const forged = await Effect.runPromise(Effect.flip(einvoiceTransmissionService.handleWebhook(mairie, body, sign(body, "mauvais-secret"))));
      expect(forged).toMatchObject({ code: "UNAUTHORIZED" });
      const unsigned = await Effect.runPromise(Effect.flip(einvoiceTransmissionService.handleWebhook(mairie, body, null)));
      expect(unsigned).toMatchObject({ code: "UNAUTHORIZED" });

      // Isolation : la même charge signée pour la Mairie, postée sur une autre organisation, ne touche pas la transmission.
      const crossOrg = await Effect.runPromise(Effect.exit(einvoiceTransmissionService.handleWebhook(librairie, body, sign(body, secret))));
      if (Exit.isSuccess(crossOrg)) expect(crossOrg.value.processed).toBe(false);
      const [untouched] = await getDrizzle().select().from(einvoiceTransmissions).where(eq(einvoiceTransmissions.id, tx!.id));
      expect(untouched?.lifecycleStatus).toBe("DEPOSITED");

      const ok = await Effect.runPromise(einvoiceTransmissionService.handleWebhook(mairie, body, sign(body, secret)));
      expect(ok).toMatchObject({ ok: true, processed: true, status: "RECEIVED" });
      const detail = await Effect.runPromise(einvoiceTransmissionService.get(mairie, tx!.id));
      expect(detail.transmission.lifecycleStatus).toBe("RECEIVED");
      expect(detail.events.some((e) => e.afnorCode === "203")).toBe(true);

      const unknown = JSON.stringify({ externalId: "PA-INCONNU", afnorCode: "212" });
      expect(await Effect.runPromise(einvoiceTransmissionService.handleWebhook(mairie, unknown, sign(unknown, secret)))).toMatchObject({ processed: false });
      const badJson = "pas du json";
      const bad = await Effect.runPromise(Effect.flip(einvoiceTransmissionService.handleWebhook(mairie, badJson, sign(badJson, secret))));
      expect(bad).toMatchObject({ code: "BAD_REQUEST" });
    } finally {
      await getDrizzle().delete(einvoiceTransmissions).where(eq(einvoiceTransmissions.id, tx!.id));
    }
  });

  it("émet automatiquement à la validation quand l'organisation est réglée en auto, sans doublon ni fuite inter-organisations", async () => {
    const librairie = await orgId("librairie-arcades-sainte-claire");
    const before = await Effect.runPromise(einvoiceSettingsService.get(librairie));
    await Effect.runPromise(einvoiceSettingsService.upsert(librairie, { enabled: true, defaultProvider: "sandbox", emissionMode: "auto_on_validate" }, null));
    let createdId: string | null = null;
    try {
      const created = await Effect.runPromise(einvoiceTransmissionService.createDraftFromSalesDocument(librairie, "sale-libr-001", null));
      createdId = created.id;
      expect(created.organizationId).toBe(librairie);
      expect(created.payloadSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(created.lifecycleStatus).not.toBe("DRAFT");
      expect(created.externalId).toBeTruthy();
      const detail = await Effect.runPromise(einvoiceTransmissionService.get(librairie, created.id));
      expect(detail.events.map((e) => e.toStatus)).toEqual(expect.arrayContaining(["DRAFT", "DEPOSITED"]));

      const again = await Effect.runPromise(einvoiceTransmissionService.createDraftFromSalesDocument(librairie, "sale-libr-001", null));
      expect(again.id).toBe(created.id);
      const rows = await getDrizzle().select().from(einvoiceTransmissions).where(and(eq(einvoiceTransmissions.sourceModule, "sales"), eq(einvoiceTransmissions.sourceDocumentId, "sale-libr-001")));
      expect(rows).toHaveLength(1);

      // Une autre organisation ne peut pas générer de transmission depuis la facture de la Librairie.
      const mairie = await orgId("mairie-annecy");
      const foreign = await Effect.runPromise(Effect.flip(einvoiceTransmissionService.createDraftFromSalesDocument(mairie, "sale-libr-001", null)));
      expect(foreign).toMatchObject({ code: "NOT_FOUND" });
    } finally {
      if (createdId) await getDrizzle().delete(einvoiceTransmissions).where(eq(einvoiceTransmissions.id, createdId));
      await Effect.runPromise(einvoiceSettingsService.upsert(librairie, { emissionMode: before.emissionMode }, null));
    }
  });
});
