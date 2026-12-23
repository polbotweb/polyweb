/** Données personnelles du socle « tenancy » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { orgGovernance, orgModuleSettings, platformDeploymentSettings } from "@/core/tenancy/schema";

export const tenancyPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "tenancy", table: orgModuleSettings, erase: "anonymize" },
  { module: "tenancy", table: orgGovernance, erase: "anonymize" },
  { module: "tenancy", table: platformDeploymentSettings, erase: "anonymize" },
];
