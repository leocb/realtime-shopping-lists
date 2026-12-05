import { expect, type Page, type APIRequestContext, test } from '@playwright/test';

function uniqueEmail(): string {
  return `shopper-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function startEmailLinkSignIn(page: Page, request: APIRequestContext, email: string) {
  await page.goto('/email-link');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send link' }).click();
  await expect(page.getByText('Check your email and open the link on this device.')).toBeVisible();

  const response = await request.get(
    'http://127.0.0.1:9099/emulator/v1/projects/demo-listas/oobCodes',
  );
  const payload = (await response.json()) as {
    oobCodes: Array<{ email: string; requestType: string; oobCode: string }>;
  };
  const code = payload.oobCodes.find(
    (entry) => entry.email === email && entry.requestType === 'EMAIL_SIGNIN',
  )?.oobCode;
  expect(code).toBeTruthy();

  await page.goto(`/email-link?mode=signIn&oobCode=${code}&apiKey=demo-key&lang=en`);
}

test('landing renders and switches language', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { name: 'Shopping Lists' })).toBeVisible();

  await page.getByLabel('Change language').selectOption('pt-BR');
  await expect(page.getByRole('heading', { name: 'Listas de Compras' })).toBeVisible();
});

test('sends a passwordless sign in link', async ({ page }) => {
  await page.goto('/email-link');
  await page.getByLabel('Email').fill(uniqueEmail());
  await page.getByRole('button', { name: 'Send link' }).click();

  await expect(page.getByText('Check your email and open the link on this device.')).toBeVisible();
});

test('signs up with an email link, saves profile and deletes the account', async ({
  page,
  request,
}) => {
  const email = uniqueEmail();

  await startEmailLinkSignIn(page, request, email);
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByLabel('Name').fill('Ana');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Hello, Ana' })).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByLabel('Type DELETE to confirm').fill('DELETE');
  await page.getByRole('button', { name: 'Delete forever' }).click();

  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole('heading', { name: 'Shopping Lists' })).toBeVisible();
});
