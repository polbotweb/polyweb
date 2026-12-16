/**
 * POST /api/exports/manage — modèles (E5), planifications (E9) et réglages (E16) des exports.
 * Champ `action` : `template.save` | `template.delete` | `schedule.save` | `schedule.delete` |
 * `schedule.run` | `settings.save`. Les permissions sont vérifiées par chaque service
 * (`exports:template`, `exports:schedule`, `exports:settings`) ; tout est audité.
 */
import { Effect } from "effect";
import { apiRoute } from "@/lib/effect/http";
import { UnauthorizedError, ValidationError } from "@/lib/effect/errors";
import { requirePermission } from "@/core/exports/server/access";
import { actionResponse, pagesBase, readForm, resolveTenant } from "@/core/exports/server/http";
import { schedulesService, templatesService } from "@/core/exports/server/templates";
import { settingsService } from "@/core/exports/server/shared";
import { ensureExportsRegistered } from "@/modules/exports";

export const prerender = false;
ensureExportsRegistered();

const json = (value: FormDataEntryValue | null): unknown => {
  if (typeof value !== "string" || !value) return {};
  try { return JSON.parse(value); } catch { return null; }
};

export const POST = apiRoute(({ request, locals }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!user) return yield* new UnauthorizedError({ reason: "session required" });
    const form = yield* readForm(request);
    const slug = (form.get("organization") as string | null) || null;
    const organizationId = yield* resolveTenant(slug);
    const id = (form.get("id") as string | null) || null;
    const action = String(form.get("action") ?? "");
    let result: unknown;
    switch (action) {
      case "template.save": result = yield* templatesService.save(organizationId, user, json(form.get("template")), id); break;
      case "template.delete": result = yield* templatesService.remove(organizationId, user, String(id)); break;
      case "schedule.save": result = yield* schedulesService.save(organizationId, user, json(form.get("schedule")), id); break;
      case "schedule.delete": result = yield* schedulesService.remove(organizationId, user, String(id)); break;
      case "schedule.run": result = yield* schedulesService.runNow(organizationId, user, String(id)); break;
      case "settings.save": {
        yield* requirePermission(user, organizationId, { exports: ["settings"] });
        const config = json(form.get("settings"));
        if (!config || typeof config !== "object") return yield* new ValidationError({ issues: [{ path: "settings", message: "JSON attendu" }] });
        result = yield* settingsService.save(organizationId, config as Record<string, unknown>, user.id);
        break;
      }
      default: return yield* new ValidationError({ issues: [{ path: "action", message: `action inconnue : ${action}` }] });
    }
    return actionResponse(request, form, `${pagesBase(String(form.get("locale") ?? "fr"), slug)}/exports`, { result }, { saved: action });
  }),
);
