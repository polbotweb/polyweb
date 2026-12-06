/** Données personnelles du module « exports » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { exportJobs, exportSchedules, exportSettings, exportTemplates, importJobs, importMappings } from "@/core/exports/schema";

export const exportsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "exports", table: exportJobs, erase: "anonymize" },
  { module: "exports", table: exportSchedules, erase: "anonymize" },
  { module: "exports", table: exportSettings, erase: "anonymize" },
  { module: "exports", table: exportTemplates, erase: "delete" },
  { module: "exports", table: importJobs, erase: "anonymize" },
  { module: "exports", table: importMappings, erase: "anonymize" },
];
