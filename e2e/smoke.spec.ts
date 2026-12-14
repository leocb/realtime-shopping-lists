import { expect, type Page, test } from '@playwright/test';

async function installVirtualAuthenticator(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send('WebAuthn.enable');
  await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return client;
}

async function signUpWithPasskey(page: Page, name = 'Ana'): Promise<void> {
  await installVirtualAuthenticator(page);
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'New here? Create a passkey' }).click();
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: 'Create passkey' }).click();

  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function createList(
  page: Page,
  options: { listName: string; placeName: string; isles: string[] },
) {
  await page.getByRole('link', { name: 'New list' }).first().click();
  await expect(page).toHaveURL(/\/lists\/new$/);

  await page.getByLabel('List name').fill(options.listName);
  await page.getByLabel('Place name').fill(options.placeName);

  for (const [index, isle] of options.isles.entries()) {
    await page.getByRole('button', { name: 'Add isle' }).first().click();
    await page.getByPlaceholder('Produce').nth(index).fill(isle);
  }

  await page.getByRole('button', { name: 'Create list' }).click();
  await expect(page).toHaveURL(/\/lists\/(?!new$)[A-Za-z0-9]+$/);
  await expect(page.getByRole('heading', { name: options.listName })).toBeVisible();
}

function listCard(page: Page, name: string) {
  return page.locator('a[href^="/lists/"]').filter({ hasText: name });
}

async function openListMenu(page: Page) {
  await page.getByLabel('List menu').click();
}

test('landing renders and switches language in settings', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { name: 'Shopping Lists' })).toBeVisible();

  await signUpWithPasskey(page, 'Ana');
  await page.goto('/settings');
  await page.getByLabel('Change language').selectOption('pt-BR');
  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible();
});

test('signs in with the registered passkey', async ({ page }) => {
  await signUpWithPasskey(page, 'Ana');

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/welcome$/);

  await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
  await expect(page.getByRole('heading', { name: 'Lists' })).toBeVisible();
});

test('creates a place and a list, then deletes the account', async ({ page }) => {
  await signUpWithPasskey(page);

  await createList(page, {
    listName: 'Weekly groceries',
    placeName: 'Market',
    isles: ['Produce'],
  });

  await expect(page.getByText('No items yet.')).toBeVisible();
  await page.getByLabel('Back to lists').click();
  await expect(page.getByRole('heading', { name: 'Lists' })).toBeVisible();
  await expect(listCard(page, 'Weekly groceries')).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByLabel('Type DELETE to confirm').fill('DELETE');
  await page.getByRole('button', { name: 'Delete forever' }).click();

  await expect(page).toHaveURL(/\/welcome$/, { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Shopping Lists' })).toBeVisible();
});

test('archives, restores and duplicates a list', async ({ page }) => {
  await signUpWithPasskey(page);
  await createList(page, { listName: 'Costco run', placeName: 'Costco', isles: [] });

  await page.getByLabel('Back to lists').click();
  await listCard(page, 'Costco run').click();

  await openListMenu(page);
  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole('link', { name: 'Archive' }).click();
  await expect(page.getByRole('heading', { name: 'Archive' })).toBeVisible();
  await expect(listCard(page, 'Costco run')).toBeVisible();

  await page.getByRole('button', { name: 'Restore' }).click();
  await page.getByLabel('Back to lists').click();
  await expect(listCard(page, 'Costco run')).toBeVisible();

  await listCard(page, 'Costco run').click();
  const originalUrl = page.url();
  await openListMenu(page);
  await page.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page).toHaveURL(
    (url) => url.href !== originalUrl && /\/lists\/[A-Za-z0-9]+$/.test(url.pathname),
    { timeout: 15_000 },
  );

  await page.getByLabel('Back to lists').click();
  await expect(listCard(page, 'Costco run')).toHaveCount(2);
});

test('reorders isles and keeps the order after a reload', async ({ page }) => {
  await signUpWithPasskey(page);
  await createList(page, {
    listName: 'Fresh run',
    placeName: 'Fresh market',
    isles: ['Produce', 'Bakery'],
  });

  await openListMenu(page);
  await page.getByRole('link', { name: 'Place settings' }).click();
  await expect(page.getByRole('heading', { name: 'Place settings' })).toBeVisible();

  await expect(page.getByPlaceholder('Produce').nth(0)).toHaveValue('Produce');
  await expect(page.getByPlaceholder('Produce').nth(1)).toHaveValue('Bakery');

  await page.getByRole('button', { name: 'Move up' }).nth(1).click();
  await expect(page.getByText('Saved')).toBeVisible();

  await page.reload();
  await expect(page.getByPlaceholder('Produce').nth(0)).toHaveValue('Bakery');
  await expect(page.getByPlaceholder('Produce').nth(1)).toHaveValue('Produce');
});

test('adds, suggests, buys, undoes, edits and deletes items', async ({ page }) => {
  await signUpWithPasskey(page);
  await createList(page, {
    listName: 'Weekly shop',
    placeName: 'Market',
    isles: ['Produce', 'Dairy'],
  });

  const addInput = page.getByLabel('Add item');
  await addInput.fill('Milk');
  await addInput.press('Enter');

  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Add item' })).toBeVisible();
  await sheet.getByLabel('Isle').click();
  await sheet
    .getByRole('listbox', { name: 'Isle' })
    .getByRole('button', { name: /Produce/ })
    .click();
  await sheet.getByRole('spinbutton', { name: 'Quantity' }).fill('2');
  await sheet.getByLabel('Unit').click();
  await sheet
    .getByRole('listbox', { name: 'Unit' })
    .getByRole('button', { name: 'L', exact: true })
    .click();
  await sheet.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(sheet.getByRole('spinbutton', { name: 'Quantity' })).toHaveValue('2.1');
  await sheet.getByRole('spinbutton', { name: 'Quantity' }).fill('2');
  await sheet.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page.getByText('Item added.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buy Milk' })).toBeVisible();
  await expect(page.getByText('2 L')).toBeVisible();

  await addInput.fill('Mil');
  const suggestions = page.getByRole('list', { name: 'Suggestions' });
  await expect(suggestions).toBeVisible();
  await suggestions.getByRole('button').first().click();

  await expect(page.getByRole('heading', { name: 'Add item' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Quantity updated.')).toBeVisible();
  await expect(page.getByText('4 L')).toBeVisible();

  await page.getByRole('button', { name: 'Buy Milk' }).click();
  await expect(page.getByRole('button', { name: 'Buy Milk' })).toHaveCount(0);
  await expect(page.getByText('Bought by Ana')).toBeVisible();

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Buy Milk' })).toBeVisible();

  await page.getByRole('button', { name: /Milk/ }).filter({ hasText: '4 L' }).click();
  await page.getByLabel('Product').fill('Oat milk');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Item updated.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buy Oat milk' })).toBeVisible();

  await page
    .getByRole('button', { name: /Oat milk/ })
    .filter({ hasText: '4 L' })
    .click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete item' }).click();
  await expect(page.getByText('Item deleted.')).toBeVisible();
  await expect(page.getByText('No items yet.')).toBeVisible();
});

test('shares a list, joins from an invite and keeps a snapshot after removal', async ({
  page,
  browser,
}) => {
  await signUpWithPasskey(page);
  await createList(page, { listName: 'Shared shop', placeName: 'Market', isles: ['Produce'] });

  const addInput = page.getByLabel('Add item');
  await addInput.fill('Milk');
  await addInput.press('Enter');
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Buy Milk' })).toBeVisible();

  await openListMenu(page);
  await page.getByRole('link', { name: 'Members' }).click();
  await expect(page.getByRole('heading', { name: 'Members' })).toBeVisible();
  await page.getByRole('button', { name: 'Create link' }).click();
  const link = await page.getByLabel('Invite link').inputValue();
  expect(link).toContain('/join/');

  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  await signUpWithPasskey(otherPage, 'Bia');

  await otherPage.goto(link);
  await expect(otherPage.getByRole('heading', { name: 'Shared shop' })).toBeVisible();
  await otherPage.getByRole('button', { name: 'Join list' }).click();
  await expect(otherPage).toHaveURL(/\/lists\/[A-Za-z0-9]+$/);
  await expect(otherPage.getByRole('button', { name: 'Buy Milk' })).toBeVisible();

  await page.reload();
  await expect(page.getByText('Bia')).toBeVisible();
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).last().click();
  await expect(page.getByText('Member removed.')).toBeVisible();

  await otherPage.goto('/');
  await expect(otherPage.getByRole('heading', { name: 'Lists' })).toBeVisible();
  await otherPage.getByText('Shared shop').first().click();
  await expect(otherPage.getByRole('button', { name: 'Buy Milk' })).toBeVisible();

  await otherContext.close();
});

test('scans a barcode manually and saves integration keys', async ({ page }) => {
  await signUpWithPasskey(page);
  await createList(page, { listName: 'Scan shop', placeName: 'Market', isles: [] });

  await page.getByRole('button', { name: 'Scan barcode' }).click();
  const scannerTitle = page.getByRole('heading', { name: 'Scan barcode' });
  await expect(scannerTitle).toBeVisible();
  const scannerBox = await scannerTitle.boundingBox();
  expect(scannerBox).not.toBeNull();
  expect(scannerBox!.y).toBeLessThan(120);
  await page.getByRole('button', { name: 'Type the code' }).click();
  await page.getByLabel('Barcode number').fill('3017620422003');
  await page.route('**/lookupBarcode', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Use code' }).click();
  await expect(page.getByText('Looking for info...')).toBeVisible();
  await expect(page.getByText('Looking for info...')).toHaveCount(0, { timeout: 15000 });
  await page.unroute('**/lookupBarcode');
  await expect(page.getByRole('heading', { name: 'Add item' })).toBeVisible();

  await page.getByRole('button', { name: 'Close' }).first().click();
  await page.goto('/settings');
  await page.getByLabel('BarcodeReport API key').fill('test-key');
  await page.getByLabel('Go-UPC API key').fill('test-go-key');
  await page.getByRole('button', { name: 'Save integrations' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByText('A key is saved on your account.')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove BarcodeReport key' }).click();
  await expect(page.getByText('Key removed.')).toBeVisible();
  await page.getByRole('button', { name: 'Remove Go-UPC key' }).click();
  await expect(page.getByText('Key removed.')).toBeVisible();
  await expect(page.getByText('A key is saved on your account.')).toHaveCount(0);
});

test('opens session pricing and handles a missing AI key', async ({ page }) => {
  await signUpWithPasskey(page);
  await createList(page, { listName: 'Receipt shop', placeName: 'Market', isles: [] });
  const listId = page.url().split('/').pop();

  const addInput = page.getByLabel('Add item');
  await addInput.fill('Milk');
  await addInput.press('Enter');
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Buy Milk' }).click();
  await expect(page.getByText('Bought by Ana')).toBeVisible();

  await openListMenu(page);
  await page.getByRole('link', { name: 'Price last session' }).click();
  await expect(page.getByRole('heading', { name: 'Price a session' })).toBeVisible();
  await expect(page.getByLabel('Session')).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles('public/pwa-64x64.png');
  await page.getByRole('button', { name: 'Read receipt' }).click();
  await expect(page.getByText('Add your OpenRouter key in settings.')).toBeVisible();

  await page.goto(`/lists/${listId}/expenses`);
  await expect(page.getByRole('heading', { name: 'Expenses' })).toBeVisible();
  await expect(page.getByText('No reports yet')).toBeVisible();
});

test('tracks presence, shows notification settings and mutes a list', async ({ page, request }) => {
  await signUpWithPasskey(page);
  await createList(page, { listName: 'Quiet shop', placeName: 'Market', isles: [] });

  const presence = await request.get(
    'http://127.0.0.1:8080/v1/projects/demo-listas/databases/(default)/documents/presence',
    { headers: { Authorization: 'Bearer owner' } },
  );
  expect(await presence.text()).toContain('"state":');

  await openListMenu(page);
  await page.getByRole('button', { name: 'Mute this list' }).click();
  await expect(page.getByText('Notifications muted.')).toBeVisible();

  await openListMenu(page);
  await page.getByRole('button', { name: 'Unmute this list' }).click();
  await expect(page.getByText('Notifications on.')).toBeVisible();

  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await expect(page.getByText('Push is not configured for this build.')).toBeVisible();
});

test('clears and deletes a list, then removes the unused place', async ({ page }) => {
  await signUpWithPasskey(page);
  await createList(page, { listName: 'Corner shop', placeName: 'Corner', isles: ['Produce'] });

  await openListMenu(page);
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Clear list' }).click();
  await expect(page.getByText('List cleared.')).toBeVisible();

  await openListMenu(page);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete list' }).click();
  await expect(page.getByText('Delete the place too?')).toBeVisible();
  await page.getByRole('button', { name: 'Delete place' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Lists' })).toBeVisible();
  await expect(page.getByText('No lists yet')).toBeVisible();
});
