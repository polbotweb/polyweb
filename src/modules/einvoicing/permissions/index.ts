import type { ActionAPIContext } from "astro:actions";
import { Effect } from "effect";
import { hasTenantPermissionEffect, type Permissions } from "@/lib/auth-guards";
import { requireTenantPermission } from "@/lib/effect/action";
import type { EINVOICING_ACTIONS } from "./statements";

export type EInvoicingPermission = (typeof EINVOICING_ACTIONS)[number];

export const requireEInvoicingPermission = (
  context: ActionAPIContext,
  permissions: readonly EInvoicingPermission[],
  organizationId: string | null,
) => requireTenantPermission(context, { einvoicing: [...permissions] }, organizationId);

export const hasEInvoicingPermissionEffect = (
  context: Pick<ActionAPIContext, "locals">,
  permissions: readonly EInvoicingPermission[],
  organizationId?: string | null,
): Effect.Effect<boolean> => {
  const perms = { einvoicing: [...permissions] } as Permissions;
  const scopedOrg = organizationId !== undefined ? organizationId : (context.locals.orgAdmin?.organizationId ?? null);
  return hasTenantPermissionEffect(context, perms, scopedOrg);
};
