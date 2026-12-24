// Navigation menus seed - containers for header/footer sections.
export default [
  { id: "menu-header", name: "header", description: "Main header navigation" },
  { id: "menu-footer-primary", name: "footer_primary", description: "Footer primary navigation" },
  { id: "menu-footer-secondary", name: "footer_secondary", description: "Footer secondary navigation" },
  { id: "menu-footer-legal", name: "footer_legal", description: "Footer legal links" },

  // ── Annecy per-org CMS (Phase 0B, D5) ──
  { id: "onm-mairie-header", organizationId: "a0000001-0000-4000-8000-000000000001", name: "header", displayLabel: "Navigation Mairie", isVisible: true },
  { id: "onm-librairie-header", organizationId: "a0000005-0000-4000-8000-000000000005", name: "header", displayLabel: "Navigation Librairie", isVisible: true },
  { id: "onm-boulangerie-header", organizationId: "a0000007-0000-4000-8000-000000000007", name: "header", displayLabel: "Navigation Fournil", isVisible: true },

];
