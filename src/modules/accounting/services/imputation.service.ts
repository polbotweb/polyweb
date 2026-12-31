/**
 * Moteur d'imputation comptable automatique (idempotent, Effect) :
 * génère automatiquement des écritures équilibrées (débit === crédit) à partir des modules
 * `sales` (factures, avoirs, règlements), `shop` (commandes, remboursements),
 * `purchasing` (factures fournisseurs) et `banking` (écritures bancaires).
 *
 * Respecte le régime TVA de l'organisation (franchise 293 B, exonéré art. 261, normal/simplifié)
 * et le réglage `autoPostEntries` (validation directe ou en brouillon).
 */
import { Effect } from "effect";
import { and, asc, eq, gte, inArray, isNull, lte, type SQL } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import { dbTry } from "@/lib/effect/run";
import { dbTransaction } from "@/lib/effect/transaction";
import { onEvent } from "@/core/events";
import { accountingConfig } from "@/core/accounting/service";
import { sales, salesPayments } from "@/modules/sales/schema";
import { orders } from "@/modules/shop/schema/orders";
import { refunds } from "@database/schemas/refunds.schema";
import { purchasingInvoices } from "@/modules/purchasing/schema/extended";
import { bankLedgerEntries, bankLedgerLines } from "@/modules/banking/schema";
import { accountingEntries, fiscalYears, type EntrySourceModule } from "../schema";
import { createEntryInTx, type EntryLineInput } from "./entry.service";

const tenantEq = (col: Parameters<typeof eq>[0], orgId: string | null): SQL =>
  orgId === null ? isNull(col) : eq(col, orgId);

const sanitizeAux = (prefix: string, name: string) => {
  const clean = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 12);
  return `${prefix}${clean || "DIVERS"}`;
};

const alreadyImported = (
  organizationId: string | null,
  sourceModule: EntrySourceModule,
  sourceId: string,
) =>
  dbTry("accounting.imputation.exists", () =>
    getDrizzle().select({ id: accountingEntries.id }).from(accountingEntries)
      .where(and(
        tenantEq(accountingEntries.organizationId, organizationId),
        eq(accountingEntries.sourceModule, sourceModule),
        eq(accountingEntries.sourceId, sourceId),
      ))
      .limit(1)
      .then((r) => r.length > 0),
  );

export const imputationService = {
  /** Synchronise de façon idempotente toutes les pièces non encore comptabilisées sur un exercice. */
  syncFiscalYear: (organizationId: string | null, fiscalYearId: string, actorId: string | null) =>
    Effect.gen(function* () {
      const db = getDrizzle();
      const [fy] = yield* dbTry("accounting.sync.fy", () =>
        db.select().from(fiscalYears)
          .where(and(tenantEq(fiscalYears.organizationId, organizationId), eq(fiscalYears.id, fiscalYearId)))
          .limit(1),
      );
      if (!fy || fy.status === "CLOSED") return { created: 0, skipped: 0, bySource: { sales: 0, shop: 0, purchasing: 0, banking: 0 } };

      const cfg = yield* accountingConfig(organizationId);
      const isNoVat = cfg.general.vatRegime === "franchise_293b" || cfg.general.vatRegime === "exempt";
      let created = 0;
      let skipped = 0;
      const bySource = { sales: 0, shop: 0, purchasing: 0, banking: 0 };

      // 1. Factures & avoirs Sales (émis / envoyés / payés)
      const salesDocs = yield* dbTry("accounting.sync.sales", () =>
        db.select().from(sales)
          .where(and(
            tenantEq(sales.organizationId, organizationId),
            inArray(sales.kind, ["invoice", "credit_note"]),
            inArray(sales.status, ["ISSUED", "SENT", "PAID", "PARTIALLY_PAID"]),
          )),
      );
      for (const doc of salesDocs) {
        const entryDate = doc.issueDate ?? doc.createdAt.toISOString().slice(0, 10);
        if (entryDate < fy.startDate || entryDate > fy.endDate) continue;
        const sourceId = `sales_doc:${doc.id}`;
        if (yield* alreadyImported(organizationId, "sales", sourceId)) { skipped++; continue; }

        const gross = doc.grossBaseMinor ?? doc.grossMinor;
        const net = doc.netBaseMinor ?? doc.netMinor;
        const tax = isNoVat ? 0 : (doc.taxBaseMinor ?? doc.taxMinor);
        const effNet = isNoVat ? gross : net;
        if (gross <= 0) continue;

        const isCredit = doc.kind === "credit_note";
        const aux = sanitizeAux("CLI-", doc.customerName);
        const pieceRef = doc.number ?? doc.slug;
        const label = `${isCredit ? "Avoir" : "Facture"} ${pieceRef} — ${doc.customerName}`;
        const lines: EntryLineInput[] = [
          {
            accountCode: cfg.roles.receivable.code,
            accountLabel: cfg.roles.receivable.label,
            auxAccount: aux,
            auxLabel: doc.customerName,
            label,
            debitMinor: isCredit ? 0 : gross,
            creditMinor: isCredit ? gross : 0,
            dueDate: doc.dueDate ?? null,
          },
          {
            accountCode: cfg.roles.revenue.code,
            accountLabel: cfg.roles.revenue.label,
            label,
            debitMinor: isCredit ? effNet : 0,
            creditMinor: isCredit ? 0 : effNet,
          },
        ];
        if (tax > 0) {
          lines.push({
            accountCode: cfg.roles.vatCollected.code,
            accountLabel: cfg.roles.vatCollected.label,
            label: `TVA ${label}`,
            debitMinor: isCredit ? tax : 0,
            creditMinor: isCredit ? 0 : tax,
          });
        }
        yield* dbTransaction("accounting.sync.salesEntry", (tx) =>
          createEntryInTx(tx, organizationId, {
            fiscalYearId: fy.id,
            journalCode: cfg.journals.sales.code,
            journalLabel: cfg.journals.sales.label,
            entryDate,
            pieceRef,
            pieceDate: entryDate,
            label,
            currency: cfg.general.defaultCurrency,
            sourceModule: "sales",
            sourceId,
            postImmediately: cfg.general.autoPostEntries,
            lines,
          }, actorId),
        );
        created++;
        bySource.sales++;
      }

      // 2. Règlements Sales (512 / 411)
      const payments = yield* dbTry("accounting.sync.salesPayments", () =>
        db.select().from(salesPayments).where(tenantEq(salesPayments.organizationId, organizationId)),
      );
      const salesById = new Map(salesDocs.map((d) => [d.id, d]));
      for (const pay of payments) {
        const entryDate = String(pay.paidAt).slice(0, 10);
        if (entryDate < fy.startDate || entryDate > fy.endDate) continue;
        const sourceId = `sales_pay:${pay.id}`;
        if (yield* alreadyImported(organizationId, "sales", sourceId)) { skipped++; continue; }
        const amt = pay.amountMinor;
        if (amt <= 0) continue;
        const doc = salesById.get(pay.documentId);
        const customerName = doc?.customerName ?? "Client";
        const aux = sanitizeAux("CLI-", customerName);
        const pieceRef = pay.reference ?? doc?.number ?? pay.id.slice(0, 8);
        const label = `Règlement ${pieceRef} — ${customerName}`;
        yield* dbTransaction("accounting.sync.salesPayEntry", (tx) =>
          createEntryInTx(tx, organizationId, {
            fiscalYearId: fy.id,
            journalCode: cfg.journals.bank.code,
            journalLabel: cfg.journals.bank.label,
            entryDate,
            pieceRef,
            pieceDate: entryDate,
            label,
            currency: cfg.general.defaultCurrency,
            sourceModule: "sales",
            sourceId,
            postImmediately: cfg.general.autoPostEntries,
            lines: [
              { accountCode: cfg.roles.bank.code, accountLabel: cfg.roles.bank.label, label, debitMinor: amt, creditMinor: 0 },
              { accountCode: cfg.roles.receivable.code, accountLabel: cfg.roles.receivable.label, auxAccount: aux, auxLabel: customerName, label, debitMinor: 0, creditMinor: amt },
            ],
          }, actorId),
        );
        created++;
        bySource.sales++;
      }

      // 3. Commandes Shop payées
      const shopOrders = yield* dbTry("accounting.sync.orders", () =>
        db.select().from(orders)
          .where(and(
            tenantEq(orders.organizationId, organizationId),
            inArray(orders.status, ["PAID", "SHIPPED", "DELIVERED"]),
          )),
      );
      for (const ord of shopOrders) {
        const entryDate = (ord.paidAt ?? ord.createdAt).toISOString().slice(0, 10);
        if (entryDate < fy.startDate || entryDate > fy.endDate) continue;
        const sourceId = `shop_order:${ord.id}`;
        if (yield* alreadyImported(organizationId, "shop", sourceId)) { skipped++; continue; }
        const gross = ord.grossMinor;
        const tax = isNoVat ? 0 : ord.taxMinor;
        const net = gross - tax;
        if (gross <= 0) continue;
        const customerName = ord.customerName || ord.email || "Client boutique";
        const aux = sanitizeAux("CLI-", customerName);
        const label = `Commande boutique ${ord.number} — ${customerName}`;
        const lines: EntryLineInput[] = [
          { accountCode: cfg.roles.paymentClearing.code, accountLabel: cfg.roles.paymentClearing.label, auxAccount: aux, auxLabel: customerName, label, debitMinor: gross, creditMinor: 0 },
          { accountCode: cfg.roles.revenue.code, accountLabel: cfg.roles.revenue.label, label, debitMinor: 0, creditMinor: net },
        ];
        if (tax > 0) {
          lines.push({ accountCode: cfg.roles.vatCollected.code, accountLabel: cfg.roles.vatCollected.label, label: `TVA ${label}`, debitMinor: 0, creditMinor: tax });
        }
        yield* dbTransaction("accounting.sync.orderEntry", (tx) =>
          createEntryInTx(tx, organizationId, {
            fiscalYearId: fy.id,
            journalCode: cfg.journals.sales.code,
            journalLabel: cfg.journals.sales.label,
            entryDate,
            pieceRef: ord.number,
            pieceDate: entryDate,
            label,
            currency: cfg.general.defaultCurrency,
            sourceModule: "shop",
            sourceId,
            postImmediately: cfg.general.autoPostEntries,
            lines,
          }, actorId),
        );
        created++;
        bySource.shop++;
      }

      // 4. Remboursements réussis
      const orgRefunds = yield* dbTry("accounting.sync.refunds", () =>
        db.select().from(refunds)
          .where(and(tenantEq(refunds.organizationId, organizationId), eq(refunds.status, "succeeded"))),
      );
      for (const ref of orgRefunds) {
        const entryDate = ref.createdAt.toISOString().slice(0, 10);
        if (entryDate < fy.startDate || entryDate > fy.endDate) continue;
        const sourceId = `refund:${ref.id}`;
        if (yield* alreadyImported(organizationId, "shop", sourceId)) { skipped++; continue; }
        if (ref.amount <= 0) continue;
        const label = `Remboursement ${ref.reference}`;
        yield* dbTransaction("accounting.sync.refundEntry", (tx) =>
          createEntryInTx(tx, organizationId, {
            fiscalYearId: fy.id,
            journalCode: cfg.journals.bank.code,
            journalLabel: cfg.journals.bank.label,
            entryDate,
            pieceRef: ref.reference.slice(0, 40),
            pieceDate: entryDate,
            label,
            currency: cfg.general.defaultCurrency,
            sourceModule: "shop",
            sourceId,
            postImmediately: cfg.general.autoPostEntries,
            lines: [
              { accountCode: cfg.roles.revenue.code, accountLabel: cfg.roles.revenue.label, label, debitMinor: ref.amount, creditMinor: 0 },
              { accountCode: cfg.roles.bank.code, accountLabel: cfg.roles.bank.label, label, debitMinor: 0, creditMinor: ref.amount },
            ],
          }, actorId),
        );
        created++;
        bySource.shop++;
      }

      // 5. Factures fournisseurs Purchasing (approuvées / payées)
      const supplierInvoices = yield* dbTry("accounting.sync.purchasing", () =>
        db.select().from(purchasingInvoices)
          .where(and(
            tenantEq(purchasingInvoices.organizationId, organizationId),
            inArray(purchasingInvoices.status, ["ISSUED", "PAID", "PARTIALLY_PAID"]),
          )),
      );
      for (const inv of supplierInvoices) {
        const entryDate = inv.issueDate ?? inv.createdAt.toISOString().slice(0, 10);
        if (entryDate < fy.startDate || entryDate > fy.endDate) continue;
        const sourceId = `purch_inv:${inv.id}`;
        if (yield* alreadyImported(organizationId, "purchasing", sourceId)) { skipped++; continue; }
        const gross = inv.grossBaseMinor ?? inv.grossMinor;
        const tax = isNoVat ? 0 : (inv.taxBaseMinor ?? inv.taxMinor);
        const net = isNoVat ? gross : (inv.netBaseMinor ?? inv.netMinor);
        if (gross <= 0) continue;
        const isCredit = inv.kind === "credit_note";
        const pieceRef = inv.supplierInvoiceNumber ?? inv.number ?? inv.slug;
        const label = `${isCredit ? "Avoir fournisseur" : "Facture fournisseur"} ${pieceRef} — ${inv.title}`;
        const aux = sanitizeAux("FOU-", inv.supplierId.slice(0, 10));
        const lines: EntryLineInput[] = [
          { accountCode: cfg.roles.expense.code, accountLabel: cfg.roles.expense.label, label, debitMinor: isCredit ? 0 : net, creditMinor: isCredit ? net : 0 },
          { accountCode: cfg.roles.payable.code, accountLabel: cfg.roles.payable.label, auxAccount: aux, auxLabel: inv.title, label, debitMinor: isCredit ? gross : 0, creditMinor: isCredit ? 0 : gross, dueDate: inv.dueDate ?? null },
        ];
        if (tax > 0) {
          lines.push({ accountCode: cfg.roles.vatDeductible.code, accountLabel: cfg.roles.vatDeductible.label, label: `TVA déductible ${pieceRef}`, debitMinor: isCredit ? 0 : tax, creditMinor: isCredit ? tax : 0 });
        }
        yield* dbTransaction("accounting.sync.purchEntry", (tx) =>
          createEntryInTx(tx, organizationId, {
            fiscalYearId: fy.id,
            journalCode: cfg.journals.purchases.code,
            journalLabel: cfg.journals.purchases.label,
            entryDate,
            pieceRef,
            pieceDate: entryDate,
            label,
            currency: cfg.general.defaultCurrency,
            sourceModule: "purchasing",
            sourceId,
            postImmediately: cfg.general.autoPostEntries,
            lines,
          }, actorId),
        );
        created++;
        bySource.purchasing++;
      }

      // 6. Grand livre banque (rapprochements, frais bancaires, écarts de change)
      const bankEntries = yield* dbTry("accounting.sync.banking", () =>
        db.select().from(bankLedgerEntries)
          .where(and(
            tenantEq(bankLedgerEntries.organizationId, organizationId),
            gte(bankLedgerEntries.date, fy.startDate),
            lte(bankLedgerEntries.date, fy.endDate),
          )),
      );
      for (const bEntry of bankEntries) {
        const sourceId = `bank_ledger:${bEntry.id}`;
        if (yield* alreadyImported(organizationId, "banking", sourceId)) { skipped++; continue; }
        const bLines = yield* dbTry("accounting.sync.bankLines", () =>
          db.select().from(bankLedgerLines).where(eq(bankLedgerLines.entryId, bEntry.id)).orderBy(asc(bankLedgerLines.id)),
        );
        if (bLines.length < 2) continue;
        const sumD = bLines.reduce((s, l) => s + l.debitMinor, 0);
        const sumC = bLines.reduce((s, l) => s + l.creditMinor, 0);
        if (sumD !== sumC || sumD <= 0) continue;
        yield* dbTransaction("accounting.sync.bankEntry", (tx) =>
          createEntryInTx(tx, organizationId, {
            fiscalYearId: fy.id,
            journalCode: bEntry.journalCode || cfg.journals.bank.code,
            journalLabel: bEntry.journalLabel || cfg.journals.bank.label,
            entryDate: bEntry.date,
            pieceRef: bEntry.pieceRef || bEntry.id.slice(0, 10),
            pieceDate: bEntry.date,
            label: bEntry.label,
            currency: cfg.general.defaultCurrency,
            sourceModule: "banking",
            sourceId,
            postImmediately: cfg.general.autoPostEntries,
            lines: bLines.map((l) => ({
              accountCode: l.account,
              accountLabel: l.accountLabel,
              auxAccount: l.auxAccount,
              auxLabel: l.auxLabel,
              label: l.label || bEntry.label,
              debitMinor: l.debitMinor,
              creditMinor: l.creditMinor,
            })),
          }, actorId),
        );
        created++;
        bySource.banking++;
      }

      return { created, skipped, bySource };
    }),
};

let eventsRegistered = false;

/** Abonne le moteur d'imputation automatique au bus d'événements core (paiements / remboursements). */
export function registerAccountingEventHandlers(): void {
  if (eventsRegistered) return;
  eventsRegistered = true;
  const triggerSync = async (orgId: string | null | undefined) => {
    if (orgId === undefined) return;
    const db = getDrizzle();
    const [activeFy] = await db.select().from(fiscalYears)
      .where(and(tenantEq(fiscalYears.organizationId, orgId), eq(fiscalYears.status, "OPEN")))
      .limit(1);
    if (!activeFy) return;
    await Effect.runPromise(imputationService.syncFiscalYear(orgId, activeFy.id, null).pipe(Effect.catch(() => Effect.void)));
  };
  onEvent("payment.succeeded", (ev) => triggerSync(ev.organizationId ?? null));
  onEvent("payment.refunded", (ev) => triggerSync(ev.organizationId ?? null));
}
