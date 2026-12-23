// Activation ciblée des modules par organisation (Mairie complète + Boulangerie Solo ciblée shop/sales/tax/accounting).
const MAIRIE = "a0000001-0000-4000-8000-000000000001";
const BOULANGERIE = "a0000007-0000-4000-8000-000000000007";
const ALL_MODULES = [
  "blog", "services", "events", "bookings", "shop", "orders", "returns",
  "courses", "formations", "crm", "sales", "purchasing", "accounting",
  "banking", "tax", "logistics", "subscriptions", "forums", "classifieds",
];
const SOLO_BOULANGERIE_ENABLED = new Set(["shop", "sales", "tax", "accounting", "orders"]);

export default [
  ...ALL_MODULES.map((m) => ({
    id: `oms-mairie-${m}`,
    organizationId: MAIRIE,
    moduleId: m,
    enabled: true,
    config: {},
    updatedBy: "a1000001-0000-4000-8000-000000000001",
  })),
  ...ALL_MODULES.map((m) => ({
    id: `oms-boulangerie-${m}`,
    organizationId: BOULANGERIE,
    moduleId: m,
    enabled: SOLO_BOULANGERIE_ENABLED.has(m),
    config: {},
    updatedBy: "a1000008-0000-4000-8000-000000000008",
  })),
];
