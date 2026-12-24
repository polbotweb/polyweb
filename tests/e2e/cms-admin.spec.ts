import { test, expect } from '@playwright/test';
import { SEED_EMAIL, SEED_PASSWORD } from './global-setup';

/**
 * E2E tests for CMS admin pages (site, navigation, theme).
 *
 * The seed user is set as admin in global-setup.ts so these pages
 * are accessible after sign-in.
 */

/** Sign in as admin seed user — reliable across browsers. */
// Session admin réutilisée entre les tests du fichier : better-auth limite
// /sign-in/email à 5 requêtes / 10 s, et un `beforeEach` qui se reconnecte à
// chaque test finissait par recevoir un 429 (timeout du hook).
let adminCookies: Awaited<ReturnType<import('@playwright/test').BrowserContext['cookies']>> | null = null;

async function signInAsAdmin(page: import('@playwright/test').Page) {
  if (adminCookies) {
    await page.context().addCookies(adminCookies);
    return;
  }
  await signInWithForm(page);
  adminCookies = await page.context().cookies();
}

async function signInWithForm(page: import('@playwright/test').Page) {
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto('/fr/auth/connexion', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('input[name="email"]')).toBeVisible({ timeout: 10000 });
    await page.locator('input[name="email"]').fill(SEED_EMAIL);
    await page.locator('input[name="password"]').fill(SEED_PASSWORD);
    const submitBtn = page.locator('button[type="submit"], form button').first();
    try {
      await Promise.all([
        page.waitForURL(/tableau-de-bord|dashboard/, { timeout: 12000 }),
        submitBtn.click(),
      ]);
      await page.waitForLoadState('domcontentloaded');
      return;
    } catch {
      if (attempt === 1) throw new Error('Sign-in failed after 2 attempts');
    }
  }
}

// ─── Admin access guard ─────────────────────────────────────────────

test.describe('CMS Admin access', () => {
  test('unauthenticated user is redirected from admin pages', async ({ page }) => {
    await page.goto('/fr/admin/site');
    await expect(page).toHaveURL(/connexion|sign-in/);
  });
});

// ─── Site settings page ─────────────────────────────────────────────

test.describe('CMS Site settings page', () => {
  test.beforeEach(async ({ page }) => {
    await signInAsAdmin(page);
  });

  test('site page loads successfully', async ({ page }) => {
    const response = await page.goto('/fr/admin/site', { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBeTruthy();
    expect(response?.status()).toBe(200);
  });

  test('site page contains settings form', async ({ page }) => {
    await page.goto('/fr/admin/site', { waitUntil: 'domcontentloaded' });
    // Forms are inside JS-activated tab panels — verify they exist in the DOM
    await expect(page.locator('form').first()).toBeAttached({ timeout: 10000 });
  });

  test('site page has tabs for settings and hours', async ({ page }) => {
    await page.goto('/fr/admin/site', { waitUntil: 'domcontentloaded' });
    // Look for tab-like elements with role or data-attributes
    const tabs = page.locator('[role="tab"], [data-tab], button:has-text("Heures"), button:has-text("Contact"), button:has-text("Social"), a[role="tab"]');
    await expect(tabs.first()).toBeVisible({ timeout: 10000 });
  });
});

// ─── Navigation page ────────────────────────────────────────────────

test.describe('CMS Navigation page', () => {
  test.beforeEach(async ({ page }) => {
    await signInAsAdmin(page);
  });

  test('navigation page loads successfully', async ({ page }) => {
    const response = await page.goto('/fr/admin/navigation', { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBeTruthy();
    expect(response?.status()).toBe(200);
  });

  test('navigation page contains management UI', async ({ page }) => {
    await page.goto('/fr/admin/navigation', { waitUntil: 'domcontentloaded' });
    // Navigation uses JS-driven inline editing, not traditional forms
    await expect(page.locator('#cms-nav-data').first()).toBeVisible({ timeout: 10000 });
  });
});

// ─── Theme page ─────────────────────────────────────────────────────

test.describe('CMS Theme page', () => {
  test.beforeEach(async ({ page }) => {
    await signInAsAdmin(page);
  });

  test('theme page loads successfully', async ({ page }) => {
    const response = await page.goto('/fr/admin/theme', { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBeTruthy();
    expect(response?.status()).toBe(200);
  });

  test('theme page contains form', async ({ page }) => {
    await page.goto('/fr/admin/theme', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('form').first()).toBeVisible({ timeout: 10000 });
  });
});
