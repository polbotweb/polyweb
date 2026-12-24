/**
 * Cycle de vie AFNOR XP Z12-012 (France 2026) et modèle e-reporting (B2C, B2B international, encaissements).
 * Pur, zéro effet de bord.
 */
import { createHash } from "node:crypto";
import { toDecimalString, type CurrencyCode } from "@/core/money";
import { escapeXml } from "./cii";

/** Formats électroniques supportés à l'émission et à la réception. */
export const EINVOICE_FORMATS = ["facturx", "ubl", "cii"] as const;
export type EInvoiceFormat = (typeof EINVOICE_FORMATS)[number];

/** Modes d'émission configurables par organisation (brouillon validé en lot par défaut, ou automatique). */
export const EINVOICE_EMISSION_MODES = ["draft_batch", "auto_on_validate"] as const;
export type EInvoiceEmissionMode = (typeof EINVOICE_EMISSION_MODES)[number];

/** Statuts de cycle de vie (états locaux + normes AFNOR XP Z12-012). */
export const EINVOICE_LIFECYCLE_STATUSES = [
  "DRAFT",
  "QUEUED",
  "DEPOSITED",
  "AVAILABLE",
  "RECEIVED",
  "APPROVED",
  "PARTIALLY_APPROVED",
  "DISPUTED",
  "SUSPENDED",
  "COMPLETED",
  "REFUSED",
  "PAYMENT_TRANSMITTED",
  "PAID",
  "REJECTED",
] as const;
export type EInvoiceLifecycleStatus = (typeof EINVOICE_LIFECYCLE_STATUSES)[number];

/** Codes numériques officiels AFNOR XP Z12-012 (CDV). */
export const AFNOR_STATUS_CODES: Partial<Record<EInvoiceLifecycleStatus, string>> = {
  DEPOSITED: "200",
  AVAILABLE: "202",
  RECEIVED: "203",
  APPROVED: "205",
  PARTIALLY_APPROVED: "206",
  DISPUTED: "207",
  SUSPENDED: "208",
  COMPLETED: "209",
  REFUSED: "210",
  PAYMENT_TRANSMITTED: "211",
  PAID: "212",
  REJECTED: "213",
};

const CODE_TO_STATUS = new Map<string, EInvoiceLifecycleStatus>(
  Object.entries(AFNOR_STATUS_CODES).map(([status, code]) => [code!, status as EInvoiceLifecycleStatus]),
);

/** Convertit un code AFNOR XP Z12-012 (ex. « 200 », « 212 ») en statut normalisé. */
export const statusFromAfnorCode = (code: string): EInvoiceLifecycleStatus | null =>
  CODE_TO_STATUS.get(code.trim()) ?? null;

/** Transitions autorisées du cycle de vie AFNOR XP Z12-012. */
export const ALLOWED_LIFECYCLE_TRANSITIONS: Record<EInvoiceLifecycleStatus, readonly EInvoiceLifecycleStatus[]> = {
  DRAFT: ["QUEUED", "DEPOSITED", "REJECTED"],
  QUEUED: ["DEPOSITED", "REJECTED", "DRAFT"],
  DEPOSITED: ["AVAILABLE", "RECEIVED", "REJECTED"],
  AVAILABLE: ["RECEIVED", "APPROVED", "PARTIALLY_APPROVED", "DISPUTED", "SUSPENDED", "REFUSED", "REJECTED"],
  RECEIVED: ["APPROVED", "PARTIALLY_APPROVED", "DISPUTED", "SUSPENDED", "COMPLETED", "REFUSED", "PAYMENT_TRANSMITTED", "PAID"],
  APPROVED: ["PAYMENT_TRANSMITTED", "PAID", "DISPUTED"],
  PARTIALLY_APPROVED: ["APPROVED", "DISPUTED", "PAYMENT_TRANSMITTED", "PAID"],
  DISPUTED: ["SUSPENDED", "COMPLETED", "APPROVED", "REFUSED"],
  SUSPENDED: ["COMPLETED", "RECEIVED", "REFUSED"],
  COMPLETED: ["APPROVED", "PARTIALLY_APPROVED", "REFUSED", "PAYMENT_TRANSMITTED", "PAID"],
  REFUSED: ["DRAFT"],
  PAYMENT_TRANSMITTED: ["PAID"],
  PAID: [],
  REJECTED: ["DRAFT", "QUEUED"],
};

export const canTransitionLifecycle = (from: EInvoiceLifecycleStatus, to: EInvoiceLifecycleStatus): boolean =>
  from === to || ALLOWED_LIFECYCLE_TRANSITIONS[from].includes(to);

export const isTerminalLifecycleStatus = (status: EInvoiceLifecycleStatus): boolean =>
  status === "PAID" || status === "REFUSED" || status === "REJECTED";

/** Empreinte SHA-256 hexadécimale d'un document ou flux XML/PDF (scellement probant 10 ans). */
export const sha256Hex = (data: string | Uint8Array): string =>
  createHash("sha256").update(data).digest("hex");

// ─── E-Reporting (B2C, B2B international, encaissements) ──────────────────────

export const EREPORTING_FLOW_TYPES = ["b2c_transactions", "b2b_international", "payment_collection"] as const;
export type EReportingFlowType = (typeof EREPORTING_FLOW_TYPES)[number];

export const EREPORTING_FREQUENCIES = ["decadal", "monthly"] as const;
export type EReportingFrequency = (typeof EREPORTING_FREQUENCIES)[number];

export const EREPORTING_STATUSES = ["DRAFT", "VALIDATED", "SUBMITTED", "ACCEPTED", "REJECTED"] as const;
export type EReportingStatus = (typeof EREPORTING_STATUSES)[number];

export interface EReportingVatLine {
  readonly ratePercent: string;
  readonly category: string;
  readonly baseMinor: number;
  readonly taxMinor: number;
}

export interface EReportingPayload {
  readonly batchId: string;
  readonly sellerSiren: string;
  readonly sellerName: string;
  readonly flowType: EReportingFlowType;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly currency: CurrencyCode;
  readonly transactionCount: number;
  readonly netMinor: number;
  readonly taxMinor: number;
  readonly grossMinor: number;
  readonly vatBreakdown: readonly EReportingVatLine[];
}

/** Sérialise un lot e-reporting conforme à la structure flux DGFiP / PA (XML UTF-8). */
export const renderEReportingXml = (payload: EReportingPayload): { readonly xml: string; readonly sha256: string } => {
  const amt = (minor: number) => toDecimalString({ amountMinor: minor, currency: payload.currency });
  const flowCode = payload.flowType === "b2c_transactions"
    ? "10"
    : payload.flowType === "b2b_international"
      ? "1"
      : "2";
  const vatXml = payload.vatBreakdown.map((v) =>
    `<TaxBreakdown><CategoryCode>${escapeXml(v.category)}</CategoryCode><RatePercent>${escapeXml(v.ratePercent)}</RatePercent>`
    + `<TaxableAmount currencyID="${payload.currency}">${amt(v.baseMinor)}</TaxableAmount>`
    + `<TaxAmount currencyID="${payload.currency}">${amt(v.taxMinor)}</TaxAmount></TaxBreakdown>`,
  ).join("");
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<Report xmlns="urn:dgfip:ereporting:fr:2026:1.0">'
    + `<ReportHeader><ReportID>${escapeXml(payload.batchId)}</ReportID><FlowTypeCode>${flowCode}</FlowTypeCode>`
    + `<FlowType>${escapeXml(payload.flowType)}</FlowType>`
    + `<Period><StartDate>${escapeXml(payload.periodStart)}</StartDate><EndDate>${escapeXml(payload.periodEnd)}</EndDate></Period>`
    + `<Declarant><SIREN>${escapeXml(payload.sellerSiren)}</SIREN><Name>${escapeXml(payload.sellerName)}</Name></Declarant></ReportHeader>`
    + `<Summary><TransactionCount>${payload.transactionCount}</TransactionCount><CurrencyCode>${payload.currency}</CurrencyCode>`
    + `<TaxExclusiveAmount currencyID="${payload.currency}">${amt(payload.netMinor)}</TaxExclusiveAmount>`
    + `<TaxAmount currencyID="${payload.currency}">${amt(payload.taxMinor)}</TaxAmount>`
    + `<TaxInclusiveAmount currencyID="${payload.currency}">${amt(payload.grossMinor)}</TaxInclusiveAmount>`
    + `<TaxBreakdowns>${vatXml}</TaxBreakdowns></Summary></Report>\n`;
  return { xml, sha256: sha256Hex(xml) };
};
