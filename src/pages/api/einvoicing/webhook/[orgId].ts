import type { APIRoute } from "astro";
import { Effect, Exit } from "effect";
import { einvoiceTransmissionService } from "@/modules/einvoicing/services";

export const POST: APIRoute = async ({ params, request }) => {
  const rawOrg = params.orgId ?? "";
  const organizationId = rawOrg === "platform" ? null : rawOrg || null;
  const rawBody = await request.text();
  const signature = request.headers.get("x-einvoice-signature") ?? request.headers.get("x-signature-256");

  const exit = await Effect.runPromise(Effect.exit(einvoiceTransmissionService.handleWebhook(organizationId, rawBody, signature)));

  if (Exit.isFailure(exit)) {
    const text = String(exit.cause);
    const status = text.includes("UNAUTHORIZED") ? 401 : text.includes("BAD_REQUEST") ? 400 : 500;
    return new Response(JSON.stringify({ ok: false, error: text }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify(exit.value), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
