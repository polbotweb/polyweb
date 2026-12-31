import type { PolywebModuleCapabilityProviders } from "@/core/modules/module-contract";

export const accountingCapabilityProviders = {
  content: "fiscal_years / accounting_periods / accounting_entries / accounting_lines / accounting_od_templates / vat_declarations / fec_exports",
  search: "accountingSearchables (searchables.ts)",
  notifications: "accountingNotifications (notifications/definitions.ts)",
  audit: "audit_log (accounting.*)",
} as unknown as PolywebModuleCapabilityProviders;
