/**
 * Service de transmissions de factures électroniques (sortantes & entrantes) :
 * - génération brouillon (ou émission auto selon réglage org) depuis sales
 * - validation & émission en lot
 * - cycle de vie AFNOR XP Z12-012 (journal immuable + transitions contrôlées)
 * - archivage probant 10 ans scellé SHA-256 dans PrivateStorage
 * - réception entrante PA -> création brouillon facture fournisseur dans purchasing
 * - webhook PA signé HMAC-SHA256
 * - supervision consolidée Admin Global
 */
import { randomUUID } from "node:crypto";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { Effect, Exit } from "effect";
import { getDrizzle } from "@database/drizzle";
import { organization } from "@database/schemas/auth.schema";
import {
  AFNOR_STATUS_CODES,
  buildFacturXml,
  buildUblXml,
  renderFacturXml,
  renderUblXml,
  canTransitionLifecycle,
  parseIncomingInvoiceXml,
  sha256Hex,
  statusFromAfnorCode,
  type EInvoiceFormat,
  type EInvoiceLifecycleStatus,
  type EInvoiceProviderId,
} from "@/core/einvoice";
import { emitEventEffect } from "@/core/events";
import { tenantScope, tenantScopeFilter } from "@/core/tenancy/scope";
import { logAuditEventEffect } from "@/lib/audit";
import { fail } from "@/lib/effect/failure";
import { dbTry } from "@/lib/effect/run";
import { PrivateStorage, privateStorage } from "@/lib/storage/private";
import { purchasingOpsService } from "@/modules/purchasing/services/ops.service";
import { salesToEInvoice } from "@/modules/sales/domain/einvoice";
import { sellerProfileOf, toSellerProfile } from "@/modules/sales/loaders/sellerProfile.loader";
import { sales, salesDocumentLines } from "@/modules/sales/schema";
import {
  einvoiceSettings,
  einvoiceStatusEvents,
  einvoiceTransmissions,
  ereportingBatches,
  type EInvoiceActorType,
  type EInvoiceDirection,
  type EInvoiceTransmissionRow,
} from "../schema";
import { customerEInvoiceSummaries } from "./customer.service";
import { einvoiceDirectoryService } from "./directory.service";
import { einvoiceSettingsService } from "./settings.service";

const orgKeyOf = (organizationId: string | null) => organizationId ?? "platform";

const appendStatusEvent = (input: {
  readonly organizationId: string | null;
  readonly transmissionId: string;
  readonly fromStatus: EInvoiceLifecycleStatus | null;
  readonly toStatus: EInvoiceLifecycleStatus;
  readonly reasonCode?: string | null;
  readonly reasonMessage?: string | null;
  readonly actorType: EInvoiceActorType;
  readonly actorId?: string | null;
  readonly externalEventId?: string | null;
}) =>
  dbTry("einvoicing.statusEvent.insert", () =>
    getDrizzle().insert(einvoiceStatusEvents).values({
      organizationId: input.organizationId,
      transmissionId: input.transmissionId,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      afnorCode: AFNOR_STATUS_CODES[input.toStatus] ?? null,
      reasonCode: input.reasonCode ?? null,
      reasonMessage: input.reasonMessage ?? null,
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      externalEventId: input.externalEventId ?? null,
    }),
  );

const sealArchive = (organizationId: string | null, direction: EInvoiceDirection, id: string, format: EInvoiceFormat, xml: string) =>
  Effect.gen(function* () {
    const storage = privateStorage();
    const sha256 = sha256Hex(xml);
    const key = `einvoicing/${orgKeyOf(organizationId)}/${direction}/${id}-${format}.xml`;
    yield* storage.put(key, Buffer.from(xml, "utf8"), { contentType: "application/xml" }).pipe(Effect.ignore);
    return { key, sha256, sealedAt: new Date() };
  });

export interface ListTransmissionsFilter {
  readonly direction?: EInvoiceDirection | null;
  readonly status?: EInvoiceLifecycleStatus | null;
  readonly limit?: number;
}

export const einvoiceTransmissionService = {
  list: (organizationId: string | null, filters: ListTransmissionsFilter = {}) =>
    dbTry("einvoicing.tx.list", () =>
      getDrizzle()
        .select()
        .from(einvoiceTransmissions)
        .where(
          tenantScopeFilter(
            einvoiceTransmissions.organizationId,
            organizationId,
            filters.direction ? eq(einvoiceTransmissions.direction, filters.direction) : null,
            filters.status ? eq(einvoiceTransmissions.lifecycleStatus, filters.status) : null,
          ),
        )
        .orderBy(desc(einvoiceTransmissions.createdAt))
        .limit(filters.limit ?? 100),
    ),

  get: (organizationId: string | null, id: string) =>
    Effect.gen(function* () {
      const [row] = yield* dbTry("einvoicing.tx.get", () =>
        getDrizzle()
          .select()
          .from(einvoiceTransmissions)
          .where(tenantScopeFilter(einvoiceTransmissions.organizationId, organizationId, eq(einvoiceTransmissions.id, id)))
          .limit(1),
      );
      if (!row) return yield* fail("NOT_FOUND", "Transmission introuvable");
      const events = yield* dbTry("einvoicing.tx.events", () =>
        getDrizzle()
          .select()
          .from(einvoiceStatusEvents)
          .where(and(tenantScope(einvoiceStatusEvents.organizationId, organizationId), eq(einvoiceStatusEvents.transmissionId, row.id)))
          .orderBy(desc(einvoiceStatusEvents.occurredAt)),
      );
      return { transmission: row, events };
    }),

  createDraftFromSalesDocument: (
    organizationId: string | null,
    salesDocumentId: string,
    actorId: string | null,
    options?: { readonly format?: EInvoiceFormat; readonly provider?: EInvoiceProviderId; readonly locale?: string },
  ) =>
    Effect.gen(function* () {
      const [doc] = yield* dbTry("einvoicing.sales.get", () =>
        getDrizzle()
          .select()
          .from(sales)
          .where(tenantScopeFilter(sales.organizationId, organizationId, eq(sales.id, salesDocumentId)))
          .limit(1),
      );
      if (!doc) return yield* fail("NOT_FOUND", "Document de vente introuvable");
      if (doc.kind !== "invoice" && doc.kind !== "credit_note") {
        return yield* fail("BAD_REQUEST", "Seules les factures et avoirs sont éligibles à la facturation électronique");
      }
      if (!doc.number) return yield* fail("BAD_REQUEST", "Le document doit être émis et numéroté avant transmission");

      const [existing] = yield* dbTry("einvoicing.tx.bySource", () =>
        getDrizzle()
          .select()
          .from(einvoiceTransmissions)
          .where(
            tenantScopeFilter(
              einvoiceTransmissions.organizationId,
              organizationId,
              eq(einvoiceTransmissions.sourceModule, "sales"),
              eq(einvoiceTransmissions.sourceDocumentId, doc.id),
            ),
          )
          .limit(1),
      );
      if (existing) return existing;

      const lines = yield* dbTry("einvoicing.sales.lines", () =>
        getDrizzle().select().from(salesDocumentLines).where(eq(salesDocumentLines.documentId, doc.id)),
      );
      const related = doc.sourceDocumentId
        ? yield* dbTry("einvoicing.sales.source", () =>
            getDrizzle().select({ id: sales.id, number: sales.number }).from(sales).where(eq(sales.id, doc.sourceDocumentId!)).limit(1),
          )
        : [];
      const settings = yield* einvoiceSettingsService.get(organizationId);
      const sellerRow = yield* sellerProfileOf(organizationId).pipe(Effect.catch(() => Effect.succeed(null)));
      const seller = sellerRow ? toSellerProfile(sellerRow) : null;
      const format: EInvoiceFormat = options?.format ?? settings.preferredFormat;
      const profile = settings.facturxProfile;

      const einvoice = yield* salesToEInvoice(
        {
          kind: doc.kind,
          status: doc.status,
          number: doc.number,
          issueDate: doc.issueDate,
          dueDate: doc.dueDate,
          currency: doc.currency,
          customerName: doc.customerName,
          customerEmail: doc.customerEmail,
          customerAddress: doc.customerAddress,
          customerCountry: doc.customerCountry,
          customerVatNumber: doc.customerVatNumber,
          sellerSiren: doc.sellerSiren,
          customerSiren: doc.customerSiren,
          deliveryAddress: doc.deliveryAddress,
          operationNature: doc.operationNature,
          vatOnDebits: doc.vatOnDebits,
          netMinor: doc.netMinor,
          taxMinor: doc.taxMinor,
          grossMinor: doc.grossMinor,
          taxMention: doc.taxMention,
          notes: doc.notes,
          sourceDocumentId: doc.sourceDocumentId,
          lines: lines.map((l) => ({
            description: l.description,
            quantity: String(l.quantity),
            unitPriceMinor: l.unitPriceMinor,
            netMinor: l.netMinor,
            taxCategory: l.taxCategory,
            ratePercent: String(l.ratePercent),
          })),
          related,
        },
        seller,
        options?.locale ?? "fr",
        settings.vatExemptionOverrides,
      ).pipe(Effect.catch((e) => fail("BAD_REQUEST", e.message)));

      const built = format === "ubl"
        ? yield* buildUblXml(einvoice, { peppolProfile: (options?.provider ?? settings.defaultProvider) === "peppol" }).pipe(
            Effect.catch((e) => fail("BAD_REQUEST", e.message)),
          )
        : yield* buildFacturXml(einvoice, profile).pipe(
            Effect.catch((e) => fail("BAD_REQUEST", e.message)),
          );

      let counterpartyPaId: string | null = null;
      let provider: EInvoiceProviderId = options?.provider ?? settings.defaultProvider;
      if (doc.customerSiren?.trim()) {
        const dir = yield* einvoiceDirectoryService.lookup(organizationId, doc.customerSiren).pipe(
          Effect.catch(() => Effect.succeed(null)),
        );
        if (dir) {
          counterpartyPaId = dir.paId;
          if (!options?.provider && dir.isPublicEntity && settings.chorusTechUser) {
            provider = "chorus_pro";
          }
        }
      }

      const id = randomUUID();
      const archive = yield* sealArchive(organizationId, "outbound", id, format, built.xml);

      const [created] = yield* dbTry("einvoicing.tx.insert", () =>
        getDrizzle()
          .insert(einvoiceTransmissions)
          .values({
            id,
            organizationId,
            direction: "outbound",
            sourceModule: "sales",
            sourceDocumentId: doc.id,
            documentNumber: doc.number!,
            documentType: doc.kind === "credit_note" ? "381" : "380",
            provider,
            format,
            profile,
            lifecycleStatus: "DRAFT",
            counterpartyName: doc.customerName,
            counterpartySiren: doc.customerSiren ?? null,
            counterpartyPaId,
            currency: doc.currency,
            netMinor: doc.netMinor,
            taxMinor: doc.taxMinor,
            grossMinor: doc.grossMinor,
            issueDate: doc.issueDate ?? new Date().toISOString().slice(0, 10),
            dueDate: doc.dueDate ?? null,
            payloadSha256: archive.sha256,
            archiveStorageKey: archive.key,
            archiveSealedAt: archive.sealedAt,
            createdBy: actorId,
          })
          .returning(),
      );

      yield* appendStatusEvent({
        organizationId,
        transmissionId: created!.id,
        fromStatus: null,
        toStatus: "DRAFT",
        reasonMessage: "Brouillon e-facture généré et archivé (SHA-256)",
        actorType: actorId ? "user" : "system",
        actorId,
      });

      if (settings.enabled && settings.emissionMode === "auto_on_validate") {
        return yield* einvoiceTransmissionService.emit(organizationId, created!.id, actorId).pipe(
          Effect.catch(() => Effect.succeed(created!)),
        );
      }

      return created!;
    }),

  emit: (organizationId: string | null, id: string, actorId: string | null, batchId?: string | null) =>
    Effect.gen(function* () {
      const { transmission } = yield* einvoiceTransmissionService.get(organizationId, id);
      if (transmission.direction !== "outbound") {
        return yield* fail("BAD_REQUEST", "Impossible d'émettre une transmission entrante");
      }
      if (!canTransitionLifecycle(transmission.lifecycleStatus, "DEPOSITED")) {
        return yield* fail("BAD_REQUEST", `Transition interdite depuis ${transmission.lifecycleStatus}`);
      }

      const storage = privateStorage();
      let xml = "";
      if (transmission.archiveStorageKey) {
        const stored = yield* storage.get(transmission.archiveStorageKey).pipe(Effect.catch(() => Effect.succeed(null)));
        if (stored) xml = Buffer.from(stored).toString("utf8");
      }
      if (!xml) {
        // Génère et scelle un XML EN 16931 minimal à partir des métadonnées de la transmission (ex. brouillon seed)
        const net = transmission.netMinor || transmission.grossMinor;
        const rate = net > 0 && transmission.taxMinor > 0 ? Math.round((transmission.taxMinor / net) * 100) : 0;
        const vatCategory = rate > 0 ? "S" as const : "E" as const;
        const doc = {
          number: transmission.documentNumber,
          typeCode: transmission.documentType,
          issueDate: transmission.issueDate,
          dueDate: transmission.dueDate ?? undefined,
          currency: transmission.currency as "EUR",
          seller: { name: "Organisation émettrice", address: { country: "FR" } },
          buyer: {
            name: transmission.counterpartyName,
            legalId: transmission.counterpartySiren ? { value: transmission.counterpartySiren, scheme: "0002" } : undefined,
            address: { country: "FR" },
          },
          lines: [{
            id: "1",
            name: `Facture ${transmission.documentNumber}`,
            quantity: "1",
            unitCode: "C62",
            unitPriceMinor: net,
            netMinor: net,
            vatCategory,
            vatRatePercent: String(rate),
          }],
        };
        const totals = {
          lineTotalMinor: net,
          taxBasisMinor: net,
          taxMinor: transmission.taxMinor,
          grandTotalMinor: transmission.grossMinor,
          duePayableMinor: transmission.grossMinor,
          vat: [{
            category: vatCategory,
            ratePercent: String(rate),
            baseMinor: net,
            taxMinor: transmission.taxMinor,
          }],
        };
        xml = transmission.format === "ubl"
          ? renderUblXml(doc, totals)
          : renderFacturXml(doc, totals, transmission.profile);
        const sealed = yield* sealArchive(organizationId, transmission.direction, transmission.id, transmission.format, xml);
        yield* dbTry("einvoicing.tx.selfHealArchive", () =>
          getDrizzle()
            .update(einvoiceTransmissions)
            .set({ archiveStorageKey: sealed.key, payloadSha256: sealed.sha256, archiveSealedAt: sealed.sealedAt })
            .where(eq(einvoiceTransmissions.id, transmission.id)),
        );
      }

      const sellerRow = yield* sellerProfileOf(organizationId).pipe(Effect.catch(() => Effect.succeed(null)));
      const sellerSiren = (sellerRow?.legalId ?? "").replace(/\D/g, "").slice(0, 9) || "000000000";
      const { provider } = yield* einvoiceSettingsService.resolveProviderConfig(organizationId, transmission.provider);

      const submitResult = yield* provider.submitInvoice({
        transmissionId: transmission.id,
        documentNumber: transmission.documentNumber,
        format: transmission.format,
        xml,
        sha256: transmission.payloadSha256 ?? sha256Hex(xml),
        sellerSiren,
        buyerSiren: transmission.counterpartySiren,
        buyerSiret: transmission.counterpartySiret,
        buyerRoutingCode: transmission.counterpartyPaId,
      }).pipe(
        Effect.tapError((err) =>
          Effect.gen(function* () {
            yield* dbTry("einvoicing.tx.markRejected", () =>
              getDrizzle()
                .update(einvoiceTransmissions)
                .set({ lifecycleStatus: "REJECTED", errorCode: err.code, errorMessage: err.message })
                .where(eq(einvoiceTransmissions.id, transmission.id)),
            ).pipe(Effect.ignore);
            yield* appendStatusEvent({
              organizationId,
              transmissionId: transmission.id,
              fromStatus: transmission.lifecycleStatus,
              toStatus: "REJECTED",
              reasonCode: err.code,
              reasonMessage: err.message,
              actorType: actorId ? "user" : "system",
              actorId,
            }).pipe(Effect.ignore);
          }),
        ),
      );

      const now = new Date();
      const [updated] = yield* dbTry("einvoicing.tx.markDeposited", () =>
        getDrizzle()
          .update(einvoiceTransmissions)
          .set({
            lifecycleStatus: submitResult.status,
            externalId: submitResult.externalId,
            batchId: batchId ?? transmission.batchId,
            validatedBy: actorId,
            validatedAt: now,
            transmittedAt: submitResult.receivedAt,
            errorCode: null,
            errorMessage: null,
          })
          .where(eq(einvoiceTransmissions.id, transmission.id))
          .returning(),
      );

      yield* appendStatusEvent({
        organizationId,
        transmissionId: transmission.id,
        fromStatus: transmission.lifecycleStatus,
        toStatus: submitResult.status,
        reasonMessage: submitResult.message ?? "Déposée auprès de la PA",
        actorType: actorId ? "user" : "system",
        actorId,
      });

      yield* logAuditEventEffect({
        userId: actorId,
        action: "einvoicing.transmission.emitted",
        resource: "einvoice_transmissions",
        resourceId: transmission.id,
        organizationId,
        metadata: { documentNumber: transmission.documentNumber, provider: transmission.provider, externalId: submitResult.externalId },
      }).pipe(Effect.ignore);

      yield* emitEventEffect("einvoicing.submitted", {
        organizationId,
        transmissionId: transmission.id,
        documentNumber: transmission.documentNumber,
        externalId: submitResult.externalId,
        status: submitResult.status,
      }).pipe(Effect.ignore);

      return updated!;
    }),

  validateAndEmitBatch: (organizationId: string | null, ids: readonly string[], actorId: string | null) =>
    Effect.gen(function* () {
      const batchId = `LOT-${new Date().toISOString().slice(0, 10)}-${randomUUID().slice(0, 6).toUpperCase()}`;
      const succeeded: EInvoiceTransmissionRow[] = [];
      const failed: { readonly id: string; readonly error: string }[] = [];
      for (const id of ids) {
        const exit = yield* Effect.exit(einvoiceTransmissionService.emit(organizationId, id, actorId, batchId));
        if (Exit.isSuccess(exit)) {
          succeeded.push(exit.value);
        } else {
          failed.push({ id, error: String(exit.cause) });
        }
      }
      return { batchId, succeeded, failed };
    }),

  recordLifecycleStatus: (
    organizationId: string | null,
    id: string,
    toStatus: EInvoiceLifecycleStatus,
    actor: { readonly type: EInvoiceActorType; readonly id?: string | null },
    reason?: { readonly code?: string | null; readonly message?: string | null; readonly externalEventId?: string | null },
  ) =>
    Effect.gen(function* () {
      const { transmission } = yield* einvoiceTransmissionService.get(organizationId, id);
      if (!canTransitionLifecycle(transmission.lifecycleStatus, toStatus)) {
        return yield* fail("BAD_REQUEST", `Transition AFNOR invalide : ${transmission.lifecycleStatus} -> ${toStatus}`);
      }
      if (transmission.lifecycleStatus === toStatus) return transmission;

      const [updated] = yield* dbTry("einvoicing.tx.updateStatus", () =>
        getDrizzle()
          .update(einvoiceTransmissions)
          .set({
            lifecycleStatus: toStatus,
            errorCode: toStatus === "REJECTED" || toStatus === "REFUSED" ? (reason?.code ?? null) : transmission.errorCode,
            errorMessage: toStatus === "REJECTED" || toStatus === "REFUSED" ? (reason?.message ?? null) : transmission.errorMessage,
          })
          .where(eq(einvoiceTransmissions.id, transmission.id))
          .returning(),
      );

      yield* appendStatusEvent({
        organizationId,
        transmissionId: transmission.id,
        fromStatus: transmission.lifecycleStatus,
        toStatus,
        reasonCode: reason?.code ?? null,
        reasonMessage: reason?.message ?? null,
        actorType: actor.type,
        actorId: actor.id ?? null,
        externalEventId: reason?.externalEventId ?? null,
      });

      yield* emitEventEffect("einvoicing.status_changed", {
        organizationId,
        transmissionId: transmission.id,
        fromStatus: transmission.lifecycleStatus,
        toStatus,
      }).pipe(Effect.ignore);

      return updated!;
    }),

  syncStatus: (organizationId: string | null, id: string, actorId: string | null) =>
    Effect.gen(function* () {
      const { transmission } = yield* einvoiceTransmissionService.get(organizationId, id);
      if (!transmission.externalId) return transmission;
      const { provider } = yield* einvoiceSettingsService.resolveProviderConfig(organizationId, transmission.provider);
      const polled = yield* provider.fetchStatus(transmission.externalId);
      if (polled.status === transmission.lifecycleStatus) return transmission;
      return yield* einvoiceTransmissionService.recordLifecycleStatus(
        organizationId,
        transmission.id,
        polled.status,
        { type: actorId ? "user" : "cron", id: actorId },
        { code: polled.reasonCode, message: polled.reasonMessage },
      );
    }),

  pullIncoming: (organizationId: string | null, actorId: string | null) =>
    Effect.gen(function* () {
      const { provider } = yield* einvoiceSettingsService.resolveProviderConfig(organizationId);
      const incoming = yield* provider.fetchIncoming();
      const imported: EInvoiceTransmissionRow[] = [];

      for (const item of incoming) {
        const [dup] = yield* dbTry("einvoicing.tx.dupCheck", () =>
          getDrizzle()
            .select()
            .from(einvoiceTransmissions)
            .where(
              tenantScopeFilter(
                einvoiceTransmissions.organizationId,
                organizationId,
                eq(einvoiceTransmissions.provider, provider.id),
                eq(einvoiceTransmissions.externalId, item.externalId),
              ),
            )
            .limit(1),
        );
        if (dup) continue;

        const parsed = yield* parseIncomingInvoiceXml(item.xml).pipe(Effect.catch(() => Effect.succeed(null)));
        if (!parsed) continue;

        const id = randomUUID();
        const archive = yield* sealArchive(organizationId, "inbound", id, item.format, item.xml);

        let purchasingInvoiceId: string | null = null;
        if (actorId) {
          const importedDoc = yield* purchasingOpsService
            .importEinvoice(
              { organizationId, filename: `${parsed.number}.xml`, bytes: Buffer.from(item.xml, "utf8") },
              actorId,
            )
            .pipe(Effect.provideService(PrivateStorage, privateStorage()), Effect.catch(() => Effect.succeed(null)));
          purchasingInvoiceId = (importedDoc as { invoice?: { id?: string } } | null)?.invoice?.id ?? null;
        }

        const [row] = yield* dbTry("einvoicing.tx.insertInbound", () =>
          getDrizzle()
            .insert(einvoiceTransmissions)
            .values({
              id,
              organizationId,
              direction: "inbound",
              sourceModule: "purchasing",
              sourceDocumentId: purchasingInvoiceId,
              documentNumber: parsed.number,
              documentType: parsed.typeCode,
              provider: provider.id,
              format: item.format,
              profile: "en16931",
              lifecycleStatus: "RECEIVED",
              externalId: item.externalId,
              counterpartyName: parsed.sellerName,
              counterpartySiren: parsed.sellerSiren,
              counterpartyPaId: item.senderPaId ?? null,
              currency: parsed.currency,
              netMinor: parsed.netMinor,
              taxMinor: parsed.taxMinor,
              grossMinor: parsed.grossMinor,
              issueDate: parsed.issueDate,
              payloadSha256: archive.sha256,
              archiveStorageKey: archive.key,
              archiveSealedAt: archive.sealedAt,
              transmittedAt: item.receivedAt,
              createdBy: actorId,
            })
            .returning(),
        );

        if (row) {
          yield* appendStatusEvent({
            organizationId,
            transmissionId: row.id,
            fromStatus: null,
            toStatus: "RECEIVED",
            reasonMessage: purchasingInvoiceId
              ? `Facture entrante reçue et brouillon fournisseur créé (${purchasingInvoiceId})`
              : "Facture entrante reçue et archivée (SHA-256)",
            actorType: actorId ? "user" : "cron",
            actorId,
          });
          yield* emitEventEffect("einvoicing.incoming_received", {
            organizationId,
            transmissionId: row.id,
            documentNumber: row.documentNumber,
            purchasingInvoiceId,
          }).pipe(Effect.ignore);
          imported.push(row);
        }
      }

      return imported;
    }),

  handleWebhook: (organizationId: string | null, rawBody: string, signature: string | null) =>
    Effect.gen(function* () {
      const { provider, config } = yield* einvoiceSettingsService.resolveProviderConfig(organizationId);
      // Aucun webhook non signé n'est accepté : un secret HMAC doit être configuré par l'organisation.
      if (!config.webhookSecret?.trim()) return yield* fail("UNAUTHORIZED", "Secret webhook PA non configuré");
      const valid = yield* provider.verifyWebhook(rawBody, signature);
      if (!valid) return yield* fail("UNAUTHORIZED", "Signature webhook PA invalide");

      let payload: { externalId?: string; status?: string; afnorCode?: string; reasonCode?: string; reasonMessage?: string; eventId?: string };
      try {
        payload = JSON.parse(rawBody) as typeof payload;
      } catch {
        return yield* fail("BAD_REQUEST", "Corps JSON webhook invalide");
      }

      if (!payload.externalId) return { ok: true, processed: false };
      const [tx] = yield* dbTry("einvoicing.webhook.find", () =>
        getDrizzle()
          .select()
          .from(einvoiceTransmissions)
          .where(tenantScopeFilter(einvoiceTransmissions.organizationId, organizationId, eq(einvoiceTransmissions.externalId, payload.externalId!)))
          .limit(1),
      );
      if (!tx) return { ok: true, processed: false };

      const targetStatus: EInvoiceLifecycleStatus | null =
        (payload.afnorCode ? statusFromAfnorCode(payload.afnorCode) : null)
        ?? ((payload.status?.toUpperCase() as EInvoiceLifecycleStatus | undefined) ?? null);
      if (!targetStatus) return { ok: true, processed: false };

      yield* einvoiceTransmissionService.recordLifecycleStatus(
        organizationId,
        tx.id,
        targetStatus,
        { type: "pa_webhook" },
        { code: payload.reasonCode ?? payload.afnorCode, message: payload.reasonMessage, externalEventId: payload.eventId },
      );
      return { ok: true, processed: true, transmissionId: tx.id, status: targetStatus };
    }),

  downloadArchive: (organizationId: string | null, id: string) =>
    Effect.gen(function* () {
      const { transmission } = yield* einvoiceTransmissionService.get(organizationId, id);
      if (!transmission.archiveStorageKey) return yield* fail("NOT_FOUND", "Aucune archive disponible");
      const storage = privateStorage();
      const bytes = yield* storage.get(transmission.archiveStorageKey).pipe(
        Effect.catch(() => fail("NOT_FOUND", "Fichier d'archive introuvable")),
      );
      const actualSha = sha256Hex(bytes);
      const integrityOk = !transmission.payloadSha256 || actualSha === transmission.payloadSha256;
      return {
        filename: `${transmission.documentNumber}-${transmission.format}.xml`,
        contentType: "application/xml; charset=utf-8",
        bytes,
        sha256: actualSha,
        integrityOk,
      };
    }),

  markSalesDocumentPaid: (organizationId: string | null, salesDocumentId: string, actorId: string | null) =>
    Effect.gen(function* () {
      const [tx] = yield* dbTry("einvoicing.tx.findSales", () =>
        getDrizzle()
          .select()
          .from(einvoiceTransmissions)
          .where(
            tenantScopeFilter(
              einvoiceTransmissions.organizationId,
              organizationId,
              eq(einvoiceTransmissions.sourceModule, "sales"),
              eq(einvoiceTransmissions.sourceDocumentId, salesDocumentId),
            ),
          )
          .limit(1),
      );
      if (!tx || !canTransitionLifecycle(tx.lifecycleStatus, "PAID")) return null;
      return yield* einvoiceTransmissionService.recordLifecycleStatus(
        organizationId,
        tx.id,
        "PAID",
        { type: actorId ? "user" : "system", id: actorId },
        { message: "Encaissement confirmé (banque / ventes)" },
      );
    }),

  /** Résumé public lecture seule du cycle de vie AFNOR pour le portail client (/pay/invoice/[id]). */
  publicSummaryForSalesDocument: (organizationId: string | null, salesDocumentId: string) =>
    customerEInvoiceSummaries([{ id: salesDocumentId, organizationId }]).pipe(
      Effect.map((summaries) => summaries[salesDocumentId] ?? null),
    ),

  supervisionSummary: () =>
    Effect.gen(function* () {
      const [totals] = yield* dbTry("einvoicing.supervision.totals", () =>
        getDrizzle()
          .select({
            total: count(),
            outbound: sql<number>`count(*) filter (where ${einvoiceTransmissions.direction} = 'outbound')::int`,
            inbound: sql<number>`count(*) filter (where ${einvoiceTransmissions.direction} = 'inbound')::int`,
            drafts: sql<number>`count(*) filter (where ${einvoiceTransmissions.lifecycleStatus} = 'DRAFT')::int`,
            errors: sql<number>`count(*) filter (where ${einvoiceTransmissions.lifecycleStatus} in ('REJECTED', 'REFUSED'))::int`,
            paid: sql<number>`count(*) filter (where ${einvoiceTransmissions.lifecycleStatus} = 'PAID')::int`,
          })
          .from(einvoiceTransmissions),
      );
      const [erep] = yield* dbTry("einvoicing.supervision.erep", () =>
        getDrizzle().select({ total: count() }).from(ereportingBatches),
      );
      const orgConfigs = yield* dbTry("einvoicing.supervision.orgs", () =>
        getDrizzle()
          .select({
            organizationId: einvoiceSettings.organizationId,
            orgName: organization.name,
            orgSlug: organization.slug,
            enabled: einvoiceSettings.enabled,
            defaultProvider: einvoiceSettings.defaultProvider,
            providerPreset: einvoiceSettings.providerPreset,
            environment: einvoiceSettings.environment,
            preferredFormat: einvoiceSettings.preferredFormat,
            emissionMode: einvoiceSettings.emissionMode,
          })
          .from(einvoiceSettings)
          .leftJoin(organization, eq(einvoiceSettings.organizationId, organization.id))
          .orderBy(desc(einvoiceSettings.updatedAt)),
      );
      const recentFailures = yield* dbTry("einvoicing.supervision.failures", () =>
        getDrizzle()
          .select()
          .from(einvoiceTransmissions)
          .where(inArray(einvoiceTransmissions.lifecycleStatus, ["REJECTED", "REFUSED"]))
          .orderBy(desc(einvoiceTransmissions.updatedAt))
          .limit(20),
      );
      return {
        totals: totals ?? { total: 0, outbound: 0, inbound: 0, drafts: 0, errors: 0, paid: 0 },
        ereportingCount: erep?.total ?? 0,
        orgConfigs,
        recentFailures,
      };
    }),
};
