/** Données personnelles du module « core » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { account, adminSavedViews, apiTokens, auditLog, badgeAwards, contentEntries, contentEntryRevisions, emailOutbox, exchangeRates, invitation, member, moderationActions, moderationReports, notificationPreferences, notifications, pageLocks, pageSections, pageVersions, pages, passkey, pluginStates, refunds, session, siteAccess, twoFactor, webhooks } from "@database/schemas";

export const corePersonalData: readonly PersonalDataDeclaration[] = [
  { module: "core", table: account, erase: "delete" },
  { module: "core", table: adminSavedViews, erase: "delete" },
  { module: "core", table: apiTokens, erase: "anonymize" },
  { module: "core", table: auditLog, erase: "retain", reason: "Journal de sécurité : intérêt légitime, durée AUDIT_RETENTION_DAYS (1 an par défaut)." },
  { module: "core", table: badgeAwards, erase: "delete" },
  { module: "core", table: contentEntries, erase: "anonymize" },
  { module: "core", table: contentEntryRevisions, erase: "anonymize" },
  { module: "core", table: emailOutbox, erase: "delete", byEmail: "to_email" },
  { module: "core", table: exchangeRates, erase: "anonymize" },
  { module: "core", table: invitation, erase: "delete", byEmail: "email" },
  { module: "core", table: member, erase: "delete" },
  { module: "core", table: moderationActions, erase: "anonymize" },
  { module: "core", table: moderationReports, erase: "anonymize" },
  { module: "core", table: notificationPreferences, erase: "delete" },
  { module: "core", table: notifications, erase: "delete" },
  { module: "core", table: pageLocks, erase: "delete", export: false },
  { module: "core", table: pageSections, erase: "anonymize" },
  { module: "core", table: pageVersions, erase: "anonymize" },
  { module: "core", table: pages, erase: "anonymize" },
  { module: "core", table: passkey, erase: "delete" },
  { module: "core", table: pluginStates, erase: "anonymize" },
  { module: "core", table: refunds, erase: "retain", reason: "Remboursement : pièce comptable, conservation 10 ans." },
  { module: "core", table: session, erase: "delete" },
  { module: "core", table: siteAccess, erase: "delete" },
  { module: "core", table: twoFactor, erase: "delete" },
  { module: "core", table: webhooks, erase: "anonymize" },
];
