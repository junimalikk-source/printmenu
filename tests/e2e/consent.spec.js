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

// For the tests about changing your mind, the tags have to actually run. This
// swaps Google's and Microsoft's scripts for a stand-in that behaves the way
// the real analytics tag does when a page closes: it sends one last request,
// unless it has been told to stop first. A request made as a page closes does
// not always reach the test, so the stand-in also leaves a note in the tab's
// own storage, which survives the reload and can always be read.
async function runStandInTrackers(page) {
  const seen = [];
  const standIn = `window.standInRunning = true;
  window.addEventListener('pagehide', function () {
    if (window['ga-disable-G-DXKTC9TSC8']) return;
    sessionStorage.setItem('standInSent', '1');
    navigator.sendBeacon('https://www.google-analytics.com/g/collect?stand-in=1');
  });`;
  await page.route(TRACKERS, route => {
    const url = route.request().url();
    seen.push(url);
    if (url.includes('googletagmanager.com/gtag/js')) {
      return route.fulfill({ contentType: 'application/javascript', body: standIn });
    }
    return route.abort();
  });
  return seen;
}

test('the stand-in tag does send a last request when a page closes normally', async ({ page }) => {
  const seen = await runStandInTrackers(page);
  await page.goto('/');
  await bar(page).getByRole('button', { name: 'Accept' }).click();
  await expect.poll(() => seen.some(u => u.includes('gtag/js'))).toBe(true);
  await page.waitForFunction(() => window.standInRunning === true);
  await page.goto('/cuisine');
  expect(await page.evaluate(() => sessionStorage.getItem('standInSent'))).toBe('1');
});

test('Cookie settings in the footer lets a visitor change their mind', async ({ page }) => {
  const seen = await runStandInTrackers(page);
  await page.goto('/');
  await bar(page).getByRole('button', { name: 'Accept' }).click();
  await expect.poll(() => seen.some(u => u.includes('gtag/js'))).toBe(true);
  await page.waitForFunction(() => window.standInRunning === true);

  await page.getByRole('button', { name: 'Cookie settings' }).click();
  await expect(bar(page)).toBeVisible();
  await expect(bar(page)).toBeFocused();

  // From the moment they click Reject, nothing more may be sent: not as the
  // page closes, and not after it reloads.
  seen.length = 0;
  await Promise.all([
    page.waitForEvent('load'),
    bar(page).getByRole('button', { name: 'Reject' }).click(),
  ]);
  await page.waitForLoadState('networkidle');
  await expect(bar(page)).toHaveCount(0);
  expect(seen).toEqual([]);
  expect(await page.evaluate(() => sessionStorage.getItem('standInSent'))).toBeNull();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pm_cookie_choice')).choice);
  expect(saved).toBe('rejected');
});

test('rejecting in one tab stops tracking in another tab that is still open', async ({ context }) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await runStandInTrackers(first);
  const seenSecond = await runStandInTrackers(second);

  await first.goto('/');
  await bar(first).getByRole('button', { name: 'Accept' }).click();
  await second.goto('/cuisine');
  await expect.poll(() => seenSecond.some(u => u.includes('gtag/js'))).toBe(true);
  await second.waitForFunction(() => window.standInRunning === true);
  await second.evaluate(() => { window.beforeReload = true; });

  seenSecond.length = 0;
  await first.getByRole('button', { name: 'Cookie settings' }).click();
  await bar(first).getByRole('button', { name: 'Reject' }).click();

  // The second tab notices, stops its tags and reloads without them.
  await expect.poll(() => second.evaluate(() => window.beforeReload === undefined)).toBe(true);
  await second.waitForLoadState('networkidle');
  expect(seenSecond).toEqual([]);
  expect(await second.evaluate(() => sessionStorage.getItem('standInSent'))).toBeNull();
});

test('accepting in one tab clears the banner in another', async ({ context }) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await watchTrackers(first);
  const seenSecond = await watchTrackers(second);
  await first.goto('/');
  await second.goto('/cuisine');
  await expect(bar(second)).toBeVisible();
  await bar(first).getByRole('button', { name: 'Accept' }).click();
  await expect(bar(second)).toHaveCount(0);
  await expect.poll(() => seenSecond.some(u => u.includes('googletagmanager.com/gtm.js'))).toBe(true);
});

test('the open banner does not cover the WhatsApp button', async ({ page }) => {
  await watchTrackers(page);
  await page.goto('/');
  await expect(bar(page)).toBeVisible();
  const barBox = await bar(page).boundingBox();
  const waBox = await page.locator('.wa-float').boundingBox();
  expect(waBox.y + waBox.height).toBeLessThanOrEqual(barBox.y);
  await bar(page).getByRole('button', { name: 'Reject' }).click();
  await expect(page.locator('html')).not.toHaveClass(/has-cookie-bar/);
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
