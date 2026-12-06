import { expect, test } from '@playwright/test';

test('landing page shows brand and exact footer credit', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Made by Mudassir Faaiz & Team', { exact: true })).toBeVisible();
});

test('login offers the three public categories without activation codes', async ({ page }) => {
  await page.goto('/login');
  for (const c of ['Student', 'Operator', 'Official']) await expect(page.getByRole('tab', { name: new RegExp(c) }).or(page.getByRole('button', { name: new RegExp(c) })).first()).toBeVisible();
  await expect(page.getByText(/activation code/i)).toHaveCount(0);
});

test('protected routes redirect to login', async ({ page }) => {
  await page.goto('/programs');
  await expect(page).toHaveURL(/\/login/);
});
