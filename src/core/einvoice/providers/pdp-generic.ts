/**
 * Adaptateur générique de Plateforme Agréée (PA / PDP France 2026) conforme AFNOR XP Z12-012.
 * Pré-configuré avec les profils Pennylane, Tiime, Kolecto, Esker, Cegid et mode personnalisé.
 * Supporte OAuth2 client_credentials, Bearer token, X-API-Key et webhooks signés HMAC-SHA256.
 */
import { Effect } from "effect";
import { EINVOICE_LIFECYCLE_STATUSES, statusFromAfnorCode, type EInvoiceLifecycleStatus } from "../lifecycle";
import { PAProviderError, safeFetch, verifyHmacSha256, type IncomingPAInvoice, type PAConnectionConfig, type PAProvider, type PdpPresetId } from "./types";

export interface PdpPresetMeta {
  readonly id: PdpPresetId;
  readonly label: string;
  readonly defaultSandboxUrl: string;
  readonly defaultProdUrl: string;
  readonly defaultAuthType: "oauth2_client_credentials" | "bearer" | "api_key";
  readonly tokenPath: string;
}

export const PDP_PRESET_REGISTRY: Record<PdpPresetId, PdpPresetMeta> = {
  custom: {
    id: "custom",
    label: "PA / PDP personnalisée (AFNOR XP Z12-012)",
    defaultSandboxUrl: "",
    defaultProdUrl: "",
    defaultAuthType: "bearer",
    tokenPath: "/oauth/token",
  },
  pennylane: {
    id: "pennylane",
    label: "Pennylane (PA)",
    defaultSandboxUrl: "https://sandbox.pennylane.com/api/einvoicing/v1",
    defaultProdUrl: "https://app.pennylane.com/api/einvoicing/v1",
    defaultAuthType: "bearer",
    tokenPath: "/oauth/token",
  },
  tiime: {
    id: "tiime",
    label: "Tiime (PA)",
    defaultSandboxUrl: "https://sandbox-api.tiime.fr/einvoicing/v1",
    defaultProdUrl: "https://api.tiime.fr/einvoicing/v1",
    defaultAuthType: "oauth2_client_credentials",
    tokenPath: "/oauth/token",
  },
  kolecto: {
    id: "kolecto",
    label: "Kolecto (PA)",
    defaultSandboxUrl: "https://sandbox.kolecto.fr/api/v1/einvoicing",
    defaultProdUrl: "https://api.kolecto.fr/api/v1/einvoicing",
    defaultAuthType: "oauth2_client_credentials",
    tokenPath: "/oauth/token",
  },
  esker: {
    id: "esker",
    label: "Esker (PA)",
    defaultSandboxUrl: "https://sandbox.esker.fr/api/pdp/v1",
    defaultProdUrl: "https://api.esker.fr/api/pdp/v1",
    defaultAuthType: "api_key",
    tokenPath: "/oauth/token",
  },
  cegid: {
    id: "cegid",
    label: "Cegid (PA)",
    defaultSandboxUrl: "https://sandbox.cegid.com/einvoicing/v1",
    defaultProdUrl: "https://api.cegid.com/einvoicing/v1",
    defaultAuthType: "oauth2_client_credentials",
    tokenPath: "/oauth/token",
  },
};

const normalizeStatus = (raw: string | undefined, afnorCode?: string): EInvoiceLifecycleStatus => {
  if (afnorCode) {
    const mapped = statusFromAfnorCode(afnorCode);
    if (mapped) return mapped;
  }
  const upper = (raw ?? "").trim().toUpperCase();
  if ((EINVOICE_LIFECYCLE_STATUSES as readonly string[]).includes(upper)) {
    return upper as EInvoiceLifecycleStatus;
  }
  return "DEPOSITED";
};

export const createPdpGenericProvider = (config: PAConnectionConfig): PAProvider => {
  const fetchFn = config.fetchFn ?? fetch;
  const preset = PDP_PRESET_REGISTRY[config.preset ?? "custom"];

  const resolveBaseUrl = () => {
    const configured = config.baseUrl?.trim();
    const fallback = config.environment === "production" ? preset.defaultProdUrl : preset.defaultSandboxUrl;
    const url = (configured || fallback).replace(/\/$/, "");
    if (!url) {
      return Effect.fail(new PAProviderError({
        provider: "pdp_generic",
        code: "config",
        detail: "URL de base de la Plateforme Agréée requise",
      }));
    }
    return Effect.succeed(url);
  };

  const buildHeaders = (baseUrl: string) =>
    Effect.gen(function* () {
      const authType = config.authType ?? preset.defaultAuthType;
      const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
      if (authType === "api_key") {
        if (!config.apiKey?.trim()) {
          return yield* Effect.fail(new PAProviderError({ provider: "pdp_generic", code: "config", detail: "Clé API PA requise" }));
        }
        headers["X-API-Key"] = config.apiKey.trim();
        return headers;
      }
      if (authType === "bearer") {
        if (!config.apiKey?.trim()) {
          return yield* Effect.fail(new PAProviderError({ provider: "pdp_generic", code: "config", detail: "Jeton Bearer PA requis" }));
        }
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
        return headers;
      }
      if (authType === "oauth2_client_credentials") {
        if (!config.clientId?.trim() || !config.clientSecret?.trim()) {
          return yield* Effect.fail(new PAProviderError({ provider: "pdp_generic", code: "config", detail: "clientId / clientSecret OAuth2 PA requis" }));
        }
        const tokenRes = yield* safeFetch("pdp_generic", fetchFn, `${baseUrl}${preset.tokenPath}`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "client_credentials",
            client_id: config.clientId.trim(),
            client_secret: config.clientSecret.trim(),
          }).toString(),
        });
        if (!tokenRes.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "pdp_generic",
            code: "auth",
            status: tokenRes.status,
            detail: `Authentification OAuth2 PA refusée (HTTP ${tokenRes.status})`,
          }));
        }
        const tokenJson = yield* Effect.tryPromise({
          try: () => tokenRes.json() as Promise<{ access_token?: string }>,
          catch: () => new PAProviderError({ provider: "pdp_generic", code: "auth", detail: "Réponse OAuth2 PA invalide" }),
        });
        if (!tokenJson.access_token) {
          return yield* Effect.fail(new PAProviderError({ provider: "pdp_generic", code: "auth", detail: "access_token absent" }));
        }
        headers.Authorization = `Bearer ${tokenJson.access_token}`;
      }
      return headers;
    });

  return {
    id: "pdp_generic",

    submitInvoice: (input) =>
      Effect.gen(function* () {
        const baseUrl = yield* resolveBaseUrl();
        const headers = yield* buildHeaders(baseUrl);
        const res = yield* safeFetch("pdp_generic", fetchFn, `${baseUrl}/invoices`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            transmissionId: input.transmissionId,
            documentNumber: input.documentNumber,
            format: input.format,
            xmlBase64: Buffer.from(input.xml, "utf8").toString("base64"),
            pdfBase64: input.pdfBytes ? Buffer.from(input.pdfBytes).toString("base64") : undefined,
            sha256: input.sha256,
            sellerSiren: input.sellerSiren,
            buyerSiren: input.buyerSiren ?? undefined,
            buyerSiret: input.buyerSiret ?? undefined,
            buyerRoutingCode: input.buyerRoutingCode ?? undefined,
          }),
        });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "pdp_generic",
            code: "http",
            status: res.status,
            detail: `Dépôt PA (${preset.label}) refusé (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ id?: string; externalId?: string; status?: string; afnorCode?: string; message?: string }>,
          catch: () => new PAProviderError({ provider: "pdp_generic", code: "http", detail: "Réponse dépôt PA illisible" }),
        });
        return {
          externalId: json.externalId ?? json.id ?? `PA-${input.documentNumber}`,
          status: normalizeStatus(json.status, json.afnorCode),
          receivedAt: new Date(),
          message: json.message ?? `Déposé sur ${preset.label}`,
        };
      }),

    fetchStatus: (externalId) =>
      Effect.gen(function* () {
        const baseUrl = yield* resolveBaseUrl();
        const headers = yield* buildHeaders(baseUrl);
        const res = yield* safeFetch("pdp_generic", fetchFn, `${baseUrl}/invoices/${encodeURIComponent(externalId)}/status`, {
          method: "GET",
          headers,
        });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "pdp_generic",
            code: "http",
            status: res.status,
            detail: `Statut PA indisponible (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ status?: string; afnorCode?: string; reasonCode?: string; reasonMessage?: string }>,
          catch: () => new PAProviderError({ provider: "pdp_generic", code: "http", detail: "Réponse statut PA illisible" }),
        });
        return {
          externalId,
          status: normalizeStatus(json.status, json.afnorCode),
          reasonCode: json.reasonCode ?? json.afnorCode ?? null,
          reasonMessage: json.reasonMessage ?? null,
          updatedAt: new Date(),
        };
      }),

    fetchIncoming: (since) =>
      Effect.gen(function* () {
        const baseUrl = yield* resolveBaseUrl();
        const headers = yield* buildHeaders(baseUrl);
        const qs = since ? `?since=${encodeURIComponent(since.toISOString())}` : "";
        const res = yield* safeFetch("pdp_generic", fetchFn, `${baseUrl}/invoices/incoming${qs}`, { method: "GET", headers });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "pdp_generic",
            code: "http",
            status: res.status,
            detail: `Réception entrante PA échouée (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ items?: { id: string; format?: string; xmlBase64: string; receivedAt?: string; senderPaId?: string }[] }>,
          catch: () => new PAProviderError({ provider: "pdp_generic", code: "http", detail: "Liste entrante PA illisible" }),
        });
        return (json.items ?? []).map<IncomingPAInvoice>((item) => ({
          externalId: item.id,
          format: item.format === "ubl" ? "ubl" : item.format === "cii" ? "cii" : "facturx",
          xml: Buffer.from(item.xmlBase64, "base64").toString("utf8"),
          receivedAt: item.receivedAt ? new Date(item.receivedAt) : new Date(),
          senderPaId: item.senderPaId ?? preset.id,
        }));
      }),

    submitEReporting: (input) =>
      Effect.gen(function* () {
        const baseUrl = yield* resolveBaseUrl();
        const headers = yield* buildHeaders(baseUrl);
        const res = yield* safeFetch("pdp_generic", fetchFn, `${baseUrl}/ereporting`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            batchId: input.batchId,
            flowType: input.flowType,
            periodStart: input.periodStart,
            periodEnd: input.periodEnd,
            xmlBase64: Buffer.from(input.xml, "utf8").toString("base64"),
            sha256: input.sha256,
          }),
        });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "pdp_generic",
            code: "http",
            status: res.status,
            detail: `Dépôt e-reporting PA refusé (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ id?: string; status?: string; message?: string }>,
          catch: () => new PAProviderError({ provider: "pdp_generic", code: "http", detail: "Réponse e-reporting PA illisible" }),
        });
        return {
          externalId: json.id ?? `PA-EREP-${input.batchId.slice(0, 8)}`,
          status: json.status === "ACCEPTED" ? "ACCEPTED" : json.status === "REJECTED" ? "REJECTED" : "SUBMITTED",
          message: json.message ?? `E-reporting transmis à ${preset.label}`,
        };
      }),

    verifyWebhook: (rawBody, signature) =>
      Effect.succeed(verifyHmacSha256(rawBody, signature, config.webhookSecret)),

    testConnection: () =>
      Effect.gen(function* () {
        const started = Date.now();
        const baseUrl = yield* resolveBaseUrl();
        const headers = yield* buildHeaders(baseUrl);
        const res = yield* safeFetch("pdp_generic", fetchFn, `${baseUrl}/health`, { method: "GET", headers });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "pdp_generic",
            code: "http",
            status: res.status,
            detail: `Test connexion ${preset.label} échoué (HTTP ${res.status})`,
          }));
        }
        return {
          ok: true,
          provider: "pdp_generic" as const,
          environment: config.environment,
          latencyMs: Date.now() - started,
          detail: `Connexion ${preset.label} (${config.environment}) opérationnelle`,
        };
      }),
  };
};
