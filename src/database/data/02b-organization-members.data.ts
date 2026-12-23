// Membres & rôles — préserve les rôles historiques + équipe Mairie d'Annecy + orgs + propriétaires Solo.
export default [
  // Historiques
  { id: "m1111111-1111-1111-1111-111111111111", organizationId: "f47ac10b-58cc-4372-a567-0e02b2c3d479", userId: "44444444-4444-4444-4444-444444444444", role: "owner", createdAt: new Date("2026-01-03T10:00:00.000Z") },
  { id: "m2222222-2222-2222-2222-222222222222", organizationId: "f47ac10b-58cc-4372-a567-0e02b2c3d479", userId: "11111111-1111-1111-1111-111111111111", role: "member", createdAt: new Date("2026-01-03T10:01:00.000Z") },
  { id: "m3333333-3333-3333-3333-333333333333", organizationId: "6ba7b810-9dad-11d1-80b4-00c04fd430c8", userId: "44444444-4444-4444-4444-444444444444", role: "owner", createdAt: new Date("2026-01-03T10:30:00.000Z") },
  { id: "m4444444-4444-4444-4444-444444444444", organizationId: "6ba7b810-9dad-11d1-80b4-00c04fd430c8", userId: "11111111-1111-1111-1111-111111111111", role: "member", createdAt: new Date("2026-01-03T10:31:00.000Z") },
  // Mairie d'Annecy (Maire owner, DGS & Salles admin, agent member)
  { id: "am-0001", organizationId: "a0000001-0000-4000-8000-000000000001", userId: "a1000001-0000-4000-8000-000000000001", role: "owner", createdAt: new Date("2026-01-03T09:00:00.000Z") },
  { id: "am-0002", organizationId: "a0000001-0000-4000-8000-000000000001", userId: "a1000002-0000-4000-8000-000000000002", role: "admin", createdAt: new Date("2026-01-03T09:05:00.000Z") },
  { id: "am-0003", organizationId: "a0000001-0000-4000-8000-000000000001", userId: "a1000003-0000-4000-8000-000000000003", role: "admin", createdAt: new Date("2026-01-03T09:10:00.000Z") },
  { id: "am-0004", organizationId: "a0000001-0000-4000-8000-000000000001", userId: "a1000004-0000-4000-8000-000000000004", role: "member", createdAt: new Date("2026-01-03T09:15:00.000Z") },
  // Clubs, associations, commerces & artisans
  { id: "am-0005", organizationId: "a0000002-0000-4000-8000-000000000002", userId: "a1000005-0000-4000-8000-000000000005", role: "owner", createdAt: new Date("2026-01-03T10:40:00.000Z") },
  { id: "am-0006", organizationId: "a0000003-0000-4000-8000-000000000003", userId: "a1000005-0000-4000-8000-000000000005", role: "owner", createdAt: new Date("2026-01-03T10:45:00.000Z") },
  { id: "am-0007", organizationId: "a0000004-0000-4000-8000-000000000004", userId: "a1000004-0000-4000-8000-000000000004", role: "owner", createdAt: new Date("2026-01-03T10:50:00.000Z") },
  { id: "am-0008", organizationId: "a0000005-0000-4000-8000-000000000005", userId: "a1000006-0000-4000-8000-000000000006", role: "owner", createdAt: new Date("2026-01-03T10:55:00.000Z") },
  { id: "am-0009", organizationId: "a0000006-0000-4000-8000-000000000006", userId: "a1000007-0000-4000-8000-000000000007", role: "owner", createdAt: new Date("2026-01-03T11:00:00.000Z") },
  // Propriétaires Solo
  { id: "am-0010", organizationId: "a0000007-0000-4000-8000-000000000007", userId: "a1000008-0000-4000-8000-000000000008", role: "owner", createdAt: new Date("2026-01-03T11:05:00.000Z") },
  { id: "am-0011", organizationId: "a0000008-0000-4000-8000-000000000008", userId: "a1000009-0000-4000-8000-000000000009", role: "owner", createdAt: new Date("2026-01-03T11:10:00.000Z") },
  { id: "am-0012", organizationId: "a0000009-0000-4000-8000-000000000009", userId: "a1000010-0000-4000-8000-000000000010", role: "owner", createdAt: new Date("2026-01-03T11:15:00.000Z") },
];
