/**
 * Pilote Sandbox intégré (développement local, démo Annecy, tests unitaires & E2E).
 * Simule un cycle complet AFNOR XP Z12-012, la réception entrante et l'e-reporting sans réseau.
 */
import { Effect } from "effect";
import { renderFacturXml } from "../cii";
import { validateEInvoice } from "../validate";
import { verifyHmacSha256, type PAConnectionConfig, type PAProvider, type IncomingPAInvoice } from "./types";

const SAMPLE_INCOMING_XML = (() => {
  const sample = {
    typeCode: "380" as const,
    number: "FRN-ANNECY-2026-0042",
    issueDate: "2026-09-15",
    currency: "EUR" as const,
    seller: {
      name: "Imprimerie du Lac d'Annecy SAS",
      vatId: "FR48512345678",
      legalId: { value: "512345678", scheme: "0002" },
      address: { line1: "14 Rue Carnot", postcode: "74000", city: "Annecy", country: "FR" },
      email: "facturation@imprimerie-lac-annecy.fr",
    },
    buyer: {
      name: "Mairie d'Annecy",
      legalId: { value: "217400100", scheme: "0002" },
      address: { line1: "Esplanade de l'Hôtel de Ville", postcode: "74000", city: "Annecy", country: "FR" },
    },
    lines: [
      { id: "1", name: "Impression brochures municipales", quantity: "500", unitCode: "C62", unitPriceMinor: 120, netMinor: 60000, vatCategory: "S" as const, vatRatePercent: "20" },
    ],
    dueDate: "2026-10-15",
    payeeIban: "FR7630006000011234567890189",
    operationNature: "goods" as const,
  };
  const totals = Effect.runSync(validateEInvoice(sample));
  return renderFacturXml(sample, totals, "en16931");
})();

export const createSandboxProvider = (config: PAConnectionConfig): PAProvider => {
  const statusProgression = new Map<string, number>();

  return {
    id: "sandbox",

    submitInvoice: (input) =>
      Effect.sync(() => {
        const externalId = `SBX-INV-${input.documentNumber.replace(/[^A-Za-z0-9-]/g, "")}-${input.sha256.slice(0, 8)}`;
        statusProgression.set(externalId, 0);
        return {
          externalId,
          status: "DEPOSITED" as const,
          receivedAt: new Date(),
          message: `Flux ${input.format.toUpperCase()} accepté par la PA Sandbox`,
        };
      }),

    fetchStatus: (externalId) =>
      Effect.sync(() => {
        const step = (statusProgression.get(externalId) ?? 0) + 1;
        statusProgression.set(externalId, step);
        const statuses = ["AVAILABLE", "RECEIVED", "APPROVED", "PAID"] as const;
        const status = statuses[Math.min(step - 1, statuses.length - 1)]!;
        return {
          externalId,
          status,
          reasonCode: null,
          reasonMessage: `Statut Sandbox (${status})`,
          updatedAt: new Date(),
        };
      }),

    fetchIncoming: (_since) =>
      Effect.succeed<readonly IncomingPAInvoice[]>([
        {
          externalId: "SBX-IN-2026-0042",
          format: "facturx",
          xml: SAMPLE_INCOMING_XML,
          receivedAt: new Date(),
          senderPaId: "PA-SANDBOX-FR",
        },
      ]),

    submitEReporting: (input) =>
      Effect.sync(() => ({
        externalId: `SBX-EREP-${input.batchId.slice(0, 8)}-${input.sha256.slice(0, 6)}`,
        status: "ACCEPTED" as const,
        message: `Lot e-reporting (${input.flowType}) accepté en mode Sandbox`,
      })),

    verifyWebhook: (rawBody, signature) =>
      Effect.succeed(config.webhookSecret ? verifyHmacSha256(rawBody, signature, config.webhookSecret) : true),

    testConnection: () =>
      Effect.succeed({
        ok: true,
        provider: "sandbox",
        environment: config.environment,
        latencyMs: 1,
        detail: "PA Sandbox prête (simulation locale AFNOR XP Z12-012 + e-reporting)",
      }),
  };
};
