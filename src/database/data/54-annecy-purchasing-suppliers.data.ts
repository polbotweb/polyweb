// Fournisseurs locaux fictifs — Mairie d'Annecy & Boulangerie Solo Meythet.
export default [
  { id: "sup-scenes-lac", organizationId: "a0000001-0000-4000-8000-000000000001", code: "SUP-SCENES", name: "Sonorisation & Scènes du Lac (fictif)", email: "commandes@scenes-lac.example.test", country: "FR", vatNumber: "FR12900222331", address: "8 Rue des Vieux Moulins, 74960 Cran-Gevrier", paymentTermDays: 30, active: true, crmCompanyId: "crm-co-scene-lac" },
  { id: "sup-minoterie-bauges", organizationId: "a0000007-0000-4000-8000-000000000007", code: "SUP-MINOT", name: "Minoterie Fictive des Bauges", email: "commandes@minoterie-bauges.example.test", country: "FR", vatNumber: "FR44900111220", address: "15 Route des Bauges, 74540 Alby-sur-Chéran", paymentTermDays: 30, active: true, crmCompanyId: "crm-co-moulins-fictifs" },
  // Activité complémentaire de la Cité d’Annecy.
  { id: "platform-sup-scenes-lac", organizationId: null, code: "SUP-SCENES", name: "Sonorisation & Scènes du Lac (fictif) — Plateforme Annecy", email: "commandes@scenes-lac.example.test", country: "FR", vatNumber: "FR12900222331", address: "8 Rue des Vieux Moulins, 74960 Cran-Gevrier", paymentTermDays: 30, active: true, crmCompanyId: "platform-crm-co-scene-lac" },
];
