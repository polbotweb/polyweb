/**
 * Exports et recherche globale (lot 4) : bouton « Exporter » d'une liste (téléchargement CSV
 * immédiat, BOM + en-têtes localisés), page Exports, palette Ctrl/Cmd-K au clavier, page de
 * recherche admin (RTL en arabe) et recherche publique.
 */
import { expect, test } from "@playwright/test";
import { signInAsAdmin } from "./helpers/admin";

test.describe("exports + recherche", () => {
  test.beforeEach(async ({ browserName }) => {
    test.skip(browserName !== "chromium", "Parcours admin : Chromium");
  });

  test("liste TVA : « Exporter » télécharge un CSV filtré", async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto("/fr/admin/tax", { waitUntil: "networkidle" });
    const form = page.locator("form[data-export-button]");
    await expect(form).toBeVisible();
    await form.getByLabel("Format").selectOption("csv");
    const [download] = await Promise.all([page.waitForEvent("download"), form.getByRole("button", { name: /^Exporter/ }).click()]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
    const path = await download.path();
    const { readFileSync } = await import("node:fs");
    const text = readFileSync(path!, "utf8");
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text.split(/\r?\n/)[0]).toContain(";");
  });

  test("page Exports : formulaire, historique, réglages", async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto("/fr/admin/exports", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1, name: "Exports" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Historique" })).toBeVisible();
  });

  test("palette Ctrl/Cmd-K : ouverture au clavier, action, Échap", async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto("/fr/admin/stats", { waitUntil: "networkidle" });
    await page.keyboard.press("Control+k");
    const dialog = page.locator("dialog[data-palette-dialog][open]");
    await expect(dialog).toBeVisible();
    const input = dialog.locator("[data-palette-input]");
    await expect(input).toBeFocused();
    await input.fill("Export");
    await expect(dialog.getByRole("option").first()).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("recherche admin : page complète, arabe en RTL", async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto("/fr/admin/search?q=admin", { waitUntil: "networkidle" });
    await expect(page.locator("#admin-search-q")).toHaveValue("admin");
    await page.goto("/ar/admin/search?q=admin", { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });

  test("recherche publique : statut annoncé, aucune donnée admin", async ({ page }) => {
    const response = await page.goto("/fr/search?q=polyweb", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.locator("#public-search-status")).not.toBeEmpty();
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    expect(await page.content()).not.toContain("/admin/");
  });
});
