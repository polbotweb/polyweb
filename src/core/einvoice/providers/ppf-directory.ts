/**
 * Client Annuaire PPF (Portail Public de Facturation) : résolution SIREN / SIRET vers
 * la Plateforme Agréée (PA) de réception, code routage, formats acceptés et détection B2G (Chorus Pro).
 */
import { Effect } from "effect";
import type { EInvoiceFormat } from "../lifecycle";
import { PAProviderError, safeFetch, type FetchLike, type PAEnvironment } from "./types";

export interface PPFDirectoryEntry {
  readonly siren: string;
  readonly siret: string | null;
  readonly entityName: string;
  readonly routingCode: string;
  readonly paId: string;
  readonly paName: string;
  readonly isPublicEntity: boolean;
  readonly recommendedProvider: "chorus_pro" | "pdp_generic" | "peppol" | "sandbox";
  readonly acceptedFormats: readonly EInvoiceFormat[];
  readonly source: "ppf_api" | "sandbox_directory";
}

/** Contrôle Luhn standard INSEE pour SIREN (9 chiffres) ou SIRET (14 chiffres). */
export const isValidFrenchLegalId = (raw: string): boolean => {
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 9 && digits.length !== 14) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
};

/** Entités publiques connues (préfixe SIREN 11/12/13/17/18/19/20/21/22/23/24/25/26) → Chorus Pro. */
export const isLikelyPublicSiren = (siren: string): boolean =>
  /^(11|12|13|17|18|19|20|21|22|23|24|25|26)\d{7}$/.test(siren);

const SANDBOX_DIRECTORY: Record<string, Omit<PPFDirectoryEntry, "source">> = {
  "217400100": {
    siren: "217400100",
    siret: "21740010000018",
    entityName: "Commune d'Annecy (Mairie d'Annecy)",
    routingCode: "CHORUS-217400100",
    paId: "CHORUS-PRO",
    paName: "Chorus Pro (AIFE - B2G)",
    isPublicEntity: true,
    recommendedProvider: "chorus_pro",
    acceptedFormats: ["facturx", "ubl", "cii"],
  },
  "512345678": {
    siren: "512345678",
    siret: "51234567800012",
    entityName: "Imprimerie du Lac d'Annecy SAS",
    routingCode: "0002:512345678",
    paId: "PA-PENNYLANE-FR",
    paName: "Pennylane (PA Agréée)",
    isPublicEntity: false,
    recommendedProvider: "pdp_generic",
    acceptedFormats: ["facturx", "ubl"],
  },
  "882451209": {
    siren: "882451209",
    siret: "88245120900015",
    entityName: "Boulangerie du Pâquier",
    routingCode: "0002:882451209",
    paId: "PA-TIIME-FR",
    paName: "Tiime (PA Agréée)",
    isPublicEntity: false,
    recommendedProvider: "pdp_generic",
    acceptedFormats: ["facturx", "cii"],
  },
};

export interface LookupPPFOptions {
  readonly sirenOrSiret: string;
  readonly directoryUrl?: string | null;
  readonly apiKey?: string | null;
  readonly environment: PAEnvironment;
  readonly fetchFn?: FetchLike;
}

/** Interroge l'annuaire PPF (ou l'annuaire Sandbox local si aucune URL PPF distante n'est configurée). */
export const lookupPPFDirectory = (options: LookupPPFOptions): Effect.Effect<PPFDirectoryEntry, PAProviderError> =>
  Effect.gen(function* () {
    const digits = options.sirenOrSiret.replace(/\D/g, "");
    if (digits.length !== 9 && digits.length !== 14) {
      return yield* Effect.fail(new PAProviderError({
        provider: "pdp_generic",
        code: "validation",
        detail: "Le SIREN doit comporter 9 chiffres (ou 14 pour un SIRET)",
      }));
    }
    const siren = digits.slice(0, 9);
    const siret = digits.length === 14 ? digits : null;

    if (options.directoryUrl?.trim()) {
      const fetchFn = options.fetchFn ?? fetch;
      const base = options.directoryUrl.trim().replace(/\/$/, "");
      const headers: Record<string, string> = { Accept: "application/json" };
      if (options.apiKey?.trim()) headers.Authorization = `Bearer ${options.apiKey.trim()}`;
      const res = yield* safeFetch("pdp_generic", fetchFn, `${base}/routing/${digits}`, { method: "GET", headers });
      if (!res.ok) {
        return yield* Effect.fail(new PAProviderError({
          provider: "pdp_generic",
          code: "http",
          status: res.status,
          detail: `Annuaire PPF indisponible ou entité introuvable (HTTP ${res.status})`,
        }));
      }
      const json = yield* Effect.tryPromise({
        try: () => res.json() as Promise<{
          siren?: string; siret?: string | null; entityName?: string; routingCode?: string;
          paId?: string; paName?: string; isPublicEntity?: boolean; acceptedFormats?: EInvoiceFormat[];
        }>,
        catch: () => new PAProviderError({ provider: "pdp_generic", code: "http", detail: "Réponse annuaire PPF illisible" }),
      });
      const isPublic = Boolean(json.isPublicEntity ?? isLikelyPublicSiren(siren));
      return {
        siren: json.siren ?? siren,
        siret: json.siret ?? siret,
        entityName: json.entityName ?? `Entreprise ${siren}`,
        routingCode: json.routingCode ?? `0002:${siren}`,
        paId: json.paId ?? (isPublic ? "CHORUS-PRO" : "PA-UNKNOWN"),
        paName: json.paName ?? (isPublic ? "Chorus Pro (B2G)" : "Plateforme Agréée"),
        isPublicEntity: isPublic,
        recommendedProvider: isPublic ? "chorus_pro" : "pdp_generic",
        acceptedFormats: json.acceptedFormats?.length ? json.acceptedFormats : ["facturx", "ubl", "cii"],
        source: "ppf_api" as const,
      };
    }

    const known = SANDBOX_DIRECTORY[siren];
    if (known) return { ...known, siret: siret ?? known.siret, source: "sandbox_directory" as const };

    const isPublic = isLikelyPublicSiren(siren);
    return {
      siren,
      siret,
      entityName: isPublic ? `Entité publique ${siren}` : `Entreprise SIREN ${siren}`,
      routingCode: isPublic ? `CHORUS-${siren}` : `0002:${siren}`,
      paId: isPublic ? "CHORUS-PRO" : "PA-SANDBOX-FR",
      paName: isPublic ? "Chorus Pro (AIFE - B2G)" : "Plateforme Agréée Sandbox",
      isPublicEntity: isPublic,
      recommendedProvider: isPublic ? "chorus_pro" : (options.environment === "sandbox" ? "sandbox" : "pdp_generic"),
      acceptedFormats: ["facturx", "ubl", "cii"] as const,
      source: "sandbox_directory" as const,
    };
  });
