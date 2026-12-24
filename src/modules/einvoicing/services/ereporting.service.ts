/**
 * Service e-reporting France 2026 : agrégation des flux B2C (boutique + ventes B2C),
 * B2B international (hors FR) et données d'encaissement (prestations de services / TVA débits).
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, lte, ne } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { renderEReportingXml, type EReportingFlowType, type EReportingVatLine } from "@/core/einvoice";
import { emitEventEffect } from "@/core/events";
import type { CurrencyCode } from "@/core/money";
import { tenantScope, tenantScopeFilter } from "@/core/tenancy/scope";
import { logAuditEventEffect } from "@/lib/audit";
import { fail } from "@/lib/effect/failure";
import { dbTry } from "@/lib/effect/run";
import { privateStorage } from "@/lib/storage/private";
import { sellerProfileOf } from "@/modules/sales/loaders/sellerProfile.loader";
import { sales } from "@/modules/sales/schema";
import { orders } from "@/modules/shop/schema/orders";
import { ereportingBatches } from "../schema";
import { einvoiceSettingsService } from "./settings.service";

export const ereportingService = {
  list: (organizationId: string | null) =>
    dbTry("einvoicing.erep.list", () =>
      getDrizzle()
        .select()
        .from(ereportingBatches)
        .where(tenantScope(ereportingBatches.organizationId, organizationId))
        .orderBy(desc(ereportingBatches.createdAt))
        .limit(50),
    ),

  generateBatch: (
    organizationId: string | null,
    input: { readonly flowType: EReportingFlowType; readonly periodStart: string; readonly periodEnd: string },
    actorId: string | null,
  ) =>
    Effect.gen(function* () {
      const settings = yield* einvoiceSettingsService.get(organizationId);
      const seller = yield* sellerProfileOf(organizationId).pipe(Effect.catch(() => Effect.succeed(null)));
      const sellerSiren = (seller?.legalId ?? "").replace(/\D/g, "").slice(0, 9) || "000000000";
      const sellerName = seller?.legalName || "Organisation";

      let transactionCount = 0;
      let netMinor = 0;
      let taxMinor = 0;
      let grossMinor = 0;
      const vatMap = new Map<string, EReportingVatLine>();

      const addVat = (category: string, ratePercent: string, base: number, tax: number) => {
        const key = `${category}:${ratePercent}`;
        const prev = vatMap.get(key);
        vatMap.set(key, {
          category,
          ratePercent,
          baseMinor: (prev?.baseMinor ?? 0) + base,
          taxMinor: (prev?.taxMinor ?? 0) + tax,
        });
      };

      if (input.flowType === "b2c_transactions") {
        const b2cSales = yield* dbTry("einvoicing.erep.salesB2c", () =>
          getDrizzle()
            .select()
            .from(sales)
            .where(
              tenantScopeFilter(
                sales.organizationId,
                organizationId,
                eq(sales.customerType, "B2C"),
                gte(sales.issueDate, input.periodStart),
                lte(sales.issueDate, input.periodEnd),
              ),
            ),
        );
        for (const s of b2cSales) {
          if (s.kind === "quote" || s.status === "DRAFT" || s.status === "CANCELLED") continue;
          const sign = s.kind === "credit_note" ? -1 : 1;
          transactionCount += 1;
          netMinor += sign * s.netMinor;
          taxMinor += sign * s.taxMinor;
          grossMinor += sign * s.grossMinor;
          addVat("S", "20", sign * s.netMinor, sign * s.taxMinor);
        }

        const shopRows = yield* dbTry("einvoicing.erep.shopOrders", () =>
          getDrizzle()
            .select()
            .from(orders)
            .where(
              and(
                tenantScope(orders.organizationId, organizationId),
                gte(orders.createdAt, new Date(`${input.periodStart}T00:00:00Z`)),
                lte(orders.createdAt, new Date(`${input.periodEnd}T23:59:59Z`)),
              ),
            ),
        ).pipe(Effect.catch(() => Effect.succeed([])));
        for (const o of shopRows) {
          if (o.status === "CANCELLED") continue;
          transactionCount += 1;
          netMinor += o.netMinor;
          taxMinor += o.taxMinor;
          grossMinor += o.grossMinor;
          if (o.taxBreakdown?.length) {
            for (const b of o.taxBreakdown) addVat("S", b.ratePercent, b.baseMinor, b.taxMinor);
          } else {
            addVat("S", "20", o.netMinor, o.taxMinor);
          }
        }
      } else if (input.flowType === "b2b_international") {
        const intlSales = yield* dbTry("einvoicing.erep.salesIntl", () =>
          getDrizzle()
            .select()
            .from(sales)
            .where(
              tenantScopeFilter(
                sales.organizationId,
                organizationId,
                eq(sales.customerType, "B2B"),
                ne(sales.customerCountry, "FR"),
                gte(sales.issueDate, input.periodStart),
                lte(sales.issueDate, input.periodEnd),
              ),
            ),
        );
        for (const s of intlSales) {
          if (s.kind === "quote" || s.status === "DRAFT" || s.status === "CANCELLED") continue;
          const sign = s.kind === "credit_note" ? -1 : 1;
          transactionCount += 1;
          netMinor += sign * s.netMinor;
          taxMinor += sign * s.taxMinor;
          grossMinor += sign * s.grossMinor;
          addVat("K", "0", sign * s.netMinor, sign * s.taxMinor);
        }
      } else {
        const paidSales = yield* dbTry("einvoicing.erep.payments", () =>
          getDrizzle()
            .select()
            .from(sales)
            .where(
              tenantScopeFilter(
                sales.organizationId,
                organizationId,
                gte(sales.issueDate, input.periodStart),
                lte(sales.issueDate, input.periodEnd),
              ),
            ),
        );
        for (const s of paidSales) {
          if (s.paidMinor <= 0) continue;
          transactionCount += 1;
          const ratio = s.grossMinor > 0 ? s.paidMinor / s.grossMinor : 1;
          const pNet = Math.round(s.netMinor * ratio);
          const pTax = s.paidMinor - pNet;
          netMinor += pNet;
          taxMinor += pTax;
          grossMinor += s.paidMinor;
          addVat("S", "20", pNet, pTax);
        }
      }

      const batchId = randomUUID();
      const vatBreakdown = [...vatMap.values()];
      const { xml, sha256 } = renderEReportingXml({
        batchId,
        sellerSiren,
        sellerName,
        flowType: input.flowType,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        currency: "EUR" as CurrencyCode,
        transactionCount,
        netMinor,
        taxMinor,
        grossMinor,
        vatBreakdown,
      });

      const archiveKey = `einvoicing/${organizationId ?? "platform"}/ereporting/${batchId}.xml`;
      yield* privateStorage().put(archiveKey, Buffer.from(xml, "utf8"), { contentType: "application/xml" }).pipe(Effect.ignore);

      const [batch] = yield* dbTry("einvoicing.erep.insert", () =>
        getDrizzle()
          .insert(ereportingBatches)
          .values({
            id: batchId,
            organizationId,
            flowType: input.flowType,
            frequency: settings.ereportingFrequency,
            periodStart: input.periodStart,
            periodEnd: input.periodEnd,
            status: "DRAFT",
            provider: settings.defaultProvider,
            transactionCount,
            currency: "EUR",
            netMinor,
            taxMinor,
            grossMinor,
            vatBreakdown,
            payloadSha256: sha256,
            archiveStorageKey: archiveKey,
            createdBy: actorId,
          })
          .returning(),
      );

      yield* logAuditEventEffect({
        userId: actorId,
        action: "einvoicing.ereporting.generated",
        resource: "ereporting_batches",
        resourceId: batch!.id,
        organizationId,
        metadata: { flowType: input.flowType, periodStart: input.periodStart, periodEnd: input.periodEnd, transactionCount, grossMinor },
      }).pipe(Effect.ignore);

      return batch!;
    }),

  submitBatch: (organizationId: string | null, batchId: string, actorId: string | null) =>
    Effect.gen(function* () {
      const [batch] = yield* dbTry("einvoicing.erep.get", () =>
        getDrizzle()
          .select()
          .from(ereportingBatches)
          .where(tenantScopeFilter(ereportingBatches.organizationId, organizationId, eq(ereportingBatches.id, batchId)))
          .limit(1),
      );
      if (!batch) return yield* fail("NOT_FOUND", "Lot e-reporting introuvable");
      if (batch.status === "ACCEPTED" || batch.status === "SUBMITTED") return batch;

      let xml = "<Report/>";
      if (batch.archiveStorageKey) {
        const stored = yield* privateStorage().get(batch.archiveStorageKey).pipe(Effect.catch(() => Effect.succeed(null)));
        if (stored) xml = Buffer.from(stored).toString("utf8");
      }

      const { provider } = yield* einvoiceSettingsService.resolveProviderConfig(organizationId, batch.provider);
      const res = yield* provider.submitEReporting({
        batchId: batch.id,
        flowType: batch.flowType,
        periodStart: batch.periodStart,
        periodEnd: batch.periodEnd,
        xml,
        sha256: batch.payloadSha256 ?? "",
      });

      const [updated] = yield* dbTry("einvoicing.erep.update", () =>
        getDrizzle()
          .update(ereportingBatches)
          .set({
            status: res.status,
            externalId: res.externalId,
            validatedBy: actorId,
            submittedAt: new Date(),
            errorMessage: res.status === "REJECTED" ? (res.message ?? "Rejeté par la PA") : null,
          })
          .where(eq(ereportingBatches.id, batch.id))
          .returning(),
      );

      yield* emitEventEffect("einvoicing.ereporting_submitted", {
        organizationId,
        batchId: batch.id,
        flowType: batch.flowType,
        status: res.status,
        externalId: res.externalId,
      }).pipe(Effect.ignore);

      return updated!;
    }),
};
