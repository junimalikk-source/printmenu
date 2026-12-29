import { test, expect } from '@playwright/test';

// Start every test here as a brand new visitor with no saved cookie choice.
test.use({ storageState: { cookies: [], origins: [] } });

const TRACKERS = /googletagmanager\.com|google-analytics\.com|clarity\.ms|doubleclick\.net|googleadservices\.com|maps\.google\.com/;

// Records every tracking request the page tries to make, and blocks it so the
// tests never depend on Google or Microsoft being reachable.
async function watchTrackers(page) {
  const seen = [];
  await page.route(TRACKERS, route => { seen.push(route.request().url()); return route.abort(); });
  return seen;
}

const bar = page => page.locator('.cookie-bar');

test('a new visitor sees the banner and nothing is tracked before they choose', async ({ page }) => {
  const seen = await watchTrackers(page);
  await page.goto('/');
  await expect(bar(page)).toBeVisible();
  await expect(bar(page).getByRole('button', { name: 'Accept' })).toBeVisible();
  await expect(bar(page).getByRole('button', { name: 'Reject' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(seen).toEqual([]);
  expect(await page.locator('.footer-map iframe').getAttribute('src')).toBeNull();
  await expect(page.locator('.footer-map')).toBeHidden();
});

test('Accept and Reject are the same size, so neither is pushed', async ({ page }) => {
  await watchTrackers(page);
  await page.goto('/');
  const accept = await bar(page).getByRole('button', { name: 'Accept' }).boundingBox();
  const reject = await bar(page).getByRole('button', { name: 'Reject' }).boundingBox();
  expect(Math.round(accept.width)).toBe(Math.round(reject.width));
  expect(Math.round(accept.height)).toBe(Math.round(reject.height));
});

test('rejecting hides the banner, keeps tracking off and is remembered', async ({ page }) => {
  const seen = await watchTrackers(page);
  await page.goto('/');
  await bar(page).getByRole('button', { name: 'Reject' }).click();
  await expect(bar(page)).toHaveCount(0);
  await page.goto('/cuisine/kebab-shop');
  await page.waitForLoadState('networkidle');
  await expect(bar(page)).toHaveCount(0);
  expect(seen).toEqual([]);
});

test('accepting loads the tags and the map, and is remembered on the next page', async ({ page }) => {
  const seen = await watchTrackers(page);
  await page.goto('/');
  await bar(page).getByRole('button', { name: 'Accept' }).click();
  await expect(bar(page)).toHaveCount(0);
  await expect.poll(() => seen.some(u => u.includes('googletagmanager.com/gtm.js'))).toBe(true);
  await expect.poll(() => seen.some(u => u.includes('googletagmanager.com/gtag/js'))).toBe(true);
  await expect.poll(() => seen.some(u => u.includes('clarity.ms/tag/'))).toBe(true);
  await expect(page.locator('.footer-map iframe')).toHaveAttribute('src', /maps\.google\.com/);

  seen.length = 0;
  await page.goto('/cuisine/kebab-shop');
  await expect(bar(page)).toHaveCount(0);
  await expect.poll(() => seen.some(u => u.includes('googletagmanager.com/gtm.js'))).toBe(true);
});

test('Cookie settings in the footer lets a visitor change their mind', async ({ page }) => {
  const seen = await watchTrackers(page);
  await page.goto('/');
  await bar(page).getByRole('button', { name: 'Accept' }).click();
  await expect.poll(() => seen.length).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Cookie settings' }).click();
  await expect(bar(page)).toBeVisible();
  await expect(bar(page)).toBeFocused();

  // Rejecting after accepting reloads the page so the tags stop running.
  await Promise.all([
    page.waitForEvent('load'),
    bar(page).getByRole('button', { name: 'Reject' }).click(),
  ]);
  seen.length = 0;
  await page.waitForLoadState('networkidle');
  await expect(bar(page)).toHaveCount(0);
  expect(seen).toEqual([]);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pm_cookie_choice')).choice);
  expect(saved).toBe('rejected');
});

test('a choice older than six months is asked again', async ({ page }) => {
  const seen = await watchTrackers(page);
  await page.addInitScript(() => {
    const sevenMonths = 210 * 24 * 60 * 60 * 1000;
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('pm_cookie_choice', JSON.stringify({ choice: 'accepted', at: Date.now() - sevenMonths }));
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/');
  await expect(bar(page)).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(seen).toEqual([]);
});

test('the banner fits a phone screen without sideways scrolling', async ({ page }) => {
  await watchTrackers(page);
  await page.goto('/');
  await expect(bar(page)).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the banner itself has no serious accessibility problems', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await watchTrackers(page);
  await page.goto('/');
  await expect(bar(page)).toBeVisible();
  const results = await new AxeBuilder({ page }).include('.cookie-bar')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serious = results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
  expect(serious).toEqual([]);
});
