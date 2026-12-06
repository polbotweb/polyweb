/** Données personnelles du module « crm » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { crm, crmActivities, crmCompanies, crmContacts, crmOpportunityLocks, crmOpportunityRevisions } from "@/modules/crm/schema";

export const crmPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "crm", table: crmActivities, erase: "anonymize" },
  { module: "crm", table: crmCompanies, erase: "anonymize" },
  { module: "crm", table: crmContacts, erase: "anonymize" },
  { module: "crm", table: crm, erase: "anonymize" },
  { module: "crm", table: crmOpportunityLocks, erase: "delete", export: false },
  { module: "crm", table: crmOpportunityRevisions, erase: "anonymize" },
];
