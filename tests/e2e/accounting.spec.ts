import { test, expect } from "@playwright/test";
import { signInAsAdmin } from "./helpers/admin";

test.describe("Comptabilité générale & FEC", () => {
  test("Mairie d'Annecy (M57) : tableau de bord, écritures, plan comptable, exercices, lettrage, TVA, états financiers, FEC et supervision", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Parcours admin : Chromium");
    await signInAsAdmin(page);

    // Tableau de bord organisation Mairie d'Annecy
    await page.goto("/fr/organizations/mairie-annecy/admin/accounting", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Comptabilité");
    await expect(page.locator("[data-accounting-root]")).toContainText("M57");

    // Écritures & vérification chaîne SHA-256
    await page.goto("/fr/organizations/mairie-annecy/admin/accounting/entries", { waitUntil: "networkidle" });
    await expect(page.locator("[data-accounting-root]")).toContainText("AN2026000001");
    await expect(page.locator("[data-accounting-root]")).toContainText("Intégrité vérifiée");

    // Plan comptable
    await page.goto("/fr/organizations/mairie-annecy/admin/accounting/chart", { waitUntil: "networkidle" });
    await expect(page.locator("[data-accounting-root]")).toContainText("Plan comptable");

    // Exercices & clôture (2025 clôturé + 2026 ouvert)
    await page.goto("/fr/organizations/mairie-annecy/admin/accounting/fiscal-years", { waitUntil: "networkidle" });
    await expect(page.locator("[data-accounting-root]")).toContainText("2025");
    await expect(page.locator("[data-accounting-root]")).toContainText("2026");

    // Lettrage
    await page.goto("/fr/organizations/mairie-annecy/admin/accounting/lettrage", { waitUntil: "networkidle" });
    await expect(page.locator("[data-accounting-root]")).toContainText("AA");

    // États financiers (Balance, Grand Livre, Compte de résultat, Bilan)
    for (const view of ["trial-balance", "general-ledger", "income-statement", "balance-sheet"]) {
      await page.goto(`/fr/organizations/mairie-annecy/admin/accounting/reports?view=${view}`, { waitUntil: "networkidle" });
      await expect(page.locator("[data-accounting-root]")).toBeVisible();
    }

    // Export FEC
    await page.goto("/fr/organizations/mairie-annecy/admin/accounting/fec", { waitUntil: "networkidle" });
    await expect(page.locator("[data-accounting-root]")).toContainText("217400100FEC20261231.txt");

    // Supervision Super-Admin
    await page.goto("/fr/admin/accounting/supervision", { waitUntil: "networkidle" });
    await expect(page.locator("[data-accounting-root]")).toContainText("Mairie d'Annecy");
    await expect(page.locator("[data-accounting-root]")).toContainText("Boulangerie Solitaire de Meythet");
    await expect(page.locator("[data-accounting-root]")).toContainText("Librairie des Arcades");
  });

  test("Boulangerie de Meythet (Solo Micro, Franchise 293 B) et Librairie des Arcades (TVA CA3)", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Parcours admin : Chromium");
    await signInAsAdmin(page);

    await page.goto("/fr/organizations/perso-boulangerie-meythet/admin/accounting/vat", { waitUntil: "networkidle" });
    await expect(page.locator("[data-accounting-root]")).toContainText("FRANCHISE_293B");

    await page.goto("/fr/organizations/librairie-arcades-sainte-claire/admin/accounting/vat", { waitUntil: "networkidle" });
    await expect(page.locator("[data-accounting-root]")).toContainText("CA3");
  });
});
