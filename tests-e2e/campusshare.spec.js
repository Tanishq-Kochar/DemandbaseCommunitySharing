const { test, expect } = require('@playwright/test');

test('Priya borrows an item and Aarav approves and records the return', async ({ page }) => {
  const itemTitle = 'Bosch Precision Screwdriver Set (24-in-1)';

  await page.goto('/');
  await page.getByRole('button').filter({ hasText: 'Priya' }).click();
  await page.getByPlaceholder('Search items, owners, blocks...').fill(itemTitle);
  await page.getByText('Available only', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Available only' })).toBeChecked();

  const results = page.getByRole('article');
  await expect(results).toHaveCount(1);
  const item = results.filter({ has: page.getByRole('heading', { name: itemTitle, exact: true }) });
  await expect(item.getByText(/^Aarav\b/)).toBeVisible();
  await expect(item.getByText('Available', { exact: true })).toBeVisible();
  await item.getByRole('button', { name: 'Request to borrow' }).click();
  await expect(page.getByRole('heading', { name: 'Request to borrow' })).toBeVisible();
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(item.getByRole('button', { name: 'Request pending' })).toBeDisabled();

  await page.getByTitle('Log out').click();
  await page.getByRole('button').filter({ hasText: 'Aarav' }).click();
  await page.getByRole('button', { name: /^My Dashboard\b/ }).click();
  await page.getByRole('button', { name: /^Incoming Requests\b/ }).click();

  const requestRow = page.getByText(itemTitle, { exact: true }).locator('../../..');
  await expect(requestRow.getByText('Priya', { exact: true })).toBeVisible();
  await expect(requestRow.getByText('pending', { exact: true })).toBeVisible();
  await requestRow.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(requestRow.getByText('Borrowed', { exact: true })).toBeVisible();

  await requestRow.getByRole('button', { name: 'Mark Returned' }).click();
  await expect(requestRow.getByText('returned', { exact: true })).toBeVisible();
  await expect(requestRow.getByRole('button', { name: 'Mark Returned' })).toHaveCount(0);

  await page.getByRole('button', { name: /^My Listings\b/ }).click();
  const listing = page.getByText(itemTitle, { exact: true }).locator('..');
  await expect(listing.getByText('Available', { exact: true })).toBeVisible();
});
