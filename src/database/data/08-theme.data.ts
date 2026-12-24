import { DEFAULT_LIGHT_TOKENS, DEFAULT_DARK_TOKENS } from '@/lib/theme-tokens';

// Theme settings seed — default theme with full light/dark token maps.
export default [
  {
    name: "default",
    isActive: true,
    lightTokens: JSON.stringify(DEFAULT_LIGHT_TOKENS),
    darkTokens: JSON.stringify(DEFAULT_DARK_TOKENS),
    primaryColor: "oklch(0.880 0.200 68)",
    secondaryColor: "oklch(0.922 0.012 75)",
    accentColor: "oklch(0.962 0.008 78)",
    backgroundColor: "oklch(1 0 0)",
    foregroundColor: "oklch(0.148 0.018 75)",
    mutedColor: "oklch(0.962 0.008 78)",
    mutedForegroundColor: "oklch(0.400 0.016 75)",
    fontHeading: "system-ui, sans-serif",
    fontBody: "system-ui, sans-serif",
    borderRadius: "0.625rem",
  },

  // ── Annecy per-org CMS (Phase 0B, D5) ──
  { id: "oth-mairie", organizationId: "a0000001-0000-4000-8000-000000000001", name: "annecy-mairie", primaryColor: "#1d4ed8", secondaryColor: "#0f172a", accentColor: "#0ea5e9", isActive: true },
  { id: "oth-tourisme", organizationId: "f47ac10b-58cc-4372-a567-0e02b2c3d479", name: "annecy-lac", primaryColor: "#0284c7", secondaryColor: "#0c4a6e", accentColor: "#f59e0b", isActive: true },
  { id: "oth-librairie", organizationId: "a0000005-0000-4000-8000-000000000005", name: "arcades-warm", primaryColor: "#b45309", secondaryColor: "#451a03", accentColor: "#d97706", isActive: true },
  { id: "oth-fromagerie", organizationId: "a0000006-0000-4000-8000-000000000006", name: "alpages-green", primaryColor: "#15803d", secondaryColor: "#14532d", accentColor: "#eab308", isActive: true },
  { id: "oth-boulangerie", organizationId: "a0000007-0000-4000-8000-000000000007", name: "fournil-meythet", primaryColor: "#9a3412", secondaryColor: "#431407", accentColor: "#f97316", isActive: true },

];
