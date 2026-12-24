import { Effect } from 'effect';
import { z } from 'astro/zod';
import { apiRoute } from '@/lib/effect/http';
import { jsonResponse, resolveOrgApiContext } from '@/core/tenancy/api-guard';
import {
  BUSINESS_ROLE_SECTORS,
  installBusinessRolePreset,
  installSectorRolePack,
  listBusinessRolePresets,
} from '@/core/tenancy/business-roles';

export const prerender = false;

const installSchema = z.object({
  presetKey: z.string().min(1).optional(),
  sector: z.enum(BUSINESS_ROLE_SECTORS).optional(),
  customRoleSlug: z.string().trim().min(1).max(80).optional(),
  customPermissions: z.record(z.string(), z.array(z.string())).optional(),
});

export const GET = apiRoute(({ params, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    return jsonResponse({ presets: listBusinessRolePresets() });
  }),
);

export const POST = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug);
    if (ctx instanceof Response) return ctx;
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = installSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'INVALID_INPUT', issues: parsed.error.issues }, 400);
    if (parsed.data.sector && !parsed.data.presetKey) {
      const roles = yield* installSectorRolePack(ctx.org.id, parsed.data.sector, ctx.userId);
      return jsonResponse({ ok: true, count: roles.length, roles }, 201);
    }
    if (!parsed.data.presetKey) return jsonResponse({ error: 'PRESET_OR_SECTOR_REQUIRED' }, 400);
    const role = yield* installBusinessRolePreset({
      organizationId: ctx.org.id,
      presetKey: parsed.data.presetKey,
      customRoleSlug: parsed.data.customRoleSlug,
      customPermissions: parsed.data.customPermissions,
      actorUserId: ctx.userId,
    });
    return jsonResponse({ ok: true, role }, 201);
  }),
);
