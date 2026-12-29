import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

const cuisines = readdirSync('_data/cuisines').filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(readFileSync(`_data/cuisines/${f}`, 'utf8')));

test('cuisine hub links to every cuisine page', async ({ page }) => {
  await page.goto('/cuisine.html');
  await expect(page.locator('h1')).toContainText(/by cuisine/i);
  const hrefs = await page.locator('.hub-item h2 a').evaluateAll(els => els.map(e => e.getAttribute('href')));
  expect(hrefs.sort()).toEqual(cuisines.map(c => `/cuisine/${c.slug}`).sort());
});

for (const c of cuisines) {
  test(`${c.slug} page renders with prices, questions and valid structured data`, async ({ page }) => {
    await page.goto(`/cuisine/${c.slug}.html`);
    await expect(page.locator('h1')).toHaveText(c.h1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://printmenu.co.uk/cuisine/${c.slug}`);
    await expect(page.locator('.pt-cell[data-size][data-qty]')).toHaveCount(16);
    await expect(page.locator('#faq .faq-item')).toHaveCount(c.faq.items.length);
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = blocks.map(b => JSON.parse(b)['@type']);
    for (const t of ['BreadcrumbList', 'Service', 'Article', 'FAQPage']) expect(types).toContain(t);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // No link on the page may point at a cuisine page that does not exist.
    const links = await page.locator('a[href^="/cuisine/"]').evaluateAll(els => els.map(e => e.getAttribute('href')));
    const known = new Set(cuisines.map(x => `/cuisine/${x.slug}`));
    for (const l of links) expect(known.has(l), l).toBe(true);
  });
}

test('a price on a cuisine page starts card checkout', async ({ page }) => {
  let body = null;
  await page.route('**/api/create-checkout-session', async route => {
    body = route.request().postDataJSON();
    await route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"test"}' });
  });
  await page.goto('/cuisine/kebab-shop.html');
  await page.locator('.pt-cell[data-size="A4"][data-qty="10K"]').click();
  await expect.poll(() => body).toBeTruthy();
  expect(body).toMatchObject({ size: 'A4', qty: '10K' });
});

test('error page and legal pages use the shared layout', async ({ page }) => {
  for (const [path, heading] of [['/404.html', /isn't here/i], ['/privacy.html', /privacy/i], ['/terms.html', /terms/i]]) {
    await page.goto(path);
    await expect(page.locator('h1')).toContainText(heading);
    await expect(page.locator('#top-nav')).toBeVisible();
    await expect(page.locator('#site-footer')).toBeVisible();
  }
});
