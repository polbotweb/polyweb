// Gouvernance des organisations et espaces Solo de la Cité d'Annecy.
export default [
  { organizationId: "a0000001-0000-4000-8000-000000000001", kind: "organization", ownerUserId: "a1000001-0000-4000-8000-000000000001", status: "active", plan: "enterprise", maxMembers: 500, maxStorageMb: 51200, maxApiRequestsPerDay: 250000, notes: "Collectivité principale — Cité d'Annecy" },
  { organizationId: "f47ac10b-58cc-4372-a567-0e02b2c3d479", kind: "organization", ownerUserId: "44444444-4444-4444-4444-444444444444", status: "active", plan: "pro", maxMembers: 50, maxStorageMb: 10240, maxApiRequestsPerDay: 50000, notes: "Office de Tourisme du Lac d'Annecy" },
  { organizationId: "6ba7b810-9dad-11d1-80b4-00c04fd430c8", kind: "organization", ownerUserId: "44444444-4444-4444-4444-444444444444", status: "active", plan: "standard", maxMembers: 25, maxStorageMb: 5120, maxApiRequestsPerDay: 20000, notes: "Alpine Outdoor Club — Seynod" },
  { organizationId: "a0000002-0000-4000-8000-000000000002", kind: "organization", ownerUserId: "a1000005-0000-4000-8000-000000000005", status: "active", plan: "standard", maxMembers: 30, notes: "Club Nautique — Port d'Albigny, Annecy-le-Vieux" },
  { organizationId: "a0000003-0000-4000-8000-000000000003", kind: "organization", ownerUserId: "a1000005-0000-4000-8000-000000000005", status: "active", plan: "standard", maxMembers: 20, notes: "Association sportive — Quai de l'Île" },
  { organizationId: "a0000004-0000-4000-8000-000000000004", kind: "organization", ownerUserId: "a1000004-0000-4000-8000-000000000004", status: "active", plan: "standard", maxMembers: 20, notes: "Médiation numérique — Cran-Gevrier" },
  { organizationId: "a0000005-0000-4000-8000-000000000005", kind: "organization", ownerUserId: "a1000006-0000-4000-8000-000000000006", status: "active", plan: "pro", maxMembers: 15, notes: "Commerce culturel — Rue Sainte-Claire" },
  { organizationId: "a0000006-0000-4000-8000-000000000006", kind: "organization", ownerUserId: "a1000007-0000-4000-8000-000000000007", status: "active", plan: "pro", maxMembers: 15, notes: "Artisan fromager — Pringy" },
  // Solo workspaces (kind = 'personal')
  { organizationId: "a0000007-0000-4000-8000-000000000007", kind: "personal", ownerUserId: "a1000008-0000-4000-8000-000000000008", status: "active", plan: "standard", maxMembers: 1, notes: "Espace Solo — Boulangerie artisanale Meythet (shop, sales, tax, accounting)" },
  { organizationId: "a0000008-0000-4000-8000-000000000008", kind: "personal", ownerUserId: "a1000009-0000-4000-8000-000000000009", status: "active", plan: "standard", maxMembers: 1, notes: "Espace Solo — Atelier Céramique Seynod" },
  { organizationId: "a0000009-0000-4000-8000-000000000009", kind: "personal", ownerUserId: "a1000010-0000-4000-8000-000000000010", status: "active", plan: "standard", maxMembers: 1, notes: "Espace Solo — Studio Photo Vieille Ville" },
];
