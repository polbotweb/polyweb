/** Données personnelles du module « courses » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { courseLocks, courseRevisions, courses } from "@/modules/courses/schema";

export const coursesPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "courses", table: courseLocks, erase: "delete", export: false },
  { module: "courses", table: courseRevisions, erase: "anonymize" },
  { module: "courses", table: courses, erase: "anonymize" },
];
