import type { APIRoute } from "astro";
import { Effect, Exit } from "effect";
import { hasEInvoicingPermissionEffect } from "@/modules/einvoicing/permissions";
import { einvoiceTransmissionService } from "@/modules/einvoicing/services";

export const GET: APIRoute = async ({ params, url, locals }) => {
  const id = params.id ?? "";
  const organizationId = url.searchParams.get("orgId") || null;

  const allowed = await Effect.runPromise(hasEInvoicingPermissionEffect({ locals }, ["read"], organizationId));
  if (!allowed) return new Response("Forbidden", { status: locals.user ? 403 : 401 });

  const exit = await Effect.runPromise(Effect.exit(einvoiceTransmissionService.downloadArchive(organizationId, id)));
  if (Exit.isFailure(exit)) {
    const text = String(exit.cause);
    return new Response(text, { status: text.includes("NOT_FOUND") ? 404 : 500 });
  }

  const file = exit.value;
  return new Response(new Uint8Array(file.bytes), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${file.filename.replace(/[^A-Za-z0-9._-]/g, "_")}"`,
      "X-Archive-SHA256": file.sha256,
      "X-Archive-Integrity": file.integrityOk ? "verified" : "mismatch",
      "Cache-Control": "private, no-store",
    },
  });
};
