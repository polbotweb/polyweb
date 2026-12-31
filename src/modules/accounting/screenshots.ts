// Galerie de captures d'écran du module Comptabilité générale (docs/screenshots/accounting/).
// Pages strictement back-office (organisation & Super-Admin) ; aucune page publique.
export default {
  module: "accounting",
  label: "Comptabilité générale & FEC",
  pages: [
    { id: "org-index", label: "Tableau de bord comptable (Mairie d'Annecy M57)", route: "/fr/organizations/mairie-annecy/admin/accounting", area: "org-admin", profile: "org-admin" },
    { id: "org-entries", label: "Journal & saisie d'écritures (OD)", route: "/fr/organizations/mairie-annecy/admin/accounting/entries", area: "org-admin", profile: "org-admin" },
    { id: "org-chart", label: "Plan comptable & référentiels PCG / M57", route: "/fr/organizations/mairie-annecy/admin/accounting/chart", area: "org-admin", profile: "org-admin" },
    { id: "org-fiscal-years", label: "Exercices comptables, périodes et clôture", route: "/fr/organizations/mairie-annecy/admin/accounting/fiscal-years", area: "org-admin", profile: "org-admin" },
    { id: "org-lettrage", label: "Lettrage des comptes de tiers (411 / 401)", route: "/fr/organizations/mairie-annecy/admin/accounting/lettrage", area: "org-admin", profile: "org-admin" },
    { id: "org-vat", label: "Déclarations de TVA (CA3 / CA12 / 293 B)", route: "/fr/organizations/mairie-annecy/admin/accounting/vat", area: "org-admin", profile: "org-admin" },
    { id: "org-reports-tb", label: "États financiers — Balance générale", route: "/fr/organizations/mairie-annecy/admin/accounting/reports?view=trial-balance", area: "org-admin", profile: "org-admin" },
    { id: "org-reports-bs", label: "États financiers — Bilan (Actif / Passif)", route: "/fr/organizations/mairie-annecy/admin/accounting/reports?view=balance-sheet", area: "org-admin", profile: "org-admin" },
    { id: "org-fec", label: "Export FEC officiel (art. A47 A-1 LPF)", route: "/fr/organizations/mairie-annecy/admin/accounting/fec", area: "org-admin", profile: "org-admin" },
    { id: "org-settings", label: "Paramètres comptables", route: "/fr/organizations/mairie-annecy/admin/accounting/settings", area: "org-admin", profile: "org-admin" },
    { id: "admin-index", label: "Super-Admin : comptabilité plateforme", route: "/fr/admin/accounting", area: "super-admin", profile: "super-admin" },
    { id: "admin-supervision", label: "Super-Admin : supervision comptable multi-organisations", route: "/fr/admin/accounting/supervision", area: "super-admin", profile: "super-admin" },
  ],
};
