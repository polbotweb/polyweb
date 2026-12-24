/**
 * Contrat générique Effect des connecteurs de Plateforme Agréée (PA / PDP),
 * Chorus Pro (B2G), Peppol Access Point et Annuaire PPF.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { Data, Effect } from "effect";
import type { EInvoiceFormat, EInvoiceLifecycleStatus, EReportingFlowType } from "../lifecycle";

export const EINVOICE_PROVIDERS = ["sandbox", "chorus_pro", "peppol", "pdp_generic"] as const;
export type EInvoiceProviderId = (typeof EINVOICE_PROVIDERS)[number];

export const PDP_PRESETS = ["custom", "pennylane", "tiime", "kolecto", "esker", "cegid"] as const;
export type PdpPresetId = (typeof PDP_PRESETS)[number];

export const PA_AUTH_TYPES = ["none", "api_key", "bearer", "oauth2_client_credentials"] as const;
export type PAAuthType = (typeof PA_AUTH_TYPES)[number];

export const PA_ENVIRONMENTS = ["sandbox", "production"] as const;
export type PAEnvironment = (typeof PA_ENVIRONMENTS)[number];

export class PAProviderError extends Data.TaggedError("PAProviderError")<{
  readonly provider: EInvoiceProviderId;
  readonly code: "config" | "auth" | "network" | "http" | "validation" | "unsupported";
  readonly detail: string;
  readonly status?: number;
}> {
  override get message() {
    return `Connecteur PA (${this.provider}) [${this.code}] : ${this.detail}`;
  }
}

export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface PAConnectionConfig {
  readonly provider: EInvoiceProviderId;
  readonly preset?: PdpPresetId;
  readonly environment: PAEnvironment;
  readonly baseUrl?: string | null;
  readonly authType?: PAAuthType;
  readonly clientId?: string | null;
  readonly clientSecret?: string | null;
  readonly apiKey?: string | null;
  readonly webhookSecret?: string | null;
  /** Chorus Pro : compte technique (login + mot de passe PISTE) et code service exécutant. */
  readonly chorusTechUser?: string | null;
  readonly chorusTechPassword?: string | null;
  readonly chorusServiceCode?: string | null;
  /** Peppol : identifiant participant (ex. 0002:123456789 ou 0009:12345678900014). */
  readonly peppolParticipantId?: string | null;
  /** URL optionnelle de l'annuaire PPF. */
  readonly ppfDirectoryUrl?: string | null;
  /** Injection HTTP pour les tests unitaires. */
  readonly fetchFn?: FetchLike;
}

export interface SubmitInvoiceInput {
  readonly transmissionId: string;
  readonly documentNumber: string;
  readonly format: EInvoiceFormat;
  readonly xml: string;
  readonly pdfBytes?: Uint8Array | null;
  readonly sha256: string;
  readonly sellerSiren: string;
  readonly buyerSiren?: string | null;
  readonly buyerSiret?: string | null;
  readonly buyerRoutingCode?: string | null;
  readonly buyerServiceCode?: string | null;
}

export interface SubmitInvoiceResult {
  readonly externalId: string;
  readonly status: EInvoiceLifecycleStatus;
  readonly receivedAt: Date;
  readonly message?: string;
}

export interface FetchStatusResult {
  readonly externalId: string;
  readonly status: EInvoiceLifecycleStatus;
  readonly reasonCode?: string | null;
  readonly reasonMessage?: string | null;
  readonly updatedAt: Date;
}

export interface IncomingPAInvoice {
  readonly externalId: string;
  readonly format: EInvoiceFormat;
  readonly xml: string;
  readonly pdfBytes?: Uint8Array | null;
  readonly receivedAt: Date;
  readonly senderPaId?: string | null;
}

export interface SubmitEReportingInput {
  readonly batchId: string;
  readonly flowType: EReportingFlowType;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly xml: string;
  readonly sha256: string;
}

export interface SubmitEReportingResult {
  readonly externalId: string;
  readonly status: "SUBMITTED" | "ACCEPTED" | "REJECTED";
  readonly message?: string;
}

export interface ConnectionTestResult {
  readonly ok: boolean;
  readonly provider: EInvoiceProviderId;
  readonly environment: PAEnvironment;
  readonly latencyMs: number;
  readonly detail: string;
}

export interface PAProvider {
  readonly id: EInvoiceProviderId;
  readonly submitInvoice: (input: SubmitInvoiceInput) => Effect.Effect<SubmitInvoiceResult, PAProviderError>;
  readonly fetchStatus: (externalId: string) => Effect.Effect<FetchStatusResult, PAProviderError>;
  readonly fetchIncoming: (since?: Date) => Effect.Effect<readonly IncomingPAInvoice[], PAProviderError>;
  readonly submitEReporting: (input: SubmitEReportingInput) => Effect.Effect<SubmitEReportingResult, PAProviderError>;
  readonly verifyWebhook: (rawBody: string, signature: string | null) => Effect.Effect<boolean, PAProviderError>;
  readonly testConnection: () => Effect.Effect<ConnectionTestResult, PAProviderError>;
}

/** Vérification HMAC-SHA256 à temps constant pour les webhooks PA. */
export const verifyHmacSha256 = (rawBody: string, signature: string | null, secret: string | null | undefined): boolean => {
  if (!secret?.trim() || !signature?.trim()) return false;
  const cleaned = signature.trim().replace(/^sha256=/i, "");
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(cleaned, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

export const safeFetch = (
  provider: EInvoiceProviderId,
  fetchFn: FetchLike,
  url: string,
  init?: RequestInit,
): Effect.Effect<Response, PAProviderError> =>
  Effect.tryPromise({
    try: () => fetchFn(url, init),
    catch: (cause) =>
      new PAProviderError({
        provider,
        code: "network",
        detail: cause instanceof Error ? cause.message : String(cause),
      }),
  });
