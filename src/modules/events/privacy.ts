/** Données personnelles du module « events » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { eventLocks, eventRevisions, events } from "@/modules/events/schema";

export const eventsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "events", table: eventLocks, erase: "delete", export: false },
  { module: "events", table: eventRevisions, erase: "anonymize" },
  { module: "events", table: events, erase: "anonymize" },
];
