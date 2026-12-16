/**
 * Droit d'accès RGPD (H18) : export synchrone sous le seuil, asynchrone au-delà.
 * Asynchrone : file `personal_data_requests` (verrou, 3 essais), fichier JSON dans `PrivateStorage`,
 * lien signé (jeton + session du même utilisateur), expiration réglable (72 h par défaut),
 * notification in-app, audit `USER_DATA_EXPORT`. Le ménage horaire supprime les fichiers expirés.
 */
import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { user as userTable } from "@database/schemas";
import { dbTry } from "@/lib/effect/run";
import { logAuditEventEffect } from "@/lib/audit";
import { appConfigFrom } from "@/lib/effect/config";
import { privateStorage } from "@/lib/storage/private";
import { signDownloadToken, verifyDownloadToken } from "@/core/exports/token";
import { NotFoundError, UnauthorizedError } from "@/lib/effect/errors";
import { personalDataRequests } from "../schema";
import { collectPersonalData, countPersonalData, type UserIdentity } from "@/core/privacy/server/data";
import { getOpsSettings } from "./settings";

export const PRIVACY_DOWNLOAD_DOMAIN = "polyweb:privacy-export";
const MAX_ATTEMPTS = 3;
const LOCK_MS = 15 * 60_000;
const signingSecret = () => appConfigFrom(process.env).signingSecret;

const accountOf = (userId: string) =>
  dbTry("privacy.account", () =>
    getDrizzle()
      .select({ id: userTable.id, name: userTable.name, email: userTable.email, emailVerified: userTable.emailVerified, image: userTable.image, username: userTable.username, displayUsername: userTable.displayUsername, role: userTable.role, createdAt: userTable.createdAt, updatedAt: userTable.updatedAt })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1),
  ).pipe(Effect.map((rows) => rows[0] ?? null));

/** Document d'export complet (format versionné). */
export const buildPersonalDataDocument = (identity: UserIdentity, limit = 10_000) =>
  Effect.gen(function* () {
    const account = yield* accountOf(identity.id);
    const sections = yield* Effect.tryPromise(() => collectPersonalData(identity, limit));
    return {
      format: "polyweb.personal-data",
      version: 2,
      exportedAt: new Date().toISOString(),
      account,
      sections,
      rows: sections.reduce((n, s) => n + s.rows.length, 0),
      truncated: sections.some((s) => s.truncated),
    };
  });

export const privacyDownloadPath = (requestId: string, userId: string, expiresAt: Date) =>
  `/api/privacy/exports/${requestId}?token=${encodeURIComponent(signDownloadToken(signingSecret(), { j: requestId, u: userId, x: Math.floor(expiresAt.getTime() / 1000) }, PRIVACY_DOWNLOAD_DOMAIN))}`;

export type ExportDecision =
  | { readonly mode: "sync"; readonly document: Record<string, unknown> }
  | { readonly mode: "async"; readonly requestId: string; readonly existing: boolean };

/** Demande d'export : synchrone sous le seuil réglé, sinon file asynchrone (une demande active max). */
export const requestPersonalDataExport = (identity: UserIdentity, meta: { readonly ip: string | null; readonly userAgent: string | null }) =>
  Effect.gen(function* () {
    const settings = yield* getOpsSettings(null);
    const total = yield* Effect.tryPromise(() => countPersonalData(identity));
    if (total <= settings.dataExport.asyncThresholdRows) {
      const document = yield* buildPersonalDataDocument(identity);
      yield* logAuditEventEffect({ userId: identity.id, action: "USER_DATA_EXPORT", resource: "data_export", resourceId: identity.id, metadata: { mode: "sync", rows: document.rows }, ipAddress: meta.ip, userAgent: meta.userAgent });
      return { mode: "sync", document } satisfies ExportDecision;
    }
    const [active] = yield* dbTry("privacy.request.active", () =>
      getDrizzle().select({ id: personalDataRequests.id }).from(personalDataRequests).where(and(eq(personalDataRequests.userId, identity.id), inArray(personalDataRequests.status, ["queued", "running"]))).limit(1),
    );
    if (active) return { mode: "async", requestId: active.id, existing: true } satisfies ExportDecision;
    const [created] = yield* dbTry("privacy.request.insert", () => getDrizzle().insert(personalDataRequests).values({ userId: identity.id, rows: total }).returning({ id: personalDataRequests.id }));
    yield* logAuditEventEffect({ userId: identity.id, action: "USER_DATA_EXPORT", resource: "data_export", resourceId: created!.id, metadata: { mode: "async", estimatedRows: total }, ipAddress: meta.ip, userAgent: meta.userAgent });
    return { mode: "async", requestId: created!.id, existing: false } satisfies ExportDecision;
  });

/** Demandes de l'utilisateur (page profil). */
export const listPersonalDataRequests = (userId: string) =>
  dbTry("privacy.request.list", () => getDrizzle().select().from(personalDataRequests).where(eq(personalDataRequests.userId, userId)).orderBy(desc(personalDataRequests.createdAt)).limit(5)).pipe(
    Effect.orElseSucceed(() => [] as (typeof personalDataRequests.$inferSelect)[]),
  );

/** Cron `privacy` : prépare les exports en file (verrou de ligne, SKIP LOCKED). */
export const processPersonalDataRequests = (limit = 2) =>
  Effect.gen(function* () {
    const settings = yield* getOpsSettings(null);
    const claimed = yield* dbTry("privacy.request.claim", () =>
      getDrizzle().execute(sql`
        update personal_data_requests set status = 'running', attempts = attempts + 1, locked_until = now() + ${`${LOCK_MS} milliseconds`}::interval
        where id in (
          select id from personal_data_requests
          where (status = 'queued' or (status = 'running' and locked_until < now())) and attempts < ${MAX_ATTEMPTS}
          order by created_at limit ${limit} for update skip locked)
        returning id, user_id`),
    );
    const rows = ((claimed as { rows?: unknown[] }).rows ?? (claimed as unknown as unknown[])) as { id: string; user_id: string }[];
    let completed = 0;
    let failed = 0;
    for (const row of rows) {
      const outcome = yield* Effect.exit(
        Effect.gen(function* () {
          const account = yield* accountOf(row.user_id);
          if (!account) return yield* new NotFoundError({ entity: "user", id: row.user_id });
          const document = yield* buildPersonalDataDocument({ id: account.id, email: account.email }, 100_000);
          const bytes = new TextEncoder().encode(JSON.stringify(document));
          const key = `privacy/${account.id}/${row.id}-${randomUUID()}.json`;
          yield* privateStorage().put(key, bytes, { contentType: "application/json" });
          const expiresAt = new Date(Date.now() + settings.retention.personalDataExportHours * 3_600_000);
          yield* dbTry("privacy.request.complete", () =>
            getDrizzle().update(personalDataRequests).set({ status: "completed", storageKey: key, bytes: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex"), rows: document.rows, completedAt: new Date(), expiresAt, lockedUntil: null, error: null }).where(eq(personalDataRequests.id, row.id)),
          );
          const { notify } = yield* Effect.promise(() => import("@/core/notifications/service"));
          const url = privacyDownloadPath(row.id, account.id, expiresAt);
          const sent = yield* notify({ userId: account.id, organizationId: null, module: "core", type: "PERSONAL_DATA_READY", category: "system", actorId: null, resourceType: "personal_data_request", resourceId: row.id, data: { url, rows: document.rows, expiresAt: expiresAt.toISOString().slice(0, 16).replace("T", " ") + " UTC" }, dedupeKey: `privacy:ready:${row.id}` }).pipe(Effect.orElseSucceed(() => null));
          if (sent) yield* dbTry("privacy.request.emailed", () => getDrizzle().update(personalDataRequests).set({ emailed: true }).where(eq(personalDataRequests.id, row.id))).pipe(Effect.orElseSucceed(() => undefined));
        }),
      );
      if (outcome._tag === "Success") completed++;
      else {
        failed++;
        yield* dbTry("privacy.request.fail", () =>
          getDrizzle().update(personalDataRequests).set({ status: sql`case when attempts >= ${MAX_ATTEMPTS} then 'failed' else 'queued' end`, lockedUntil: null, error: "EXPORT_FAILED" }).where(eq(personalDataRequests.id, row.id)),
        ).pipe(Effect.orElseSucceed(() => undefined));
        yield* Effect.logError("[privacy] export failed", outcome.cause);
      }
    }
    return { claimed: rows.length, completed, failed };
  });

/** Ménage : fichiers expirés supprimés, statut `expired`. */
export const expirePersonalDataExports = Effect.gen(function* () {
  const due = yield* dbTry("privacy.expire.list", () =>
    getDrizzle().select({ id: personalDataRequests.id, storageKey: personalDataRequests.storageKey }).from(personalDataRequests).where(and(eq(personalDataRequests.status, "completed"), lt(personalDataRequests.expiresAt, new Date()))).limit(500),
  );
  for (const row of due) {
    if (row.storageKey) yield* privateStorage().remove(row.storageKey).pipe(Effect.orElseSucceed(() => undefined));
    yield* dbTry("privacy.expire.mark", () => getDrizzle().update(personalDataRequests).set({ status: "expired", storageKey: null }).where(eq(personalDataRequests.id, row.id)));
  }
  return due.length;
});

/** Téléchargement : jeton signé + session du même utilisateur. */
export const downloadPersonalDataExport = (requestId: string, token: string, sessionUserId: string | null | undefined) =>
  Effect.gen(function* () {
    if (!sessionUserId) return yield* new UnauthorizedError({ reason: "session required" });
    yield* verifyDownloadToken(signingSecret(), token, { jobId: requestId, userId: sessionUserId, nowSeconds: Math.floor(Date.now() / 1000) }, PRIVACY_DOWNLOAD_DOMAIN);
    const [row] = yield* dbTry("privacy.download.get", () => getDrizzle().select().from(personalDataRequests).where(and(eq(personalDataRequests.id, requestId), eq(personalDataRequests.userId, sessionUserId))).limit(1));
    if (!row || row.status !== "completed" || !row.storageKey || (row.expiresAt && row.expiresAt.getTime() < Date.now())) return yield* new NotFoundError({ entity: "personal_data_request", id: requestId });
    const bytes = yield* privateStorage().get(row.storageKey);
    yield* logAuditEventEffect({ userId: sessionUserId, action: "USER_DATA_EXPORT", resource: "data_export", resourceId: requestId, metadata: { mode: "download", bytes: bytes.byteLength } });
    return bytes;
  });
