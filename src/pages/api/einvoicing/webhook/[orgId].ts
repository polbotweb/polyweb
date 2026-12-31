import type { APIRoute } from "astro";
import { Effect } from "effect";
import { ActionFailure } from "@/lib/effect/failure";
import { einvoiceTransmissionService } from "@/modules/einvoicing/services";

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/**
 * Webhook PA signé HMAC-SHA256 (en-tête `x-einvoice-signature` ou `x-signature-256`).
 * Seul un code d'erreur stable est renvoyé : le détail de la cause n'est jamais exposé à l'appelant.
 */
export const POST: APIRoute = async ({ params, request }) => {
  const rawOrg = params.orgId ?? "";
  const organizationId = rawOrg === "platform" ? null : rawOrg || null;
  const rawBody = await request.text();
  const signature = request.headers.get("x-einvoice-signature") ?? request.headers.get("x-signature-256");

  const outcome = await Effect.runPromise(
    einvoiceTransmissionService.handleWebhook(organizationId, rawBody, signature).pipe(
      Effect.map((value) => ({ ok: true as const, value })),
      Effect.catch((error) => Effect.succeed({ ok: false as const, code: error instanceof ActionFailure ? error.code : "INTERNAL_SERVER_ERROR" })),
    ),
  ).catch(() => ({ ok: false as const, code: "INTERNAL_SERVER_ERROR" }));

  if (outcome.ok) return json(outcome.value, 200);
  if (outcome.code === "UNAUTHORIZED") return json({ ok: false, error: "unauthorized" }, 401);
  if (outcome.code === "BAD_REQUEST" || outcome.code === "NOT_FOUND") return json({ ok: false, error: "bad_request" }, 400);
  return json({ ok: false, error: "internal_error" }, 500);
};
