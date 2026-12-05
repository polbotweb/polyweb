/** Aides communes du serveur exports : portée tenant, audit, stockage privé, réglages. */
import { and, eq, isNull, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { logAuditEventEffect } from "@/lib/audit";
import { dbTry } from "@/lib/effect/run";
import { exportSettings } from "../schema";
import { resolveExportSettings, type ExportSettings } from "../settings";

export const tenant = (column: PgColumn, organizationId: string | null): SQL => (organizationId === null ? isNull(column) : eq(column, organizationId));

/** Audit d'une action exports / imports / recherche — jamais les données exportées. */
export const exportsAudit = (input: {
  readonly actorId: string | null;
  readonly action: `${"exports" | "imports" | "search"}.${string}.${string}`;
  readonly organizationId: string | null;
  readonly resource: string;
  readonly resourceId?: string | null;
  readonly outcome?: "success" | "failure" | "denied";
  readonly metadata?: Record<string, unknown>;
}) =>
  logAuditEventEffect({
    userId: input.actorId,
    action: input.action,
    module: input.action.split(".")[0]!,
    organizationId: input.organizationId,
    resource: input.resource,
    resourceId: input.resourceId ?? null,
    outcome: input.outcome ?? "success",
    metadata: input.metadata ?? {},
  });

export const settingsService = {
  get: (organizationId: string | null): Effect.Effect<ExportSettings, never> =>
    dbTry("exports.settings.get", () => getDrizzle().select({ config: exportSettings.config }).from(exportSettings).where(tenant(exportSettings.organizationId, organizationId)).limit(1)).pipe(
      Effect.map(([row]) => resolveExportSettings(row?.config ?? {})),
      Effect.orElseSucceed(() => resolveExportSettings({})),
    ),
  raw: (organizationId: string | null) =>
    dbTry("exports.settings.raw", () => getDrizzle().select({ config: exportSettings.config }).from(exportSettings).where(tenant(exportSettings.organizationId, organizationId)).limit(1)).pipe(Effect.map(([row]) => row?.config ?? {})),
  save: (organizationId: string | null, config: Record<string, unknown>, actorId: string) =>
    Effect.gen(function* () {
      const resolved = resolveExportSettings(config);
      const db = getDrizzle();
      const [existing] = yield* dbTry("exports.settings.find", () => db.select({ id: exportSettings.id }).from(exportSettings).where(tenant(exportSettings.organizationId, organizationId)).limit(1));
      if (existing) yield* dbTry("exports.settings.update", () => db.update(exportSettings).set({ config: resolved as unknown as Record<string, unknown>, updatedBy: actorId }).where(eq(exportSettings.id, existing.id)));
      else yield* dbTry("exports.settings.insert", () => db.insert(exportSettings).values({ organizationId, config: resolved as unknown as Record<string, unknown>, updatedBy: actorId }));
      yield* exportsAudit({ actorId, action: "exports.settings.update", organizationId, resource: "export_settings", metadata: { syncMaxRows: resolved.syncMaxRows, piiPolicy: resolved.piiPolicy, attachments: resolved.attachments.enabled, externalRecipients: resolved.externalRecipients, api: resolved.api.enabled } });
      return resolved;
    }),
};

/** Clé de stockage privé d'un fichier d'export / import (jamais publique). */
export const storageKeyOf = (kind: "exports" | "imports", organizationId: string | null, id: string, fileName: string) =>
  `${kind}/${organizationId ?? "platform"}/${id}/${fileName.replace(/[^A-Za-z0-9._-]/g, "-")}`;

export const andAll = (...parts: (SQL | undefined)[]) => and(...parts.filter(Boolean));
export const nowSql = sql`now()`;
