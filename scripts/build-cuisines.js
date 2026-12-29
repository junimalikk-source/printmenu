#!/usr/bin/env node
// Builds every cuisine page (cuisine/<slug>.html) from its content file in
// _data/cuisines/<slug>.json, so all cuisine pages share one layout.
//
// To add a cuisine: copy an existing JSON file, change the wording, then run
//   npm run build
// Never edit cuisine/*.html by hand: the next build overwrites it.

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, '_data', 'cuisines');
const SITE = 'https://printmenu.co.uk';
const PHONE_TEL = '+447488279811';
const PHONE = '07488 279811';
const WA = 'https://wa.me/447488279811';
const OG_IMAGE = `${SITE}/assets/og-image.png`;

const esc = s => String(s)
  .replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, '&amp;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Body copy may carry a small set of inline tags (a, strong, em); pass through.
const html = s => String(s);
const plain = s => String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const ld = obj => `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n</script>`;
const indent = (s, n) => s.split('\n').map(l => (l ? ' '.repeat(n) + l : l)).join('\n');

const provider = {
  '@type': 'LocalBusiness',
  '@id': `${SITE}/#business`,
  name: 'PrintMenu.co.uk',
  url: `${SITE}/`,
  logo: `${SITE}/assets/logos/printmenu-logo.png`,
  image: OG_IMAGE,
  telephone: PHONE_TEL,
  email: 'hello@printmenu.co.uk',
  priceRange: '££',
  foundingDate: '2005',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '2 Bolling Road',
    addressLocality: 'Bradford',
    addressRegion: 'West Yorkshire',
    postalCode: 'BD4 7BA',
    addressCountry: 'GB',
  },
};

const USP_LABELS = ['Turnaround', 'Design', 'Delivery', 'Paper'];

function page(c, all) {
  const url = `${SITE}/cuisine/${c.slug}`;
  const waHref = `${WA}?text=${encodeURIComponent(c.whatsappText)}`;

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Cuisines', item: `${SITE}/cuisine` },
        { '@type': 'ListItem', position: 3, name: c.breadcrumb, item: url },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      serviceType: c.service.serviceType,
      name: c.service.name,
      description: c.service.description,
      url,
      provider,
      areaServed: { '@type': 'Country', name: 'United Kingdom' },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'GBP',
        lowPrice: '200',
        highPrice: '3000',
        offerCount: '16',
        availability: 'https://schema.org/InStock',
        url: `${url}#pricing`,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: c.article.headline,
      description: c.article.description,
      image: OG_IMAGE,
      author: { '@type': 'Organization', name: 'PrintMenu.co.uk', url: `${SITE}/` },
      publisher: {
        '@type': 'Organization',
        name: 'PrintMenu.co.uk',
        logo: { '@type': 'ImageObject', url: `${SITE}/assets/logos/printmenu-logo.png` },
      },
      datePublished: c.article.datePublished,
      dateModified: c.dateModified,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: c.faq.items.map(f => ({
        '@type': 'Question',
        name: plain(f.q),
        acceptedAnswer: { '@type': 'Answer', text: plain(f.a) },
      })),
    },
  ];

  const usps = c.usps.map((u, i) => `          <div class="usp">
            <dt>${USP_LABELS[i]}</dt>
            <dd><strong>${esc(u.value)}</strong><span>${esc(u.note)}</span></dd>
          </div>`).join('\n');

  const points = c.design.items.map(i => `          <div class="point">
            <h3>${esc(i.h3)}</h3>
            <p>${html(i.p)}</p>
          </div>`).join('\n');

  const anatomy = c.anatomy.items.map(i => `          <li class="anatomy-item">
            <h3>${esc(i.h3)}</h3>
            <p>${html(i.p)}</p>
          </li>`).join('\n');

  const gallery = c.gallery && c.gallery.images.length ? `
    <section id="gallery" class="gallery">
      <div class="container">
        <div class="section-header">
          <h2>${esc(c.gallery.h2)}</h2>
          <p>${esc(c.gallery.intro)}</p>
        </div>
        <div class="gallery-grid gallery-grid--sheets">
${c.gallery.images.map(g => `          <button type="button" class="gallery-item" data-src="${esc(g.src)}" data-caption="${esc(g.caption)}">
            <img src="${esc(g.src)}" alt="${esc(g.alt)}" loading="lazy" width="${g.w}" height="${g.h}">
            <span class="gallery-cap">${esc(g.caption)}</span>
          </button>`).join('\n')}
        </div>
      </div>
    </section>
` : '';

  const half = Math.ceil(c.faq.items.length / 2);
  const faqCol = items => `          <div class="faq-col">
${items.map(f => `            <details class="faq-item">
              <summary>${esc(f.q)}</summary>
              <p>${html(f.a)}</p>
            </details>`).join('\n')}
          </div>`;

  const related = c.related.items.map(r => {
    const target = r.slug ? all.find(x => x.slug === r.slug) : null;
    if (r.slug && !target) throw new Error(`${c.slug}: related page "${r.slug}" does not exist`);
    const href = r.slug ? `/cuisine/${r.slug}` : r.href;
    return `          <li><a href="${esc(href)}">${esc(r.label)}</a>${r.text ? `<span>${esc(r.text)}</span>` : ''}</li>`;
  }).join('\n');

  const hi = c.heroImage;

  return `<!doctype html>
<html lang="en">
<head>
  <!-- head-shared:start -->
  <!-- head-shared:end -->

  <title>${esc(c.title)}</title>
  <meta name="description" content="${esc(c.description)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${url}">

  <meta property="og:title" content="${esc(c.ogTitle || c.title)}">
  <meta property="og:description" content="${esc(c.ogDescription || c.description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${OG_IMAGE}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="PrintMenu.co.uk">
  <meta property="og:locale" content="en_GB">
  <meta name="twitter:card" content="summary_large_image">

${schemas.map(s => indent(ld(s), 2)).join('\n\n')}
</head>

<body>
  <!-- body-start:start -->
  <!-- body-start:end -->
  <a class="skip-link" href="#page-hero">Skip to content</a>

  <!-- site-header:start -->
  <!-- site-header:end -->

  <main>
    <section id="page-hero" class="hero page-hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <nav class="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li><a href="/">Home</a></li>
              <li><a href="/cuisine">Cuisines</a></li>
              <li aria-current="page">${esc(c.breadcrumb)}</li>
            </ol>
          </nav>
          <h1>${esc(c.h1)}</h1>
          <p class="hero-offer">${html(c.offer)}</p>

          <dl class="hero-prices">
            <div><dt>A5 menus</dt><dd><span>from</span> £200</dd></div>
            <div><dt>A4 menus</dt><dd><span>from</span> £425</dd></div>
            <div><dt>A3 menus</dt><dd><span>from</span> £525</dd></div>
          </dl>
          <p class="hero-prices-note">Prices for 10,000 menus. Design and UK delivery included.</p>

          <div class="hero-cta">
            <a href="#pricing" class="btn btn-primary">See prices and order online</a>
            <a href="${esc(waHref)}" class="btn btn-whatsapp" target="_blank" rel="noopener">
              <img src="/assets/icons/whatsapp-green.svg" alt="" class="btn-icon" width="20" height="20"> WhatsApp us
            </a>
          </div>
        </div>

        <figure class="press-sheet press-sheet--single${hi.flat ? ' press-sheet--flat' : ''}">
          <span class="crop crop-tl" aria-hidden="true"></span>
          <span class="crop crop-tr" aria-hidden="true"></span>
          <span class="crop crop-bl" aria-hidden="true"></span>
          <span class="crop crop-br" aria-hidden="true"></span>
          <img src="${esc(hi.src)}" alt="${esc(hi.alt)}" width="${hi.w}" height="${hi.h}" fetchpriority="high">
          ${hi.caption ? `<figcaption class="press-caption">${esc(hi.caption)}</figcaption>` : ''}
          <div class="colour-bar" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        </figure>
      </div>
    </section>

    <section class="usps" aria-label="What every order includes">
      <div class="container">
        <dl class="usps-grid">
${usps}
        </dl>
      </div>
    </section>

    <section class="about">
      <div class="container about-grid">
        <h2>${esc(c.about.h2)}</h2>
        <div class="about-body">
${c.about.paras.map(p => `          <p>${html(p)}</p>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="points">
      <div class="container">
        <div class="section-header">
          <h2>${esc(c.design.h2)}</h2>
          <p>${esc(c.design.intro)}</p>
        </div>
        <div class="points-grid points-grid--${c.design.items.length}">
${points}
        </div>
      </div>
    </section>

    <section class="anatomy">
      <div class="container">
        <div class="section-header">
          <h2>${esc(c.anatomy.h2)}</h2>
          <p>${esc(c.anatomy.intro)}</p>
        </div>
        <ol class="anatomy-list">
${anatomy}
        </ol>
      </div>
    </section>
${gallery}
    <!-- pricing-section:start -->
    <!-- pricing-section:end -->

    <section class="info">
      <div class="container info-grid">
${c.info.map(col => `        <div class="info-col">
          <h2>${esc(col.h2)}</h2>
${col.paras.map(p => `          <p>${html(p)}</p>`).join('\n')}
        </div>`).join('\n')}
      </div>
    </section>

    <section id="faq" class="faq">
      <div class="container">
        <div class="section-header">
          <h2>${esc(c.faq.h2)}</h2>
          <p>${esc(c.faq.intro)}</p>
        </div>
        <div class="faq-grid">
${faqCol(c.faq.items.slice(0, half))}
${faqCol(c.faq.items.slice(half))}
        </div>
      </div>
    </section>

    <section class="related">
      <div class="container related-grid">
        <h2>${esc(c.related.h2 || 'Menus for other cuisines')}</h2>
        <ul class="related-list">
${related}
          <li><a href="/cuisine">All cuisines</a><span>Every type of takeaway we print for</span></li>
        </ul>
      </div>
    </section>

    <section id="quote" class="quote">
      <div class="container quote-grid">
        <div class="quote-copy">
          <h2>${esc(c.cta.h2)}</h2>
          <p>${esc(c.cta.p)}</p>
        </div>
        <div class="quote-contact">
          <a href="tel:${PHONE_TEL}" class="quote-phone">${PHONE}</a>
          <div class="quote-contact-actions">
            <a href="${esc(waHref)}" class="btn btn-whatsapp" target="_blank" rel="noopener">
              <img src="/assets/icons/whatsapp-green.svg" alt="" class="btn-icon" width="20" height="20"> WhatsApp
            </a>
            <a href="mailto:hello@printmenu.co.uk" class="btn btn-outline">Email hello@printmenu.co.uk</a>
          </div>
          <p class="quote-contact-hours">Phones answered Monday to Saturday, 9am to 6pm.</p>
        </div>
      </div>
    </section>

    <div id="lightbox" class="lightbox" hidden role="dialog" aria-modal="true" aria-label="Menu image" tabindex="-1">
      <button class="lightbox-close" type="button" aria-label="Close">×</button>
      <figure class="lightbox-figure">
        <img alt="">
        <figcaption></figcaption>
      </figure>
    </div>
  </main>

  <!-- site-footer:start -->
  <!-- site-footer:end -->

  <script type="module" src="/script.js"></script>
  <script type="module" src="/assets/checkout.js"></script>
</body>
</html>
`;
}

const REQUIRED = ['slug', 'name', 'hub', 'title', 'description', 'breadcrumb', 'h1', 'offer', 'whatsappText',
  'heroImage', 'usps', 'about', 'design', 'anatomy', 'info', 'faq', 'related', 'cta', 'article', 'service', 'dateModified'];

const all = readdirSync(dataDir).filter(f => f.endsWith('.json')).sort()
  .map(f => JSON.parse(readFileSync(join(dataDir, f), 'utf8')));

let failed = false;
for (const c of all) {
  const missing = REQUIRED.filter(k => c[k] === undefined || c[k] === null);
  if (missing.length) { console.error(`FAIL ${c.slug || '?'}: missing ${missing.join(', ')}`); failed = true; continue; }
  if (c.usps.length !== 4) { console.error(`FAIL ${c.slug}: needs exactly 4 usps`); failed = true; continue; }
  const text = JSON.stringify(c);
  if (/[\u2014\u2013]/.test(text)) { console.error(`FAIL ${c.slug}: contains an em or en dash; use plain punctuation`); failed = true; continue; }
  writeFileSync(join(root, 'cuisine', `${c.slug}.html`), page(c, all));
  console.log(`built: cuisine/${c.slug}.html`);
}
if (failed) process.exit(1);

// The list on the cuisine hub page (cuisine.html) comes from the same files.
const hubList = [...all].sort((a, b) => a.hub.order - b.hub.order).map(c => `  <li class="hub-item">
    <h2><a href="/cuisine/${c.slug}">${esc(c.hub.label)}</a></h2>
    <p>${esc(c.hub.blurb)}</p>
    <a class="hub-item-link" href="/cuisine/${c.slug}" aria-label="${esc(c.hub.label)}: prices and design guide">Prices and design guide</a>
  </li>`).join('\n');
writeFileSync(join(root, '_partials', 'cuisine-list.html'), `<ul class="hub-grid">\n${hubList}\n</ul>\n`);

console.log(`build-cuisines: ${all.length} page(s) built`);
