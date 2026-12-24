/** Données personnelles du socle « tenancy » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import {
  contractWithdrawals,
  orgGovernance,
  orgLegalProfiles,
  orgModuleSettings,
  orgStaffProfiles,
  orgTeamMembers,
  orgTeams,
  platformDeploymentSettings,
} from "@/core/tenancy/schema";

export const tenancyPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "tenancy", table: orgModuleSettings, erase: "anonymize" },
  { module: "tenancy", table: orgGovernance, erase: "anonymize" },
  { module: "tenancy", table: platformDeploymentSettings, erase: "anonymize" },
  { module: "tenancy", table: orgTeams, erase: "anonymize" },
  { module: "tenancy", table: orgTeamMembers, erase: "delete" },
  { module: "tenancy", table: orgStaffProfiles, erase: "anonymize" },
  { module: "tenancy", table: orgLegalProfiles, erase: "anonymize" },
  { module: "tenancy", table: contractWithdrawals, erase: "anonymize" },
];
