import { Effect } from 'effect';
import { z } from 'astro/zod';
import { apiRoute } from '@/lib/effect/http';
import { jsonResponse, resolveOrgApiContext } from '@/core/tenancy/api-guard';
import { listOrgWithdrawals, updateWithdrawalStatus } from '@/core/tenancy/withdrawal';
import { WITHDRAWAL_STATUSES } from '@/core/tenancy/withdrawal.schema';

export const prerender = false;

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(WITHDRAWAL_STATUSES),
});

export const GET = apiRoute(({ params, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug, { shop: ['read'] });
    if (ctx instanceof Response) return ctx;
    const withdrawals = yield* listOrgWithdrawals(ctx.org.id);
    return jsonResponse({ withdrawals });
  }),
);

export const PATCH = apiRoute(({ params, request, locals }) =>
  Effect.gen(function* () {
    const ctx = yield* resolveOrgApiContext(locals.user, params.slug, { shop: ['update'] });
    if (ctx instanceof Response) return ctx;
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'INVALID_INPUT' }, 400);
    const updated = yield* updateWithdrawalStatus(ctx.org.id, parsed.data.id, parsed.data.status, ctx.userId);
    return jsonResponse({ ok: true, withdrawal: updated });
  }),
);
