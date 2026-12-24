/** Données personnelles du socle « tenancy » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import {
  contractWithdrawals,
  orgGovernance,
  orgModuleSettings,
  orgStaffProfiles,
  platformDeploymentSettings,
} from "@/core/tenancy/schema";

export const tenancyPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "tenancy", table: orgModuleSettings, erase: "anonymize" },
  { module: "tenancy", table: orgGovernance, erase: "anonymize" },
  { module: "tenancy", table: platformDeploymentSettings, erase: "anonymize" },
  { module: "tenancy", table: orgStaffProfiles, erase: "delete" },
  { module: "tenancy", table: contractWithdrawals, erase: "anonymize" },
];
