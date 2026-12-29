// =========================================================
// Cheapestprint.co.uk — script.js
// Sections:
//   1. nav
//   2. pricing helper (selectionsFromCell — used by assets/checkout.js)
//   3. lightbox
//   4. form — REMOVED (see comment below)
//   6. boot
// =========================================================

// 1. nav -------------------------------------------------
function initNav() {
  const nav = document.getElementById('top-nav');
  const burger = nav?.querySelector('.nav-hamburger');
  const overlay = document.getElementById('nav-overlay');
  if (!nav || !burger || !overlay) return;

  const setOpen = (open) => {
    overlay.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('nav-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  };

  burger.addEventListener('click', () => setOpen(overlay.hidden));
  overlay.addEventListener('click', (e) => {
    if (e.target.tagName === 'A' || e.target.closest('.nav-overlay-close')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlay.hidden) setOpen(false);
  });

  const onScroll = () => {
    nav.classList.toggle('is-scrolled', window.scrollY > 50);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// 2. pricing -------------------------------------------------
export function selectionsFromCell(el) {
  if (!el || !el.dataset) return null;
  const { size, qty } = el.dataset;
  if (!size || !qty) return null;
  return { size, qty };
}


// 3. lightbox ------------------------------------------------
function initLightbox() {
  const lb = document.getElementById('lightbox');
  const img = lb?.querySelector('img');
  const cap = lb?.querySelector('figcaption');
  const closeBtn = lb?.querySelector('.lightbox-close');
  if (!lb || !img || !cap || !closeBtn) return;

  let lastFocus = null;

  const open = (src, caption) => {
    lastFocus = document.activeElement;
    img.src = src;
    img.alt = caption || 'Menu image';
    cap.textContent = caption || '';
    lb.hidden = false;
    closeBtn.focus();
    document.body.style.overflow = 'hidden';
  };

  const close = () => {
    lb.hidden = true;
    img.src = '';
    document.body.style.overflow = '';
    lastFocus?.focus?.();
  };

  // Event delegation so dynamically-cloned marquee items also open the lightbox
  document.getElementById('gallery')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.gallery-item');
    if (btn) open(btn.dataset.src, btn.dataset.caption);
  });

  closeBtn.addEventListener('click', close);
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  document.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    // The close button is the only control in the dialog, so Tab stays on it
    // instead of moving to the page behind.
    if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); }
  });
}

function boot() {
  // script.js is evaluated twice: once via the versioned <script> tag
  // (script.js?v=...) and once via checkout.js's `import ... from '/script.js'`
  // — different module URLs, so each instance runs boot(). Guard so init runs
  // only once. Without this the hamburger got two click handlers that toggled
  // in sequence (open then close), so the mobile menu never opened.
  if (window.__pmBooted) return;
  window.__pmBooted = true;
  initNav();
  initLightbox();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
