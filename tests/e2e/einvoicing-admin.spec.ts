import { test, expect } from "@playwright/test";
import { signInAsAdmin } from "./helpers/admin";

test.describe("Facturation électronique — Back-office organisation et supervision globale", () => {
  test("affiche le tableau de bord, l'e-reporting, l'annuaire PPF, les réglages PA et la supervision globale", async ({ page }) => {
    test.setTimeout(90_000);
    await signInAsAdmin(page);

    // 1. Back-office organisation (Librairie des Arcades Sainte-Claire)
    await page.goto("/fr/organizations/librairie-arcades-sainte-claire/admin/einvoicing", { waitUntil: "domcontentloaded" });
    await expect(page.locator("main[data-einvoicing-root]")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Facturation électronique/i);
    await expect(page.locator("[data-einvoice-emit-batch]")).toBeVisible();
    await expect(page.locator("[data-einvoice-pull]")).toBeVisible();

    // 2. Onglet E-reporting
    await page.goto("/fr/organizations/librairie-arcades-sainte-claire/admin/einvoicing/ereporting", { waitUntil: "domcontentloaded" });
    await expect(page.locator("form[data-ereporting-form]")).toBeVisible();

    // 3. Onglet Annuaire PPF + recherche SIREN Mairie d'Annecy (B2G Chorus Pro)
    await page.goto("/fr/organizations/librairie-arcades-sainte-claire/admin/einvoicing/directory", { waitUntil: "domcontentloaded" });
    await expect(page.locator("form[data-directory-form]")).toBeVisible();
    await page.fill('form[data-directory-form] input[name="sirenOrSiret"]', "20006340200018");
    await page.click('form[data-directory-form] button[type="submit"]');
    await expect(page.locator("[data-directory-result]")).toContainText(/200063402/, { timeout: 10_000 });

    // 4. Onglet Réglages PA + test de connexion Sandbox
    await page.goto("/fr/organizations/librairie-arcades-sainte-claire/admin/einvoicing/settings", { waitUntil: "domcontentloaded" });
    await expect(page.locator("form[data-einvoice-settings-form]")).toBeVisible();
    await page.click("[data-einvoice-test-conn]");
    await expect(page.locator("[data-einvoicing-status]")).toContainText(/Sandbox|OK|Connexion/i, { timeout: 10_000 });

    // 5. Supervision globale Super-Admin (cross-organisations)
    await page.goto("/fr/admin/einvoicing/supervision", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Supervision/i);
    await expect(page.locator("table")).toBeVisible();
  });
});
