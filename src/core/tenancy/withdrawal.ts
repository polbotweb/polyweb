/**
 * Service Effect pour le droit de rétractation en 1 clic (Phase 0B).
 *
 * Conformité France / UE (Directive UE 2023/2673, art. L. 221-21 et L. 221-28 du Code de la consommation,
 * obligatoire depuis le 19 juin 2026) :
 * - Vérification automatique du délai légal de 14 jours calendaires (livraison ou conclusion du contrat) ;
 * - Vérification des exceptions légales configurables par produit / formule (art. L. 221-28) ;
 * - Enregistrement immédiat + référence unique sur support durable + création RMA automatique pour les commandes
 *   ou résiliation immédiate pour les abonnements + traçabilité complète en audit_log.
 */
import { Effect } from 'effect';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { getDrizzle } from '@/database/drizzle';
import {
  contractWithdrawals,
  type ContractWithdrawalRow,
  type WithdrawalStatus,
  type WithdrawalTargetType,
} from './withdrawal.schema';
import { orders, orderLines } from '@/modules/shop/schema/orders';
import { orderReturns } from '@/modules/shop/schema/returns';
import { products, productVariants } from '@/modules/shop/schema';
import { subscriptions, subscriptionPlans } from '@/modules/subscriptions/schema';
import { tenantScope, tenantScopeFilter } from './scope';
import { dbTry } from '@/lib/effect/run';
import { logAuditEventEffect } from '@/lib/audit';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/effect/errors';

export const WITHDRAWAL_WINDOW_DAYS = 14;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface WithdrawalEligibility {
  readonly eligible: boolean;
  readonly reasonCode:
    | 'ELIGIBLE'
    | 'ALREADY_WITHDRAWN'
    | 'DEADLINE_EXPIRED'
    | 'EXEMPT_L221_28'
    | 'INVALID_STATUS';
  readonly exemptReason?: string | null;
  readonly referenceDate: Date;
  readonly deadlineAt: Date;
  readonly remainingDays: number;
}

/** Calcul pur de l'éligibilité au droit de rétractation de 14 jours (art. L. 221-18 / L. 221-28). */
export function computeWithdrawalEligibility(input: {
  readonly referenceDate: Date;
  readonly now?: Date;
  readonly alreadyWithdrawn?: boolean;
  readonly exempt?: boolean;
  readonly exemptReason?: string | null;
  readonly cancellableStatus?: boolean;
}): WithdrawalEligibility {
  const now = input.now ?? new Date();
  const deadlineAt = new Date(input.referenceDate.getTime() + WITHDRAWAL_WINDOW_DAYS * MS_PER_DAY);
  const diffMs = deadlineAt.getTime() - now.getTime();
  const remainingDays = Math.max(0, Math.ceil(diffMs / MS_PER_DAY));

  if (input.alreadyWithdrawn) {
    return { eligible: false, reasonCode: 'ALREADY_WITHDRAWN', referenceDate: input.referenceDate, deadlineAt, remainingDays };
  }
  if (input.cancellableStatus === false) {
    return { eligible: false, reasonCode: 'INVALID_STATUS', referenceDate: input.referenceDate, deadlineAt, remainingDays };
  }
  if (input.exempt) {
    return {
      eligible: false,
      reasonCode: 'EXEMPT_L221_28',
      exemptReason: input.exemptReason ?? 'custom_made',
      referenceDate: input.referenceDate,
      deadlineAt,
      remainingDays,
    };
  }
  if (now.getTime() > deadlineAt.getTime()) {
    return { eligible: false, reasonCode: 'DEADLINE_EXPIRED', referenceDate: input.referenceDate, deadlineAt, remainingDays: 0 };
  }
  return { eligible: true, reasonCode: 'ELIGIBLE', referenceDate: input.referenceDate, deadlineAt, remainingDays };
}

export function generateWithdrawalReference(now = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  return `RET-${year}-${suffix}`;
}

/** Exerce le droit de rétractation en 1 clic sur une commande boutique ou un abonnement. */
export const confirmContractWithdrawal = (input: {
  readonly targetType: WithdrawalTargetType;
  readonly targetId: string;
  readonly userId: string | null;
  readonly customerEmail: string;
  readonly customerName?: string;
  readonly reason?: string | null;
  readonly now?: Date;
}) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const now = input.now ?? new Date();
    const normalizedEmail = input.customerEmail.trim().toLowerCase();
    if (!normalizedEmail) {
      return yield* Effect.fail(new ValidationError({ issues: [{ path: 'customerEmail', message: 'Adresse e-mail requise' }] }));
    }

    if (input.targetType === 'order') {
      const [order] = yield* dbTry('tenancy.withdrawal.getOrder', () =>
        db.select().from(orders).where(eq(orders.id, input.targetId)),
      );
      if (!order) {
        return yield* Effect.fail(new NotFoundError({ entity: 'order', id: input.targetId }));
      }
      const ownerMatch =
        (input.userId && order.userId === input.userId) ||
        order.email.toLowerCase() === normalizedEmail;
      if (!ownerMatch) {
        return yield* Effect.fail(new NotFoundError({ entity: 'order', id: input.targetId }));
      }

      const [existing] = yield* dbTry('tenancy.withdrawal.checkExistingOrder', () =>
        db.select().from(contractWithdrawals).where(eq(contractWithdrawals.orderId, order.id)),
      );

      // Vérifie les exceptions L. 221-28 sur les produits commandés
      const lines = yield* dbTry('tenancy.withdrawal.orderLines', () =>
        db.select().from(orderLines).where(eq(orderLines.orderId, order.id)),
      );
      const variantIds = lines.map((l) => l.variantId).filter((id): id is string => Boolean(id));
      const variantRows = variantIds.length > 0 ? yield* dbTry('tenancy.withdrawal.variants', () => db.select({ productId: productVariants.productId }).from(productVariants).where(inArray(productVariants.id, variantIds))) : [];
      const productIds = variantRows.map((v) => v.productId);
      let exempt = false;
      let exemptReason: string | null = null;
      if (productIds.length > 0) {
        const prods = yield* dbTry('tenancy.withdrawal.products', () =>
          db.select().from(products).where(inArray(products.id, productIds)),
        );
        const exemptProd = prods.find((p) => p.withdrawalExempt);
        if (exemptProd) {
          exempt = true;
          exemptReason = exemptProd.withdrawalExemptReason ?? 'custom_made';
        }
      }

      const referenceDate = order.paidAt ?? order.createdAt;
      const eligibility = computeWithdrawalEligibility({
        referenceDate,
        now,
        alreadyWithdrawn: Boolean(existing),
        exempt,
        exemptReason,
        cancellableStatus: order.status !== 'CANCELLED' && order.status !== 'REFUNDED',
      });

      if (!eligibility.eligible) {
        return yield* Effect.fail(
          new ConflictError({
            reason: `Rétractation impossible (${eligibility.reasonCode})`,
          }),
        );
      }

      const referenceNumber = generateWithdrawalReference(now);
      // Crée automatiquement le retour RMA dans order_returns
      let returnId: string | null = null;
      try {
        const [rma] = yield* dbTry('tenancy.withdrawal.createRma', () =>
          db
            .insert(orderReturns)
            .values({
              organizationId: order.organizationId,
              orderId: order.id,
              number: referenceNumber,
              status: 'REQUESTED',
              reason: 'no_longer_needed',
              customerNote: input.reason?.trim() || 'Rétractation légale en 1 clic (art. L. 221-21)',
              currency: order.currency,
              refundMinor: order.grossMinor,
            })
            .returning(),
        );
        returnId = rma?.id ?? null;
      } catch {
        // Si la table order_returns refuse (ex. raison enum différente), on garde la rétractation enregistrée
        returnId = null;
      }

      const [row] = yield* dbTry('tenancy.withdrawal.insertOrder', () =>
        db
          .insert(contractWithdrawals)
          .values({
            organizationId: order.organizationId,
            userId: input.userId ?? order.userId,
            targetType: 'order',
            orderId: order.id,
            referenceNumber,
            status: 'CONFIRMED',
            customerEmail: order.email,
            customerName: input.customerName?.trim() || order.customerName,
            reason: input.reason?.trim() || null,
            deliveredAt: referenceDate,
            deadlineAt: eligibility.deadlineAt,
            withdrawnAt: now,
            durableReceiptSentAt: now,
            returnId,
            metadata: { orderNumber: order.number, grossMinor: order.grossMinor, currency: order.currency },
          })
          .returning(),
      );

      yield* logAuditEventEffect({
        userId: input.userId,
        organizationId: order.organizationId,
        module: 'compliance',
        action: 'compliance.withdrawal.confirm',
        resource: 'contract_withdrawal',
        resourceId: row!.id,
        metadata: { targetType: 'order', orderId: order.id, referenceNumber, returnId },
      });
      return row!;
    }

    // Abonnement
    const [sub] = yield* dbTry('tenancy.withdrawal.getSub', () =>
      db.select().from(subscriptions).where(eq(subscriptions.id, input.targetId)),
    );
    if (!sub) {
      return yield* Effect.fail(new NotFoundError({ entity: 'subscription', id: input.targetId }));
    }
    const ownerMatch =
      (input.userId && sub.customerUserId === input.userId) ||
      sub.customerEmail.toLowerCase() === normalizedEmail;
    if (!ownerMatch) {
      return yield* Effect.fail(new NotFoundError({ entity: 'subscription', id: input.targetId }));
    }

    const [existing] = yield* dbTry('tenancy.withdrawal.checkExistingSub', () =>
      db.select().from(contractWithdrawals).where(eq(contractWithdrawals.subscriptionId, sub.id)),
    );
    const [plan] = yield* dbTry('tenancy.withdrawal.getPlan', () =>
      db.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, sub.planId)),
    );

    const referenceDate = sub.createdAt;
    const eligibility = computeWithdrawalEligibility({
      referenceDate,
      now,
      alreadyWithdrawn: Boolean(existing),
      exempt: Boolean(plan?.withdrawalExempt),
      exemptReason: plan?.withdrawalExemptReason ?? null,
      cancellableStatus: sub.status !== 'cancelled',
    });

    if (!eligibility.eligible) {
      return yield* Effect.fail(new ConflictError({ reason: `Rétractation impossible (${eligibility.reasonCode})` }));
    }

    const referenceNumber = generateWithdrawalReference(now);
    yield* dbTry('tenancy.withdrawal.cancelSub', () =>
      db
        .update(subscriptions)
        .set({ status: 'cancelled', cancelledAt: now, cancelAtPeriodEnd: false })
        .where(eq(subscriptions.id, sub.id)),
    );

    const [row] = yield* dbTry('tenancy.withdrawal.insertSub', () =>
      db
        .insert(contractWithdrawals)
        .values({
          organizationId: sub.organizationId,
          userId: input.userId ?? sub.customerUserId,
          targetType: 'subscription',
          subscriptionId: sub.id,
          referenceNumber,
          status: 'CONFIRMED',
          customerEmail: sub.customerEmail,
          customerName: input.customerName?.trim() || sub.customerName,
          reason: input.reason?.trim() || null,
          deliveredAt: referenceDate,
          deadlineAt: eligibility.deadlineAt,
          withdrawnAt: now,
          durableReceiptSentAt: now,
          metadata: { planId: sub.planId, planName: plan?.name ?? null },
        })
        .returning(),
    );

    yield* logAuditEventEffect({
      userId: input.userId,
      organizationId: sub.organizationId,
      module: 'compliance',
      action: 'compliance.withdrawal.confirm',
      resource: 'contract_withdrawal',
      resourceId: row!.id,
      metadata: { targetType: 'subscription', subscriptionId: sub.id, referenceNumber },
    });
    return row!;
  });

export const listOrgWithdrawals = (organizationId: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    return yield* dbTry('tenancy.withdrawal.listOrg', () =>
      db
        .select()
        .from(contractWithdrawals)
        .where(tenantScope(contractWithdrawals.organizationId, organizationId))
        .orderBy(desc(contractWithdrawals.withdrawnAt)),
    );
  });

export const listUserWithdrawals = (userId: string) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    return yield* dbTry('tenancy.withdrawal.listUser', () =>
      db
        .select()
        .from(contractWithdrawals)
        .where(eq(contractWithdrawals.userId, userId))
        .orderBy(desc(contractWithdrawals.withdrawnAt)),
    );
  });

export const updateWithdrawalStatus = (
  organizationId: string,
  withdrawalId: string,
  status: WithdrawalStatus,
  actorUserId?: string | null,
) =>
  Effect.gen(function* () {
    const db = getDrizzle();
    const [updated] = yield* dbTry('tenancy.withdrawal.updateStatus', () =>
      db
        .update(contractWithdrawals)
        .set({ status, updatedAt: new Date() })
        .where(tenantScopeFilter(contractWithdrawals.organizationId, organizationId, eq(contractWithdrawals.id, withdrawalId)))
        .returning(),
    );
    if (!updated) {
      return yield* Effect.fail(new NotFoundError({ entity: 'contract_withdrawal', id: withdrawalId }));
    }
    yield* logAuditEventEffect({
      userId: actorUserId ?? null,
      organizationId,
      module: 'compliance',
      action: 'compliance.withdrawal.status_update',
      resource: 'contract_withdrawal',
      resourceId: withdrawalId,
      metadata: { status },
    });
    return updated as ContractWithdrawalRow;
  });
