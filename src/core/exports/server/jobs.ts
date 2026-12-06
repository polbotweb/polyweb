/**
 * Jobs d'export (E7/E8/E9/E11) — Effect :
 * - `prepareExport` : contrôles (permission `<ns>:export` par entité, `exports:pii`, entité active,
 *   débit), modèle, filtres revalidés, compte borné → synchrone (≤ seuil, flux HTTP direct) ou
 *   asynchrone automatique (l'utilisateur ne choisit pas). Doublon < 60 s → même job.
 * - `processExportJobs` (cron chaque minute) : bail + `FOR UPDATE SKIP LOCKED`, jobs simultanés
 *   plafonnés par organisation, permissions re-contrôlées à l'exécution, écriture en flux dans un
 *   fichier temporaire puis `PrivateStorage`, progression, annulation, 3 essais avec backoff,
 *   notification + e-mail avec lien, événement `export.completed` (outbox), audit.
 * - `downloadExport` : jeton signé ET session du même utilisateur ET re-contrôle de permission,
 *   expiration, nombre de téléchargements, audit.
 * - `purgeExports` : fichiers expirés supprimés (métadonnées gardées), métadonnées au-delà de la
 *   rétention supprimées.
 */
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { Data, Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { member, user as userTable } from "@database/schemas/auth.schema";
import { recordEvent } from "@/core/events/outbox";
import { enqueueEmail } from "@/core/notifications/email-outbox";
import { notify } from "@/core/notifications/service";
import { appConfigFrom } from "@/lib/effect/config";
import { ForbiddenError, NotFoundError, RateLimitedError, UnauthorizedError, ValidationError } from "@/lib/effect/errors";
import { dbTry } from "@/lib/effect/run";
import { dbTransaction } from "@/lib/effect/transaction";
import { checkRateLimitEffect } from "@/lib/rate-limit";
import { privateStorage } from "@/lib/storage/private";
import { exportJobs, exportSchedules, exportTemplates } from "../schema";
import { MIME, fileNameOf, planExport, streamExport, streamPack, type ExportPlan } from "../engine";
import { validateFilters, type ValidFilters } from "../filters";
import { builtinTemplates, getExport, type ExportContext, type ExportDefinition } from "../registry";
import { resolveFormatOptions, type ExportSettings } from "../settings";
import { signDownloadToken, verifyDownloadToken } from "../token";
import { EXPORT_FORMATS, EXPORT_LOCALES, labelOf, type ExportFormat, type ExportLocale } from "../types";
import { EXPORTS_NOTIFICATION_TYPES, EXPORT_READY_TEMPLATE } from "../notifications";
import { userCan, type AccessUser } from "./access";
import { exportsAudit, settingsService, storageKeyOf, tenant } from "./shared";

export class ExportDisabledError extends Data.TaggedError("ExportDisabledError")<{ readonly exportId: string }> {}

export type RequestedFormat = ExportFormat | "zip";
export interface ExportUser extends AccessUser {
  readonly email?: string | null;
}

export interface ExportRequest {
  readonly organizationId: string | null;
  readonly user: ExportUser;
  readonly locale: string;
  readonly exportIds: readonly string[];
  readonly format: RequestedFormat;
  readonly filters: URLSearchParams | Readonly<Record<string, unknown>>;
  readonly templateId?: string | null;
  readonly columns?: readonly string[];
  readonly headers?: Readonly<Record<string, string>>;
  readonly options?: Readonly<Record<string, unknown>>;
  readonly mode?: "interactive" | "api" | "scheduled";
  readonly scheduleId?: string | null;
  /** Format des entités d'un pack ZIP (défaut CSV). */
  readonly packFormat?: ExportFormat;
}

/** Paramètres figés dans le job (rejoués tels quels par le worker). */
export interface FrozenParams {
  readonly locale: ExportLocale;
  readonly packFormat?: ExportFormat;
  readonly entities: readonly { readonly exportId: string; readonly columns: readonly string[]; readonly headers: Readonly<Record<string, string>>; readonly filters: ValidFilters }[];
  readonly options: Readonly<Record<string, unknown>>;
  readonly piiAllowed: boolean;
}

const asLocale = (locale: string): ExportLocale => ((EXPORT_LOCALES as readonly string[]).includes(locale) ? (locale as ExportLocale) : "fr");
const MAX_ATTEMPTS = 3;
const LEASE_MS = 10 * 60_000;
const backoffMs = (attempt: number) => [60_000, 5 * 60_000, 25 * 60_000][Math.min(attempt - 1, 2)]!;

const signingSecret = () => appConfigFrom(process.env).signingSecret;

/** Modèle visible par l'utilisateur : livré (`builtin:<id>`) ou enregistré (personnel / partagé). */
export const resolveTemplate = (definition: ExportDefinition, templateId: string | null | undefined, organizationId: string | null, userId: string) =>
  Effect.gen(function* () {
    if (!templateId) return null;
    if (templateId.startsWith("builtin:")) {
      const t = builtinTemplates(definition).find((b) => b.id === templateId.slice(8));
      return t ? { columns: t.columns, headers: {} as Record<string, string>, options: t.options ?? {}, filters: {} as Record<string, unknown>, format: t.format ?? null } : null;
    }
    const [row] = yield* dbTry("exports.template.get", () =>
      getDrizzle().select().from(exportTemplates)
        .where(and(eq(exportTemplates.id, templateId), eq(exportTemplates.exportId, definition.id), tenant(exportTemplates.organizationId, organizationId), or(eq(exportTemplates.shared, true), eq(exportTemplates.ownerId, userId))))
        .limit(1));
    return row ? { columns: row.columns, headers: row.headers, options: row.options, filters: row.filters, format: row.format as ExportFormat } : null;
  });

const permissionOf = (definition: ExportDefinition) => ({ [definition.permission.namespace]: [definition.permission.action] });

/** Re-contrôle (création ET exécution ET téléchargement) des permissions d'entité. */
export const assertCanExport = (user: AccessUser, organizationId: string | null, definitions: readonly ExportDefinition[]) =>
  Effect.gen(function* () {
    for (const definition of definitions) {
      if (!(yield* userCan(user, organizationId, permissionOf(definition)))) return yield* new ForbiddenError({ reason: `export ${definition.id}` });
    }
  });

const definitionsOf = (exportIds: readonly string[], settings: ExportSettings) =>
  Effect.gen(function* () {
    if (!exportIds.length || exportIds.length > 50) return yield* new ValidationError({ issues: [{ path: "exportIds", message: "1 à 50 entités" }] });
    const out: ExportDefinition[] = [];
    for (const id of new Set(exportIds)) {
      const definition = getExport(id);
      if (!definition) return yield* new NotFoundError({ entity: "export", id });
      if (settings.disabledExports.includes(id)) return yield* new ForbiddenError({ reason: `export ${id} désactivé` });
      out.push(definition);
    }
    return out;
  });

const contextOf = (organizationId: string | null, userId: string, locale: string, timeZone?: string): ExportContext => ({ organizationId, userId, locale, ...(timeZone ? { timeZone } : {}) });

/** Plans reconstruits depuis des paramètres figés (création ou worker). */
export const plansFromParams = (params: FrozenParams, format: RequestedFormat, settings: ExportSettings, fileBase?: string): ExportPlan[] => {
  const options = resolveFormatOptions({ ...settings.formats[params.locale], ...params.options }, params.locale, settings.timeZone);
  return params.entities.flatMap((entity) => {
    const definition = getExport(entity.exportId);
    if (!definition) return [];
    return [planExport(definition, {
      columns: entity.columns, headers: entity.headers, format: format === "zip" ? (params.packFormat ?? "csv") : format, options, filters: entity.filters,
      piiAllowed: params.piiAllowed, piiPolicy: settings.piiPolicy, pseudonymKey: "", maxRows: settings.maxRows, maxBytes: settings.maxBytes, pageSize: settings.pageSize,
      ...(fileBase && params.entities.length === 1 ? { fileBase } : {}),
    })];
  });
};

export const pseudonymKeyOf = (organizationId: string | null) => `${organizationId ?? "platform"}:${signingSecret()}`;

const dedupeKeyOf = (organizationId: string | null, userId: string, format: string, params: FrozenParams) =>
  createHash("sha256").update(JSON.stringify([organizationId, userId, format, params])).digest("hex");

/**
 * Prépare un export : renvoie soit un plan synchrone (à diffuser immédiatement par la route, avec
 * son job déjà créé pour l'historique), soit un job asynchrone en file.
 */
export const prepareExport = (request: ExportRequest) =>
  Effect.gen(function* () {
    const { organizationId, user } = request;
    const locale = asLocale(request.locale);
    const settings = yield* settingsService.get(organizationId);
    const definitions = yield* definitionsOf(request.exportIds, settings);
    yield* assertCanExport(user, organizationId, definitions);
    if (request.mode === "api" && !settings.api.enabled) return yield* new ForbiddenError({ reason: "exports API disabled" });
    if (!([...EXPORT_FORMATS, "zip"] as readonly string[]).includes(request.format)) return yield* new ValidationError({ issues: [{ path: "format", message: "format inconnu" }] });

    // Débit : par utilisateur (rafale) et par organisation (créations / heure).
    const rl = yield* checkRateLimitEffect(`exports:${user.id}`, { window: 60, max: 20 });
    if (!rl.allowed) return yield* new RateLimitedError({ retryAfterSeconds: Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000)) });
    const [hourly] = yield* dbTry("exports.jobs.hourly", () => getDrizzle().select({ n: count() }).from(exportJobs)
      .where(and(tenant(exportJobs.organizationId, organizationId), gte(exportJobs.createdAt, new Date(Date.now() - 3_600_000)))));
    if ((hourly?.n ?? 0) >= settings.maxJobsPerHour) return yield* new RateLimitedError({ retryAfterSeconds: 600 });

    const piiAllowed = yield* userCan(user, organizationId, { exports: ["pii"] });
    const entities: FrozenParams["entities"][number][] = [];
    let options: Record<string, unknown> = {};
    for (const definition of definitions) {
      const template = yield* resolveTemplate(definition, request.templateId ?? null, organizationId, user.id);
      const rawFilters = template && Object.keys(template.filters).length && !(request.filters instanceof URLSearchParams && [...request.filters.keys()].length) ? template.filters : request.filters;
      const filters = validateFilters(definition.list, rawFilters as URLSearchParams | Record<string, unknown>, { dateFilter: definition.dateFilter !== false });
      entities.push({ exportId: definition.id, columns: request.columns?.length ? request.columns : template?.columns ?? [], headers: { ...(template?.headers ?? {}), ...(request.headers ?? {}) }, filters });
      options = { ...options, ...(template?.options ?? {}) };
    }
    options = { ...options, ...(request.options ?? {}) };
    const params: FrozenParams = { locale, entities, options, piiAllowed, ...(request.format === "zip" ? { packFormat: request.packFormat ?? "csv" } : {}) };
    const dedupeKey = dedupeKeyOf(organizationId, user.id, request.format, params);
    const mode = request.mode === "scheduled" ? "scheduled" : request.mode === "api" ? "api" : null;

    // Doublon (mêmes paramètres < 60 s) → même job (hors synchrone, qui est rejoué à la demande).
    const [dup] = yield* dbTry("exports.jobs.dedupe", () => getDrizzle().select().from(exportJobs)
      .where(and(eq(exportJobs.dedupeKey, dedupeKey), gte(exportJobs.createdAt, new Date(Date.now() - 60_000)), inArray(exportJobs.status, ["queued", "running", "completed"]), sql`${exportJobs.mode} <> 'sync'`)).limit(1));
    if (dup) return { kind: "async" as const, job: dup, deduplicated: true };

    const ctx = contextOf(organizationId, user.id, locale, settings.timeZone);
    const plans = plansFromParams(params, request.format, settings);
    let estimate = 0;
    for (const plan of plans) estimate += yield* plan.definition.count(ctx, plan.filters, settings.syncMaxRows + 1).pipe(Effect.orElseSucceed(() => settings.syncMaxRows + 1));
    const syncMax = Math.min(settings.syncMaxRows, ...definitions.map((d) => d.syncMaxRows ?? Number.MAX_SAFE_INTEGER));
    const sync = !mode && request.format !== "zip" && plans.length === 1 && estimate <= syncMax;
    const pii = plans.some((p) => p.pii);
    const fileName = request.format === "zip" ? `export-${new Date().toISOString().slice(0, 10)}.zip` : fileNameOf(plans[0]!);
    const [job] = yield* dbTry("exports.jobs.insert", () => getDrizzle().insert(exportJobs).values({
      organizationId, userId: user.id, exportIds: definitions.map((d) => d.id), format: request.format, mode: sync ? "sync" : (mode ?? "async"),
      status: sync ? "running" : "queued", params: params as unknown as Record<string, unknown>, templateId: request.templateId && !request.templateId.startsWith("builtin:") ? request.templateId : null,
      scheduleId: request.scheduleId ?? null, dedupeKey, estimate, pii, fileName, startedAt: sync ? new Date() : null, maxDownloads: settings.maxDownloads,
    }).returning());
    yield* exportsAudit({
      actorId: user.id, action: "exports.job.request", organizationId, resource: "export_job", resourceId: job!.id,
      metadata: { exportIds: job!.exportIds, format: request.format, mode: job!.mode, estimate, pii, filters: entities.map((e) => ({ exportId: e.exportId, keys: Object.keys(e.filters) })), columns: plans.map((p) => p.columns.map((c) => c.key)), omitted: plans.flatMap((p) => p.omitted) },
    });
    if (sync) return { kind: "sync" as const, job: job!, plan: plans[0]!, settings };
    return { kind: "async" as const, job: job!, deduplicated: false };
  });

/** Clôture d'un export synchrone (après diffusion complète ou échec). */
export const finishSyncJob = (jobId: string, organizationId: string | null, userId: string, outcome: { readonly ok: true; readonly rows: number; readonly bytes: number; readonly sha256: string } | { readonly ok: false; readonly error: string }) =>
  Effect.gen(function* () {
    yield* dbTry("exports.jobs.finishSync", () => getDrizzle().update(exportJobs).set(outcome.ok
      ? { status: "completed", rows: outcome.rows, bytes: outcome.bytes, sha256: outcome.sha256, finishedAt: new Date(), downloadCount: 1, expiresAt: new Date() }
      : { status: "failed", error: outcome.error.slice(0, 500), finishedAt: new Date() }).where(eq(exportJobs.id, jobId)));
    yield* exportsAudit({ actorId: userId, action: outcome.ok ? "exports.job.complete" : "exports.job.fail", organizationId, resource: "export_job", resourceId: jobId, outcome: outcome.ok ? "success" : "failure", metadata: outcome.ok ? { rows: outcome.rows, bytes: outcome.bytes, sha256: outcome.sha256, delivery: "stream" } : { error: outcome.error.slice(0, 200) } });
  }).pipe(Effect.orElseSucceed(() => undefined));

/** Lien de téléchargement signé (jeton lié job + utilisateur + expiration). */
export const downloadPath = (jobId: string, userId: string, expiresAt: Date) =>
  `/api/exports/${jobId}/download?token=${encodeURIComponent(signDownloadToken(signingSecret(), { j: jobId, u: userId, x: Math.floor(expiresAt.getTime() / 1000) }))}`;

type JobRow = typeof exportJobs.$inferSelect;

/** Destinataires d'un export planifié : membres choisis + rôles (adresses externes si autorisées). */
const scheduleRecipients = (organizationId: string | null, recipients: { userIds?: string[]; roles?: string[] }) =>
  Effect.gen(function* () {
    const ids = new Set(recipients.userIds ?? []);
    if (recipients.roles?.length) {
      const rows = organizationId === null
        ? yield* dbTry("exports.recipients.admins", () => getDrizzle().select({ id: userTable.id }).from(userTable).where(eq(userTable.role, "admin")))
        : yield* dbTry("exports.recipients.roles", () => getDrizzle().select({ id: member.userId }).from(member).where(and(eq(member.organizationId, organizationId), inArray(member.role, recipients.roles!))));
      for (const r of rows) ids.add(r.id);
    }
    if (!ids.size) return [] as { id: string; email: string | null; banned: boolean | null; role: string | null }[];
    // Seuls les membres de l'organisation (ou administrateurs plateforme) reçoivent un lien.
    const users = yield* dbTry("exports.recipients.users", () => getDrizzle().select({ id: userTable.id, email: userTable.email, banned: userTable.banned, role: userTable.role }).from(userTable).where(inArray(userTable.id, [...ids])));
    return users;
  });

const notifyReady = (job: JobRow, settings: ExportSettings, name: string, locale: string, bytes: Uint8Array | null) =>
  Effect.gen(function* () {
    const expiresAt = job.expiresAt ?? new Date(Date.now() + settings.expiryHours * 3_600_000);
    const expiresLabel = expiresAt.toISOString().slice(0, 16).replace("T", " ") + " UTC";
    let recipients: { id: string; email: string | null; banned?: boolean | null; role?: string | null }[] = [];
    let externals: string[] = [];
    if (job.scheduleId) {
      const [schedule] = yield* dbTry("exports.schedule.get", () => getDrizzle().select().from(exportSchedules).where(eq(exportSchedules.id, job.scheduleId!)).limit(1));
      if (schedule) {
        recipients = yield* scheduleRecipients(job.organizationId, schedule.recipients);
        externals = settings.externalRecipients ? (schedule.recipients.emails ?? []).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)).slice(0, 20) : [];
      }
    }
    if (!recipients.length && job.userId) {
      const [owner] = yield* dbTry("exports.owner", () => getDrizzle().select({ id: userTable.id, email: userTable.email }).from(userTable).where(eq(userTable.id, job.userId!)).limit(1));
      if (owner) recipients = [owner];
    }
    const attach = settings.attachments.enabled && bytes !== null && bytes.length <= settings.attachments.maxMb * 1024 * 1024;
    for (const recipient of recipients) {
      // Re-contrôle : un destinataire sans la permission d'export ne reçoit rien.
      const definitions = job.exportIds.map((id) => getExport(id)).filter((d): d is ExportDefinition => !!d);
      const allowed = yield* assertCanExport({ id: recipient.id, role: recipient.role ?? null, banned: recipient.banned ?? null }, job.organizationId, definitions).pipe(Effect.as(true), Effect.orElseSucceed(() => false));
      if (!allowed) continue;
      const url = downloadPath(job.id, recipient.id, expiresAt);
      yield* notify({ userId: recipient.id, organizationId: job.organizationId, module: "exports", type: EXPORTS_NOTIFICATION_TYPES.ready, category: "exports", actorId: null, resourceType: "export_job", resourceId: job.id, data: { name, rows: job.rows ?? 0, url }, dedupeKey: `exports:ready:${job.id}:${recipient.id}` });
      if (recipient.email) yield* enqueueEmail({ dedupeKey: `exports:ready:${job.id}:${recipient.id}`, userId: recipient.id, organizationId: job.organizationId, toEmail: recipient.email, locale, template: EXPORT_READY_TEMPLATE, category: "exports", data: { name, rows: job.rows ?? 0, url, expiresAt: expiresLabel }, ...(attach && job.storageKey ? { attachments: [{ filename: job.fileName ?? "export", contentType: MIME[job.format as ExportFormat] ?? "application/octet-stream", storageKey: job.storageKey }] } : {}) });
    }
    // Destinataires externes : pas de compte → pièce jointe obligatoire (sinon rien n'est envoyé).
    if (attach && job.storageKey) for (const email of externals) yield* enqueueEmail({ dedupeKey: `exports:ready:${job.id}:${email}`, organizationId: job.organizationId, toEmail: email, locale, template: EXPORT_READY_TEMPLATE, category: "exports", data: { name, rows: job.rows ?? 0, url: "/", expiresAt: expiresLabel }, attachments: [{ filename: job.fileName ?? "export", contentType: MIME[job.format as ExportFormat] ?? "application/octet-stream", storageKey: job.storageKey }] });
  });

const isCancelled = (jobId: string) =>
  dbTry("exports.jobs.status", () => getDrizzle().select({ status: exportJobs.status }).from(exportJobs).where(eq(exportJobs.id, jobId)).limit(1)).pipe(Effect.map(([r]) => r?.status === "cancelled"));

class Cancelled extends Error {}

/** Exécute un job réclamé (statut `running`, bail posé). */
export const runExportJob = (job: JobRow) =>
  Effect.gen(function* () {
    const settings = yield* settingsService.get(job.organizationId);
    const params = job.params as unknown as FrozenParams;
    const owner = job.userId ? (yield* dbTry("exports.job.user", () => getDrizzle().select({ id: userTable.id, role: userTable.role, banned: userTable.banned }).from(userTable).where(eq(userTable.id, job.userId!)).limit(1)))[0] : undefined;
    if (!owner) return yield* new UnauthorizedError({ reason: "job owner missing" });
    const definitions = job.exportIds.map((id) => getExport(id)).filter((d): d is ExportDefinition => !!d);
    yield* assertCanExport(owner, job.organizationId, definitions);
    const piiAllowed = params.piiAllowed && (yield* userCan(owner, job.organizationId, { exports: ["pii"] }));
    const plans = plansFromParams({ ...params, piiAllowed }, job.format as RequestedFormat, settings);
    const ctx = contextOf(job.organizationId, owner.id, params.locale, settings.timeZone);
    const pseudonymKey = pseudonymKeyOf(job.organizationId);
    const onPage = async (rows: number) => {
      if (await Effect.runPromise(isCancelled(job.id).pipe(Effect.orElseSucceed(() => false)))) throw new Cancelled();
      await Effect.runPromise(dbTry("exports.jobs.progress", () => getDrizzle().update(exportJobs).set({ progressRows: rows, leaseUntil: new Date(Date.now() + LEASE_MS) }).where(eq(exportJobs.id, job.id))).pipe(Effect.orElseSucceed(() => undefined)));
    };
    const run = job.format === "zip" ? streamPack(plans, ctx, pseudonymKey, settings.maxBytes, onPage) : streamExport(plans[0]!, ctx, pseudonymKey, onPage);
    const dir = yield* Effect.promise(() => mkdtemp(join(tmpdir(), "polyweb-export-")));
    const file = join(dir, "out");
    const written = yield* Effect.tryPromise({ try: () => pipeline(Readable.from(run.body), createWriteStream(file)), catch: (cause) => cause }).pipe(
      Effect.flatMap(() => Effect.tryPromise({ try: async () => ({ bytes: await readFile(file), size: (await stat(file)).size }), catch: (cause) => cause })),
      Effect.ensuring(Effect.promise(() => rm(dir, { recursive: true, force: true }))),
    );
    const storageKey = storageKeyOf("exports", job.organizationId, job.id, job.fileName ?? "export");
    const mime = MIME[job.format as ExportFormat | "zip"];
    yield* privateStorage().put(storageKey, written.bytes, { contentType: mime, cacheControl: "private, no-store" });
    const expiresAt = new Date(Date.now() + settings.expiryHours * 3_600_000);
    const pii = plans.some((p) => p.pii);
    const done = yield* dbTransaction("exports.jobs.complete", (tx) =>
      Effect.gen(function* () {
        const [row] = yield* dbTry("exports.jobs.complete.update", () => tx.update(exportJobs).set({ status: "completed", rows: run.stats.rows, progressRows: run.stats.rows, bytes: written.size, sha256: run.stats.sha256, storageKey, pii, finishedAt: new Date(), leaseUntil: null, expiresAt, error: null })
          .where(and(eq(exportJobs.id, job.id), eq(exportJobs.status, "running"))).returning());
        if (row) yield* recordEvent(tx, "export.completed", { jobId: job.id, exportIds: job.exportIds, format: job.format, rows: run.stats.rows, bytes: written.size, sha256: run.stats.sha256, mode: job.mode }, { organizationId: job.organizationId });
        return row;
      }));
    if (!done) {
      yield* privateStorage().remove(storageKey).pipe(Effect.orElseSucceed(() => undefined));
      return "cancelled" as const;
    }
    yield* exportsAudit({ actorId: owner.id, action: "exports.job.complete", organizationId: job.organizationId, resource: "export_job", resourceId: job.id, metadata: { exportIds: job.exportIds, format: job.format, rows: run.stats.rows, bytes: written.size, sha256: run.stats.sha256, pii, mode: job.mode } });
    const name = definitions.length === 1 ? labelOf(definitions[0]!.label, params.locale) : `${definitions.length} entités`;
    yield* notifyReady(done, settings, name, params.locale, written.bytes).pipe(Effect.catchCause((cause) => Effect.logError("[exports] notification failed", cause)));
    if (job.scheduleId) yield* dbTry("exports.schedule.ok", () => getDrizzle().update(exportSchedules).set({ failureCount: 0, lastJobId: job.id }).where(eq(exportSchedules.id, job.scheduleId!)));
    return "completed" as const;
  }).pipe(Effect.catchDefect((defect) => (defect instanceof Cancelled ? Effect.succeed("cancelled" as const) : Effect.die(defect))));

const errorText = (cause: unknown): string => {
  const e = cause as { _tag?: string; message?: string };
  return (e?._tag ? `${e._tag}: ${e.message ?? ""}` : String((cause as Error)?.message ?? cause)).slice(0, 500);
};

/** Échec d'une exécution : nouvelle tentative avec backoff, ou échec définitif + notification. */
const failJob = (job: JobRow, cause: unknown) =>
  Effect.gen(function* () {
    const error = errorText(cause);
    const permanent = /ForbiddenError|UnauthorizedError|NotFoundError|ExportLimitError|ExportDisabledError|ValidationError|UnrepresentableCharacterError/.test(error);
    const attempts = job.attempts;
    if (!permanent && attempts < (job.maxAttempts || MAX_ATTEMPTS)) {
      yield* dbTry("exports.jobs.retry", () => getDrizzle().update(exportJobs).set({ status: "queued", leaseUntil: null, error, nextAttemptAt: new Date(Date.now() + backoffMs(attempts)) }).where(eq(exportJobs.id, job.id)));
      return "retry" as const;
    }
    yield* dbTry("exports.jobs.fail", () => getDrizzle().update(exportJobs).set({ status: "failed", leaseUntil: null, error, finishedAt: new Date() }).where(eq(exportJobs.id, job.id)));
    yield* exportsAudit({ actorId: job.userId, action: "exports.job.fail", organizationId: job.organizationId, resource: "export_job", resourceId: job.id, outcome: "failure", metadata: { error: error.slice(0, 200), attempts } });
    if (job.userId) yield* notify({ userId: job.userId, organizationId: job.organizationId, module: "exports", type: EXPORTS_NOTIFICATION_TYPES.failed, category: "exports", actorId: null, resourceType: "export_job", resourceId: job.id, data: { reason: error.slice(0, 120) }, dedupeKey: `exports:failed:${job.id}` });
    if (job.scheduleId) {
      const [schedule] = yield* dbTry("exports.schedule.fail", () => getDrizzle().update(exportSchedules).set({ failureCount: sql`${exportSchedules.failureCount} + 1` }).where(eq(exportSchedules.id, job.scheduleId!)).returning());
      const settings = yield* settingsService.get(job.organizationId);
      if (schedule && schedule.failureCount >= settings.scheduleMaxFailures && schedule.active) {
        yield* dbTry("exports.schedule.disable", () => getDrizzle().update(exportSchedules).set({ active: false }).where(eq(exportSchedules.id, schedule.id)));
        yield* exportsAudit({ actorId: null, action: "exports.schedule.disable", organizationId: job.organizationId, resource: "export_schedule", resourceId: schedule.id, metadata: { failures: schedule.failureCount } });
        if (schedule.createdBy) yield* notify({ userId: schedule.createdBy, organizationId: job.organizationId, module: "exports", type: EXPORTS_NOTIFICATION_TYPES.scheduleDisabled, category: "exports", actorId: null, resourceType: "export_schedule", resourceId: schedule.id, data: { name: schedule.name, failures: schedule.failureCount }, dedupeKey: `exports:schedule-disabled:${schedule.id}:${schedule.failureCount}` });
      }
    }
    return "failed" as const;
  });

/** Réclame jusqu'à `limit` jobs dus (file + baux expirés) sans collision entre workers. */
export const claimExportJobs = (limit: number) =>
  dbTry("exports.jobs.claim", () => getDrizzle().execute(sql`
    update export_jobs set status = 'running', lease_until = now() + interval '10 minutes', attempts = attempts + 1, started_at = coalesce(started_at, now())
    where id in (
      select id from export_jobs
      where (status = 'queued' and next_attempt_at <= now()) or (status = 'running' and mode <> 'sync' and lease_until < now())
      order by created_at
      for update skip locked
      limit ${limit}
    ) returning id`)).pipe(Effect.map((result) => (result.rows as { id: string }[]).map((r) => r.id)));

/** Worker (cron chaque minute) : jobs simultanés plafonnés par organisation. */
export const processExportJobs = (limit = 4) =>
  Effect.gen(function* () {
    const ids = yield* claimExportJobs(limit);
    let completed = 0;
    let failed = 0;
    let deferred = 0;
    for (const id of ids) {
      const [job] = yield* dbTry("exports.jobs.load", () => getDrizzle().select().from(exportJobs).where(eq(exportJobs.id, id)).limit(1));
      if (!job) continue;
      const settings = yield* settingsService.get(job.organizationId);
      const [running] = yield* dbTry("exports.jobs.running", () => getDrizzle().select({ n: count() }).from(exportJobs)
        .where(and(tenant(exportJobs.organizationId, job.organizationId), eq(exportJobs.status, "running"), sql`${exportJobs.mode} <> 'sync'`, sql`${exportJobs.id} <> ${job.id}`)));
      if ((running?.n ?? 0) >= settings.maxConcurrentJobs) {
        yield* dbTry("exports.jobs.defer", () => getDrizzle().update(exportJobs).set({ status: "queued", attempts: sql`greatest(${exportJobs.attempts} - 1, 0)`, leaseUntil: null, nextAttemptAt: new Date(Date.now() + 30_000) }).where(eq(exportJobs.id, job.id)));
        deferred++;
        continue;
      }
      const outcome = yield* runExportJob(job).pipe(Effect.catchCause((cause) => failJob(job, cause.reasons.find((r) => r._tag === "Fail")?.["error" as never] ?? cause)));
      if (outcome === "completed") completed++;
      else if (outcome === "failed") failed++;
    }
    return { claimed: ids.length, completed, failed, deferred };
  });

/** Annulation (propriétaire du job, ou `exports:settings`). */
export const cancelExportJob = (jobId: string, organizationId: string | null, actor: AccessUser) =>
  Effect.gen(function* () {
    const [job] = yield* dbTry("exports.jobs.get", () => getDrizzle().select().from(exportJobs).where(and(eq(exportJobs.id, jobId), tenant(exportJobs.organizationId, organizationId))).limit(1));
    if (!job) return yield* new NotFoundError({ entity: "export_job", id: jobId });
    if (job.userId !== actor.id && !(yield* userCan(actor, organizationId, { exports: ["settings"] }))) return yield* new ForbiddenError({ reason: "cancel" });
    const [row] = yield* dbTry("exports.jobs.cancel", () => getDrizzle().update(exportJobs).set({ status: "cancelled", finishedAt: new Date(), leaseUntil: null })
      .where(and(eq(exportJobs.id, jobId), inArray(exportJobs.status, ["queued", "running"]))).returning());
    if (!row) return yield* new ValidationError({ issues: [{ path: "status", message: "job terminé" }] });
    yield* exportsAudit({ actorId: actor.id, action: "exports.job.cancel", organizationId, resource: "export_job", resourceId: jobId });
    return row;
  });

/** Relance d'un job échoué / annulé / expiré : nouveau job aux mêmes paramètres (permissions re-contrôlées). */
export const retryExportJob = (jobId: string, organizationId: string | null, actor: ExportUser) =>
  Effect.gen(function* () {
    const [job] = yield* dbTry("exports.jobs.get", () => getDrizzle().select().from(exportJobs).where(and(eq(exportJobs.id, jobId), tenant(exportJobs.organizationId, organizationId))).limit(1));
    if (!job) return yield* new NotFoundError({ entity: "export_job", id: jobId });
    if (job.userId !== actor.id && !(yield* userCan(actor, organizationId, { exports: ["settings"] }))) return yield* new ForbiddenError({ reason: "retry" });
    const settings = yield* settingsService.get(organizationId);
    yield* assertCanExport(actor, organizationId, yield* definitionsOf(job.exportIds, settings));
    const params = job.params as unknown as FrozenParams;
    const piiAllowed = params.piiAllowed && (yield* userCan(actor, organizationId, { exports: ["pii"] }));
    const [created] = yield* dbTry("exports.jobs.retry.insert", () => getDrizzle().insert(exportJobs).values({
      organizationId, userId: actor.id, exportIds: job.exportIds, format: job.format, mode: job.mode === "sync" ? "async" : job.mode, status: "queued",
      params: { ...params, piiAllowed } as unknown as Record<string, unknown>, templateId: job.templateId, scheduleId: job.scheduleId, estimate: job.estimate, fileName: job.fileName, maxDownloads: settings.maxDownloads,
    }).returning());
    yield* exportsAudit({ actorId: actor.id, action: "exports.job.retry", organizationId, resource: "export_job", resourceId: created!.id, metadata: { from: jobId } });
    return created!;
  });

export interface DownloadResult {
  readonly bytes: Uint8Array;
  readonly fileName: string;
  readonly contentType: string;
}

/** Téléchargement : jeton signé + session du même utilisateur + re-contrôle de permission. */
export const downloadExport = (jobId: string, token: string, sessionUser: AccessUser | null | undefined) =>
  Effect.gen(function* () {
    if (!sessionUser) return yield* new UnauthorizedError({ reason: "session required" });
    yield* verifyDownloadToken(signingSecret(), token, { jobId, userId: sessionUser.id, nowSeconds: Math.floor(Date.now() / 1000) });
    return yield* deliverJob(jobId, sessionUser, null);
  });

/**
 * Téléchargement par l'API v1 (E15) : le jeton d'API (portée `exports:read`) tient lieu de session ;
 * seuls les jobs `api` créés pour le compte du créateur du jeton, dans l'organisation du site, sont
 * servis — mêmes re-contrôles de permission, PII, expiration, plafond et audit qu'en session.
 */
export const downloadApiExport = (jobId: string, organizationId: string, user: AccessUser) => deliverJob(jobId, user, { organizationId });

const deliverJob = (jobId: string, sessionUser: AccessUser, api: { readonly organizationId: string } | null) =>
  Effect.gen(function* () {
    const [job] = yield* dbTry("exports.download.get", () => getDrizzle().select().from(exportJobs).where(eq(exportJobs.id, jobId)).limit(1));
    if (job && api && (job.mode !== "api" || job.organizationId !== api.organizationId || job.userId !== sessionUser.id)) return yield* new NotFoundError({ entity: "export_job", id: jobId });
    if (!job || job.status !== "completed" || !job.storageKey || job.purgedAt) return yield* new NotFoundError({ entity: "export_job", id: jobId });
    if (job.expiresAt && job.expiresAt.getTime() < Date.now()) return yield* new NotFoundError({ entity: "export_job", id: jobId });
    const definitions = job.exportIds.map((id) => getExport(id)).filter((d): d is ExportDefinition => !!d);
    const allowed = yield* assertCanExport(sessionUser, job.organizationId, definitions).pipe(Effect.as(true), Effect.orElseSucceed(() => false));
    if (!allowed) {
      yield* exportsAudit({ actorId: sessionUser.id, action: "exports.job.download", organizationId: job.organizationId, resource: "export_job", resourceId: jobId, outcome: "denied" });
      return yield* new ForbiddenError({ reason: "download" });
    }
    if (job.pii && !(yield* userCan(sessionUser, job.organizationId, { exports: ["pii"] }))) return yield* new ForbiddenError({ reason: "pii" });
    const [counted] = yield* dbTry("exports.download.count", () => getDrizzle().update(exportJobs).set({ downloadCount: sql`${exportJobs.downloadCount} + 1` })
      .where(and(eq(exportJobs.id, jobId), or(isNull(exportJobs.maxDownloads), lt(exportJobs.downloadCount, exportJobs.maxDownloads)))).returning({ n: exportJobs.downloadCount }));
    if (!counted) return yield* new ForbiddenError({ reason: "download limit" });
    const bytes = yield* privateStorage().get(job.storageKey);
    yield* exportsAudit({ actorId: sessionUser.id, action: "exports.job.download", organizationId: job.organizationId, resource: "export_job", resourceId: jobId, metadata: { count: counted.n, sha256: job.sha256, pii: job.pii } });
    return { bytes, fileName: job.fileName ?? "export", contentType: MIME[job.format as ExportFormat | "zip"] ?? "application/octet-stream" } satisfies DownloadResult;
  });

/** Purge : fichiers expirés supprimés (métadonnées gardées), métadonnées au-delà de la rétention. */
export const purgeExports = (now = new Date()) =>
  Effect.gen(function* () {
    const due = yield* dbTry("exports.purge.due", () => getDrizzle().select({ id: exportJobs.id, storageKey: exportJobs.storageKey, organizationId: exportJobs.organizationId }).from(exportJobs)
      .where(and(eq(exportJobs.status, "completed"), lte(exportJobs.expiresAt, now), isNull(exportJobs.purgedAt))).orderBy(asc(exportJobs.expiresAt)).limit(500));
    for (const job of due) {
      if (job.storageKey) yield* privateStorage().remove(job.storageKey).pipe(Effect.orElseSucceed(() => undefined));
      yield* dbTry("exports.purge.mark", () => getDrizzle().update(exportJobs).set({ status: "expired", purgedAt: now }).where(eq(exportJobs.id, job.id)));
    }
    // Rétention des métadonnées : par organisation (réglage), au plus 500 organisations par passage.
    const orgs = yield* dbTry("exports.purge.orgs", () => getDrizzle().selectDistinct({ organizationId: exportJobs.organizationId }).from(exportJobs).where(lte(exportJobs.createdAt, new Date(now.getTime() - 30 * 86_400_000))).limit(500));
    let removed = 0;
    for (const { organizationId } of orgs) {
      const settings = yield* settingsService.get(organizationId);
      const cutoff = new Date(now.getTime() - settings.metadataRetentionDays * 86_400_000);
      const rows = yield* dbTry("exports.purge.metadata", () => getDrizzle().delete(exportJobs).where(and(tenant(exportJobs.organizationId, organizationId), lte(exportJobs.createdAt, cutoff), inArray(exportJobs.status, ["expired", "failed", "cancelled"]))).returning({ id: exportJobs.id }));
      removed += rows.length;
    }
    return { purgedFiles: due.length, removedJobs: removed };
  });

/** Historique visible : ses propres jobs ; tous ceux de l'organisation avec `exports:read`. */
export const listExportJobs = (organizationId: string | null, viewer: AccessUser, filters: { readonly status?: string | null; readonly exportId?: string | null; readonly page?: number; readonly pageSize?: number } = {}) =>
  Effect.gen(function* () {
    const all = yield* userCan(viewer, organizationId, { exports: ["read"] });
    const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 5), 100);
    const page = Math.max(filters.page ?? 1, 1);
    const where = and(
      tenant(exportJobs.organizationId, organizationId),
      all ? undefined : eq(exportJobs.userId, viewer.id),
      filters.status ? eq(exportJobs.status, filters.status) : undefined,
      filters.exportId ? sql`${exportJobs.exportIds} ? ${filters.exportId}` : undefined,
    );
    const [total] = yield* dbTry("exports.jobs.count", () => getDrizzle().select({ n: count() }).from(exportJobs).where(where));
    const rows = yield* dbTry("exports.jobs.list", () => getDrizzle().select({ job: exportJobs, userName: userTable.name }).from(exportJobs).leftJoin(userTable, eq(userTable.id, exportJobs.userId))
      .where(where).orderBy(desc(exportJobs.createdAt)).limit(pageSize).offset((page - 1) * pageSize));
    return { rows: rows.map((r) => ({ ...r.job, userName: r.userName })), total: total?.n ?? 0, page, pages: Math.max(1, Math.ceil((total?.n ?? 0) / pageSize)), all };
  });
