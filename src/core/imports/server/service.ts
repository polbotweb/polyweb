/**
 * Imports de données de référence (E14) — parcours : fichier CSV/XLSX/ODS → mappage de colonnes
 * (mémorisé) → **simulation** (validation ligne à ligne + application à blanc dans une transaction
 * annulée : comptes exacts créés / modifiés / inchangés, rapport CSV d'erreurs téléchargeable) →
 * approbation (`core/approvals`) au-delà du seuil de l'org → application par lots transactionnels,
 * idempotente sur clé naturelle → annulation du dernier import. Audit à chaque étape et par lot.
 * Jamais de factures, écritures ni lignes bancaires (flux dédiés).
 */
import { createHash } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { Data, Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { approvalRequests } from "@/core/approvals/schema";
import { notify } from "@/core/notifications/service";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/effect/errors";
import { dbTry } from "@/lib/effect/run";
import { dbTransaction } from "@/lib/effect/transaction";
import { privateStorage } from "@/lib/storage/private";
import { csvField } from "@/core/exports/csv";
import { defaultFormatOptions, labelOf, EXPORT_LOCALES } from "@/core/exports/types";
import { importJobs, importMappings } from "@/core/exports/schema";
import { getExport, type ExportContext, type ExportDefinition, type ImportOutcome } from "@/core/exports/registry";
import { readTable } from "@/core/exports/sheet-read";
import { neutralizeFormula } from "@/core/exports/sanitize";
import { EXPORTS_NOTIFICATION_TYPES } from "@/core/exports/notifications";
import { userCan, type AccessUser } from "@/core/exports/server/access";
import { exportsAudit, settingsService, storageKeyOf, tenant } from "@/core/exports/server/shared";

/** Annulation volontaire de la transaction de simulation (jamais une erreur pour l'appelant). */
class DryRunRollback extends Data.TaggedError("DryRunRollback")<{ readonly outcomes: readonly ImportOutcome[] }> {}

const MAX_FILE_BYTES = 20 * 1024 * 1024;
type JobRow = typeof importJobs.$inferSelect;

const definitionFor = (exportId: string) =>
  Effect.gen(function* () {
    const definition = getExport(exportId);
    if (!definition?.import) return yield* new NotFoundError({ entity: "import", id: exportId });
    return definition as ExportDefinition & { import: NonNullable<ExportDefinition["import"]> };
  });

const assertCanImport = (actor: AccessUser, organizationId: string | null, definition: ExportDefinition & { import: NonNullable<ExportDefinition["import"]> }) =>
  Effect.gen(function* () {
    const ok = (yield* userCan(actor, organizationId, { imports: ["run"] })) && (yield* userCan(actor, organizationId, { [definition.import.permission.namespace]: [definition.import.permission.action] }));
    if (!ok) return yield* new ForbiddenError({ reason: `import ${definition.id}` });
  });

const loadJob = (jobId: string, organizationId: string | null) =>
  Effect.gen(function* () {
    const [job] = yield* dbTry("imports.job.get", () => getDrizzle().select().from(importJobs).where(and(eq(importJobs.id, jobId), tenant(importJobs.organizationId, organizationId))).limit(1));
    if (!job) return yield* new NotFoundError({ entity: "import_job", id: jobId });
    return job;
  });

const norm = (s: string) => s.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, "");

/** Mappage proposé : en-tête = clé technique ou libellé (toutes langues) ; sinon mappage mémorisé. */
export const suggestMapping = (definition: ExportDefinition & { import: NonNullable<ExportDefinition["import"]> }, headers: readonly string[], saved?: Readonly<Record<string, string>>) => {
  const mapping: Record<string, string> = {};
  for (const header of headers) {
    if (saved?.[header] && definition.import.columns.includes(saved[header]!)) { mapping[header] = saved[header]!; continue; }
    const column = definition.columns.find((c) => definition.import.columns.includes(c.key) && (norm(c.key) === norm(header) || EXPORT_LOCALES.some((l) => norm(c.label[l]) === norm(header))));
    if (column) mapping[header] = column.key;
  }
  return mapping;
};

const readFile = (job: JobRow) =>
  Effect.gen(function* () {
    if (!job.fileKey) return yield* new NotFoundError({ entity: "import_file", id: job.id });
    const bytes = yield* privateStorage().get(job.fileKey);
    return yield* readTable(bytes, job.fileName).pipe(Effect.mapError((e) => new ValidationError({ issues: [{ path: "file", message: e.message }] })));
  });

/** Lignes validées depuis la table lue et le mappage (en-tête du fichier → clé de colonne). */
const validateRows = (definition: ExportDefinition & { import: NonNullable<ExportDefinition["import"]> }, headers: readonly string[], rows: readonly (readonly string[])[], mapping: Readonly<Record<string, string>>) => {
  const index = new Map<string, number>();
  headers.forEach((h, i) => { const key = mapping[h]; if (key && !index.has(key)) index.set(key, i); });
  const valid: Record<string, unknown>[] = [];
  const errors: { row: number; column: string; message: string }[] = [];
  const seen = new Set<string>();
  rows.forEach((cells, i) => {
    if (cells.every((c) => !c.trim())) return;
    const record: Record<string, string> = {};
    for (const key of definition.import.columns) record[key] = index.has(key) ? (cells[index.get(key)!] ?? "") : "";
    const result = definition.import.validate(record);
    if (!result.ok) { for (const e of result.errors) errors.push({ row: i + 2, ...e }); return; }
    const natural = definition.import.naturalKey.map((k) => record[k] ?? "").join("|");
    if (natural.replace(/\|/g, "") && seen.has(natural)) { errors.push({ row: i + 2, column: definition.import.naturalKey.join("+"), message: "doublon dans le fichier" }); return; }
    seen.add(natural);
    valid.push(result.value as Record<string, unknown>);
  });
  return { valid, errors };
};

const errorReportCsv = (errors: readonly { row: number; column: string; message: string }[], locale: string) => {
  const options = defaultFormatOptions((EXPORT_LOCALES as readonly string[]).includes(locale) ? (locale as "fr") : "fr");
  const header = { fr: ["ligne", "colonne", "erreur"], en: ["row", "column", "error"], es: ["fila", "columna", "error"], ar: ["السطر", "العمود", "الخطأ"] }[locale as "fr"] ?? ["ligne", "colonne", "erreur"];
  const lines = [header, ...errors.map((e) => [String(e.row), e.column, e.message])].map((cells) => cells.map((c) => csvField(neutralizeFormula(c), options)).join(options.delimiter));
  return new TextEncoder().encode(`\uFEFF${lines.join("\r\n")}\r\n`);
};

const ctxOf = (job: JobRow, userId: string): ExportContext => ({ organizationId: job.organizationId, userId, locale: "fr" });

export const importsService = {
  /** Dépôt du fichier : contrôles, empreinte, stockage privé, mappage proposé. */
  upload: (organizationId: string | null, actor: AccessUser, input: { readonly exportId: string; readonly fileName: string; readonly bytes: Uint8Array }) =>
    Effect.gen(function* () {
      const settings = yield* settingsService.get(organizationId);
      if (!settings.imports.enabled) return yield* new ForbiddenError({ reason: "imports disabled" });
      const definition = yield* definitionFor(input.exportId);
      yield* assertCanImport(actor, organizationId, definition);
      if (input.bytes.length === 0 || input.bytes.length > MAX_FILE_BYTES) return yield* new ValidationError({ issues: [{ path: "file", message: "fichier vide ou > 20 Mo" }] });
      if (!/\.(csv|txt|xlsx|ods)$/i.test(input.fileName)) return yield* new ValidationError({ issues: [{ path: "file", message: "format accepté : CSV, XLSX, ODS" }] });
      const table = yield* readTable(input.bytes, input.fileName, {}, { maxRows: settings.imports.maxRows, maxColumns: 200, zip: { maxEntries: 2_000, maxEntryBytes: 200 * 1024 * 1024, maxTotalBytes: 400 * 1024 * 1024, maxRatio: 200 } })
        .pipe(Effect.mapError((e) => new ValidationError({ issues: [{ path: "file", message: e.message }] })));
      const sha256 = createHash("sha256").update(input.bytes).digest("hex");
      const [saved] = yield* dbTry("imports.mapping.saved", () => getDrizzle().select().from(importMappings).where(and(tenant(importMappings.organizationId, organizationId), eq(importMappings.exportId, input.exportId))).orderBy(desc(importMappings.updatedAt)).limit(1));
      const mapping = suggestMapping(definition, table.headers, saved?.mapping);
      const [job] = yield* dbTry("imports.job.insert", () => getDrizzle().insert(importJobs).values({ organizationId, userId: actor.id, exportId: input.exportId, fileName: input.fileName.slice(0, 200), sha256, mapping, options: { headers: table.headers.slice(0, 200).map((h) => String(h).slice(0, 120)) }, totalRows: table.rows.length }).returning());
      const fileKey = storageKeyOf("imports", organizationId, job!.id, input.fileName);
      yield* privateStorage().put(fileKey, input.bytes, { contentType: "application/octet-stream", cacheControl: "private, no-store" });
      yield* dbTry("imports.job.file", () => getDrizzle().update(importJobs).set({ fileKey }).where(eq(importJobs.id, job!.id)));
      yield* exportsAudit({ actorId: actor.id, action: "imports.job.upload", organizationId, resource: "import_job", resourceId: job!.id, metadata: { exportId: input.exportId, rows: table.rows.length, sha256 } });
      return { job: { ...job!, fileKey }, headers: table.headers, mapping, preview: table.rows.slice(0, 5) };
    }),

  /** Simulation : validation + application à blanc (transaction annulée), rapport d'erreurs. */
  simulate: (organizationId: string | null, actor: AccessUser, jobId: string, mapping: Readonly<Record<string, string>>, options: { readonly saveMappingAs?: string | null; readonly locale?: string } = {}) =>
    Effect.gen(function* () {
      const job = yield* loadJob(jobId, organizationId);
      if (!["uploaded", "simulated"].includes(job.status)) return yield* new ValidationError({ issues: [{ path: "status", message: "import déjà appliqué ou annulé" }] });
      const definition = yield* definitionFor(job.exportId);
      yield* assertCanImport(actor, organizationId, definition);
      const cleanMapping = Object.fromEntries(Object.entries(mapping).filter(([, key]) => definition.import.columns.includes(key)).slice(0, 200));
      const missing = definition.import.required.filter((key) => !Object.values(cleanMapping).includes(key));
      if (missing.length) return yield* new ValidationError({ issues: [{ path: "mapping", message: `colonnes obligatoires non mappées : ${missing.join(", ")}` }] });
      const table = yield* readFile(job);
      const { valid, errors } = validateRows(definition, table.headers, table.rows, cleanMapping);
      const settings = yield* settingsService.get(organizationId);
      // Application à blanc : exactement le code réel, dans une transaction volontairement annulée.
      const outcomes = yield* dbTransaction("imports.simulate", (tx) =>
        Effect.gen(function* () {
          const all: ImportOutcome[] = [];
          for (let i = 0; i < valid.length; i += settings.imports.batchSize) all.push(...(yield* definition.import.apply(ctxOf(job, actor.id), valid.slice(i, i + settings.imports.batchSize), tx)));
          return yield* new DryRunRollback({ outcomes: all });
        })).pipe(
        Effect.catchTag("DryRunRollback", (r) => Effect.succeed(r.outcomes)),
        Effect.catchTag("DbError", (e) => Effect.gen(function* () {
          errors.push({ row: 0, column: "*", message: String((e.cause as Error)?.message ?? e.message).slice(0, 300) });
          return [] as ImportOutcome[];
        })),
      );
      const reportKey = errors.length ? storageKeyOf("imports", organizationId, job.id, "rapport-erreurs.csv") : null;
      if (reportKey) yield* privateStorage().put(reportKey, errorReportCsv(errors, options.locale ?? "fr"), { contentType: "text/csv; charset=utf-8", cacheControl: "private, no-store" });
      const counts = { created: outcomes.filter((o) => o.action === "created").length, updated: outcomes.filter((o) => o.action === "updated").length, unchanged: outcomes.filter((o) => o.action === "unchanged").length };
      const [updated] = yield* dbTry("imports.job.simulated", () => getDrizzle().update(importJobs).set({
        status: "simulated", mapping: cleanMapping, totalRows: table.rows.length, validRows: valid.length, errorRows: errors.length, reportKey,
        createdCount: counts.created, updatedCount: counts.updated, unchangedCount: counts.unchanged, error: null,
      }).where(eq(importJobs.id, job.id)).returning());
      if (options.saveMappingAs?.trim()) {
        yield* dbTry("imports.mapping.save", () => getDrizzle().insert(importMappings).values({ organizationId, exportId: job.exportId, name: options.saveMappingAs!.trim().slice(0, 120), mapping: cleanMapping, createdBy: actor.id })
          .onConflictDoNothing()).pipe(Effect.orElseSucceed(() => undefined));
      }
      yield* exportsAudit({ actorId: actor.id, action: "imports.job.simulate", organizationId, resource: "import_job", resourceId: job.id, metadata: { exportId: job.exportId, valid: valid.length, errors: errors.length, ...counts } });
      if (job.userId) yield* notify({ userId: job.userId, organizationId, module: "exports", type: EXPORTS_NOTIFICATION_TYPES.importSimulated, category: "exports", actorId: null, resourceType: "import_job", resourceId: job.id, data: { name: labelOf(definition.label, options.locale ?? "fr"), valid: valid.length, errors: errors.length }, dedupeKey: `imports:simulated:${job.id}:${Date.now()}` }).pipe(Effect.orElseSucceed(() => undefined));
      return { job: updated!, errors: errors.slice(0, 200), counts };
    }),

  /** Demande d'application : approbation requise au-delà du seuil, sinon mise en file. */
  requestApply: (organizationId: string | null, actor: AccessUser, jobId: string, options: { readonly skipInvalid?: boolean } = {}) =>
    Effect.gen(function* () {
      const job = yield* loadJob(jobId, organizationId);
      if (job.status !== "simulated") return yield* new ValidationError({ issues: [{ path: "status", message: "simulation requise avant application" }] });
      if (job.errorRows > 0 && !options.skipInvalid) return yield* new ValidationError({ issues: [{ path: "errors", message: "corrigez les erreurs ou choisissez d'ignorer les lignes invalides" }] });
      const definition = yield* definitionFor(job.exportId);
      yield* assertCanImport(actor, organizationId, definition);
      const settings = yield* settingsService.get(organizationId);
      const needsApproval = job.validRows > settings.imports.approvalThreshold && !(yield* userCan(actor, organizationId, { imports: ["approve"] }));
      if (needsApproval) {
        const [request] = yield* dbTry("imports.approval.insert", () => getDrizzle().insert(approvalRequests).values({ organizationId, module: "imports", resourceType: "import_job", resourceId: job.id, amountMinor: job.validRows, currency: "EUR", requestedBy: actor.id, comment: `${job.exportId} — ${job.validRows} lignes` }).returning());
        yield* dbTry("imports.job.pending", () => getDrizzle().update(importJobs).set({ status: "pending_approval", approvalRequestId: request!.id, options: { ...job.options, skipInvalid: !!options.skipInvalid } }).where(eq(importJobs.id, job.id)));
        yield* exportsAudit({ actorId: actor.id, action: "imports.job.requestApproval", organizationId, resource: "import_job", resourceId: job.id, metadata: { rows: job.validRows, threshold: settings.imports.approvalThreshold } });
        return { status: "pending_approval" as const };
      }
      yield* dbTry("imports.job.applying", () => getDrizzle().update(importJobs).set({ status: "applying", options: { ...job.options, skipInvalid: !!options.skipInvalid, appliedBy: actor.id } }).where(eq(importJobs.id, job.id)));
      yield* exportsAudit({ actorId: actor.id, action: "imports.job.apply", organizationId, resource: "import_job", resourceId: job.id, metadata: { rows: job.validRows } });
      return { status: "applying" as const };
    }),

  /** Décision d'approbation (`imports:approve`) — jamais par le demandeur lui-même. */
  decide: (organizationId: string | null, actor: AccessUser, jobId: string, approve: boolean) =>
    Effect.gen(function* () {
      if (!(yield* userCan(actor, organizationId, { imports: ["approve"] }))) return yield* new ForbiddenError({ reason: "imports:approve" });
      const job = yield* loadJob(jobId, organizationId);
      if (job.status !== "pending_approval" || !job.approvalRequestId) return yield* new ValidationError({ issues: [{ path: "status", message: "aucune approbation en attente" }] });
      if (job.userId === actor.id) return yield* new ForbiddenError({ reason: "self-approval" });
      yield* dbTry("imports.approval.decide", () => getDrizzle().update(approvalRequests).set({ status: approve ? "APPROVED" : "REJECTED", decidedAt: new Date() }).where(eq(approvalRequests.id, job.approvalRequestId!)));
      yield* dbTry("imports.job.decided", () => getDrizzle().update(importJobs).set({ status: approve ? "applying" : "cancelled", options: { ...job.options, appliedBy: actor.id } }).where(eq(importJobs.id, job.id)));
      yield* exportsAudit({ actorId: actor.id, action: approve ? "imports.job.approve" : "imports.job.reject", organizationId, resource: "import_job", resourceId: job.id });
      return { status: approve ? ("applying" as const) : ("cancelled" as const) };
    }),

  /** Application réelle d'un job `applying` : lots transactionnels, audit par lot, issues conservées. */
  apply: (job: JobRow) =>
    Effect.gen(function* () {
      const definition = yield* definitionFor(job.exportId);
      const actorId = String((job.options as { appliedBy?: string }).appliedBy ?? job.userId ?? "");
      const settings = yield* settingsService.get(job.organizationId);
      const table = yield* readFile(job);
      const { valid } = validateRows(definition, table.headers, table.rows, job.mapping);
      const outcomes: ImportOutcome[] = [];
      for (let i = 0; i < valid.length; i += settings.imports.batchSize) {
        const batch = valid.slice(i, i + settings.imports.batchSize);
        const result = yield* dbTransaction("imports.apply.batch", (tx) => definition.import.apply(ctxOf(job, actorId), batch, tx));
        outcomes.push(...result);
        yield* exportsAudit({ actorId, action: "imports.job.batch", organizationId: job.organizationId, resource: "import_job", resourceId: job.id, metadata: { batch: i / settings.imports.batchSize + 1, rows: batch.length, created: result.filter((o) => o.action === "created").length, updated: result.filter((o) => o.action === "updated").length } });
      }
      const outcomesKey = storageKeyOf("imports", job.organizationId, job.id, "outcomes.json");
      yield* privateStorage().put(outcomesKey, new TextEncoder().encode(JSON.stringify(outcomes)), { contentType: "application/json", cacheControl: "private, no-store" });
      const counts = { created: outcomes.filter((o) => o.action === "created").length, updated: outcomes.filter((o) => o.action === "updated").length, unchanged: outcomes.filter((o) => o.action === "unchanged").length };
      yield* dbTry("imports.job.applied", () => getDrizzle().update(importJobs).set({ status: "applied", appliedAt: new Date(), outcomesKey, createdCount: counts.created, updatedCount: counts.updated, unchangedCount: counts.unchanged }).where(eq(importJobs.id, job.id)));
      yield* exportsAudit({ actorId, action: "imports.job.applied", organizationId: job.organizationId, resource: "import_job", resourceId: job.id, metadata: { exportId: job.exportId, ...counts } });
      if (job.userId) yield* notify({ userId: job.userId, organizationId: job.organizationId, module: "exports", type: EXPORTS_NOTIFICATION_TYPES.importApplied, category: "exports", actorId: null, resourceType: "import_job", resourceId: job.id, data: { name: labelOf(definition.label, "fr"), ...counts }, dedupeKey: `imports:applied:${job.id}` }).pipe(Effect.orElseSucceed(() => undefined));
      return counts;
    }),

  /** Annulation du DERNIER import appliqué de cette entité dans l'org (ordre inverse, une transaction). */
  revert: (organizationId: string | null, actor: AccessUser, jobId: string) =>
    Effect.gen(function* () {
      const job = yield* loadJob(jobId, organizationId);
      const definition = yield* definitionFor(job.exportId);
      yield* assertCanImport(actor, organizationId, definition);
      if (job.status !== "applied" || !job.outcomesKey) return yield* new ValidationError({ issues: [{ path: "status", message: "seul un import appliqué peut être annulé" }] });
      const [last] = yield* dbTry("imports.last", () => getDrizzle().select({ id: importJobs.id }).from(importJobs).where(and(tenant(importJobs.organizationId, organizationId), eq(importJobs.exportId, job.exportId), eq(importJobs.status, "applied"))).orderBy(desc(importJobs.appliedAt)).limit(1));
      if (last?.id !== job.id) return yield* new ValidationError({ issues: [{ path: "status", message: "seul le dernier import de cette entité peut être annulé" }] });
      const outcomes = JSON.parse(new TextDecoder().decode(yield* privateStorage().get(job.outcomesKey))) as ImportOutcome[];
      yield* dbTransaction("imports.revert", (tx) => Effect.forEach([...outcomes].reverse(), (o) => definition.import.revert(ctxOf(job, actor.id), o, tx), { discard: true }));
      yield* dbTry("imports.job.reverted", () => getDrizzle().update(importJobs).set({ status: "reverted", revertedAt: new Date() }).where(eq(importJobs.id, job.id)));
      yield* exportsAudit({ actorId: actor.id, action: "imports.job.revert", organizationId, resource: "import_job", resourceId: job.id, metadata: { rows: outcomes.length } });
      return { reverted: outcomes.length };
    }),

  cancel: (organizationId: string | null, actor: AccessUser, jobId: string) =>
    Effect.gen(function* () {
      const job = yield* loadJob(jobId, organizationId);
      if (job.userId !== actor.id && !(yield* userCan(actor, organizationId, { imports: ["settings"] }))) return yield* new ForbiddenError({ reason: "cancel" });
      if (!["uploaded", "simulated", "pending_approval"].includes(job.status)) return yield* new ValidationError({ issues: [{ path: "status", message: "import non annulable" }] });
      yield* dbTry("imports.job.cancel", () => getDrizzle().update(importJobs).set({ status: "cancelled" }).where(eq(importJobs.id, job.id)));
      if (job.approvalRequestId) yield* dbTry("imports.approval.cancel", () => getDrizzle().update(approvalRequests).set({ status: "CANCELLED", decidedAt: new Date() }).where(eq(approvalRequests.id, job.approvalRequestId!)));
      yield* exportsAudit({ actorId: actor.id, action: "imports.job.cancel", organizationId, resource: "import_job", resourceId: job.id });
    }),

  report: (organizationId: string | null, actor: AccessUser, jobId: string) =>
    Effect.gen(function* () {
      const job = yield* loadJob(jobId, organizationId);
      if (job.userId !== actor.id && !(yield* userCan(actor, organizationId, { imports: ["read"] }))) return yield* new ForbiddenError({ reason: "report" });
      if (!job.reportKey) return yield* new NotFoundError({ entity: "import_report", id: jobId });
      return yield* privateStorage().get(job.reportKey);
    }),

  list: (organizationId: string | null, viewer: AccessUser) =>
    Effect.gen(function* () {
      const all = yield* userCan(viewer, organizationId, { imports: ["read"] });
      return yield* dbTry("imports.jobs.list", () => getDrizzle().select().from(importJobs).where(and(tenant(importJobs.organizationId, organizationId), all ? undefined : eq(importJobs.userId, viewer.id))).orderBy(desc(importJobs.createdAt)).limit(100));
    }),
};

/** Worker (cron) : applique les imports `applying` un par un ; échec → `failed` + notification. */
export const processImportJobs = (limit = 2) =>
  Effect.gen(function* () {
    const jobs = yield* dbTry("imports.jobs.due", () => getDrizzle().select().from(importJobs).where(inArray(importJobs.status, ["applying"])).orderBy(importJobs.updatedAt).limit(limit));
    let processed = 0;
    for (const job of jobs) {
      yield* importsService.apply(job).pipe(Effect.catchCause((cause) => Effect.gen(function* () {
        const message = String((cause.reasons.find((r) => r._tag === "Fail") as { error?: { message?: string } } | undefined)?.error?.message ?? "échec").slice(0, 500);
        yield* dbTry("imports.job.failed", () => getDrizzle().update(importJobs).set({ status: "failed", error: message }).where(eq(importJobs.id, job.id)));
        yield* exportsAudit({ actorId: job.userId, action: "imports.job.fail", organizationId: job.organizationId, resource: "import_job", resourceId: job.id, outcome: "failure", metadata: { error: message } });
        if (job.userId) yield* notify({ userId: job.userId, organizationId: job.organizationId, module: "exports", type: EXPORTS_NOTIFICATION_TYPES.importFailed, category: "exports", actorId: null, resourceType: "import_job", resourceId: job.id, data: { reason: message.slice(0, 120) }, dedupeKey: `imports:failed:${job.id}` }).pipe(Effect.orElseSucceed(() => undefined));
      })));
      processed++;
    }
    return { processed };
  });
