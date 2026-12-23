// Seed Cité d'Annecy — organisations fictives ancrées dans la géographie réelle d'Annecy + espaces Solo.
// SIREN fictifs valides Luhn dans des plages de test (aucune entreprise ou personne réelle).
export default [
  // ── Organisations préservées (compatibilité tests E2E) ──
  {
    id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    name: "Office de Tourisme du Lac d'Annecy",
    slug: "annecy-tourisme",
    logo: null,
    createdAt: new Date("2026-01-03T10:00:00.000Z"),
    metadata: JSON.stringify({ demo: true, sector: "tourism", district: "Vieille Ville", address: "1 Rue Jean Jaurès, 74000 Annecy", siren: "900100108" }),
  },
  {
    id: "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
    name: "Alpine Outdoor Club",
    slug: "alpine-outdoor",
    logo: null,
    createdAt: new Date("2026-01-03T10:30:00.000Z"),
    metadata: JSON.stringify({ demo: true, sector: "outdoor", district: "Seynod", address: "14 Avenue de Champ Fleuri, 74600 Seynod", siren: "900200205" }),
  },
  // ── Organisation principale : Mairie d'Annecy ──
  {
    id: "a0000001-0000-4000-8000-000000000001",
    name: "Mairie d'Annecy",
    slug: "mairie-annecy",
    logo: null,
    createdAt: new Date("2026-01-03T09:00:00.000Z"),
    metadata: JSON.stringify({
      demo: true,
      sector: "municipality",
      district: "Vieille Ville",
      address: "Esplanade de l'Hôtel de Ville, 74000 Annecy",
      siren: "217400100",
      departments: ["État Civil & Salles", "Culture & Événements", "Voirie & Mobilités", "Vie Associative & Sports"],
    }),
  },
  // ── Clubs sportifs, associations, commerces et artisans d'Annecy (fictifs) ──
  {
    id: "a0000002-0000-4000-8000-000000000002",
    name: "Club Nautique d'Annecy-le-Vieux",
    slug: "club-nautique-annecy-le-vieux",
    logo: null,
    createdAt: new Date("2026-01-03T10:40:00.000Z"),
    metadata: JSON.stringify({ demo: true, sector: "sports", district: "Annecy-le-Vieux", address: "Port d'Albigny, 74940 Annecy-le-Vieux", siren: "900200205" }),
  },
  {
    id: "a0000003-0000-4000-8000-000000000003",
    name: "Association Les Rameurs du Thiou",
    slug: "rameurs-du-thiou",
    logo: null,
    createdAt: new Date("2026-01-03T10:45:00.000Z"),
    metadata: JSON.stringify({ demo: true, sector: "association", district: "Vieille Ville", address: "Quai de l'Île, 74000 Annecy", siren: "900300302" }),
  },
  {
    id: "a0000004-0000-4000-8000-000000000004",
    name: "Atelier Numérique de Cran-Gevrier",
    slug: "atelier-numerique-cran-gevrier",
    logo: null,
    createdAt: new Date("2026-01-03T10:50:00.000Z"),
    metadata: JSON.stringify({ demo: true, sector: "association", district: "Cran-Gevrier", address: "12 Avenue de la République, 74960 Cran-Gevrier", siren: "900400409" }),
  },
  {
    id: "a0000005-0000-4000-8000-000000000005",
    name: "Librairie des Arcades Sainte-Claire",
    slug: "librairie-arcades-sainte-claire",
    logo: null,
    createdAt: new Date("2026-01-03T10:55:00.000Z"),
    metadata: JSON.stringify({ demo: true, sector: "retail", district: "Vieille Ville", address: "18 Rue Sainte-Claire, 74000 Annecy", siren: "900500505" }),
  },
  {
    id: "a0000006-0000-4000-8000-000000000006",
    name: "Fromagerie des Alpages de Pringy",
    slug: "fromagerie-alpages-pringy",
    logo: null,
    createdAt: new Date("2026-01-03T11:00:00.000Z"),
    metadata: JSON.stringify({ demo: true, sector: "artisan", district: "Pringy", address: "6 Route d'Annecy, 74370 Pringy", siren: "900600602" }),
  },
  // ── Espaces personnels en Mode Solo (kind = 'personal') ──
  {
    id: "a0000007-0000-4000-8000-000000000007",
    name: "Boulangerie Solitaire de Meythet — Camille Mercier",
    slug: "perso-boulangerie-meythet",
    logo: null,
    createdAt: new Date("2026-01-03T11:05:00.000Z"),
    metadata: JSON.stringify({ demo: true, personal: true, sector: "bakery", district: "Meythet", address: "22 Route de Frangy, 74960 Meythet", siren: "900700709" }),
  },
  {
    id: "a0000008-0000-4000-8000-000000000008",
    name: "Atelier Céramique de Seynod — Nadia Benali",
    slug: "perso-ceramique-seynod",
    logo: null,
    createdAt: new Date("2026-01-03T11:10:00.000Z"),
    metadata: JSON.stringify({ demo: true, personal: true, sector: "craft", district: "Seynod", address: "9 Place Saint-Jean, 74600 Seynod", siren: "900800806" }),
  },
  {
    id: "a0000009-0000-4000-8000-000000000009",
    name: "Studio Photo Vieille Ville — Lucas Rochat",
    slug: "perso-photo-vieille-ville",
    logo: null,
    createdAt: new Date("2026-01-03T11:15:00.000Z"),
    metadata: JSON.stringify({ demo: true, personal: true, sector: "photography", district: "Vieille Ville", address: "4 Passage de l'Île, 74000 Annecy", siren: "900900903" }),
  },
];
