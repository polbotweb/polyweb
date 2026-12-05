/**
 * POST /api/exports — lance un export (E6/E7) depuis une liste, un modèle ou la page Exports.
 * Corps JSON ou formulaire. Petit volume → fichier diffusé immédiatement ; au-delà → job
 * asynchrone (redirection 303 vers l'historique, ou JSON `202` si `Accept: application/json`).
 * Tenant : slug d'organisation vérifié par l'accès (aucun identifiant brut accepté).
 */
import { Effect } from "effect";
import { apiRoute, json } from "@/lib/effect/http";
import { UnauthorizedError } from "@/lib/effect/errors";
import { prepareExport, pseudonymKeyOf, type RequestedFormat } from "@/core/exports/server/jobs";
import { parseExportBody, resolveTenant, safeReturnTo, streamSyncResponse } from "@/core/exports/server/http";
import type { ExportFormat } from "@/core/exports/types";

import { ensureExportsRegistered } from "@/modules/exports";

export const prerender = false;
ensureExportsRegistered();

export const POST = apiRoute(({ request, locals }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!user) return yield* new UnauthorizedError({ reason: "session required" });
    const body = yield* parseExportBody(request);
    const organizationId = yield* resolveTenant(body.organization);
    const locale = body.locale ?? (locals as { lang?: string }).lang ?? "fr";
    const prepared = yield* prepareExport({
      organizationId, user, locale, exportIds: body.exportIds, format: body.format as RequestedFormat, filters: body.filters,
      templateId: body.templateId, columns: body.columns, mode: "interactive", ...(body.packFormat ? { packFormat: body.packFormat as ExportFormat } : {}),
    });
    if (prepared.kind === "sync") {
      return streamSyncResponse({
        jobId: prepared.job.id, plan: prepared.plan, pseudonymKey: pseudonymKeyOf(organizationId),
        ctx: { organizationId, userId: user.id, locale, timeZone: prepared.settings.timeZone },
      });
    }
    const wantsJson = (request.headers.get("accept") ?? "").includes("application/json");
    if (wantsJson) return json({ ok: true, jobId: prepared.job.id, status: prepared.job.status, deduplicated: prepared.deduplicated }, { status: 202, headers: { "cache-control": "no-store" } });
    const fallback = body.organization ? `/${locale}/organizations/${body.organization}/exports` : `/${locale}/admin/exports`;
    const target = safeReturnTo(body.returnTo, fallback);
    const sep = target.includes("?") ? "&" : "?";
    return new Response(null, { status: 303, headers: { location: `${target}${sep}exportJob=${encodeURIComponent(prepared.job.id)}`, "cache-control": "no-store" } });
  }),
);
