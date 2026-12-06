/**
 * Actions de l'écran d'exploitation (H17) — formulaire → correctif de réglages, files, sauvegarde,
 * révocation globale des sessions. Permission `ops:update` dans la portée (plateforme ou organisation) ;
 * chaque action est auditée. Aucun identifiant d'organisation ne vient du client (slug vérifié).
 */
import { and, ne } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { session } from "@database/schemas/auth.schema";
import { logAuditEventEffect } from "@/lib/audit";
import { dbTry } from "@/lib/effect/run";
import { ForbiddenError, ValidationError } from "@/lib/effect/errors";
import { abandonDeadEvent, retryDeadEvent } from "@/core/events/outbox";
import { listOpsFlags } from "../flags";
import { saveOpsSettings } from "./settings";
import { abandonFailedEmail, retryFailedEmail } from "./queues";
import { runBackup } from "./backup";

/** Sections modifiables par portée (les autres sont réservées à la plateforme). */
export const OPS_SECTIONS = {
  platform: ["maintenance", "security", "flags", "media", "deliverability", "retention", "rateLimits", "escalation", "backup", "dataExport", "cache", "health"],
  organization: ["maintenance", "security", "flags", "media", "deliverability", "retention", "rateLimits", "escalation"],
} as const;
export type OpsScope = keyof typeof OPS_SECTIONS;

const last = (form: FormData, name: string): string | undefined => {
  const all = form.getAll(name);
  const v = all[all.length - 1];
  return typeof v === "string" ? v : undefined;
};

/**
 * Formulaire → correctif imbriqué pour UNE section (`section.champ`, `section.sous.champ`) ; valeurs
 * brutes, validées ensuite par `sanitizeOpsConfig`. Drapeaux : `inherit` → null (retiré).
 */
export function formToOpsPatch(form: FormData, scope: OpsScope): Record<string, unknown> {
  const section = String(form.get("section") ?? "");
  if (!(OPS_SECTIONS[scope] as readonly string[]).includes(section)) throw new ValidationError({ issues: [{ path: "section", message: `section non modifiable : ${section}` }] });
  if (section === "rateLimits") {
    const raw = String(form.get("rateLimits") ?? "").trim();
    if (!raw) return { rateLimits: {} };
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("objet attendu");
      return { rateLimits: parsed };
    } catch {
      throw new ValidationError({ issues: [{ path: "rateLimits", message: "JSON invalide" }] });
    }
  }
  if (section === "flags") {
    const flags: Record<string, boolean | null> = {};
    for (const def of listOpsFlags(scope)) {
      const v = last(form, `flags.${def.key}`);
      if (v === undefined) continue;
      flags[def.key] = v === "on" ? true : v === "off" ? false : null;
    }
    return { flags };
  }
  const out: Record<string, unknown> = {};
  const prefix = `${section}.`;
  for (const name of new Set([...form.keys()])) {
    if (!name.startsWith(prefix)) continue;
    const path = name.slice(prefix.length).split(".");
    if (path.length > 2 || path.some((p) => !/^[A-Za-z][A-Za-z0-9]{0,40}$/.test(p))) continue;
    let target = out;
    for (const key of path.slice(0, -1)) target = (target[key] ??= {}) as Record<string, unknown>;
    target[path[path.length - 1]!] = last(form, name) ?? "";
  }
  return { [section]: out };
}

export interface OpsActor { readonly id: string; readonly sessionId: string | null }

export const runOpsAction = (input: { readonly action: string; readonly form: FormData; readonly organizationId: string | null; readonly actor: OpsActor }) =>
  Effect.gen(function* () {
    const { action, form, organizationId, actor } = input;
    const scope: OpsScope = organizationId === null ? "platform" : "organization";
    const id = String(form.get("id") ?? "");
    const platformOnly = () => (organizationId === null ? Effect.void : Effect.fail(new ForbiddenError({ reason: "platform only" })));
    const audit = (name: `${string}.${string}`, metadata: Record<string, unknown> = {}) =>
      logAuditEventEffect({ userId: actor.id, action: `ops.${name}`, module: "ops", organizationId, resource: "ops", resourceId: id || name, metadata });
    switch (action) {
      case "settings.save": {
        const patch = yield* Effect.try({ try: () => formToOpsPatch(form, scope), catch: (e) => (e instanceof ValidationError ? e : new ValidationError({ issues: [{ path: "form", message: "formulaire invalide" }] })) });
        yield* saveOpsSettings({ organizationId, actorId: actor.id, patch });
        return { saved: "settings" };
      }
      case "email.retry":
      case "email.abandon": {
        const ok = yield* (action === "email.retry" ? retryFailedEmail(organizationId, id) : abandonFailedEmail(organizationId, id));
        if (ok) yield* audit(action === "email.retry" ? "email.retry" : "email.abandon");
        return { done: ok ? action : "none" };
      }
      case "event.retry":
      case "event.abandon": {
        yield* platformOnly();
        const ok = yield* (action === "event.retry" ? retryDeadEvent(id) : abandonDeadEvent(id));
        if (ok) yield* audit(action === "event.retry" ? "event.retry" : "event.abandon");
        return { done: ok ? action : "none" };
      }
      case "backup.run": {
        yield* platformOnly();
        const result = yield* runBackup({ force: true, actorId: actor.id });
        return { done: "backup.run", file: "file" in result ? result.file : null };
      }
      case "sessions.revokeAll": {
        yield* platformOnly();
        if (form.get("confirm") !== "yes") return yield* new ValidationError({ issues: [{ path: "confirm", message: "confirmation requise" }] });
        const removed = yield* dbTry("ops.sessions.revokeAll", () => getDrizzle().delete(session).where(actor.sessionId ? and(ne(session.id, actor.sessionId)) : undefined).returning({ id: session.id }));
        yield* audit("sessions.revoke-all", { count: removed.length });
        return { done: "sessions.revokeAll", count: removed.length };
      }
      default:
        return yield* new ValidationError({ issues: [{ path: "action", message: `action inconnue : ${action}` }] });
    }
  });
