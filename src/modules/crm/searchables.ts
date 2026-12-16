/** Recherche globale admin — CRM (S2) : contacts, sociétés, opportunités. */
import { sql } from "drizzle-orm";
import { L } from "@/core/exports/labels";
import { adminPath, defineSearchable } from "@/core/search/searchable";
import { crmCompanies, crmContacts, crmOpportunities } from "@/modules/crm/schema";

export const crmSearchables = [
  defineSearchable({
    entity: "crm.contact", label: L("Contacts", "Contacts", "Contactos", "جهات الاتصال"), table: crmContacts, permission: "crm:read",
    title: sql`trim(coalesce(${crmContacts.firstName}, '') || ' ' || ${crmContacts.lastName})`, subtitle: sql`concat_ws(' · ', ${crmContacts.jobTitle}, ${crmContacts.email}, ${crmContacts.phone})`,
    keys: [crmContacts.email, crmContacts.phone], body: crmContacts.notes, path: adminPath("/admin/crm/contacts/", crmContacts.id), sensitive: true, icon: "user", events: ["contact.created", "contact.updated"],
  }),
  defineSearchable({
    entity: "crm.company", label: L("Sociétés", "Companies", "Empresas", "الشركات"), table: crmCompanies, permission: "crm:read",
    title: crmCompanies.name, subtitle: sql`concat_ws(' · ', ${crmCompanies.country}, ${crmCompanies.email}, ${crmCompanies.website})`, keys: [crmCompanies.vatNumber, crmCompanies.email],
    body: crmCompanies.notes, path: adminPath("/admin/crm/companies/", crmCompanies.id), sensitive: true, icon: "building-2",
  }),
  defineSearchable({
    entity: "crm.opportunity", label: L("Opportunités", "Opportunities", "Oportunidades", "الفرص"), table: crmOpportunities, permission: "crm:read",
    title: crmOpportunities.title, subtitle: sql`(select c.name from crm_companies c where c.id = ${crmOpportunities.companyId})`, keys: [crmOpportunities.slug], body: crmOpportunities.notes,
    status: crmOpportunities.status, path: adminPath("/admin/crm/", crmOpportunities.id), icon: "target",
  }),
];
