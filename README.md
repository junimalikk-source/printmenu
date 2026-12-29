# PrintMenu.co.uk

The website for [printmenu.co.uk](https://printmenu.co.uk), a takeaway menu printer in Bradford.

Static HTML, CSS and plain JavaScript, hosted on Cloudflare Pages. Pushing to `main` publishes the site. Cloudflare runs no build, so the built pages are committed.

## Working on it

```bash
npm install
npm run dev          # http://localhost:8080
npm run build        # rebuild cuisine pages, shared blocks, sitemap.xml and llms.txt
npm test             # unit tests
npx playwright test  # browser tests, desktop and mobile
npm run validate:html
```

Run `npm run build` after any change to `_partials/`, `_data/` or prices, and commit the result.

## Where things live

| Path | What it is |
|---|---|
| `index.html` | Home page |
| `cuisine.html` | List of cuisines. The list itself is built from `_data/cuisines/` |
| `_data/cuisines/<slug>.json` | The words for one cuisine page. Add a file here to add a page |
| `cuisine/<slug>.html` | Built by `scripts/build-cuisines.js`. Do not edit by hand |
| `_partials/` | Blocks shared by every page (header, footer, price table, tracking tags). Edit these, never the copies inside pages |
| `styles.css` | All styles. The comment at the top lists the sections and the design rules |
| `script.js`, `assets/checkout.js` | Navigation, lightbox, and card checkout |
| `functions/` | Cloudflare functions for Stripe checkout. `functions/lib/pricing.js` is the one price list |
| `sitemap.xml`, `llms.txt` | Built by `scripts/build-site-files.js` |
| `robots.txt`, `_headers`, `_redirects` | Crawler rules, security headers, old-URL redirects |

## Changing a price

Change it in `functions/lib/pricing.js` and in `_partials/pricing-section.html`, then run `npm run build`. A unit test fails if the two disagree.

## Adding a cuisine page

Copy a file in `_data/cuisines/`, rewrite it, run `npm run build`. The page, the hub list, the sitemap and `llms.txt` all pick it up. Add it to the menu in `_partials/site-header.html` if it should appear there.
