import { expect, test } from '@playwright/test';

test('landing renders and switches language', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Shopping Lists' })).toBeVisible();

  await page.getByLabel('Change language').selectOption('pt-BR');
  await expect(page.getByRole('heading', { name: 'Listas de Compras' })).toBeVisible();
});
