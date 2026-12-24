/**
 * Tests E2E Playwright Phase 0B :
 * - Back-office org : Equipes, Staff, Roles metier pre-packages, Profil legal, CMS, Retractations
 * - Front public autonome par organisation (/[lang]/o/[slug] et pages legales)
 * - Lien de retractation 1 clic dans le footer public et page /[lang]/withdrawal
 */
import { test, expect } from '@playwright/test';
import { signInAsAdmin } from './helpers/admin';

test.skip(({ browserName }) => browserName !== 'chromium', 'Parcours Phase 0B : Chromium');

test('front public par organisation (Mairie Annecy, Librairie, Solo Boulangerie) et retractation 1 clic', async ({ page }) => {
  // 1. Site public de la Mairie d'Annecy
  const mairieRes = await page.goto('/fr/o/mairie-annecy', { waitUntil: 'domcontentloaded' });
  expect(mairieRes?.status()).toBe(200);
  await expect(page.locator('[data-org-public="mairie-annecy"]')).toBeVisible();

  // 2. Page legale autonome de la Mairie
  const mlRes = await page.goto('/fr/o/mairie-annecy/mentions-legales', { waitUntil: 'domcontentloaded' });
  expect(mlRes?.status()).toBe(200);
  await expect(page.getByText('200063402')).toBeVisible();

  // 3. Site public d'un commerce (Librairie) et d'un espace Solo (Boulangerie Meythet)
  const libRes = await page.goto('/fr/o/librairie-arcades-sainte-claire', { waitUntil: 'domcontentloaded' });
  expect(libRes?.status()).toBe(200);
  const soloRes = await page.goto('/fr/o/perso-boulangerie-meythet', { waitUntil: 'domcontentloaded' });
  expect(soloRes?.status()).toBe(200);

  // 4. Lien obligatoire de retractation en 1 clic dans le footer et page dediee
  const footerLink = page.locator('[data-testid="footer-withdrawal-link"]').first();
  await expect(footerLink).toBeVisible();
  const wRes = await page.goto('/fr/withdrawal', { waitUntil: 'domcontentloaded' });
  expect(wRes?.status()).toBe(200);
  await expect(page.locator('[data-testid="one-click-withdrawal-page"]')).toBeVisible();
});

test('back-office organisation Phase 0B : equipes, staff, presets roles, profil legal, CMS et retractations', async ({ page }) => {
  await signInAsAdmin(page);
  const slug = 'mairie-annecy';
  // Activer la supervision Super-Admin sur Mairie d'Annecy
  await page.goto(`/fr/admin/organizations/${slug}`, { waitUntil: 'domcontentloaded' });
  await Promise.all([
    page.waitForURL(new RegExp(`/fr/organizations/${slug}/`) ),
    page.locator('[data-enter-supervision]').click(),
  ]);

  for (const sub of ['admin/teams', 'admin/staff', 'admin/legal', 'admin/cms', 'admin/withdrawals']) {
    const r = await page.goto(`/fr/organizations/${slug}/${sub}`, { waitUntil: 'domcontentloaded' });
    expect(r?.status(), sub).toBe(200);
  }
});
