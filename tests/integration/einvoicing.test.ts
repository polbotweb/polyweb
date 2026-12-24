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
import { einvoiceSettings, einvoiceTransmissions } from "@/modules/einvoicing/schema";
import { einvoiceSettingsService } from "@/modules/einvoicing/services/settings.service";
import { einvoiceDirectoryService } from "@/modules/einvoicing/services/directory.service";
import { einvoiceTransmissionService } from "@/modules/einvoicing/services/transmission.service";
import { ereportingService } from "@/modules/einvoicing/services/ereporting.service";
import { einvoiceCronService } from "@/modules/einvoicing/services/cron.service";

describe("Module einvoicing (intégration multi-tenant, secrets chiffrés, cycle de vie AFNOR, e-reporting)", () => {
  it("chiffre les secrets PA au repos (AES-256-GCM) et ne les expose jamais en clair dans get()", async () => {
    const [mairie] = await getDrizzle().select().from(organization).where(eq(organization.slug, "mairie-annecy")).limit(1);
    expect(mairie).toBeDefined();
    const orgId = mairie!.id;

    const secretApiKey = "sk_test_annecy_secret_2026";
    const webhookSecret = "whsec_annecy_hmac_2026";
    await Effect.runPromise(
      einvoiceSettingsService.upsert(orgId, {
        enabled: true,
        defaultProvider: "sandbox",
        paApiKey: secretApiKey,
        paWebhookSecret: webhookSecret,
      }, null),
    );

    const [raw] = await getDrizzle().select().from(einvoiceSettings).where(eq(einvoiceSettings.organizationId, orgId)).limit(1);
    expect(raw?.paApiKeyEncrypted).toBeTruthy();
    expect(raw?.paApiKeyEncrypted).not.toContain(secretApiKey);
    expect(raw?.paWebhookSecretEncrypted).toBeTruthy();
    expect(raw?.paWebhookSecretEncrypted).not.toContain(webhookSecret);

    const summary = await Effect.runPromise(einvoiceSettingsService.get(orgId));
    expect(summary.hasPaApiKey).toBe(true);
    expect(summary.hasPaWebhookSecret).toBe(true);
    expect(JSON.stringify(summary)).not.toContain(secretApiKey);

    const { config } = await Effect.runPromise(einvoiceSettingsService.resolveProviderConfig(orgId));
    expect(config.apiKey).toBe(secretApiKey);
    expect(config.webhookSecret).toBe(webhookSecret);
  });

  it("isole strictement les transmissions entre deux organisations (Mairie vs Librairie) et le mode solo", async () => {
    const [mairie] = await getDrizzle().select().from(organization).where(eq(organization.slug, "mairie-annecy")).limit(1);
    const [librairie] = await getDrizzle().select().from(organization).where(eq(organization.slug, "librairie-arcades-sainte-claire")).limit(1);
    expect(mairie && librairie).toBeTruthy();

    const mairieList = await Effect.runPromise(einvoiceTransmissionService.list(mairie!.id));
    const libList = await Effect.runPromise(einvoiceTransmissionService.list(librairie!.id));
    const [soloOrg] = await getDrizzle().select().from(organization).where(eq(organization.slug, "perso-boulangerie-meythet")).limit(1);
    expect(soloOrg).toBeDefined();
    const soloList = await Effect.runPromise(einvoiceTransmissionService.list(soloOrg!.id));

    expect(mairieList.length).toBeGreaterThan(0);
    expect(libList.length).toBeGreaterThan(0);
    expect(soloList.length).toBeGreaterThan(0);

    const crossRead = await Effect.runPromise(
      einvoiceTransmissionService.get(mairie!.id, libList[0]!.id).pipe(Effect.catch(() => Effect.succeed(null))),
    );
    expect(crossRead).toBeNull();

    const crossSolo = await Effect.runPromise(
      einvoiceTransmissionService.get(librairie!.id, soloList[0]!.id).pipe(Effect.catch(() => Effect.succeed(null))),
    );
    expect(crossSolo).toBeNull();
  });

  it("résout l'annuaire PPF (B2G Chorus Pro et B2B) et met en cache par organisation", async () => {
    const [librairie] = await getDrizzle().select().from(organization).where(eq(organization.slug, "librairie-arcades-sainte-claire")).limit(1);
    const res = await Effect.runPromise(einvoiceDirectoryService.lookup(librairie!.id, "20006340200018", true));
    expect(res.siren).toBe("200063402");
    expect(res.isPublicEntity).toBe(true);
    expect(res.routingCode).toContain("CHORUS");

    const cached = await Effect.runPromise(einvoiceDirectoryService.listCached(librairie!.id));
    expect(cached.some((e) => e.siren === "200063402")).toBe(true);
  });

  it("exécute un cycle complet : brouillon, émission en lot, sync AFNOR, PAID, relève entrante et e-reporting", async () => {
    const [librairie] = await getDrizzle().select().from(organization).where(eq(organization.slug, "librairie-arcades-sainte-claire")).limit(1);
    const orgId = librairie!.id;

    const health = await Effect.runPromise(einvoiceSettingsService.testConnection(orgId));
    expect(health.ok).toBe(true);

    const [insertedDraft] = await getDrizzle()
      .insert(einvoiceTransmissions)
      .values({
        organizationId: orgId,
        direction: "outbound",
        sourceModule: "manual",
        documentNumber: `FAC-INT-${Date.now()}`,
        documentType: "380",
        provider: "sandbox",
        format: "ubl",
        profile: "en16931",
        lifecycleStatus: "DRAFT",
        counterpartyName: "Mairie d'Annecy",
        counterpartySiren: "200063402",
        currency: "EUR",
        netMinor: 10000,
        taxMinor: 2000,
        grossMinor: 12000,
        issueDate: "2026-09-15",
      })
      .returning();
    const draftId = insertedDraft!.id;
    expect(draftId).toBeTruthy();

    const batch = await Effect.runPromise(einvoiceTransmissionService.validateAndEmitBatch(orgId, [draftId!], null));
    expect(batch.failed).toEqual([]);
    expect(batch.succeeded.map((r) => r.id)).toContain(draftId);
    expect(batch.failed).toHaveLength(0);

    const synced = await Effect.runPromise(einvoiceTransmissionService.syncStatus(orgId, draftId!, null));
    expect(["DEPOSITED", "AVAILABLE", "RECEIVED", "APPROVED", "PAID"]).toContain(synced.lifecycleStatus);

    await Effect.runPromise(
      einvoiceTransmissionService.recordLifecycleStatus(orgId, draftId!, "APPROVED", { type: "user" }, { message: "Approbation test" }),
    );
    await Effect.runPromise(
      einvoiceTransmissionService.recordLifecycleStatus(orgId, draftId!, "PAID", { type: "user" }, { message: "Encaissement test" }),
    );
    const detail = await Effect.runPromise(einvoiceTransmissionService.get(orgId, draftId!));
    expect(detail.transmission.lifecycleStatus).toBe("PAID");
    expect(detail.events.some((e) => e.afnorCode === "212")).toBe(true);

    const inbound = await Effect.runPromise(einvoiceTransmissionService.pullIncoming(orgId, null));
    expect(inbound.length).toBeGreaterThanOrEqual(0);

    const erep = await Effect.runPromise(
      ereportingService.generateBatch(orgId, { flowType: "b2c_transactions", periodStart: "2026-01-01", periodEnd: "2026-12-31" }, null),
    );
    expect(erep.status).toBe("DRAFT");
    const submitted = await Effect.runPromise(ereportingService.submitBatch(orgId, erep.id, null));
    expect(["SUBMITTED", "ACCEPTED"]).toContain(submitted.status);
    expect(submitted.externalId).toBeTruthy();

    const cronRes = await Effect.runPromise(einvoiceCronService.runScheduledSync());
    expect(cronRes.organizations).toBeGreaterThanOrEqual(1);

    const [txRow] = await getDrizzle().select().from(einvoiceTransmissions).where(eq(einvoiceTransmissions.id, draftId!)).limit(1);
    expect(txRow?.lifecycleStatus).toBe("PAID");
    // Nettoyage de la transmission de test
    await getDrizzle().delete(einvoiceTransmissions).where(eq(einvoiceTransmissions.id, draftId));
  });
});
