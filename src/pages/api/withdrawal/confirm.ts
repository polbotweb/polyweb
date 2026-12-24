/**
 * Endpoint public / portail de confirmation de rétractation en 1 clic (art. L. 221-21 C. conso, 19 juin 2026).
 */
import { Effect } from 'effect';
import { z } from 'astro/zod';
import { apiRoute } from '@/lib/effect/http';
import { jsonResponse } from '@/core/tenancy/api-guard';
import { confirmContractWithdrawal } from '@/core/tenancy/withdrawal';
import { WITHDRAWAL_TARGET_TYPES } from '@/core/tenancy/withdrawal.schema';

export const prerender = false;

const confirmSchema = z.object({
  targetType: z.enum(WITHDRAWAL_TARGET_TYPES),
  targetId: z.string().trim().min(1).max(120),
  customerEmail: z.string().trim().email().optional(),
  customerName: z.string().trim().max(160).optional(),
  reason: z.string().trim().max(500).optional().nullable(),
});

export const POST = apiRoute(({ request, locals }) =>
  Effect.gen(function* () {
    const body = yield* Effect.tryPromise(() => request.json() as Promise<unknown>).pipe(Effect.orElseSucceed(() => ({})));
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: 'INVALID_INPUT', issues: parsed.error.issues }, 400);
    const email = parsed.data.customerEmail ?? locals.user?.email;
    if (!email) return jsonResponse({ error: 'EMAIL_REQUIRED' }, 400);
    const withdrawal = yield* confirmContractWithdrawal({
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      userId: locals.user?.id ?? null,
      customerEmail: email,
      customerName: parsed.data.customerName ?? locals.user?.name,
      reason: parsed.data.reason ?? null,
    });
    return jsonResponse({
      ok: true,
      withdrawal,
      durableReceipt: {
        referenceNumber: withdrawal.referenceNumber,
        withdrawnAt: withdrawal.withdrawnAt,
        deadlineAt: withdrawal.deadlineAt,
        returnId: withdrawal.returnId,
      },
    }, 201);
  }),
);
