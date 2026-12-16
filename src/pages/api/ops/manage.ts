/**
 * POST /api/ops/manage — actions de l'écran d'exploitation (plateforme ou organisation `organization=<slug>`).
 * `action` : `settings.save` (+ `section`) | `email.retry` | `email.abandon` | `event.retry` |
 * `event.abandon` | `backup.run` | `sessions.revokeAll` | `deliverability.verify`. Permission `ops:update`
 * (`ops:read` pour la vérification), audit systématique. Sans JavaScript : 303 vers la page.
 */
import { Effect } from "effect";
import { apiRoute } from "@/lib/effect/http";
import { UnauthorizedError } from "@/lib/effect/errors";
import { requirePermission } from "@/core/exports/server/access";
import { actionResponse, readForm, resolveTenant } from "@/core/exports/server/http";
import { runOpsAction } from "@/core/ops/server/manage";
import { getOpsSettings } from "@/core/ops/server/settings";
import { checkListUnsubscribeCoverage } from "@/core/ops/deliverability";
import { senderDomain } from "@/core/ops/server/deliverability";

export const prerender = false;

const pagePath = (locale: string, slug: string | null) => (slug ? `/${locale}/organizations/${slug}/operations` : `/${locale}/admin/operations`);

export const POST = apiRoute(({ request, locals }) =>
  Effect.gen(function* () {
    const user = locals.user;
    if (!user) return yield* new UnauthorizedError({ reason: "session required" });
    const form = yield* readForm(request);
    const slug = (form.get("organization") as string | null) || null;
    const organizationId = yield* resolveTenant(slug);
    const locale = /^[a-z]{2}$/.test(String(form.get("locale") ?? "")) ? String(form.get("locale")) : "fr";
    const action = String(form.get("action") ?? "");
    if (action === "deliverability.verify") {
      yield* requirePermission(user, organizationId, { ops: ["read"] });
      const settings = yield* getOpsSettings(organizationId);
      const check = checkListUnsubscribeCoverage(String(form.get("rawHeaders") ?? "").slice(0, 64_000), senderDomain(settings.deliverability));
      return actionResponse(request, form, pagePath(locale, slug), { check }, { unsub: check.level, unsubCode: check.code });
    }
    yield* requirePermission(user, organizationId, { ops: ["update"] });
    const result = yield* runOpsAction({ action, form, organizationId, actor: { id: user.id, sessionId: locals.session?.id ?? null } });
    const query: Record<string, string> = {};
    for (const [k, v] of Object.entries(result)) if (typeof v === "string" || typeof v === "number") query[k] = String(v);
    return actionResponse(request, form, pagePath(locale, slug), { result }, query);
  }),
);
