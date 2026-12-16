/** Données personnelles du module « formations » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { formationLocks, formationRevisions, formations } from "@/modules/formations/schema";

export const formationsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "formations", table: formationLocks, erase: "delete", export: false },
  { module: "formations", table: formationRevisions, erase: "anonymize" },
  { module: "formations", table: formations, erase: "anonymize" },
];
