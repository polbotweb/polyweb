/**
 * Connecteur Peppol Access Point (pont REST / AS4 Peppol BIS Billing 3.0).
 * Supporte l'émission UBL 2.1 / CII via identifiant participant ISO 6523 (0002:SIREN, 0009:SIRET),
 * le suivi de statut AS4/MLR, la récupération entrante et les webhooks signés HMAC-SHA256.
 */
import { Effect } from "effect";
import { statusFromAfnorCode, type EInvoiceLifecycleStatus } from "../lifecycle";
import { PAProviderError, safeFetch, verifyHmacSha256, type IncomingPAInvoice, type PAConnectionConfig, type PAProvider } from "./types";

const PEPPOL_STATUS_MAP: Record<string, EInvoiceLifecycleStatus> = {
  SENT: "DEPOSITED",
  DELIVERED: "AVAILABLE",
  RECEIVED: "RECEIVED",
  ACCEPTED: "APPROVED",
  REJECTED: "REJECTED",
  REFUSED: "REFUSED",
  PAID: "PAID",
};

export const formatPeppolParticipantId = (sirenOrSiret: string): string => {
  const digits = sirenOrSiret.replace(/\D/g, "");
  if (digits.length === 14) return `0009:${digits}`;
  if (digits.length === 9) return `0002:${digits}`;
  return sirenOrSiret.trim();
};

export const createPeppolProvider = (config: PAConnectionConfig): PAProvider => {
  const fetchFn = config.fetchFn ?? fetch;

  const requireConfig = () => {
    const baseUrl = config.baseUrl?.trim().replace(/\/$/, "");
    if (!baseUrl) {
      return Effect.fail(new PAProviderError({
        provider: "peppol",
        code: "config",
        detail: "URL du point d'accès Peppol (Access Point) requise",
      }));
    }
    const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
    if (config.apiKey?.trim()) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }
    return Effect.succeed({ baseUrl, headers });
  };

  return {
    id: "peppol",

    submitInvoice: (input) =>
      Effect.gen(function* () {
        const { baseUrl, headers } = yield* requireConfig();
        const sender = config.peppolParticipantId?.trim() || formatPeppolParticipantId(input.sellerSiren);
        const receiver = input.buyerRoutingCode?.trim()
          || (input.buyerSiret ? formatPeppolParticipantId(input.buyerSiret) : null)
          || (input.buyerSiren ? formatPeppolParticipantId(input.buyerSiren) : null);
        if (!receiver) {
          return yield* Effect.fail(new PAProviderError({
            provider: "peppol",
            code: "validation",
            detail: "Identifiant Peppol / SIREN / SIRET du destinataire requis",
          }));
        }
        const res = yield* safeFetch("peppol", fetchFn, `${baseUrl}/v1/documents`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            senderParticipantId: sender,
            receiverParticipantId: receiver,
            documentType: input.format === "ubl" ? "ubl-bis3" : "cii-en16931",
            documentNumber: input.documentNumber,
            payloadBase64: Buffer.from(input.xml, "utf8").toString("base64"),
            sha256: input.sha256,
          }),
        });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "peppol",
            code: "http",
            status: res.status,
            detail: `Envoi Peppol AP refusé (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ messageId?: string; id?: string; status?: string }>,
          catch: () => new PAProviderError({ provider: "peppol", code: "http", detail: "Réponse Peppol AP illisible" }),
        });
        return {
          externalId: json.messageId ?? json.id ?? `PEPPOL-${input.documentNumber}`,
          status: "DEPOSITED" as const,
          receivedAt: new Date(),
          message: `Transmis sur le réseau Peppol vers ${receiver}`,
        };
      }),

    fetchStatus: (externalId) =>
      Effect.gen(function* () {
        const { baseUrl, headers } = yield* requireConfig();
        const res = yield* safeFetch("peppol", fetchFn, `${baseUrl}/v1/documents/${encodeURIComponent(externalId)}/status`, {
          method: "GET",
          headers,
        });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "peppol",
            code: "http",
            status: res.status,
            detail: `Statut Peppol indisponible (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ status?: string; afnorCode?: string; reason?: string | null }>,
          catch: () => new PAProviderError({ provider: "peppol", code: "http", detail: "Réponse statut Peppol illisible" }),
        });
        const status = (json.afnorCode ? statusFromAfnorCode(json.afnorCode) : null)
          ?? PEPPOL_STATUS_MAP[(json.status ?? "").toUpperCase()]
          ?? "DEPOSITED";
        return { externalId, status, reasonCode: json.afnorCode ?? null, reasonMessage: json.reason ?? null, updatedAt: new Date() };
      }),

    fetchIncoming: (since) =>
      Effect.gen(function* () {
        const { baseUrl, headers } = yield* requireConfig();
        const query = since ? `?since=${encodeURIComponent(since.toISOString())}` : "";
        const res = yield* safeFetch("peppol", fetchFn, `${baseUrl}/v1/inbox${query}`, { method: "GET", headers });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "peppol",
            code: "http",
            status: res.status,
            detail: `Boîte de réception Peppol inaccessible (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ documents?: { id: string; format?: string; payloadBase64: string; receivedAt?: string; sender?: string }[] }>,
          catch: () => new PAProviderError({ provider: "peppol", code: "http", detail: "Liste entrante Peppol illisible" }),
        });
        return (json.documents ?? []).map<IncomingPAInvoice>((doc) => ({
          externalId: doc.id,
          format: doc.format === "cii" ? "cii" : "ubl",
          xml: Buffer.from(doc.payloadBase64, "base64").toString("utf8"),
          receivedAt: doc.receivedAt ? new Date(doc.receivedAt) : new Date(),
          senderPaId: doc.sender ?? "PEPPOL-AP",
        }));
      }),

    submitEReporting: (input) =>
      Effect.gen(function* () {
        const { baseUrl, headers } = yield* requireConfig();
        const res = yield* safeFetch("peppol", fetchFn, `${baseUrl}/v1/ereporting`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            batchId: input.batchId,
            flowType: input.flowType,
            periodStart: input.periodStart,
            periodEnd: input.periodEnd,
            payloadBase64: Buffer.from(input.xml, "utf8").toString("base64"),
            sha256: input.sha256,
          }),
        });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "peppol",
            code: "http",
            status: res.status,
            detail: `E-reporting Peppol/PA refusé (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ id?: string; status?: string; message?: string }>,
          catch: () => new PAProviderError({ provider: "peppol", code: "http", detail: "Réponse e-reporting illisible" }),
        });
        return {
          externalId: json.id ?? `PEPPOL-EREP-${input.batchId.slice(0, 8)}`,
          status: json.status === "ACCEPTED" ? "ACCEPTED" : json.status === "REJECTED" ? "REJECTED" : "SUBMITTED",
          message: json.message,
        };
      }),

    verifyWebhook: (rawBody, signature) =>
      Effect.succeed(verifyHmacSha256(rawBody, signature, config.webhookSecret)),

    testConnection: () =>
      Effect.gen(function* () {
        const started = Date.now();
        const { baseUrl, headers } = yield* requireConfig();
        const res = yield* safeFetch("peppol", fetchFn, `${baseUrl}/v1/health`, { method: "GET", headers });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "peppol",
            code: "http",
            status: res.status,
            detail: `Healthcheck Peppol AP en échec (HTTP ${res.status})`,
          }));
        }
        return {
          ok: true,
          provider: "peppol" as const,
          environment: config.environment,
          latencyMs: Date.now() - started,
          detail: `Point d'accès Peppol joignable (${baseUrl})`,
        };
      }),
  };
};
