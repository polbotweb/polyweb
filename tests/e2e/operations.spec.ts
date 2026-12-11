/**
 * Bout en bout — durcissement production : écran d'exploitation (H17), page de maintenance
 * (503 + Retry-After, administration épargnée) et révocation à distance d'une session (H4).
 */
import { test, expect, request as playwrightRequest } from '@playwright/test';
import { signInAsAdmin } from './helpers/admin';
import { SEED_EMAIL, SEED_PASSWORD } from './global-setup';

test.skip(({ browserName }) => browserName !== 'chromium', 'Parcours admin : Chromium');

const setMaintenance = async (page: import('@playwright/test').Page, value: 'on' | 'inherit') => {
  await page.goto('/fr/admin/operations', { waitUntil: 'networkidle' });
  const form = page.locator('form:has(select[name="flags.maintenance"])');
  await form.locator('select[name="flags.maintenance"]').selectOption(value);
  await Promise.all([page.waitForURL(/saved=/), form.locator('button[type="submit"]').click()]);
};

test('exploitation : écran plateforme rendu avec état, crons et files', async ({ page }) => {
  await signInAsAdmin(page);
  const res = await page.goto('/fr/admin/operations', { waitUntil: 'networkidle' });
  expect(res?.status()).toBe(200);
  await expect(page.locator('[data-operations-page]')).toBeVisible();
  await expect(page.locator('select[name="flags.maintenance"]')).toBeVisible();
  await expect(page.locator('select[name="security.requireTwoFactor"]')).toHaveValue('off');
});

test('maintenance : le public reçoit 503 + Retry-After, l’administration reste accessible', async ({ page, browser }) => {
  await signInAsAdmin(page);
  try {
    await setMaintenance(page, 'on');
    const anon = await browser.newContext();
    try {
      const pub = await anon.newPage();
      const res = await pub.goto('/fr/');
      expect(res?.status()).toBe(503);
      expect(res?.headers()['retry-after']).toMatch(/^\d+$/);
      await expect(pub.locator('[data-maintenance-message]')).toBeVisible();
    } finally {
      await anon.close();
    }
    const admin = await page.goto('/fr/admin/operations');
    expect(admin?.status()).toBe(200);
  } finally {
    await setMaintenance(page, 'inherit');
  }
  const anon = await browser.newContext();
  const res = await (await anon.newPage()).goto('/fr/');
  expect(res?.status()).toBe(200);
  await anon.close();
});

test('profil : une autre session est listée puis révoquée à distance', async ({ page, baseURL }) => {
  await signInAsAdmin(page);
  const other = await playwrightRequest.newContext({ baseURL, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0' });
  try {
    let signIn = await other.post('/api/auth/sign-in/email', { data: { email: SEED_EMAIL, password: SEED_PASSWORD }, headers: { origin: baseURL! } });
    for (let i = 0; i < 3 && signIn.status() === 429; i++) {
      await page.waitForTimeout(10_000);
      signIn = await other.post('/api/auth/sign-in/email', { data: { email: SEED_EMAIL, password: SEED_PASSWORD }, headers: { origin: baseURL! } });
    }
    expect(signIn.ok()).toBeTruthy();
    expect((await (await other.get('/api/auth/get-session')).json())?.session).toBeTruthy();

    await page.goto('/fr/auth/profil', { waitUntil: 'networkidle' });
    const section = page.locator('[data-active-sessions]');
    await expect(section).toContainText('Session actuelle');
    const row = section.locator('tr', { hasText: 'Edge · Windows' }).first();
    await expect(row).toBeVisible();
    await Promise.all([page.waitForURL(/sessionsRevoked=1/), row.getByRole('button', { name: 'Révoquer' }).click()]);
    await expect(page.locator('[data-active-sessions] output')).toHaveText('Session révoquée.');
    expect((await (await other.get('/api/auth/get-session')).json())?.session ?? null).toBeNull();
  } finally {
    await other.dispose();
  }
});
