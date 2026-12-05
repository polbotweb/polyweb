/** Exports du module CRM (E12) — contacts, sociétés, opportunités, activités. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { tableExport } from "@/core/exports/table";
import { ADMIN_LISTS } from "@/lib/admin/list-registry";
import { crmActivities, crmCompanies, crmContacts, crmOpportunities } from "@/modules/crm/schema";
import { companyImport, contactImport } from "@/modules/crm/imports";

const permission = { namespace: "crm", action: "export" } as const;
const companyName = (fk: unknown) => sql`(select c.name from crm_companies c where c.id = ${fk})`;

export const crmExports = [
  tableExport({ id: "crm.contacts", label: L("Contacts", "Contacts", "Contactos", "جهات الاتصال"), permission, table: crmContacts, computed: { companyName: { sql: companyName(crmContacts.companyId) } }, searchColumns: ["firstName", "lastName", "email", "phone"], import: contactImport }),
  tableExport({ id: "crm.companies", label: L("Sociétés", "Companies", "Empresas", "الشركات"), permission, table: crmCompanies, searchColumns: ["name", "email", "vatNumber"], import: companyImport }),
  tableExport({ id: "crm.opportunities", label: L("Opportunités", "Opportunities", "Oportunidades", "الفرص"), permission, table: crmOpportunities, list: ADMIN_LISTS["crm-opportunity"]!.definition, computed: { companyName: { sql: companyName(crmOpportunities.companyId) } } }),
  tableExport({ id: "crm.activities", label: L("Activités", "Activities", "Actividades", "الأنشطة"), permission, table: crmActivities, searchColumns: ["subject"] }),
];
