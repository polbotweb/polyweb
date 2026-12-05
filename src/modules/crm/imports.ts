/** Imports CRM (E14) — contacts (clé : e-mail) et sociétés (clé : identifiant ou n° de TVA). */
import { tableImport } from "@/core/imports/table";
import { crmCompanies, crmContacts } from "@/modules/crm/schema";

const permission = { namespace: "crm", action: "create" } as const;
const dedup = (v: Readonly<Record<string, unknown>>) => String(v.email ?? `${v.firstName ?? ""} ${v.lastName ?? ""}`).trim().toLowerCase();

export const contactImport = tableImport({
  table: crmContacts, permission,
  columns: ["id", "firstName", "lastName", "email", "phone", "jobTitle", "companyId", "notes"], required: ["lastName"], naturalKey: ["email"],
  derive: (v) => ({ dedupKey: dedup(v) }),
});

export const companyImport = tableImport({
  table: crmCompanies, permission,
  columns: ["id", "name", "email", "phone", "website", "country", "vatNumber", "address", "notes"], required: ["name"], naturalKey: ["id"],
});
