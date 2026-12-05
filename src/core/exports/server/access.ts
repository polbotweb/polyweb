/**
 * Contrôle d'accès des exports / imports / recherche (E10, S6) — tenant-aware :
 * administrateur global → tout ; organisation → propriétaire / administrateur de CETTE organisation
 * ou rôle dynamique (core `permissions/tenant`) ; plateforme (`organizationId = null`) → RBAC global.
 * Toute erreur vaut refus. Aucun identifiant d'organisation ne vient du client : l'appelant le
 * tire de la session (page admin : plateforme ; page d'organisation : slug vérifié par adhésion).
 */
import { Effect } from "effect";
import { isGlobalAdmin, tenantPermission, type PermissionSet } from "@/core/permissions/tenant";
import { ForbiddenError, UnauthorizedError } from "@/lib/effect/errors";

export interface AccessUser {
  readonly id: string;
  readonly role?: string | null;
  readonly banned?: boolean | null;
}

const platformCan = (user: AccessUser, permissions: PermissionSet) =>
  Effect.tryPromise(async () => {
    const { auth } = await import("@/lib/auth");
    const result = await auth.api.userHasPermission({ body: { userId: user.id, permissions: Object.fromEntries(Object.entries(permissions).map(([k, v]) => [k, [...v]])) } });
    return result.success;
  }).pipe(Effect.orElseSucceed(() => false));

/** Vrai si `user` a `permissions` dans le tenant `organizationId` (`null` = plateforme). */
export const userCan = (user: AccessUser | null | undefined, organizationId: string | null, permissions: PermissionSet): Effect.Effect<boolean> => {
  if (!user || user.banned) return Effect.succeed(false);
  if (isGlobalAdmin(user as never)) return Effect.succeed(true);
  if (organizationId === null) return platformCan(user, permissions);
  return tenantPermission(user as never, organizationId, permissions).pipe(
    Effect.map((decision) => decision.allowed),
    Effect.orElseSucceed(() => false),
  );
};

/** Plusieurs contrôles en une fois (cache local à la requête). */
export const userCanMany = (user: AccessUser | null | undefined, organizationId: string | null, checks: Readonly<Record<string, PermissionSet>>) =>
  Effect.forEach(Object.entries(checks), ([key, perms]) => userCan(user, organizationId, perms).pipe(Effect.map((ok) => [key, ok] as const)), { concurrency: 4 }).pipe(
    Effect.map((entries) => Object.fromEntries(entries) as Record<string, boolean>),
  );

/** Cache court (60 s) des permissions effectives pour la recherche (S6). */
const cache = new Map<string, { readonly at: number; readonly value: boolean }>();
export const userCanCached = (user: AccessUser | null | undefined, organizationId: string | null, permissions: PermissionSet, ttlMs = 60_000): Effect.Effect<boolean> => {
  if (!user) return Effect.succeed(false);
  const key = `${user.id}|${organizationId ?? ""}|${JSON.stringify(permissions)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return Effect.succeed(hit.value);
  return userCan(user, organizationId, permissions).pipe(Effect.tap((value) => Effect.sync(() => {
    if (cache.size > 5_000) cache.clear();
    cache.set(key, { at: Date.now(), value });
  })));
};
export const clearAccessCacheForTests = () => cache.clear();

/** Exige une session et `permissions` dans le tenant ; sinon 401 / 403. */
export const requirePermission = (user: AccessUser | null | undefined, organizationId: string | null, permissions: PermissionSet) =>
  Effect.gen(function* () {
    if (!user) return yield* new UnauthorizedError({ reason: "session required" });
    if (!(yield* userCan(user, organizationId, permissions))) return yield* new ForbiddenError({ reason: `missing ${JSON.stringify(permissions)}` });
    return user;
  });
