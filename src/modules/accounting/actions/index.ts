/**
 * Actions Astro du module Comptabilité générale (`accounting`, back-office uniquement) :
 * garde de permission tenant (`accounting:*`), validation zod, puis services Effect.
 * Ré-exportées depuis `src/actions/index.ts`.
 */
import { defineAction } from "astro:actions";
import { z } from "astro/zod";
import { Effect } from "effect";
import { effectHandler } from "@/lib/effect/action";
import { CHART_PRESETS } from "@/core/accounting/presets";
import { ACCOUNT_KINDS, VAT_DECLARATION_PERIODS } from "@/core/accounting/chart";
import { accountingService } from "@/core/accounting/service";
import { VAT_REGIMES } from "@/core/tenancy/legal.schema";
import { requireAccountingPermission } from "../permissions";
import {
  entryService,
  fecService,
  fiscalYearService,
  imputationService,
  lettrageService,
  vatService,
} from "../services";

const org = { organizationId: z.string().nullable().default(null) };
const id = z.string().min(1).max(64);
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const lineSchema = z.object({
  accountCode: z.string().trim().min(3).max(20),
  accountLabel: z.string().trim().max(120).optional(),
  auxAccount: z.string().trim().max(40).nullable().optional(),
  auxLabel: z.string().trim().max(120).nullable().optional(),
  label: z.string().trim().max(200).optional(),
  debitMinor: z.number().int().min(0),
  creditMinor: z.number().int().min(0),
  analyticAxis: z.string().trim().max(80).nullable().optional(),
  dueDate: dateStr.nullable().optional(),
});

export const accountingActions = {
  // ── Exercices & Périodes ────────────────────────────────────────────────
  createFiscalYear: defineAction({
    input: z.object({
      ...org,
      code: z.string().trim().min(2).max(20),
      label: z.string().trim().min(2).max(120),
      startDate: dateStr,
      endDate: dateStr,
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["manage"], input.organizationId);
        return yield* fiscalYearService.create(input.organizationId, input, user.id);
      }),
    ),
  }),

  setPeriodStatus: defineAction({
    input: z.object({
      ...org,
      periodId: id,
      status: z.enum(["OPEN", "LOCKED"]),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["close"], input.organizationId);
        return yield* fiscalYearService.setPeriodStatus(input.organizationId, input.periodId, input.status, user.id);
      }),
    ),
  }),

  closeFiscalYear: defineAction({
    input: z.object({ ...org, fiscalYearId: id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["close"], input.organizationId);
        return yield* fiscalYearService.close(input.organizationId, input.fiscalYearId, user.id);
      }),
    ),
  }),

  // ── Écritures comptables & OD ───────────────────────────────────────────
  createEntry: defineAction({
    input: z.object({
      ...org,
      fiscalYearId: id,
      journalCode: z.string().trim().min(2).max(10),
      entryDate: dateStr,
      pieceRef: z.string().trim().min(1).max(60),
      pieceDate: dateStr.optional(),
      label: z.string().trim().min(1).max(200),
      postImmediately: z.boolean().default(false),
      lines: z.array(lineSchema).min(2),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const perms = input.postImmediately ? (["manage", "post"] as const) : (["manage"] as const);
        const user = yield* requireAccountingPermission(ctx, perms, input.organizationId);
        return yield* entryService.createEntry(input.organizationId, input, user.id);
      }),
    ),
  }),

  postEntry: defineAction({
    input: z.object({ ...org, entryId: id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["post"], input.organizationId);
        return yield* entryService.postEntry(input.organizationId, input.entryId, user.id);
      }),
    ),
  }),

  deleteDraftEntry: defineAction({
    input: z.object({ ...org, entryId: id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["manage"], input.organizationId);
        return yield* entryService.deleteDraft(input.organizationId, input.entryId, user.id);
      }),
    ),
  }),

  reverseEntry: defineAction({
    input: z.object({
      ...org,
      entryId: id,
      entryDate: dateStr.optional(),
      label: z.string().trim().max(200).optional(),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["post"], input.organizationId);
        return yield* entryService.reverseEntry(input.organizationId, input.entryId, { entryDate: input.entryDate, label: input.label }, user.id);
      }),
    ),
  }),

  verifyHashChain: defineAction({
    input: z.object({ ...org, fiscalYearId: id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        yield* requireAccountingPermission(ctx, ["read"], input.organizationId);
        return yield* entryService.verifyHashChain(input.organizationId, input.fiscalYearId);
      }),
    ),
  }),

  applyOdTemplate: defineAction({
    input: z.object({
      ...org,
      templateId: id,
      fiscalYearId: id,
      entryDate: dateStr,
      pieceRef: z.string().trim().min(1).max(60),
      baseAmountMinor: z.number().int().positive(),
      label: z.string().trim().max(200).optional(),
      postImmediately: z.boolean().default(false),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const perms = input.postImmediately ? (["manage", "post"] as const) : (["manage"] as const);
        const user = yield* requireAccountingPermission(ctx, perms, input.organizationId);
        return yield* entryService.applyOdTemplate(input.organizationId, input, user.id);
      }),
    ),
  }),

  // ── Imputation automatique ──────────────────────────────────────────────
  syncFromModules: defineAction({
    input: z.object({ ...org, fiscalYearId: id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["manage"], input.organizationId);
        return yield* imputationService.syncFiscalYear(input.organizationId, input.fiscalYearId, user.id);
      }),
    ),
  }),

  // ── Lettrage ────────────────────────────────────────────────────────────
  letterLines: defineAction({
    input: z.object({ ...org, lineIds: z.array(id).min(2) }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["manage"], input.organizationId);
        return yield* lettrageService.letterLines(input.organizationId, input.lineIds, user.id);
      }),
    ),
  }),

  autoLetter: defineAction({
    input: z.object({ ...org, fiscalYearId: id, accountPrefix: z.enum(["411", "401"]) }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["manage"], input.organizationId);
        return yield* lettrageService.autoLetter(input.organizationId, input.fiscalYearId, input.accountPrefix, user.id);
      }),
    ),
  }),

  unletterCode: defineAction({
    input: z.object({ ...org, accountCode: z.string().trim().min(3).max(20), letteringCode: z.string().trim().min(2).max(10) }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["manage"], input.organizationId);
        return yield* lettrageService.unletter(input.organizationId, input.accountCode, input.letteringCode, user.id);
      }),
    ),
  }),

  // ── TVA (CA3 / CA12 / 293 B) ────────────────────────────────────────────
  prepareVat: defineAction({
    input: z.object({ ...org, fiscalYearId: id, periodStart: dateStr, periodEnd: dateStr }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["manage"], input.organizationId);
        return yield* vatService.prepare(input.organizationId, input, user.id);
      }),
    ),
  }),

  validateVat: defineAction({
    input: z.object({ ...org, declarationId: id, generateOdEntry: z.boolean().default(true) }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["post"], input.organizationId);
        return yield* vatService.validate(input.organizationId, input.declarationId, input.generateOdEntry, user.id);
      }),
    ),
  }),

  markVatFiled: defineAction({
    input: z.object({ ...org, declarationId: id }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["manage"], input.organizationId);
        return yield* vatService.markFiled(input.organizationId, input.declarationId, user.id);
      }),
    ),
  }),

  // ── FEC officiel (art. A47 A-1 LPF) ─────────────────────────────────────
  generateFec: defineAction({
    input: z.object({
      ...org,
      fiscalYearId: id,
      format: z.enum(["pipe", "tab"]).default("pipe"),
      encoding: z.enum(["utf-8", "iso-8859-15"]).default("utf-8"),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["export"], input.organizationId);
        const res = yield* fecService.generateAndRecord(input.organizationId, input, user.id);
        return { record: res.record, report: res.generated.report, filename: res.generated.filename, sha256: res.generated.sha256 };
      }),
    ),
  }),

  // ── Plan comptable, Presets & Paramètres généraux ───────────────────────
  applyChartPreset: defineAction({
    input: z.object({ ...org, preset: z.enum(CHART_PRESETS) }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["settings"], input.organizationId);
        return yield* accountingService.applyChartPreset(input.organizationId, input.preset, user.id);
      }),
    ),
  }),

  upsertAccount: defineAction({
    input: z.object({
      ...org,
      code: z.string().trim().min(3).max(20),
      label: z.string().trim().min(1).max(120),
      kind: z.enum(ACCOUNT_KINDS),
      active: z.boolean().default(true),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["settings"], input.organizationId);
        return yield* accountingService.upsertAccount(input.organizationId, input, user.id);
      }),
    ),
  }),

  saveGeneralSettings: defineAction({
    input: z.object({
      ...org,
      chartPreset: z.enum(CHART_PRESETS),
      vatRegime: z.enum(VAT_REGIMES),
      vatDeclarationPeriod: z.enum(VAT_DECLARATION_PERIODS),
      autoPostEntries: z.boolean(),
      defaultCurrency: z.string().trim().length(3),
      fiscalYearStartMonth: z.number().int().min(1).max(12),
      sirenOverride: z.string().trim().max(20).nullable().optional(),
      analyticAxesRaw: z.string().max(500).optional(),
    }),
    handler: effectHandler((input, ctx) =>
      Effect.gen(function* () {
        const user = yield* requireAccountingPermission(ctx, ["settings"], input.organizationId);
        const current = yield* accountingService.saveSettings(
          input.organizationId,
          {
            roleCodes: {},
            journals: {},
            letteringEnabled: true,
            general: {
              chartPreset: input.chartPreset,
              vatRegime: input.vatRegime,
              vatDeclarationPeriod: input.vatDeclarationPeriod,
              autoPostEntries: input.autoPostEntries,
              defaultCurrency: input.defaultCurrency,
              fiscalYearStartMonth: input.fiscalYearStartMonth,
              sirenOverride: input.sirenOverride ?? null,
              analyticAxes: (input.analyticAxesRaw ?? "").split(",").map((s) => s.trim()).filter(Boolean),
            },
          },
          user.id,
        );
        return current;
      }),
    ),
  }),
};
