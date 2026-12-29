import { test, expect } from '@playwright/test';

test.describe('pricing table', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/'); });

  test('renders 4 size rows and 4 quantity columns', async ({ page }) => {
    await expect(page.locator('#pricing .pt-row')).toHaveCount(4);
    await expect(page.locator('#pricing .pt-head .pt-col')).toHaveCount(4);
  });

  test('A4 row is marked Most Popular', async ({ page }) => {
    const a4row = page.locator('#pricing .pt-row[data-size="A4"]');
    await expect(a4row).toContainText(/most popular/i);
  });

  test('40K column has Best Value badge', async ({ page }) => {
    await expect(page.locator('#pricing .pt-head .pt-col[data-qty="40K"]')).toContainText(/best value/i);
  });

  test('100K column has Bulk Savings badge', async ({ page }) => {
    await expect(page.locator('#pricing .pt-head .pt-col[data-qty="100K"]')).toContainText(/bulk savings/i);
  });

  test('A4 / 10K cell shows £425', async ({ page }) => {
    const cell = page.locator('#pricing .pt-cell[data-size="A4"][data-qty="10K"]');
    await expect(cell.locator('.pt-now')).toContainText('£425');
  });

  test('A3 / 100K cell shows £3,000', async ({ page }) => {
    const cell = page.locator('#pricing .pt-cell[data-size="A3"][data-qty="100K"]');
    await expect(cell.locator('.pt-now')).toContainText('£3,000');
  });

  test('on mobile the table reflows to stacked cards', async ({ page, viewport }) => {
    test.skip(viewport.width >= 720, 'mobile-only');
    await page.goto('/');
    const a4row = page.locator('#pricing .pt-row[data-size="A4"]');
    await expect(a4row).toBeVisible();

    // In the stacked layout, the row should display as block, not a 5-column grid.
    const display = await a4row.evaluate(el => getComputedStyle(el).display);
    expect(display).toBe('block');
  });

  test('no stale sale pricing is shown', async ({ page }) => {
    await expect(page.locator('#pricing .pt-was')).toHaveCount(0);
    await expect(page.locator('.sale-banner')).toHaveCount(0);
  });

  // Note: click-behavior tests (cell → form prefill) used to live here.
  // Removed because cells now trigger Stripe Checkout instead of prefill;
  // that flow is covered end-to-end in tests/e2e/checkout.spec.js.
});
