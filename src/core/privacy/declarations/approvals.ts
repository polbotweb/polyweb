/** Données personnelles du module « approvals » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { approvalRequests, approvalSteps } from "@/core/approvals/schema";

export const approvalsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "approvals", table: approvalRequests, erase: "anonymize" },
  { module: "approvals", table: approvalSteps, erase: "anonymize" },
];
