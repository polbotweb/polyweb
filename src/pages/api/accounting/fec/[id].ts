import type { APIRoute } from "astro";
import { Effect, Exit } from "effect";
import { hasAccountingPermissionEffect } from "@/modules/accounting/permissions";
import { fecService } from "@/modules/accounting/services";

export const GET: APIRoute = async ({ params, url, locals }) => {
  const id = params.id ?? "";
  const organizationId = url.searchParams.get("orgId") || null;

  const allowed = await Effect.runPromise(hasAccountingPermissionEffect({ locals }, ["export"], organizationId));
  if (!allowed) return new Response("Forbidden", { status: locals.user ? 403 : 401 });

  const exit = await Effect.runPromise(Effect.exit(fecService.downloadById(organizationId, id)));
  if (Exit.isFailure(exit)) {
    const text = String(exit.cause);
    return new Response(text, { status: text.includes("NOT_FOUND") ? 404 : 500 });
  }

  const { generated } = exit.value;
  const charset = generated.encoding === "iso-8859-15" ? "iso-8859-15" : "utf-8";
  return new Response(new Uint8Array(generated.bytes), {
    status: 200,
    headers: {
      "Content-Type": `text/plain; charset=${charset}`,
      "Content-Disposition": `attachment; filename="${generated.filename.replace(/[^A-Za-z0-9._-]/g, "_")}"`,
      "X-FEC-SHA256": generated.sha256,
      "X-FEC-Status": generated.report.status,
      "Cache-Control": "private, no-store",
    },
  });
};
