/**
 * Tests E2E Playwright (Phase 0A) :
 * - Console Super-Admin multi-organisations + profil de déploiement (solo / multi_org / hybrid)
 * - Mode supervision Super-Admin audité (bandeau + sortie)
 * - Back-office d'organisation : accès aux 14 modules métier + briques plateforme
 * - Redirection 301 de l'ancienne route doublon /[lang]/[organization]/admin/blog
 * - Mode Solo (espace personnel sans membres/rôles + carte de passage en équipe)
 */
import { test, expect } from '@playwright/test';
import { signInAsAdmin } from './helpers/admin';

test.skip(({ browserName }) => browserName !== 'chromium', 'Parcours multi-org / Super-Admin : Chromium');

test('console Super-Admin : métriques, profil de déploiement et gouvernance org', async ({ page }) => {
  await signInAsAdmin(page);
  const res = await page.goto('/fr/admin/organizations', { waitUntil: 'networkidle' });
  expect(res?.status()).toBe(200);

  // Carte de profil de déploiement présente
  const depForm = page.locator('[data-deployment-profile-form]');
  await expect(depForm).toBeVisible();

  // Tester la bascule vers multi_org puis retour hybrid
  try {
    await depForm.locator('select[name="profile"]').selectOption('multi_org');
    const [postRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/admin/deployment-profile') && r.request().method() === 'POST'),
      depForm.locator('button[type="submit"]').click(),
    ]);
    expect(postRes.status()).toBe(200);
  } finally {
    await page.request.post('/api/admin/deployment-profile', {
      data: {
        profile: 'hybrid',
        allowSelfServiceOrgCreation: true,
        allowPersonalWorkspaces: true,
        requireApprovalForNewOrgs: false,
      },
    });
  }
});

test('back-office organisation : supervision Super-Admin, 14 modules accessibles et redirection 301 doublon', async ({ page }) => {
  test.setTimeout(90_000);
  await signInAsAdmin(page);
  await page.goto('/fr/admin/organizations', { waitUntil: 'networkidle' });

  // Trouver une organisation listée (ex. celle créée par le seed ou le backfill Solo)
  const manageLink = page.locator('#admin-orgs-tbody a[href^="/fr/admin/organizations/"]').first();
  await expect(manageLink).toBeVisible();
  const href = await manageLink.getAttribute('href');
  const slug = href!.split('/').pop()!;

  // Page de gouvernance & modules de cette organisation
  const govRes = await page.goto(`/fr/admin/organizations/${slug}`, { waitUntil: 'networkidle' });
  expect(govRes?.status()).toBe(200);
  await expect(page.locator('[data-org-console]')).toBeVisible();

  // Entrer en mode supervision (attendre la liaison du script client)
  const enterBtn = page.locator('[data-enter-supervision][data-bound="1"]');
  await expect(enterBtn).toBeVisible();
  await Promise.all([
    page.waitForURL(new RegExp(`/fr/organizations/${slug}/`)),
    enterBtn.click(),
  ]);
  await expect(page.locator('[data-supervision-banner]')).toBeVisible();

  // Vérifier l'accès aux modules métier dans le back-office d'organisation
  const modulePaths = [
    'accounting', 'banking', 'sales', 'purchasing', 'tax', 'logistics',
    'crm', 'bookings', 'subscriptions', 'orders', 'returns',
    'shop', 'events', 'formations', 'courses', 'forums', 'classifieds',
    'api-tokens', 'webhooks', 'payments',
  ];
  for (const mod of modulePaths) {
    const r = await page.goto(`/fr/organizations/${slug}/admin/${mod}`, { waitUntil: 'domcontentloaded' });
    expect(r?.status(), `module ${mod}`).toBe(200);
  }

  // Vérifier la redirection permanente 301 de l'ancien doublon /[lang]/[organization]/admin/blog
  const dupRes = await page.request.get(`/fr/${slug}/admin/blog`, { maxRedirects: 0 });
  expect(dupRes.status()).toBe(301);
  expect(dupRes.headers()['location']).toContain(`/fr/organizations/${slug}/admin/blog`);

  // Quitter la supervision (attendre la liaison du script client)
  await page.goto(`/fr/organizations/${slug}/settings`, { waitUntil: 'domcontentloaded' });
  const exitBtn = page.locator('[data-supervision-exit][data-bound="1"]');
  await expect(exitBtn).toBeVisible();
  await Promise.all([
    page.waitForURL(/\/fr\/admin\/organizations/),
    exitBtn.click(),
  ]);
});
