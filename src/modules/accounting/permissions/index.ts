import type { ActionAPIContext } from "astro:actions";
import { Effect } from "effect";
import { hasTenantPermissionEffect, type Permissions } from "@/lib/auth-guards";
import { requireTenantPermission } from "@/lib/effect/action";
import type { ACCOUNTING_ACTIONS } from "./statements";

export type AccountingPermission = (typeof ACCOUNTING_ACTIONS)[number];

export const requireAccountingPermission = (
  context: ActionAPIContext,
  permissions: readonly AccountingPermission[],
  organizationId: string | null,
) => requireTenantPermission(context, { accounting: [...permissions] }, organizationId);

export const hasAccountingPermissionEffect = (
  context: Pick<ActionAPIContext, "locals">,
  permissions: readonly AccountingPermission[],
  organizationId?: string | null,
): Effect.Effect<boolean> => {
  const perms = { accounting: [...permissions] } as Permissions;
  const scopedOrg = organizationId !== undefined ? organizationId : (context.locals.orgAdmin?.organizationId ?? null);
  return hasTenantPermissionEffect(context, perms, scopedOrg);
};
