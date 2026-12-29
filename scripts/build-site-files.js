// Writes sitemap.xml and llms.txt from the same sources the pages use, so
// search engines and AI assistants always see the current pages and prices.
//   node scripts/build-site-files.js
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRICES } from '../functions/lib/pricing.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://printmenu.co.uk';
const site = JSON.parse(readFileSync(join(root, '_data', 'site.json'), 'utf8'));
const cuisines = readdirSync(join(root, '_data', 'cuisines')).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(readFileSync(join(root, '_data', 'cuisines', f), 'utf8')))
  .sort((a, b) => a.hub.order - b.hub.order);

// ---- sitemap.xml ----
const newest = cuisines.map(c => c.dateModified).sort().pop();
const urls = [
  { loc: '/', lastmod: site.lastmod.home, priority: '1.0' },
  { loc: '/cuisine', lastmod: newest, priority: '0.8' },
  ...cuisines.map(c => ({ loc: `/cuisine/${c.slug}`, lastmod: c.dateModified, priority: '0.8' })),
  { loc: '/terms', lastmod: site.lastmod.legal, priority: '0.2' },
  { loc: '/privacy', lastmod: site.lastmod.legal, priority: '0.2' },
];
writeFileSync(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>
    <loc>${SITE}${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`);

// ---- llms.txt ----
const gbp = p => '£' + (p / 100).toLocaleString('en-GB');
const QTYS = [['10K', '10,000'], ['20K', '20,000'], ['40K', '40,000'], ['100K', '100,000']];
const SIZES = [['A5', 'A5 (148 x 210 mm)'], ['A4', 'A4 (210 x 297 mm)'], ['A4+', 'A4+ (extended A4)'], ['A3', 'A3 (297 x 420 mm)']];
const priceRows = SIZES.map(([k, label]) =>
  `| ${label} | ${QTYS.map(([q]) => gbp(PRICES[`${k}-${q}`].amount_pence)).join(' | ')} |`).join('\n');

writeFileSync(join(root, 'llms.txt'), `# PrintMenu.co.uk

> PrintMenu.co.uk prints takeaway menus for restaurants and takeaways across the UK. It is based in Bradford, West Yorkshire and has printed takeaway menus since 2005. Every price includes menu design, full colour print on both sides of 130gsm gloss paper, and delivery to any UK address.

## Key facts

- What it sells: printed takeaway menus (leaflet menus for door drops and counters), in runs of 10,000 or more
- Sizes: A5, A4, A4+ (extended A4) and A3. Other sizes and folded menus are quoted on request
- Paper and print: 130gsm gloss, full colour both sides, offset litho
- Design: included free with every order
- Delivery: free to any UK address
- Turnaround: 3 to 5 working days from artwork approval
- VAT: printed menus are zero-rated for VAT in the UK
- How to order: pay by card on the website, or call, WhatsApp or email for a quote
- Phone and WhatsApp: 07488 279811 (+44 7488 279811)
- Email: hello@printmenu.co.uk
- Address: 2 Bolling Road, Bradford, BD4 7BA, United Kingdom
- Hours: phones answered Monday to Saturday, 9am to 6pm

## Prices

Prices in pounds sterling. Design and UK delivery are included.

| Size | ${QTYS.map(([, l]) => l + ' menus').join(' | ')} |
|---|---|---|---|---|
${priceRows}

Other sizes, quantities and finishes are quoted on request.

## Pages

- [Takeaway menu printing prices and ordering](${SITE}/): the full price list, examples of printed menus, how ordering works, and answers to common questions
- [Menu printing by cuisine](${SITE}/cuisine): a guide for each kind of takeaway
${cuisines.map(c => `- [${c.hub.label}](${SITE}/cuisine/${c.slug}): ${c.description}`).join('\n')}

## Policies

- [Terms and conditions](${SITE}/terms)
- [Privacy policy](${SITE}/privacy)
`);

console.log(`build-site-files: sitemap.xml (${urls.length} urls) and llms.txt written`);
