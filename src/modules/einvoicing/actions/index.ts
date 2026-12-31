/**
 * Actions Astro du module einvoicing (back-office uniquement) : garde de permission tenant
 * (`einvoicing:*`), validation zod, puis services Effect. Ré-exportées depuis `src/actions/index.ts`.
 */
import { defineAction } from "astro:actions";
import { z } from "astro/zod";
import { Effect } from "effect";
import {
  EINVOICE_EMISSION_MODES,
  EINVOICE_FORMATS,
  EINVOICE_LIFECYCLE_STATUSES,
  EINVOICE_PROVIDERS,
  EREPORTING_FLOW_TYPES,
  EREPORTING_FREQUENCIES,
  FACTURX_PROFILES,
  PA_AUTH_TYPES,
  PA_ENVIRONMENTS,
  PDP_PRESETS,
} from "@/core/einvoice";
import { effectHandler } from "@/lib/effect/action";
import { requireEInvoicingPermission } from "../permissions";
import {
  einvoiceDirectoryService,
  einvoiceSettingsService,
  einvoiceTransmissionService,
  ereportingService,
} from "../services";

const org = { organizationId: z.string().nullable().default(null) };
const id = z.string().min(1).max(64);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optStr = (max: number) => z.string().trim().max(max).nullable().optional();

export const einvoicingActions = {
  getSettings: defineAction({
    input: z.object({ ...org }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        yield* requireEInvoicingPermission(ctx, ["read"], input.organizationId);
        return yield* einvoiceSettingsService.get(input.organizationId);
      }),
    ),
  }),

  saveSettings: defineAction({
    input: z.object({
      ...org,
      enabled: z.boolean().optional(),
      defaultProvider: z.enum(EINVOICE_PROVIDERS).optional(),
      providerPreset: z.enum(PDP_PRESETS).optional(),
      environment: z.enum(PA_ENVIRONMENTS).optional(),
      preferredFormat: z.enum(EINVOICE_FORMATS).optional(),
      facturxProfile: z.enum(FACTURX_PROFILES).optional(),
      emissionMode: z.enum(EINVOICE_EMISSION_MODES).optional(),
      ereportingEnabled: z.boolean().optional(),
      ereportingFrequency: z.enum(EREPORTING_FREQUENCIES).optional(),
      archiveRetentionYears: z.number().int().min(10).max(30).optional(),
      paBaseUrl: optStr(500),
      paAuthType: z.enum(PA_AUTH_TYPES).optional(),
      paClientId: optStr(200),
      paClientSecret: optStr(500),
      paApiKey: optStr(500),
      paWebhookSecret: optStr(500),
      chorusTechUser: optStr(200),
      chorusTechPassword: optStr(500),
      chorusServiceCode: optStr(100),
      peppolParticipantId: optStr(100),
      ppfRoutingCode: optStr(100),
      ppfDirectoryUrl: optStr(500),
      vatExemptionOverrides: z.object({ E: z.object({ code: z.string().trim().max(40).nullable().optional(), text: z.string().trim().max(300).nullable().optional() }).optional(), K: z.object({ code: z.string().trim().max(40).nullable().optional(), text: z.string().trim().max(300).nullable().optional() }).optional(), G: z.object({ code: z.string().trim().max(40).nullable().optional(), text: z.string().trim().max(300).nullable().optional() }).optional(), AE: z.object({ code: z.string().trim().max(40).nullable().optional(), text: z.string().trim().max(300).nullable().optional() }).optional(), O: z.object({ code: z.string().trim().max(40).nullable().optional(), text: z.string().trim().max(300).nullable().optional() }).optional() }).optional(),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["manage"], input.organizationId);
        return yield* einvoiceSettingsService.upsert(input.organizationId, input, user.id);
      }),
    ),
  }),

  testConnection: defineAction({
    input: z.object({ ...org }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        yield* requireEInvoicingPermission(ctx, ["manage"], input.organizationId);
        return yield* einvoiceSettingsService.testConnection(input.organizationId);
      }),
    ),
  }),

  createDraftFromSales: defineAction({
    input: z.object({
      ...org,
      salesDocumentId: id,
      format: z.enum(EINVOICE_FORMATS).optional(),
      provider: z.enum(EINVOICE_PROVIDERS).optional(),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["create"], input.organizationId);
        return yield* einvoiceTransmissionService.createDraftFromSalesDocument(
          input.organizationId,
          input.salesDocumentId,
          user.id,
          { format: input.format, provider: input.provider },
        );
      }),
    ),
  }),

  emit: defineAction({
    input: z.object({ ...org, id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["emit"], input.organizationId);
        return yield* einvoiceTransmissionService.emit(input.organizationId, input.id, user.id);
      }),
    ),
  }),

  emitBatch: defineAction({
    input: z.object({ ...org, ids: z.array(id).min(1).max(200) }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["emit"], input.organizationId);
        return yield* einvoiceTransmissionService.validateAndEmitBatch(input.organizationId, input.ids, user.id);
      }),
    ),
  }),

  syncStatus: defineAction({
    input: z.object({ ...org, id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["emit"], input.organizationId);
        return yield* einvoiceTransmissionService.syncStatus(input.organizationId, input.id, user.id);
      }),
    ),
  }),

  recordStatus: defineAction({
    input: z.object({
      ...org,
      id,
      status: z.enum(EINVOICE_LIFECYCLE_STATUSES),
      reasonCode: optStr(50),
      reasonMessage: optStr(500),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["emit"], input.organizationId);
        return yield* einvoiceTransmissionService.recordLifecycleStatus(
          input.organizationId,
          input.id,
          input.status,
          { type: "user", id: user.id },
          { code: input.reasonCode, message: input.reasonMessage },
        );
      }),
    ),
  }),

  pullIncoming: defineAction({
    input: z.object({ ...org }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["emit"], input.organizationId);
        return yield* einvoiceTransmissionService.pullIncoming(input.organizationId, user.id);
      }),
    ),
  }),

  lookupDirectory: defineAction({
    input: z.object({ ...org, sirenOrSiret: z.string().trim().min(9).max(20), forceRefresh: z.boolean().default(false) }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        yield* requireEInvoicingPermission(ctx, ["read"], input.organizationId);
        return yield* einvoiceDirectoryService.lookup(input.organizationId, input.sirenOrSiret, input.forceRefresh);
      }),
    ),
  }),

  generateEReporting: defineAction({
    input: z.object({
      ...org,
      flowType: z.enum(EREPORTING_FLOW_TYPES),
      periodStart: date,
      periodEnd: date,
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["create"], input.organizationId);
        return yield* ereportingService.generateBatch(input.organizationId, input, user.id);
      }),
    ),
  }),

  submitEReporting: defineAction({
    input: z.object({ ...org, batchId: id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireEInvoicingPermission(ctx, ["emit"], input.organizationId);
        return yield* ereportingService.submitBatch(input.organizationId, input.batchId, user.id);
      }),
    ),
  }),
};
