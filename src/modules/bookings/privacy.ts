/** Données personnelles du module « bookings » (H18) : export RGPD et effacement à la suppression du compte. */
import type { PersonalDataDeclaration } from "@/core/privacy/registry";
import { bookings, bookingsLocks, bookingsRevisions } from "@/modules/bookings/schema";

export const bookingsPersonalData: readonly PersonalDataDeclaration[] = [
  { module: "bookings", table: bookings, erase: "retain", reason: "Réservation facturable : pièce justificative, conservation 10 ans." },
  { module: "bookings", table: bookingsLocks, erase: "delete", export: false },
  { module: "bookings", table: bookingsRevisions, erase: "anonymize" },
];
