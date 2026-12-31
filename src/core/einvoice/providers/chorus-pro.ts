/**
 * Connecteur natif Chorus Pro (B2G France) via PISTE OAuth2.
 * Norme officielle AIFE : dépôt de flux Factur-X / UBL / CII (/cpro/factures/v1/deposer/flux),
 * consultation de statut (/cpro/factures/v1/consulter) et vérification de structure.
 */
import { Effect } from "effect";
import type { EInvoiceLifecycleStatus } from "../lifecycle";
import { PAProviderError, safeFetch, verifyHmacSha256, type PAConnectionConfig, type PAProvider } from "./types";

const CHORUS_ENDPOINTS = {
  sandbox: {
    oauth: "https://sandbox-oauth.piste.gouv.fr/api/oauth/token",
    api: "https://sandbox-api.piste.gouv.fr",
  },
  production: {
    oauth: "https://oauth.piste.gouv.fr/api/oauth/token",
    api: "https://api.piste.gouv.fr",
  },
} as const;

const CHORUS_STATUS_MAP: Record<string, EInvoiceLifecycleStatus> = {
  DEPOSEE: "DEPOSITED",
  MISE_A_DISPOSITION: "AVAILABLE",
  PRISE_EN_CHARGE: "RECEIVED",
  MISE_EN_PAIEMENT: "PAYMENT_TRANSMITTED",
  COMPTABILISEE: "APPROVED",
  PAYEE: "PAID",
  SUSPENDUE: "SUSPENDED",
  REJETEE: "REJECTED",
  REFUSEE: "REFUSED",
  A_RECYCLER: "DISPUTED",
};

const syntaxeChorus = (format: "facturx" | "ubl" | "cii") =>
  format === "ubl" ? "IN_DP_E1_UBL_INVOICE" : format === "cii" ? "IN_DP_E1_CII_16B" : "IN_DP_E2_CII_FACTURX";

export const createChorusProProvider = (config: PAConnectionConfig): PAProvider => {
  const fetchFn = config.fetchFn ?? fetch;
  const env = CHORUS_ENDPOINTS[config.environment];
  const apiBase = (config.baseUrl?.trim() || env.api).replace(/\/$/, "");

  const requireCreds = () => {
    if (!config.clientId?.trim() || !config.clientSecret?.trim()) {
      return Effect.fail(new PAProviderError({
        provider: "chorus_pro",
        code: "config",
        detail: "Identifiants OAuth2 PISTE (clientId / clientSecret) requis pour Chorus Pro",
      }));
    }
    if (!config.chorusTechUser?.trim() || !config.chorusTechPassword?.trim()) {
      return Effect.fail(new PAProviderError({
        provider: "chorus_pro",
        code: "config",
        detail: "Compte technique Chorus Pro (cpro-account) requis",
      }));
    }
    return Effect.succeed({
      clientId: config.clientId.trim(),
      clientSecret: config.clientSecret.trim(),
      cproAccount: Buffer.from(`${config.chorusTechUser.trim()}:${config.chorusTechPassword.trim()}`, "utf8").toString("base64"),
    });
  };

  const fetchToken = () =>
    Effect.gen(function* () {
      const creds = yield* requireCreds();
      const body = new URLSearchParams({
        grant_type: "client_credentials",
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        scope: "openid",
      });
      const res = yield* safeFetch("chorus_pro", fetchFn, env.oauth, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) {
        return yield* Effect.fail(new PAProviderError({
          provider: "chorus_pro",
          code: "auth",
          status: res.status,
          detail: `Échec OAuth2 PISTE (HTTP ${res.status})`,
        }));
      }
      const data = yield* Effect.tryPromise({
        try: () => res.json() as Promise<{ access_token?: string }>,
        catch: () => new PAProviderError({ provider: "chorus_pro", code: "auth", detail: "Réponse OAuth2 PISTE invalide" }),
      });
      if (!data.access_token) {
        return yield* Effect.fail(new PAProviderError({ provider: "chorus_pro", code: "auth", detail: "access_token absent" }));
      }
      return { token: data.access_token, cproAccount: creds.cproAccount };
    });

  return {
    id: "chorus_pro",

    submitInvoice: (input) =>
      Effect.gen(function* () {
        const { token, cproAccount } = yield* fetchToken();
        const fileBytes = input.pdfBytes && input.format === "facturx" ? input.pdfBytes : Buffer.from(input.xml, "utf8");
        const payload = {
          fichierFlux: Buffer.from(fileBytes).toString("base64"),
          nomFichier: input.format === "facturx" && input.pdfBytes ? `${input.documentNumber}.pdf` : `${input.documentNumber}.xml`,
          syntaxeFlux: syntaxeChorus(input.format),
          avecSignature: false,
          codeServiceExecutant: input.buyerServiceCode ?? config.chorusServiceCode ?? undefined,
        };
        const res = yield* safeFetch("chorus_pro", fetchFn, `${apiBase}/cpro/factures/v1/deposer/flux`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "cpro-account": cproAccount,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "chorus_pro",
            code: "http",
            status: res.status,
            detail: `Dépôt Chorus Pro refusé (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ numeroFluxDepot?: string; codeRetour?: number; libelle?: string }>,
          catch: () => new PAProviderError({ provider: "chorus_pro", code: "http", detail: "Réponse dépôt Chorus Pro illisible" }),
        });
        return {
          externalId: json.numeroFluxDepot || `CP-${input.documentNumber}`,
          status: "DEPOSITED" as const,
          receivedAt: new Date(),
          message: json.libelle ?? "Flux déposé sur Chorus Pro",
        };
      }),

    fetchStatus: (externalId) =>
      Effect.gen(function* () {
        const { token, cproAccount } = yield* fetchToken();
        const res = yield* safeFetch("chorus_pro", fetchFn, `${apiBase}/cpro/factures/v1/consulter`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "cpro-account": cproAccount,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ identifiantFactureCPP: externalId }),
        });
        if (!res.ok) {
          return yield* Effect.fail(new PAProviderError({
            provider: "chorus_pro",
            code: "http",
            status: res.status,
            detail: `Consultation Chorus Pro échouée (HTTP ${res.status})`,
          }));
        }
        const json = yield* Effect.tryPromise({
          try: () => res.json() as Promise<{ statut?: string; motifRejet?: string | null; codeRetour?: number }>,
          catch: () => new PAProviderError({ provider: "chorus_pro", code: "http", detail: "Réponse statut Chorus Pro illisible" }),
        });
        const status = CHORUS_STATUS_MAP[(json.statut ?? "").toUpperCase()] ?? "DEPOSITED";
        return {
          externalId,
          status,
          reasonCode: json.codeRetour ? String(json.codeRetour) : null,
          reasonMessage: json.motifRejet ?? json.statut ?? null,
          updatedAt: new Date(),
        };
      }),

    fetchIncoming: (_since) => Effect.succeed([]),

    submitEReporting: (_input) =>
      Effect.fail(new PAProviderError({
        provider: "chorus_pro",
        code: "unsupported",
        detail: "Chorus Pro couvre le B2G uniquement ; configurez une Plateforme Agréée (PA) pour l'e-reporting B2C/international",
      })),

    verifyWebhook: (rawBody, signature) =>
      Effect.succeed(verifyHmacSha256(rawBody, signature, config.webhookSecret)),

    testConnection: () =>
      Effect.gen(function* () {
        const started = Date.now();
        yield* fetchToken();
        return {
          ok: true,
          provider: "chorus_pro" as const,
          environment: config.environment,
          latencyMs: Date.now() - started,
          detail: `Authentification PISTE / Chorus Pro (${config.environment}) réussie`,
        };
      }),
  };
};
