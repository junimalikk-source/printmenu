import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { PRICES } from '../../functions/lib/pricing.js';

const cuisines = readdirSync('_data/cuisines').filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(readFileSync(`_data/cuisines/${f}`, 'utf8')));
const sitemap = readFileSync('sitemap.xml', 'utf8');
const llms = readFileSync('llms.txt', 'utf8');
const robots = readFileSync('robots.txt', 'utf8');
const gbp = p => '£' + (p / 100).toLocaleString('en-GB');

describe('generated site files (run `npm run build` if these fail)', () => {
  it('has a built page, a sitemap entry and an llms.txt entry for every cuisine', () => {
    for (const c of cuisines) {
      expect(existsSync(`cuisine/${c.slug}.html`), c.slug).toBe(true);
      expect(sitemap).toContain(`<loc>https://printmenu.co.uk/cuisine/${c.slug}</loc>`);
      expect(llms).toContain(`https://printmenu.co.uk/cuisine/${c.slug})`);
    }
  });

  it('has no built cuisine page without a content file', () => {
    const built = readdirSync('cuisine').filter(f => f.endsWith('.html')).map(f => f.replace('.html', '')).sort();
    expect(built).toEqual(cuisines.map(c => c.slug).sort());
  });

  it('llms.txt shows the live price for every size and quantity', () => {
    for (const [sku, p] of Object.entries(PRICES)) {
      if (sku === 'TEST-1') continue;
      expect(llms, sku).toContain(gbp(p.amount_pence));
    }
  });

  it('every page links its preview image to a file that exists', () => {
    expect(existsSync('assets/og-image.png')).toBe(true);
    for (const f of ['index.html', 'cuisine.html', ...cuisines.map(c => `cuisine/${c.slug}.html`)]) {
      expect(readFileSync(f, 'utf8'), f).toContain('content="https://printmenu.co.uk/assets/og-image.png"');
    }
  });

  it('robots.txt allows AI crawlers and points at the sitemap', () => {
    for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) {
      expect(robots).toContain(`User-agent: ${bot}`);
    }
    expect(robots).toContain('Sitemap: https://printmenu.co.uk/sitemap.xml');
    expect(robots).not.toMatch(/^Disallow: \/\s*$/m);
  });

  it('no page a customer reads contains an em dash or en dash', () => {
    const pages = ['index.html', 'cuisine.html', '404.html', 'privacy.html', 'terms.html', 'order-success.html',
      ...cuisines.map(c => `cuisine/${c.slug}.html`)];
    for (const f of pages) {
      const visible = readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, '');
      expect(visible.match(/[\u2014\u2013]/g), f).toBeNull();
    }
  });

  it('no page loads a tracking tag itself: they all go through the consent script', () => {
    const pages = ['index.html', 'cuisine.html', 'terms.html', 'privacy.html', '404.html', 'order-success.html',
      ...cuisines.map(c => `cuisine/${c.slug}.html`)];
    for (const f of pages) {
      const html = readFileSync(f, 'utf8');
      expect(html, f).toContain('<script src="/consent.js"></script>');
      expect(html, f).not.toMatch(/googletagmanager\.com|clarity\.ms|google-analytics\.com/);
      expect(html, f).not.toMatch(/<iframe[^>]*\ssrc=/);
    }
  });

  it('committed pages match a fresh build', () => {
    const files = ['index.html', 'cuisine.html', '404.html', 'privacy.html', 'terms.html', 'order-success.html',
      'sitemap.xml', 'llms.txt', '_partials/cuisine-list.html', ...cuisines.map(c => `cuisine/${c.slug}.html`)];
    const snapshot = () => files.map(f => readFileSync(f, 'utf8'));
    const before = snapshot();
    execSync('node scripts/build-cuisines.js && node scripts/build-head.js && node scripts/build-site-files.js', { stdio: 'pipe' });
    const after = snapshot();
    files.forEach((f, i) => expect(after[i] === before[i], `${f} was out of date; it has now been rebuilt, commit it`).toBe(true));
  });
});
