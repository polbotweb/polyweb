/**
 * POST /api/imports — dépôt d'un fichier d'import (E14) : multipart `file`, `exportId`,
 * `organization` (slug, facultatif). Contrôles : session, imports activés, permissions
 * `imports:run` + celle de l'entité, 20 Mo max, CSV/XLSX/ODS, limites anti-« zip bomb ».
 * Limite : 10 dépôts / minute / utilisateur.
 */
import { Effect } from "effect";
import { apiRoute } from "@/lib/effect/http";
import { RateLimitedError, UnauthorizedError, ValidationError } from "@/lib/effect/errors";
import { checkRateLimitEffect } from "@/lib/rate-limit";
import { actionResponse, pagesBase, readForm, resolveTenant } from "@/core/exports/server/http";
import { importsService } from "@/core/imports/server/service";
import { ensureExportsRegistered } from "@/modules/exports";

export const prerender = false;
ensureExportsRegistered();

export const POST = apiRoute(({ request, locals }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!user) return yield* new UnauthorizedError({ reason: "session required" });
    const rl = yield* checkRateLimitEffect(`imports:upload:${user.id}`, { window: 60, max: 10 });
    if (!rl.allowed) return yield* new RateLimitedError({ retryAfterSeconds: 60 });
    const form = yield* readForm(request);
    const slug = (form.get("organization") as string | null) || null;
    const organizationId = yield* resolveTenant(slug);
    const file = form.get("file");
    if (!(file instanceof File)) return yield* new ValidationError({ issues: [{ path: "file", message: "fichier requis" }] });
    const bytes = new Uint8Array(yield* Effect.tryPromise({ try: () => file.arrayBuffer(), catch: () => new ValidationError({ issues: [{ path: "file", message: "lecture impossible" }] }) }));
    const result = yield* importsService.upload(organizationId, user, { exportId: String(form.get("exportId") ?? ""), fileName: file.name, bytes });
    const locale = String(form.get("locale") ?? "fr");
    return actionResponse(request, form, `${pagesBase(locale, slug)}/imports`, { job: result.job, headers: result.headers, mapping: result.mapping, preview: result.preview }, { importJob: result.job.id });
  }),
);
