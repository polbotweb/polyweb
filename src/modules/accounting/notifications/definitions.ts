import { defineModuleNotifications } from "@/core/notifications/registry";

export const ACCOUNTING_NOTIFICATION_TYPES = {
  entryPosted: "ACCOUNTING_ENTRY_POSTED",
  fiscalYearClosed: "ACCOUNTING_FISCAL_YEAR_CLOSED",
  fecGenerated: "ACCOUNTING_FEC_GENERATED",
  vatValidated: "ACCOUNTING_VAT_VALIDATED",
} as const;

export const accountingNotifications = defineModuleNotifications(
  "accounting",
  Object.values(ACCOUNTING_NOTIFICATION_TYPES).map((type) => ({
    type,
    category: "accounting",
    channels: ["in_app"] as const,
  })),
);
