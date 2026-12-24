import { defineModuleNotifications } from "@/core/notifications/registry";

export const EINVOICING_NOTIFICATION_TYPES = {
  transmissionRejected: "TRANSMISSION_REJECTED",
  transmissionRefused: "TRANSMISSION_REFUSED",
  transmissionPaid: "TRANSMISSION_PAID",
  incomingReceived: "INCOMING_RECEIVED",
  ereportingSubmitted: "EREPORTING_SUBMITTED",
  ereportingFailed: "EREPORTING_FAILED",
} as const;

export const einvoicingNotifications = defineModuleNotifications(
  "einvoicing",
  Object.values(EINVOICING_NOTIFICATION_TYPES).map((type) => ({
    type,
    category: "einvoicing",
    channels: ["in_app"] as const,
  })),
);
