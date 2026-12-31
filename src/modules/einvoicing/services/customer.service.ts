import { and, desc, eq, inArray, notInArray } from "drizzle-orm";
import { dbTry } from "@/lib/effect/run";
import { getDrizzle } from "@database/drizzle";
import { tenantScopeFilter, tenantScope } from "@/core/tenancy/scope";
import type { EInvoiceLifecycleStatus } from "@/core/einvoice/lifecycle";
import { einvoiceStatusEvents, einvoiceTransmissions } from "../schema";

export interface CustomerEInvoiceSummary {
  readonly id: string;
  readonly lifecycleStatus: EInvoiceLifecycleStatus;
  readonly format: string;
  readonly transmittedAt: Date | null;
  readonly events: readonly {
    readonly toStatus: EInvoiceLifecycleStatus;
    readonly afnorCode: string | null;
    readonly occurredAt: Date;
  }[];
}

export interface CustomerSalesDocument {
  readonly id: string;
  readonly organizationId: string | null;
}

const INTERNAL_STATUSES = ["DRAFT", "QUEUED"] as const;

/** Lecture seule : l'appelant doit avoir vérifié que le client possède ces documents. */
export const customerEInvoiceSummaries = (documents: readonly CustomerSalesDocument[]) =>
  dbTry("einvoicing.customer.summaries", async (): Promise<Record<string, CustomerEInvoiceSummary>> => {
    const result: Record<string, CustomerEInvoiceSummary> = {};
    const db = getDrizzle();
    const groups = new Map<string | null, string[]>();
    for (const doc of documents) {
      const ids = groups.get(doc.organizationId) ?? [];
      ids.push(doc.id);
      groups.set(doc.organizationId, ids);
    }
    for (const [organizationId, ids] of groups) {
      const rows = await db
        .select({
          id: einvoiceTransmissions.id,
          sourceDocumentId: einvoiceTransmissions.sourceDocumentId,
          lifecycleStatus: einvoiceTransmissions.lifecycleStatus,
          format: einvoiceTransmissions.format,
          transmittedAt: einvoiceTransmissions.transmittedAt,
        })
        .from(einvoiceTransmissions)
        .where(
          tenantScopeFilter(
            einvoiceTransmissions.organizationId,
            organizationId,
            inArray(einvoiceTransmissions.sourceDocumentId, ids),
            eq(einvoiceTransmissions.sourceModule, "sales"),
            eq(einvoiceTransmissions.direction, "outbound"),
          ),
        )
        .orderBy(desc(einvoiceTransmissions.createdAt));

      const latest = new Map<string, (typeof rows)[number]>();
      for (const row of rows) {
        if (row.sourceDocumentId && !latest.has(row.sourceDocumentId)) latest.set(row.sourceDocumentId, row);
      }
      const visible = [...latest.entries()].filter(([, row]) => {
        if (row.lifecycleStatus === "DRAFT" || row.lifecycleStatus === "QUEUED") return false;
        // Un rejet avant tout envoi reste interne à l'organisation.
        return !(row.lifecycleStatus === "REJECTED" && row.transmittedAt === null);
      });
      if (visible.length === 0) continue;

      const events = await db
        .select({
          transmissionId: einvoiceStatusEvents.transmissionId,
          toStatus: einvoiceStatusEvents.toStatus,
          afnorCode: einvoiceStatusEvents.afnorCode,
          occurredAt: einvoiceStatusEvents.occurredAt,
        })
        .from(einvoiceStatusEvents)
        .where(
          and(
            tenantScope(einvoiceStatusEvents.organizationId, organizationId),
            inArray(einvoiceStatusEvents.transmissionId, visible.map(([, row]) => row.id)),
            notInArray(einvoiceStatusEvents.toStatus, [...INTERNAL_STATUSES]),
          ),
        )
        .orderBy(desc(einvoiceStatusEvents.occurredAt));

      const byTransmission = new Map<string, CustomerEInvoiceSummary["events"][number][]>();
      for (const event of events) {
        const list = byTransmission.get(event.transmissionId) ?? [];
        if (list.length < 10) {
          list.push({ toStatus: event.toStatus, afnorCode: event.afnorCode, occurredAt: event.occurredAt });
        }
        byTransmission.set(event.transmissionId, list);
      }
      for (const [docId, row] of visible) {
        result[docId] = {
          id: row.id,
          lifecycleStatus: row.lifecycleStatus,
          format: row.format,
          transmittedAt: row.transmittedAt,
          events: byTransmission.get(row.id) ?? [],
        };
      }
    }
    return result;
  });
