/**
 * Alertes internes d'exploitation (H12, H9) : notification in-app aux administrateurs plateforme
 * (rôle `admin`, non bannis). Dédupliquée par `dedupeKey` ; ne lève jamais (best effort).
 */
import { and, eq, or, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { getDrizzle } from "@database/drizzle";
import { user } from "@database/schemas/auth.schema";
import { dbTry } from "@/lib/effect/run";

export const notifyPlatformAdmins = (input: { readonly type: string; readonly resourceType: string; readonly resourceId: string; readonly data: Record<string, unknown>; readonly dedupeKey: string }) =>
  Effect.gen(function* () {
    const admins = yield* dbTry("ops.alerts.admins", () =>
      getDrizzle().select({ id: user.id }).from(user).where(and(eq(user.role, "admin"), or(isNull(user.banned), eq(user.banned, false)))).limit(50),
    );
    const { notify } = yield* Effect.promise(() => import("@/core/notifications/service"));
    yield* Effect.forEach(admins, (a) =>
      notify({ userId: a.id, organizationId: null, module: "core", type: input.type, category: "system", actorId: null, resourceType: input.resourceType, resourceId: input.resourceId, data: input.data, dedupeKey: `${input.dedupeKey}:${a.id}` }).pipe(Effect.orElseSucceed(() => null)),
    );
    return admins.length;
  }).pipe(Effect.orElseSucceed(() => 0));
