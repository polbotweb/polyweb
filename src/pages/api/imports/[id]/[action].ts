/**
 * POST /api/imports/:id/:action — cycle de vie d'un import (E14/E15) :
 * `simulate` (mappage `map.<colonne>` = en-tête, `saveMappingAs`), `apply` (`skipInvalid`),
 * `approve` / `reject` (`imports:approve`, jamais sa propre demande), `revert`, `cancel`.
 * GET /api/imports/:id/report — rapport d'erreurs CSV (anti-injection de formules).
 */
import { Effect } from "effect";
import { apiRoute } from "@/lib/effect/http";
import { NotFoundError, UnauthorizedError } from "@/lib/effect/errors";
import { actionResponse, downloadHeaders, pagesBase, readForm, resolveTenant } from "@/core/exports/server/http";
import { importsService } from "@/core/imports/server/service";
import { ensureExportsRegistered } from "@/modules/exports";

export const prerender = false;
ensureExportsRegistered();

export const POST = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!user) return yield* new UnauthorizedError({ reason: "session required" });
    const form = yield* readForm(request);
    const slug = (form.get("organization") as string | null) || null;
    const organizationId = yield* resolveTenant(slug);
    const id = String(params.id ?? "");
    const locale = String(form.get("locale") ?? "fr");
    let result: unknown;
    switch (params.action) {
      case "simulate": {
        const mapping: Record<string, string> = {};
        for (const [k, v] of form.entries()) if (k.startsWith("map.") && typeof v === "string" && v) mapping[k.slice(4)] = v;
        const raw = form.get("mapping");
        if (typeof raw === "string" && raw.startsWith("{")) Object.assign(mapping, JSON.parse(raw) as Record<string, string>);
        result = yield* importsService.simulate(organizationId, user, id, mapping, { saveMappingAs: (form.get("saveMappingAs") as string | null) || null, locale });
        break;
      }
      case "apply": result = yield* importsService.requestApply(organizationId, user, id, { skipInvalid: form.get("skipInvalid") === "on" || form.get("skipInvalid") === "true" }); break;
      case "approve": result = yield* importsService.decide(organizationId, user, id, true); break;
      case "reject": result = yield* importsService.decide(organizationId, user, id, false); break;
      case "revert": result = yield* importsService.revert(organizationId, user, id); break;
      case "cancel": result = yield* importsService.cancel(organizationId, user, id); break;
      default: return yield* new NotFoundError({ entity: "action", id: String(params.action) });
    }
    return actionResponse(request, form, `${pagesBase(locale, slug)}/imports`, { result }, { importJob: id });
  }),
);

export const GET = apiRoute(({ params, url, locals }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!user) return yield* new UnauthorizedError({ reason: "session required" });
    if (params.action !== "report") return yield* new NotFoundError({ entity: "action", id: String(params.action) });
    const organizationId = yield* resolveTenant(url.searchParams.get("organization") || null);
    const bytes = yield* importsService.report(organizationId, user, String(params.id ?? ""));
    return new Response(bytes as unknown as BodyInit, { status: 200, headers: downloadHeaders(`import-${params.id}-erreurs.csv`, "text/csv; charset=utf-8") });
  }),
);
