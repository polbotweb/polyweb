/** Connecteurs PA France 2026 : HMAC webhook, fabrique, presets PDP (Pennylane, Tiime, Kolecto, Esker, Cegid, personnalisé) et cycle AFNOR exhaustif. */
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { Effect, Exit } from "effect";
import {
  ALLOWED_LIFECYCLE_TRANSITIONS,
  AFNOR_STATUS_CODES,
  EINVOICE_LIFECYCLE_STATUSES,
  canTransitionLifecycle,
  isTerminalLifecycleStatus,
  statusFromAfnorCode,
} from "@/core/einvoice/lifecycle";
import { EINVOICE_PROVIDERS, PDP_PRESETS, verifyHmacSha256, type FetchLike } from "@/core/einvoice/providers/types";
import { PDP_PRESET_REGISTRY } from "@/core/einvoice/providers/pdp-generic";
import { createPAProvider } from "@/core/einvoice/providers/registry";

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body, "utf8").digest("hex");

const recordingFetch = () => {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((v, k) => { headers[k] = v; });
    calls.push({ url: String(input), headers });
    return new Response(JSON.stringify({ status: "DEPOSITED", afnorCode: "200", items: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { calls, fetchFn };
};

describe("core/einvoice : signature HMAC-SHA256 des webhooks PA", () => {
  const body = JSON.stringify({ externalId: "PA-1", afnorCode: "203" });
  const secret = "whsec_annecy_unit";

  it("accepte une signature valide, avec ou sans préfixe sha256=", () => {
    expect(verifyHmacSha256(body, sign(body, secret), secret)).toBe(true);
    expect(verifyHmacSha256(body, `sha256=${sign(body, secret)}`, secret)).toBe(true);
    expect(verifyHmacSha256(body, `SHA256=${sign(body, secret)}`, secret)).toBe(true);
  });

  it("refuse une signature absente, falsifiée, tronquée, ou un secret vide", () => {
    expect(verifyHmacSha256(body, null, secret)).toBe(false);
    expect(verifyHmacSha256(body, "", secret)).toBe(false);
    expect(verifyHmacSha256(body, sign(body, "autre"), secret)).toBe(false);
    expect(verifyHmacSha256(body, sign(body, secret).slice(0, 40), secret)).toBe(false);
    expect(verifyHmacSha256(`${body} `, sign(body, secret), secret)).toBe(false);
    expect(verifyHmacSha256(body, sign(body, secret), "")).toBe(false);
    expect(verifyHmacSha256(body, sign(body, secret), null)).toBe(false);
  });
});

describe("core/einvoice : fabrique des connecteurs PA", () => {
  it("instancie chaque connecteur déclaré avec son identifiant", () => {
    for (const provider of EINVOICE_PROVIDERS) {
      const instance = createPAProvider({ provider, environment: "sandbox", baseUrl: "https://pa.example.test/v1", apiKey: "k", authType: "api_key" });
      expect(instance.id).toBe(provider);
      for (const fn of ["submitInvoice", "fetchStatus", "fetchIncoming", "submitEReporting", "verifyWebhook", "testConnection"] as const) {
        expect(typeof instance[fn]).toBe("function");
      }
    }
  });

  it("le connecteur Sandbox vérifie la signature dès qu'un secret webhook est configuré", async () => {
    const body = "{}";
    const p = createPAProvider({ provider: "sandbox", environment: "sandbox", webhookSecret: "s3cret" });
    expect(await Effect.runPromise(p.verifyWebhook(body, sign(body, "s3cret")))).toBe(true);
    expect(await Effect.runPromise(p.verifyWebhook(body, sign(body, "faux")))).toBe(false);
  });
});

describe("core/einvoice : presets PA / PDP génériques", () => {
  it("déclare un preset complet pour chaque plateforme agréée", () => {
    expect(Object.keys(PDP_PRESET_REGISTRY).sort()).toEqual([...PDP_PRESETS].sort());
    for (const id of PDP_PRESETS) {
      const meta = PDP_PRESET_REGISTRY[id];
      expect(meta.id).toBe(id);
      expect(meta.label.length).toBeGreaterThan(3);
      expect(meta.tokenPath.startsWith("/")).toBe(true);
      if (id === "custom") continue;
      expect(meta.defaultSandboxUrl).toMatch(/^https:\/\//);
      expect(meta.defaultProdUrl).toMatch(/^https:\/\//);
      expect(meta.defaultSandboxUrl).not.toBe(meta.defaultProdUrl);
    }
  });

  for (const id of PDP_PRESETS.filter((p) => p !== "custom")) {
    it(`route ${id} vers l'URL bac à sable puis production, avec la clé API en en-tête`, async () => {
      for (const environment of ["sandbox", "production"] as const) {
        const { calls, fetchFn } = recordingFetch();
        const provider = createPAProvider({ provider: "pdp_generic", preset: id, environment, authType: "api_key", apiKey: "pk_test", fetchFn });
        await Effect.runPromiseExit(provider.fetchStatus("EXT-42"));
        const expectedBase = environment === "sandbox" ? PDP_PRESET_REGISTRY[id].defaultSandboxUrl : PDP_PRESET_REGISTRY[id].defaultProdUrl;
        expect(calls.length).toBeGreaterThanOrEqual(1);
        expect(calls[0]!.url.startsWith(expectedBase)).toBe(true);
        expect(calls[0]!.url).toContain("EXT-42");
        expect(calls[0]!.headers["x-api-key"]).toBe("pk_test");
      }
    });
  }

  it("le preset personnalisé exige une URL de base et n'appelle aucun réseau sans elle", async () => {
    const { calls, fetchFn } = recordingFetch();
    const provider = createPAProvider({ provider: "pdp_generic", preset: "custom", environment: "sandbox", authType: "api_key", apiKey: "k", fetchFn });
    const exit = await Effect.runPromiseExit(provider.fetchStatus("X"));
    expect(Exit.isFailure(exit)).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it("le preset personnalisé utilise l'URL fournie par l'organisation", async () => {
    const { calls, fetchFn } = recordingFetch();
    const provider = createPAProvider({ provider: "pdp_generic", preset: "custom", environment: "production", baseUrl: "https://pa.annecy.example/api", authType: "bearer", apiKey: "tok", fetchFn });
    await Effect.runPromiseExit(provider.fetchStatus("Y"));
    expect(calls[0]!.url.startsWith("https://pa.annecy.example/api")).toBe(true);
    expect(calls[0]!.headers.authorization).toBe("Bearer tok");
  });

  it("refuse une authentification incomplète sans appeler la plateforme", async () => {
    const { calls, fetchFn } = recordingFetch();
    const provider = createPAProvider({ provider: "pdp_generic", preset: "pennylane", environment: "sandbox", authType: "oauth2_client_credentials", fetchFn });
    const exit = await Effect.runPromiseExit(provider.fetchStatus("Z"));
    expect(Exit.isFailure(exit)).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("core/einvoice : cycle de vie AFNOR XP Z12-012 exhaustif", () => {
  it("couvre chaque statut dans la table des transitions et chaque code AFNOR dans les deux sens", () => {
    expect(Object.keys(ALLOWED_LIFECYCLE_TRANSITIONS).sort()).toEqual([...EINVOICE_LIFECYCLE_STATUSES].sort());
    for (const [status, code] of Object.entries(AFNOR_STATUS_CODES)) {
      expect(statusFromAfnorCode(code!)).toBe(status);
      expect(statusFromAfnorCode(` ${code} `)).toBe(status);
    }
    expect(statusFromAfnorCode("999")).toBeNull();
  });

  it("n'autorise que des cibles connues, PAID est terminal et l'identité est toujours permise", () => {
    for (const from of EINVOICE_LIFECYCLE_STATUSES) {
      expect(canTransitionLifecycle(from, from)).toBe(true);
      for (const to of ALLOWED_LIFECYCLE_TRANSITIONS[from]) expect(EINVOICE_LIFECYCLE_STATUSES).toContain(to);
    }
    expect(isTerminalLifecycleStatus("PAID")).toBe(true);
    expect(canTransitionLifecycle("PAID", "DISPUTED")).toBe(false);
    expect(canTransitionLifecycle("DRAFT", "PAID")).toBe(false);
    expect(canTransitionLifecycle("REJECTED", "DRAFT")).toBe(true);
  });

  it("tout statut est atteignable depuis DRAFT", () => {
    const seen = new Set<string>(["DRAFT"]);
    const queue: string[] = ["DRAFT"];
    while (queue.length) {
      const cur = queue.shift() as (typeof EINVOICE_LIFECYCLE_STATUSES)[number];
      for (const next of ALLOWED_LIFECYCLE_TRANSITIONS[cur]) if (!seen.has(next)) { seen.add(next); queue.push(next); }
    }
    expect([...seen].sort()).toEqual([...EINVOICE_LIFECYCLE_STATUSES].sort());
  });
});
