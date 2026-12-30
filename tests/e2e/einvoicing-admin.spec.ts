import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signInAsAdmin } from "./helpers/admin";

test.skip(({ browserName }) => browserName !== "chromium", "Back-office facturation électronique + a11y : Chromium");

test.describe("Facturation électronique — Back-office organisation, supervision globale et accessibilité WCAG 2.1 AA", () => {
  test("parcours complet : transmissions, e-reporting, annuaire PPF, réglages PA et supervision globale", async ({ page }) => {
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

  test("accessibilité axe-core WCAG 2.1 AA sans violation serious/critical sur les surfaces einvoicing", async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signInAsAdmin(page);

    const urls = [
      "/fr/organizations/librairie-arcades-sainte-claire/admin/einvoicing",
      "/fr/organizations/librairie-arcades-sainte-claire/admin/einvoicing/ereporting",
      "/fr/organizations/librairie-arcades-sainte-claire/admin/einvoicing/directory",
      "/fr/organizations/librairie-arcades-sainte-claire/admin/einvoicing/settings",
      "/fr/organizations/perso-boulangerie-meythet/admin/einvoicing",
      "/fr/organizations/perso-boulangerie-meythet/admin/einvoicing/settings",
      "/fr/admin/einvoicing/supervision",
    ];

    for (const url of urls) {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await expect(page.locator("main[data-einvoicing-root]")).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      const summary = serious.map((v) => `[${url}] ${v.id} (${v.impact}): ${v.help}`);
      expect(summary, summary.join("\n")).toEqual([]);
    }
  });

  test("mode solo en franchise en base (art. 293 B) : Boulangerie Solitaire de Meythet, réglages VATEX et transmission 0 % TVA", async ({ page }) => {
    test.setTimeout(90_000);
    await signInAsAdmin(page);

    await page.goto("/fr/organizations/perso-boulangerie-meythet/admin/einvoicing", { waitUntil: "domcontentloaded" });
    await expect(page.locator("main[data-einvoicing-root]")).toBeVisible();
    await expect(page.locator("table")).toContainText("FAC-SOLO-2026-0003");

    await page.goto("/fr/organizations/perso-boulangerie-meythet/admin/einvoicing/settings", { waitUntil: "domcontentloaded" });
    await expect(page.locator('select[name="emissionMode"]')).toHaveValue("auto_on_validate");
    await expect(page.locator('select[name="exemptCode_E"]')).toHaveValue("VATEX-FR-FRANCHISE");
    await expect(page.locator('input[name="exemptText_E"]')).toHaveValue(/293 B/);

    await page.click('form[data-einvoice-settings-form] button[type="submit"]');
    await expect(page.locator("[data-einvoicing-status]")).toContainText(/enregistrés/i, { timeout: 10_000 });
  });
});
