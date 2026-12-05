/** POST /api/exports/:id/cancel | retry — annulation ou relance d'un job (propriétaire ou `exports:settings`). */
import { Effect } from "effect";
import { apiRoute, json } from "@/lib/effect/http";
import { NotFoundError, UnauthorizedError } from "@/lib/effect/errors";
import { cancelExportJob, retryExportJob } from "@/core/exports/server/jobs";
import { resolveTenant, safeReturnTo } from "@/core/exports/server/http";

import { ensureExportsRegistered } from "@/modules/exports";

export const prerender = false;
ensureExportsRegistered();

export const POST = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!user) return yield* new UnauthorizedError({ reason: "session required" });
    const form = yield* Effect.tryPromise({ try: () => request.formData(), catch: () => new NotFoundError({ entity: "form", id: "body" }) }).pipe(Effect.orElseSucceed(() => new FormData()));
    const organizationId = yield* resolveTenant((form.get("organization") as string | null) || null);
    const id = String(params.id ?? "");
    const job = params.action === "cancel" ? yield* cancelExportJob(id, organizationId, user) : params.action === "retry" ? yield* retryExportJob(id, organizationId, user) : yield* new NotFoundError({ entity: "action", id: String(params.action) });
    if ((request.headers.get("accept") ?? "").includes("application/json")) return json({ ok: true, jobId: job.id, status: job.status });
    return new Response(null, { status: 303, headers: { location: safeReturnTo((form.get("returnTo") as string | null) || null, "/fr/admin/exports"), "cache-control": "no-store" } });
  }),
);
