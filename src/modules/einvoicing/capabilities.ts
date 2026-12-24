import type { PolywebModuleCapabilityProviders } from "@/core/modules/module-contract";

export const einvoicingCapabilityProviders = {
  content: "einvoice_settings / einvoice_transmissions / einvoice_status_events / ereporting_batches / einvoice_directory_cache",
  notifications: "einvoicingNotifications (notifications/definitions.ts)",
  audit: "audit_log (einvoicing.*)",
} as unknown as PolywebModuleCapabilityProviders;
