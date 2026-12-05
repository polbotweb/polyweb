/**
 * Modèles d'export (E5) et exports planifiés (E9) — Effect, audités.
 * Modèle personnel : son propriétaire ; partagé : `exports:template`. Planification : `exports:schedule`.
 * « Exécuter maintenant » crée un job planifié immédiat (mêmes contrôles que le cron).
 */
import { and, desc, eq, lte, or, sql } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { getDrizzle } from "@database/drizzle";
import { user as userTable } from "@database/schemas/auth.schema";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/effect/errors";
import { dbTry } from "@/lib/effect/run";
import { RELATIVE_RANGES, SCHEDULE_FREQUENCIES, nextRunAt, resolveRelativeRange, type RelativeRange, type ScheduleFrequency } from "../dates";
import { getExport } from "../registry";
import { EXPORT_FORMATS, type ExportFormat } from "../types";
import { exportSchedules, exportTemplates } from "../schema";
import { isValidTimeZone } from "../settings";
import { userCan, type AccessUser } from "./access";
import { assertCanExport, prepareExport, type RequestedFormat } from "./jobs";
import { exportsAudit, settingsService, tenant } from "./shared";

export const TemplateInput = Schema.Struct({
  exportId: Schema.String.pipe(Schema.check(Schema.isMinLength(3), Schema.isMaxLength(80))),
  name: Schema.String.pipe(Schema.check(Schema.isMinLength(1), Schema.isMaxLength(120))),
  shared: Schema.Boolean,
  format: Schema.Literals(EXPORT_FORMATS),
  columns: Schema.Array(Schema.String.pipe(Schema.check(Schema.isMaxLength(80)))),
  headers: Schema.Record(Schema.String, Schema.String.pipe(Schema.check(Schema.isMaxLength(120)))),
  options: Schema.Record(Schema.String, Schema.Unknown),
  filters: Schema.Record(Schema.String, Schema.Unknown),
});
export type TemplateInput = typeof TemplateInput.Type;

const decodeTemplate = (raw: unknown) =>
  Schema.decodeUnknownEffect(TemplateInput)(raw).pipe(Effect.mapError((e) => new ValidationError({ issues: [{ path: "template", message: String(e.message).slice(0, 300) }] })));

export const templatesService = {
  list: (organizationId: string | null, viewer: AccessUser, exportId?: string | null) =>
    dbTry("exports.templates.list", () => getDrizzle().select().from(exportTemplates)
      .where(and(tenant(exportTemplates.organizationId, organizationId), or(eq(exportTemplates.shared, true), eq(exportTemplates.ownerId, viewer.id)), exportId ? eq(exportTemplates.exportId, exportId) : undefined))
      .orderBy(exportTemplates.exportId, exportTemplates.name)),

  save: (organizationId: string | null, actor: AccessUser, raw: unknown, id?: string | null) =>
    Effect.gen(function* () {
      const input = yield* decodeTemplate(raw);
      const definition = getExport(input.exportId);
      if (!definition) return yield* new NotFoundError({ entity: "export", id: input.exportId });
      yield* assertCanExport(actor, organizationId, [definition]);
      if (input.shared && !(yield* userCan(actor, organizationId, { exports: ["template"] }))) return yield* new ForbiddenError({ reason: "shared template" });
      const keys = new Set(definition.columns.map((c) => c.key));
      const unknown = input.columns.filter((c) => !keys.has(c));
      if (unknown.length) return yield* new ValidationError({ issues: [{ path: "columns", message: `colonnes inconnues : ${unknown.join(", ")}` }] });
      const values = { ...input, columns: [...input.columns], headers: { ...input.headers }, options: { ...input.options }, filters: { ...input.filters } };
      const db = getDrizzle();
      if (id) {
        const [existing] = yield* dbTry("exports.templates.get", () => db.select().from(exportTemplates).where(and(eq(exportTemplates.id, id), tenant(exportTemplates.organizationId, organizationId))).limit(1));
        if (!existing) return yield* new NotFoundError({ entity: "export_template", id });
        if (existing.ownerId !== actor.id && !(yield* userCan(actor, organizationId, { exports: ["template"] }))) return yield* new ForbiddenError({ reason: "template owner" });
        const [row] = yield* dbTry("exports.templates.update", () => db.update(exportTemplates).set(values).where(eq(exportTemplates.id, id)).returning());
        yield* exportsAudit({ actorId: actor.id, action: "exports.template.update", organizationId, resource: "export_template", resourceId: id, metadata: { exportId: input.exportId, shared: input.shared, columns: input.columns } });
        return row!;
      }
      const [row] = yield* dbTry("exports.templates.insert", () => db.insert(exportTemplates).values({ ...values, organizationId, ownerId: input.shared ? null : actor.id, createdBy: actor.id }).returning());
      yield* exportsAudit({ actorId: actor.id, action: "exports.template.create", organizationId, resource: "export_template", resourceId: row!.id, metadata: { exportId: input.exportId, shared: input.shared, columns: input.columns } });
      return row!;
    }),

  remove: (organizationId: string | null, actor: AccessUser, id: string) =>
    Effect.gen(function* () {
      const [existing] = yield* dbTry("exports.templates.get", () => getDrizzle().select().from(exportTemplates).where(and(eq(exportTemplates.id, id), tenant(exportTemplates.organizationId, organizationId))).limit(1));
      if (!existing) return yield* new NotFoundError({ entity: "export_template", id });
      if (existing.ownerId !== actor.id && !(yield* userCan(actor, organizationId, { exports: ["template"] }))) return yield* new ForbiddenError({ reason: "template owner" });
      yield* dbTry("exports.templates.delete", () => getDrizzle().delete(exportTemplates).where(eq(exportTemplates.id, id)));
      yield* exportsAudit({ actorId: actor.id, action: "exports.template.delete", organizationId, resource: "export_template", resourceId: id });
    }),
};

export const ScheduleInput = Schema.Struct({
  name: Schema.String.pipe(Schema.check(Schema.isMinLength(1), Schema.isMaxLength(120))),
  exportIds: Schema.Array(Schema.String).pipe(Schema.check(Schema.isMinLength(1), Schema.isMaxLength(50))),
  format: Schema.Literals([...EXPORT_FORMATS, "zip"] as const),
  templateId: Schema.NullOr(Schema.String),
  frequency: Schema.Literals(SCHEDULE_FREQUENCIES),
  hour: Schema.Number.pipe(Schema.check(Schema.isInt(), Schema.isBetween({ minimum: 0, maximum: 23 }))),
  minute: Schema.Number.pipe(Schema.check(Schema.isInt(), Schema.isBetween({ minimum: 0, maximum: 59 }))),
  weekday: Schema.NullOr(Schema.Number.pipe(Schema.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 7 })))),
  monthDay: Schema.NullOr(Schema.Number.pipe(Schema.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 31 })))),
  timeZone: Schema.String,
  relativeRange: Schema.Literals(RELATIVE_RANGES),
  recipients: Schema.Struct({ userIds: Schema.optional(Schema.Array(Schema.String)), roles: Schema.optional(Schema.Array(Schema.String)), emails: Schema.optional(Schema.Array(Schema.String)) }),
  active: Schema.Boolean,
});
export type ScheduleInput = typeof ScheduleInput.Type;

const specOf = (s: { frequency: string; hour: number; minute: number; weekday: number | null; monthDay: number | null; timeZone: string }) => ({
  frequency: s.frequency as ScheduleFrequency, hour: s.hour, minute: s.minute, timeZone: s.timeZone,
  ...(s.weekday ? { weekday: s.weekday } : {}), ...(s.monthDay ? { monthDay: s.monthDay } : {}),
});

export const schedulesService = {
  list: (organizationId: string | null) =>
    dbTry("exports.schedules.list", () => getDrizzle().select({ schedule: exportSchedules, ownerName: userTable.name }).from(exportSchedules).leftJoin(userTable, eq(userTable.id, exportSchedules.createdBy))
      .where(tenant(exportSchedules.organizationId, organizationId)).orderBy(desc(exportSchedules.createdAt))),

  save: (organizationId: string | null, actor: AccessUser, raw: unknown, id?: string | null) =>
    Effect.gen(function* () {
      if (!(yield* userCan(actor, organizationId, { exports: ["schedule"] }))) return yield* new ForbiddenError({ reason: "exports:schedule" });
      const input = yield* Schema.decodeUnknownEffect(ScheduleInput)(raw).pipe(Effect.mapError((e) => new ValidationError({ issues: [{ path: "schedule", message: String(e.message).slice(0, 300) }] })));
      if (!isValidTimeZone(input.timeZone)) return yield* new ValidationError({ issues: [{ path: "timeZone", message: "fuseau invalide" }] });
      const definitions = input.exportIds.map((e) => getExport(e));
      if (definitions.some((d) => !d)) return yield* new ValidationError({ issues: [{ path: "exportIds", message: "entité inconnue" }] });
      yield* assertCanExport(actor, organizationId, definitions.filter((d): d is NonNullable<typeof d> => !!d));
      const settings = yield* settingsService.get(organizationId);
      const emails = settings.externalRecipients ? (input.recipients.emails ?? []).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)).slice(0, 20) : [];
      const values = {
        name: input.name, exportIds: [...input.exportIds], format: input.format, templateId: input.templateId, frequency: input.frequency, hour: input.hour, minute: input.minute,
        weekday: input.weekday, monthDay: input.monthDay, timeZone: input.timeZone, relativeRange: input.relativeRange, active: input.active,
        recipients: { userIds: [...(input.recipients.userIds ?? [])].slice(0, 100), roles: [...(input.recipients.roles ?? [])].slice(0, 10), emails },
        nextRunAt: input.active ? nextRunAt(specOf(input), new Date()) : null,
      };
      const db = getDrizzle();
      if (id) {
        const [row] = yield* dbTry("exports.schedules.update", () => db.update(exportSchedules).set({ ...values, ...(input.active ? { failureCount: 0 } : {}) }).where(and(eq(exportSchedules.id, id), tenant(exportSchedules.organizationId, organizationId))).returning());
        if (!row) return yield* new NotFoundError({ entity: "export_schedule", id });
        yield* exportsAudit({ actorId: actor.id, action: "exports.schedule.update", organizationId, resource: "export_schedule", resourceId: id, metadata: { exportIds: values.exportIds, frequency: values.frequency, active: values.active, externalRecipients: emails.length } });
        return row;
      }
      const [row] = yield* dbTry("exports.schedules.insert", () => db.insert(exportSchedules).values({ ...values, organizationId, createdBy: actor.id }).returning());
      yield* exportsAudit({ actorId: actor.id, action: "exports.schedule.create", organizationId, resource: "export_schedule", resourceId: row!.id, metadata: { exportIds: values.exportIds, frequency: values.frequency, externalRecipients: emails.length } });
      return row!;
    }),

  remove: (organizationId: string | null, actor: AccessUser, id: string) =>
    Effect.gen(function* () {
      if (!(yield* userCan(actor, organizationId, { exports: ["schedule"] }))) return yield* new ForbiddenError({ reason: "exports:schedule" });
      const rows = yield* dbTry("exports.schedules.delete", () => getDrizzle().delete(exportSchedules).where(and(eq(exportSchedules.id, id), tenant(exportSchedules.organizationId, organizationId))).returning({ id: exportSchedules.id }));
      if (!rows.length) return yield* new NotFoundError({ entity: "export_schedule", id });
      yield* exportsAudit({ actorId: actor.id, action: "exports.schedule.delete", organizationId, resource: "export_schedule", resourceId: id });
    }),

  /** Lance une planification (cron ou « Exécuter maintenant ») au nom de son créateur. */
  run: (schedule: typeof exportSchedules.$inferSelect, now = new Date()) =>
    Effect.gen(function* () {
      if (!schedule.createdBy) return yield* new ForbiddenError({ reason: "schedule owner missing" });
      const [owner] = yield* dbTry("exports.schedule.owner", () => getDrizzle().select({ id: userTable.id, role: userTable.role, banned: userTable.banned, email: userTable.email }).from(userTable).where(eq(userTable.id, schedule.createdBy!)).limit(1));
      if (!owner) return yield* new ForbiddenError({ reason: "schedule owner missing" });
      const range = resolveRelativeRange(schedule.relativeRange as RelativeRange, now, schedule.timeZone);
      const settings = yield* settingsService.get(schedule.organizationId);
      const locale = Object.keys(settings.formats)[0] ?? "fr";
      const prepared = yield* prepareExport({
        organizationId: schedule.organizationId, user: owner, locale, exportIds: schedule.exportIds, format: schedule.format as RequestedFormat,
        filters: { ...(schedule.params.filters as Record<string, unknown> | undefined ?? {}), ...(range ? { from: range.from, to: range.to } : {}) },
        templateId: schedule.templateId, mode: "scheduled", scheduleId: schedule.id, ...(schedule.format === "zip" ? { packFormat: (schedule.params.packFormat as ExportFormat | undefined) ?? "csv" } : {}),
      });
      yield* dbTry("exports.schedule.advance", () => getDrizzle().update(exportSchedules).set({ lastRunAt: now, lastJobId: prepared.job.id, nextRunAt: nextRunAt(specOf(schedule), now) }).where(eq(exportSchedules.id, schedule.id)));
      return prepared.job;
    }),

  runNow: (organizationId: string | null, actor: AccessUser, id: string) =>
    Effect.gen(function* () {
      if (!(yield* userCan(actor, organizationId, { exports: ["schedule"] }))) return yield* new ForbiddenError({ reason: "exports:schedule" });
      const [schedule] = yield* dbTry("exports.schedules.get", () => getDrizzle().select().from(exportSchedules).where(and(eq(exportSchedules.id, id), tenant(exportSchedules.organizationId, organizationId))).limit(1));
      if (!schedule) return yield* new NotFoundError({ entity: "export_schedule", id });
      const job = yield* schedulesService.run(schedule);
      yield* exportsAudit({ actorId: actor.id, action: "exports.schedule.run", organizationId, resource: "export_schedule", resourceId: id, metadata: { jobId: job.id } });
      return job;
    }),

  /** Planifications dues (cron) : chacune isolée — un échec n'arrête pas les autres. */
  runDue: (now = new Date(), limit = 20) =>
    Effect.gen(function* () {
      const due = yield* dbTry("exports.schedules.due", () => getDrizzle().select().from(exportSchedules)
        .where(and(eq(exportSchedules.active, true), lte(exportSchedules.nextRunAt, now))).orderBy(exportSchedules.nextRunAt).limit(limit));
      let started = 0;
      let failed = 0;
      for (const schedule of due) {
        const ok = yield* schedulesService.run(schedule, now).pipe(Effect.as(true), Effect.catchCause((cause) => Effect.gen(function* () {
          yield* Effect.logWarning("[exports] schedule failed", schedule.id, cause);
          yield* dbTry("exports.schedule.failcount", () => getDrizzle().update(exportSchedules).set({ failureCount: sql`${exportSchedules.failureCount} + 1`, nextRunAt: nextRunAt(specOf(schedule), now) }).where(eq(exportSchedules.id, schedule.id))).pipe(Effect.orElseSucceed(() => undefined));
          return false;
        })));
        if (ok) started++;
        else failed++;
      }
      return { due: due.length, started, failed };
    }),
};
