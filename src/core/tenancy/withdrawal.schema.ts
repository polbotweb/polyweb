/**
 * Schéma Drizzle pour le droit de rétractation en 1 clic (Phase 0B).
 * Conformité Directive UE 2023/2673 / art. L. 221-21 Code de la consommation (obligatoire depuis le 19 juin 2026).
 */
import { pgTable, text, timestamp, jsonb, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organization, user } from '@/database/schemas/auth.schema';

export const WITHDRAWAL_TARGET_TYPES = ['order', 'subscription'] as const;
export type WithdrawalTargetType = (typeof WITHDRAWAL_TARGET_TYPES)[number];

export const WITHDRAWAL_STATUSES = ['CONFIRMED', 'PROCESSED', 'REJECTED'] as const;
export type WithdrawalStatus = (typeof WITHDRAWAL_STATUSES)[number];

export const WITHDRAWAL_EXEMPT_REASONS = [
  'custom_made',
  'perishable',
  'hygiene_unsealed',
  'digital_started',
  'service_completed',
  'press_periodical',
  'leisure_dated',
] as const;
export type WithdrawalExemptReason = (typeof WITHDRAWAL_EXEMPT_REASONS)[number];

export const contractWithdrawals = pgTable(
  'contract_withdrawals',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    organizationId: text('organization_id').references(() => organization.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    targetType: text('target_type').$type<WithdrawalTargetType>().notNull(),
    orderId: text('order_id'),
    subscriptionId: text('subscription_id'),
    /** Référence unique de l'accusé de réception sur support durable (ex. RET-2026-XXXXXX). */
    referenceNumber: text('reference_number').notNull(),
    status: text('status').$type<WithdrawalStatus>().notNull().default('CONFIRMED'),
    customerEmail: text('customer_email').notNull(),
    customerName: text('customer_name').notNull(),
    reason: text('reason'),
    /** Date de livraison ou conclusion du contrat ayant fait courir le délai de 14 jours. */
    deliveredAt: timestamp('delivered_at'),
    /** Date limite légale (deliveredAt + 14 jours calendaires). */
    deadlineAt: timestamp('deadline_at').notNull(),
    /** Date/heure exacte de la confirmation de rétractation par le consommateur. */
    withdrawnAt: timestamp('withdrawn_at').defaultNow().notNull(),
    /** Accusé de réception généré (support durable, e-mail outbox + référence). */
    durableReceiptSentAt: timestamp('durable_receipt_sent_at'),
    /** Retour RMA créé automatiquement pour une commande boutique. */
    returnId: text('return_id'),
    /** Remboursement associé (core/refunds). */
    refundId: text('refund_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('contract_withdrawals_ref_uidx').on(t.referenceNumber),
    index('contract_withdrawals_org_idx').on(t.organizationId),
    index('contract_withdrawals_user_idx').on(t.userId),
    index('contract_withdrawals_order_idx').on(t.orderId),
    index('contract_withdrawals_sub_idx').on(t.subscriptionId),
  ],
);

export type ContractWithdrawalRow = typeof contractWithdrawals.$inferSelect;
export type NewContractWithdrawalRow = typeof contractWithdrawals.$inferInsert;
