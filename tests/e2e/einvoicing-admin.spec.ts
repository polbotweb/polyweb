import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signInAsAdmin } from "./helpers/admin";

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
      const summary = serious.map((v) => `[${url}] ${v.id} (${v.impact}): ${v.help}\n${v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary ?? ""}`).join("\n")}`);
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

test.describe("Facturation électronique : contraste clair, sombre et RTL sur tous les écrans", () => {
  for (const lang of ["fr", "ar"] as const) {
    test(`accessibilité de tous les onglets, fiches et supervision en clair et sombre (${lang})`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await signInAsAdmin(page);
      const org = `/${lang}/organizations/librairie-arcades-sainte-claire/admin/einvoicing`;
      const pages = [
        org,
        `${org}/e1000001-0000-4000-8000-000000000002`,
        `/${lang}/organizations/mairie-annecy/admin/einvoicing/e1000001-0000-4000-8000-000000000001`,
        `${org}/ereporting`,
        `${org}/directory`,
        `${org}/settings`,
        `/${lang}/admin/einvoicing/supervision`,
      ];
      const failures: string[] = [];
      for (const url of pages) {
        await page.goto(url, { waitUntil: "load" });
        await page.waitForLoadState("networkidle");
        await expect(page.locator("main[data-einvoicing-root]")).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
        if (url === org) {
          await expect(page.locator("[data-einvoice-emit]").first()).toBeVisible();
        }
        if (url.endsWith("/ereporting")) {
          if ((await page.locator("[data-ereporting-submit]").count()) === 0) {
            await Promise.all([
              page.waitForEvent("load"),
              page.click('form[data-ereporting-form] button[type="submit"]'),
            ]);
            await page.waitForLoadState("networkidle");
          }
          await expect(page.locator("[data-ereporting-submit]").first()).toBeVisible();
        }
        if (url.includes("/mairie-annecy/")) {
          await expect(page.locator('[data-einvoice-transition="REFUSED"]')).toBeVisible();
        }
        if (url.endsWith("/directory")) {
          await page.fill('form[data-directory-form] input[name="sirenOrSiret"]', "20006340200018");
          // La recherche réussie recharge automatiquement la page.
          await Promise.all([
            page.waitForEvent("load"),
            (async () => {
              await page.click('form[data-directory-form] button[type="submit"]');
              await expect(page.locator("[data-directory-result]")).toBeVisible();
            })(),
          ]);
          await page.waitForLoadState("networkidle");
        }
        for (const theme of ["light", "dark"] as const) {
          await page.evaluate((mode) => {
            document.documentElement.classList.toggle("dark", mode === "dark");
            localStorage.setItem("colorTheme", mode);
          }, theme);
          // Attendre la fin des transitions de couleur avant d'analyser le contraste.
          await page.evaluate(async () => {
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const running = document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);
            await Promise.all(running.map((a) => a.finished.catch(() => undefined)));
          });
          await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("dark") ? "dark" : "light")).toBe(theme);
          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
          for (const v of results.violations) {
            if (v.impact === "serious" || v.impact === "critical" || v.id === "color-contrast") {
              failures.push(`[${theme}] [${url}] ${v.id} (${v.impact}): ${v.nodes.map((n) => `${n.target.join(" ")} ${n.failureSummary ?? ""}`).join("; ")}`);
            }
          }
          const alignment = await page.locator("main[data-einvoicing-root] thead > tr").evaluateAll((rows) =>
            rows.map((row) => getComputedStyle(row).textAlign));
          for (const value of alignment) {
            expect(["start", lang === "ar" ? "right" : "left"], url).toContain(value);
          }
        }
      }
      expect(failures, failures.join("\n")).toEqual([]);
    });
  }
});
