/**
 * Réglages de facturation électronique par organisation (« prêt-à-porter sur mesure »).
 * Tous les identifiants sensibles (API Key, Client Secret, Webhook Secret, mot de passe Chorus Pro)
 * sont chiffrés au repos via core/secrets (AES-256-GCM) et jamais renvoyés en clair.
 */
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import {
  createPAProvider,
  type EInvoiceEmissionMode,
  type EInvoiceFormat,
  type EInvoiceProviderId,
  type EReportingFrequency,
  type FacturXProfile,
  type PAAuthType,
  type PAConnectionConfig,
  type PAEnvironment,
  type OrgVatExemptionOverrides,
  type PdpPresetId,
} from "@/core/einvoice";
import { maskSecret, openSecret, sealSecret } from "@/core/secrets";
import { tenantScope } from "@/core/tenancy/scope";
import { logAuditEventEffect } from "@/lib/audit";
import { dbTry } from "@/lib/effect/run";
import { einvoiceSettings, type EInvoiceSettingsRow } from "../schema";

const SECRET_PURPOSE = {
  apiKey: "einvoicing:pa-api-key",
  clientSecret: "einvoicing:pa-client-secret",
  webhookSecret: "einvoicing:pa-webhook-secret",
  chorusPassword: "einvoicing:chorus-password",
} as const;

export interface SafeEInvoiceSettings {
  readonly id: string | null;
  readonly organizationId: string | null;
  readonly enabled: boolean;
  readonly defaultProvider: EInvoiceProviderId;
  readonly providerPreset: PdpPresetId;
  readonly environment: PAEnvironment;
  readonly preferredFormat: EInvoiceFormat;
  readonly facturxProfile: FacturXProfile;
  readonly emissionMode: EInvoiceEmissionMode;
  readonly ereportingEnabled: boolean;
  readonly ereportingFrequency: EReportingFrequency;
  readonly archiveRetentionYears: number;
  readonly paBaseUrl: string | null;
  readonly paAuthType: PAAuthType;
  readonly paClientId: string | null;
  readonly hasPaClientSecret: boolean;
  readonly hasPaApiKey: boolean;
  readonly hasPaWebhookSecret: boolean;
  readonly chorusTechUser: string | null;
  readonly hasChorusTechPassword: boolean;
  readonly chorusServiceCode: string | null;
  readonly peppolParticipantId: string | null;
  readonly ppfRoutingCode: string | null;
  readonly ppfDirectoryUrl: string | null;
  readonly vatExemptionOverrides: OrgVatExemptionOverrides;
  readonly maskedSummary: {
    readonly apiKey: string;
    readonly clientSecret: string;
    readonly webhookSecret: string;
    readonly chorusPassword: string;
  };
}

export interface UpsertEInvoiceSettingsInput {
  readonly enabled?: boolean;
  readonly defaultProvider?: EInvoiceProviderId;
  readonly providerPreset?: PdpPresetId;
  readonly environment?: PAEnvironment;
  readonly preferredFormat?: EInvoiceFormat;
  readonly facturxProfile?: FacturXProfile;
  readonly emissionMode?: EInvoiceEmissionMode;
  readonly ereportingEnabled?: boolean;
  readonly ereportingFrequency?: EReportingFrequency;
  readonly archiveRetentionYears?: number;
  readonly paBaseUrl?: string | null;
  readonly paAuthType?: PAAuthType;
  readonly paClientId?: string | null;
  /** Non vide = met à jour le secret chiffré ; null/undefined/"" = conserve l'existant. */
  readonly paClientSecret?: string | null;
  readonly paApiKey?: string | null;
  readonly paWebhookSecret?: string | null;
  readonly chorusTechUser?: string | null;
  readonly chorusTechPassword?: string | null;
  readonly chorusServiceCode?: string | null;
  readonly peppolParticipantId?: string | null;
  readonly ppfRoutingCode?: string | null;
  readonly ppfDirectoryUrl?: string | null;
  readonly vatExemptionOverrides?: OrgVatExemptionOverrides;
}

const defaultsFor = (organizationId: string | null): SafeEInvoiceSettings => ({
  id: null,
  organizationId,
  enabled: false,
  defaultProvider: "sandbox",
  providerPreset: "custom",
  environment: "sandbox",
  preferredFormat: "facturx",
  facturxProfile: "en16931",
  emissionMode: "draft_batch",
  ereportingEnabled: true,
  ereportingFrequency: "monthly",
  archiveRetentionYears: 10,
  paBaseUrl: null,
  paAuthType: "bearer",
  paClientId: null,
  hasPaClientSecret: false,
  hasPaApiKey: false,
  hasPaWebhookSecret: false,
  chorusTechUser: null,
  hasChorusTechPassword: false,
  chorusServiceCode: null,
  peppolParticipantId: null,
  ppfRoutingCode: null,
  ppfDirectoryUrl: null,
  vatExemptionOverrides: {},
  maskedSummary: { apiKey: "", clientSecret: "", webhookSecret: "", chorusPassword: "" },
});

const toSafe = (row: EInvoiceSettingsRow): SafeEInvoiceSettings => ({
  id: row.id,
  organizationId: row.organizationId,
  enabled: row.enabled,
  defaultProvider: row.defaultProvider,
  providerPreset: row.providerPreset,
  environment: row.environment,
  preferredFormat: row.preferredFormat,
  facturxProfile: row.facturxProfile,
  emissionMode: row.emissionMode,
  ereportingEnabled: row.ereportingEnabled,
  ereportingFrequency: row.ereportingFrequency,
  archiveRetentionYears: row.archiveRetentionYears,
  paBaseUrl: row.paBaseUrl,
  paAuthType: row.paAuthType,
  paClientId: row.paClientId,
  hasPaClientSecret: Boolean(row.paClientSecretEncrypted),
  hasPaApiKey: Boolean(row.paApiKeyEncrypted),
  hasPaWebhookSecret: Boolean(row.paWebhookSecretEncrypted),
  chorusTechUser: row.chorusTechUser,
  hasChorusTechPassword: Boolean(row.chorusTechPasswordEncrypted),
  chorusServiceCode: row.chorusServiceCode,
  peppolParticipantId: row.peppolParticipantId,
  ppfRoutingCode: row.ppfRoutingCode,
  ppfDirectoryUrl: row.ppfDirectoryUrl,
  vatExemptionOverrides: (row.vatExemptionOverrides ?? {}) as OrgVatExemptionOverrides,
  maskedSummary: {
    apiKey: row.paApiKeyEncrypted ? maskSecret("••••••••" + row.paApiKeyEncrypted.slice(-4)) : "",
    clientSecret: row.paClientSecretEncrypted ? maskSecret("••••••••" + row.paClientSecretEncrypted.slice(-4)) : "",
    webhookSecret: row.paWebhookSecretEncrypted ? maskSecret("••••••••" + row.paWebhookSecretEncrypted.slice(-4)) : "",
    chorusPassword: row.chorusTechPasswordEncrypted ? maskSecret("••••••••" + row.chorusTechPasswordEncrypted.slice(-4)) : "",
  },
});

const maybeOpen = (purpose: string, sealed: string | null | undefined) =>
  sealed ? openSecret(purpose, sealed).pipe(Effect.catch(() => Effect.succeed(null))) : Effect.succeed(null);

const maybeSeal = (purpose: string, plain: string | null | undefined, existing: string | null | undefined) =>
  plain?.trim() ? sealSecret(purpose, plain.trim()) : Effect.succeed(existing ?? null);

export const einvoiceSettingsService = {
  getRaw: (organizationId: string | null) =>
    dbTry("einvoicing.settings.getRaw", () =>
      getDrizzle().select().from(einvoiceSettings).where(tenantScope(einvoiceSettings.organizationId, organizationId)).limit(1),
    ).pipe(Effect.map(([row]) => row ?? null)),

  get: (organizationId: string | null) =>
    einvoiceSettingsService.getRaw(organizationId).pipe(
      Effect.map((row) => (row ? toSafe(row) : defaultsFor(organizationId))),
    ),

  upsert: (organizationId: string | null, input: UpsertEInvoiceSettingsInput, actorId: string | null) =>
    Effect.gen(function* () {
      const existing = yield* einvoiceSettingsService.getRaw(organizationId);
      const paApiKeyEncrypted = yield* maybeSeal(SECRET_PURPOSE.apiKey, input.paApiKey, existing?.paApiKeyEncrypted);
      const paClientSecretEncrypted = yield* maybeSeal(SECRET_PURPOSE.clientSecret, input.paClientSecret, existing?.paClientSecretEncrypted);
      const paWebhookSecretEncrypted = yield* maybeSeal(SECRET_PURPOSE.webhookSecret, input.paWebhookSecret, existing?.paWebhookSecretEncrypted);
      const chorusTechPasswordEncrypted = yield* maybeSeal(SECRET_PURPOSE.chorusPassword, input.chorusTechPassword, existing?.chorusTechPasswordEncrypted);

      const values = {
        organizationId,
        enabled: input.enabled ?? existing?.enabled ?? false,
        defaultProvider: input.defaultProvider ?? existing?.defaultProvider ?? "sandbox",
        providerPreset: input.providerPreset ?? existing?.providerPreset ?? "custom",
        environment: input.environment ?? existing?.environment ?? "sandbox",
        preferredFormat: input.preferredFormat ?? existing?.preferredFormat ?? "facturx",
        facturxProfile: input.facturxProfile ?? existing?.facturxProfile ?? "en16931",
        emissionMode: input.emissionMode ?? existing?.emissionMode ?? "draft_batch",
        ereportingEnabled: input.ereportingEnabled ?? existing?.ereportingEnabled ?? true,
        ereportingFrequency: input.ereportingFrequency ?? existing?.ereportingFrequency ?? "monthly",
        archiveRetentionYears: Math.max(10, input.archiveRetentionYears ?? existing?.archiveRetentionYears ?? 10),
        paBaseUrl: input.paBaseUrl !== undefined ? (input.paBaseUrl?.trim() || null) : (existing?.paBaseUrl ?? null),
        paAuthType: input.paAuthType ?? existing?.paAuthType ?? "bearer",
        paClientId: input.paClientId !== undefined ? (input.paClientId?.trim() || null) : (existing?.paClientId ?? null),
        paClientSecretEncrypted,
        paApiKeyEncrypted,
        paWebhookSecretEncrypted,
        chorusTechUser: input.chorusTechUser !== undefined ? (input.chorusTechUser?.trim() || null) : (existing?.chorusTechUser ?? null),
        chorusTechPasswordEncrypted,
        chorusServiceCode: input.chorusServiceCode !== undefined ? (input.chorusServiceCode?.trim() || null) : (existing?.chorusServiceCode ?? null),
        peppolParticipantId: input.peppolParticipantId !== undefined ? (input.peppolParticipantId?.trim() || null) : (existing?.peppolParticipantId ?? null),
        ppfRoutingCode: input.ppfRoutingCode !== undefined ? (input.ppfRoutingCode?.trim() || null) : (existing?.ppfRoutingCode ?? null),
        ppfDirectoryUrl: input.ppfDirectoryUrl !== undefined ? (input.ppfDirectoryUrl?.trim() || null) : (existing?.ppfDirectoryUrl ?? null),
        updatedBy: actorId,
      };

      const saved = existing
        ? yield* dbTry("einvoicing.settings.update", () =>
            getDrizzle().update(einvoiceSettings).set(values).where(tenantScope(einvoiceSettings.organizationId, organizationId)).returning(),
          ).pipe(Effect.map(([r]) => r!))
        : yield* dbTry("einvoicing.settings.insert", () =>
            getDrizzle().insert(einvoiceSettings).values(values).returning(),
          ).pipe(Effect.map(([r]) => r!));

      yield* logAuditEventEffect({
        userId: actorId,
        action: "einvoicing.settings.updated",
        resource: "einvoice_settings",
        resourceId: saved.id,
        organizationId,
        metadata: {
          enabled: saved.enabled,
          defaultProvider: saved.defaultProvider,
          providerPreset: saved.providerPreset,
          environment: saved.environment,
          preferredFormat: saved.preferredFormat,
          emissionMode: saved.emissionMode,
        },
      }).pipe(Effect.ignore);

      return toSafe(saved);
    }),

  resolveProviderConfig: (organizationId: string | null, overrideProvider?: EInvoiceProviderId) =>
    Effect.gen(function* () {
      const row = yield* einvoiceSettingsService.getRaw(organizationId);
      const apiKey = yield* maybeOpen(SECRET_PURPOSE.apiKey, row?.paApiKeyEncrypted);
      const clientSecret = yield* maybeOpen(SECRET_PURPOSE.clientSecret, row?.paClientSecretEncrypted);
      const webhookSecret = yield* maybeOpen(SECRET_PURPOSE.webhookSecret, row?.paWebhookSecretEncrypted);
      const chorusTechPassword = yield* maybeOpen(SECRET_PURPOSE.chorusPassword, row?.chorusTechPasswordEncrypted);

      const config: PAConnectionConfig = {
        provider: overrideProvider ?? row?.defaultProvider ?? "sandbox",
        preset: row?.providerPreset ?? "custom",
        environment: row?.environment ?? "sandbox",
        baseUrl: row?.paBaseUrl ?? null,
        authType: row?.paAuthType ?? "bearer",
        clientId: row?.paClientId ?? null,
        clientSecret,
        apiKey,
        webhookSecret,
        chorusTechUser: row?.chorusTechUser ?? null,
        chorusTechPassword,
        chorusServiceCode: row?.chorusServiceCode ?? null,
        peppolParticipantId: row?.peppolParticipantId ?? null,
        ppfDirectoryUrl: row?.ppfDirectoryUrl ?? null,
      };
      return { config, row, provider: createPAProvider(config) };
    }),

  testConnection: (organizationId: string | null) =>
    Effect.gen(function* () {
      const { provider } = yield* einvoiceSettingsService.resolveProviderConfig(organizationId);
      return yield* provider.testConnection();
    }),
};
