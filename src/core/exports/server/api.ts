/**
 * API publique v1 des exports (E15) — `GET/POST /api/v1/exports`.
 *
 * - Désactivée par défaut : réglage d'organisation `api.enabled` (page « Exports »).
 * - Jeton d'API à portée `exports:read` (catalogue, statut, téléchargement) ou `exports:run` (création).
 * - Organisation = celle du site du jeton (jamais fournie par le client) ; un site sans organisation
 *   est refusé. Le job s'exécute pour le compte du **créateur du jeton**, dont les permissions
 *   actuelles (`<ns>:export`, `exports:pii`) sont re-contrôlées à chaque appel : un compte banni,
 *   supprimé ou rétrogradé perd l'accès immédiatement.
 * - Toujours asynchrone (mode `api`) : mêmes plafonds, dédoublonnage et audit que l'interface.
 */
import { and, desc, eq } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { user as userTable } from "@database/schemas/auth.schema";
import { ForbiddenError, NotFoundError } from "@/lib/effect/errors";
import { dbTry } from "@/lib/effect/run";
import { listExports } from "../registry";
import { exportJobs } from "../schema";
import { EXPORT_FORMATS, labelOf, type ExportLocale } from "../types";
import { userCan, type AccessUser } from "./access";
import { settingsService } from "./shared";

export interface ApiExportActor {
  readonly organizationId: string;
  readonly user: AccessUser & { readonly email: string | null };
}

/** Résout l'acteur d'un appel API : organisation du site + créateur du jeton (actif), API activée. */
export const resolveApiActor = (siteOrganizationId: string | null | undefined, tokenCreatedBy: string | null | undefined) =>
  Effect.gen(function* () {
    if (!siteOrganizationId) return yield* new ForbiddenError({ reason: "exports API requires an organization site" });
    const settings = yield* settingsService.get(siteOrganizationId);
    if (!settings.api.enabled) return yield* new ForbiddenError({ reason: "exports API disabled" });
    if (!tokenCreatedBy) return yield* new ForbiddenError({ reason: "token without owner" });
    const [owner] = yield* dbTry("exports.api.owner", () => getDrizzle().select({ id: userTable.id, role: userTable.role, banned: userTable.banned, email: userTable.email }).from(userTable).where(eq(userTable.id, tokenCreatedBy)).limit(1));
    if (!owner || owner.banned) return yield* new ForbiddenError({ reason: "token owner inactive" });
    return { organizationId: siteOrganizationId, user: owner } satisfies ApiExportActor;
  });

/** Catalogue : exports que le créateur du jeton peut lancer dans l'organisation. */
export const apiCatalog = (actor: ApiExportActor, locale: ExportLocale) =>
  Effect.gen(function* () {
    const out: { id: string; module: string; label: string; formats: readonly string[]; columns: { key: string; label: string; type: string; pii: boolean }[] }[] = [];
    for (const definition of listExports()) {
      if (!(yield* userCan(actor.user, actor.organizationId, { [definition.permission.namespace]: [definition.permission.action] }))) continue;
      out.push({
        id: definition.id, module: definition.module, label: labelOf(definition.label, locale), formats: [...EXPORT_FORMATS, "zip"],
        columns: definition.columns.map((c) => ({ key: c.key, label: labelOf(c.label, locale), type: c.type, pii: !!c.pii && c.pii !== "none" })),
      });
    }
    return out;
  });

const publicJob = (job: typeof exportJobs.$inferSelect) => ({
  id: job.id, status: job.status, exportIds: job.exportIds, format: job.format, rows: job.rows, progressRows: job.progressRows, bytes: job.bytes, sha256: job.sha256,
  pii: job.pii, createdAt: job.createdAt, finishedAt: job.finishedAt, expiresAt: job.expiresAt, error: job.status === "failed" ? "failed" : null,
});

/** Jobs API du créateur du jeton (les 50 derniers) ou un job précis. */
export const apiJobs = (actor: ApiExportActor, jobId: string | null) =>
  Effect.gen(function* () {
    const scope = and(eq(exportJobs.organizationId, actor.organizationId), eq(exportJobs.userId, actor.user.id), eq(exportJobs.mode, "api"));
    if (jobId) {
      const [job] = yield* dbTry("exports.api.job", () => getDrizzle().select().from(exportJobs).where(and(scope, eq(exportJobs.id, jobId))).limit(1));
      if (!job) return yield* new NotFoundError({ entity: "export_job", id: jobId });
      return { job: publicJob(job) };
    }
    const rows = yield* dbTry("exports.api.jobs", () => getDrizzle().select().from(exportJobs).where(scope).orderBy(desc(exportJobs.createdAt)).limit(50));
    return { jobs: rows.map(publicJob) };
  });
