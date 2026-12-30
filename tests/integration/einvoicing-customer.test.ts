import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("astro:actions", () => ({
  ActionError: class ActionError extends Error {},
  defineAction: (def: unknown) => def,
}));

import { Effect } from "effect";
import { eq, inArray } from "drizzle-orm";
import { getDrizzle } from "@/database/drizzle";
import { organization } from "@/database/schemas/auth.schema";
import { einvoiceStatusEvents, einvoiceTransmissions } from "@/modules/einvoicing/schema";
import { customerEInvoiceSummaries } from "@/modules/einvoicing/services/customer.service";
import { einvoiceTransmissionService } from "@/modules/einvoicing/services/transmission.service";

const db = getDrizzle();
const prefix = `customer-${randomUUID()}`;
let orgA = "";
let orgB = "";
const ids: string[] = [];

async function insert(name: string, status: (typeof einvoiceTransmissions.$inferInsert)["lifecycleStatus"], extra: Partial<typeof einvoiceTransmissions.$inferInsert> = {}) {
  const id = `${prefix}-${name}-${ids.length}`;
  ids.push(id);
  await db.insert(einvoiceTransmissions).values({
    id,
    organizationId: orgA,
    direction: "outbound",
    sourceModule: "sales",
    sourceDocumentId: `${prefix}-${name}`,
    documentNumber: id,
    lifecycleStatus: status,
    counterpartyName: "Client",
    currency: "EUR",
    netMinor: 10000,
    taxMinor: 2000,
    grossMinor: 12000,
    issueDate: "2026-09-15",
    transmittedAt: new Date("2026-09-15T10:00:00Z"),
    ...extra,
  });
  return id;
}

const doc = (name: string, organizationId: string | null = orgA) => ({ id: `${prefix}-${name}`, organizationId });

beforeAll(async () => {
  const [a] = await db.select().from(organization).where(eq(organization.slug, "mairie-annecy"));
  const [b] = await db.select().from(organization).where(eq(organization.slug, "librairie-arcades-sainte-claire"));
  orgA = a!.id;
  orgB = b!.id;
});

afterAll(async () => {
  if (ids.length) {
    await db.delete(einvoiceTransmissions).where(inArray(einvoiceTransmissions.id, ids));
  }
});

describe("Suivi client de la facturation électronique", () => {
  it("affiche les statuts émis sans exposer les données internes ni les autres organisations", async () => {
    const sent = await insert("sent", "APPROVED", { errorMessage: "Erreur interne" });
    await db.insert(einvoiceStatusEvents).values([
      { organizationId: orgA, transmissionId: sent, toStatus: "DRAFT", occurredAt: new Date("2026-09-15T09:00:00Z") },
      { organizationId: orgA, transmissionId: sent, toStatus: "DEPOSITED", afnorCode: "200", occurredAt: new Date("2026-09-15T10:00:00Z"), reasonMessage: "Note interne" },
      { organizationId: orgA, transmissionId: sent, toStatus: "APPROVED", afnorCode: "205", occurredAt: new Date("2026-09-15T11:00:00Z") },
    ]);
    await insert("draft", "DRAFT", { transmittedAt: null });
    await insert("queued", "QUEUED", { transmittedAt: null });
    await insert("incoming", "RECEIVED", { direction: "inbound" });
    await insert("manual", "APPROVED", { sourceModule: "manual" });
    await insert("platform", "PAID", { organizationId: null });

    const summaries = await Effect.runPromise(customerEInvoiceSummaries([
      doc("sent"), doc("draft"), doc("queued"), doc("incoming"), doc("manual"), doc("platform", null),
    ]));
    expect(Object.keys(summaries).sort()).toEqual([`${prefix}-platform`, `${prefix}-sent`].sort());
    const summary = summaries[`${prefix}-sent`]!;
    expect(summary.lifecycleStatus).toBe("APPROVED");
    expect(summary.events.map((e) => e.toStatus)).toEqual(["APPROVED", "DEPOSITED"]);
    expect(JSON.stringify(summaries)).not.toContain("Erreur interne");
    expect(JSON.stringify(summaries)).not.toContain("Note interne");

    expect(await Effect.runPromise(customerEInvoiceSummaries([doc("sent", orgB), doc("platform", orgA)]))).toEqual({});
    expect(await Effect.runPromise(einvoiceTransmissionService.publicSummaryForSalesDocument(orgA, `${prefix}-sent`))).toEqual(summary);
    expect(await Effect.runPromise(customerEInvoiceSummaries([]))).toEqual({});
  });
});
