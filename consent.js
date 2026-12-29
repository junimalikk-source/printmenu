/* Cookie consent for PrintMenu.co.uk.

   Nothing that sets a non-essential cookie loads until the visitor accepts:
   Google Tag Manager, Google Analytics, Google Ads, Microsoft Clarity and the
   Google map in the footer. The choice is kept in this browser's localStorage
   (which needs no consent, because it only remembers the answer) and is asked
   again after six months. "Cookie settings" in the footer reopens the banner.

   This file is the only place the tracking tags are loaded from. Do not add
   tracking snippets to the page head: they would run before consent. */
(function () {
  'use strict';

  var KEY = 'pm_cookie_choice';
  var MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
  var GTM_ID = 'GTM-5SCSDGPM';
  var GA_ID = 'G-DXKTC9TSC8';
  var ADS_ID = 'AW-18174031781';
  var CLARITY_ID = 'wwimk3ykzz';
  var TRACKING_COOKIE = /^(_ga|_gid|_gat|_gcl|_clck|_clsk|_uet|MUID|CLID|ANONCHK|SM$)/;

  var trackersLoaded = false;
  var bar = null;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  // Google's consent mode: everything is off until told otherwise.
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied'
  });

  function readChoice() {
    try {
      var saved = JSON.parse(window.localStorage.getItem(KEY));
      if (!saved || (saved.choice !== 'accepted' && saved.choice !== 'rejected')) return null;
      if (typeof saved.at !== 'number' || Date.now() - saved.at > MAX_AGE_MS) return null;
      return saved.choice;
    } catch (e) {
      return null;
    }
  }

  function saveChoice(choice) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ choice: choice, at: Date.now() }));
    } catch (e) { /* private mode: the banner will simply ask again next page */ }
  }

  function addScript(src) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  function whenReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function loadEmbeds() {
    var frames = document.querySelectorAll('iframe[data-consent-src]');
    for (var i = 0; i < frames.length; i++) {
      var frame = frames[i];
      if (!frame.getAttribute('src')) frame.setAttribute('src', frame.getAttribute('data-consent-src'));
      if (frame.parentNode) frame.parentNode.classList.add('is-loaded');
    }
  }

  function loadTrackers() {
    if (trackersLoaded) return;
    trackersLoaded = true;

    gtag('consent', 'update', {
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
      analytics_storage: 'granted'
    });

    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    addScript('https://www.googletagmanager.com/gtm.js?id=' + GTM_ID);

    gtag('js', new Date());
    gtag('config', GA_ID);
    gtag('config', ADS_ID);
    addScript('https://www.googletagmanager.com/gtag/js?id=' + GA_ID);

    window.clarity = window.clarity || function () {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    window.clarity('consent');
    addScript('https://www.clarity.ms/tag/' + CLARITY_ID);

    whenReady(loadEmbeds);
  }

  function clearTrackingCookies() {
    var names = document.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); });
    var parts = window.location.hostname.split('.');
    var domains = [''];
    for (var i = 0; i < parts.length - 1; i++) domains.push('.' + parts.slice(i).join('.'));
    names.forEach(function (name) {
      if (!TRACKING_COOKIE.test(name)) return;
      domains.forEach(function (domain) {
        document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' +
          (domain ? '; domain=' + domain : '');
      });
    });
  }

  function hideBar() {
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    bar = null;
  }

  function choose(choice) {
    saveChoice(choice);
    hideBar();
    if (choice === 'accepted') {
      loadTrackers();
      return;
    }
    clearTrackingCookies();
    // Tags that already ran on this page cannot be unloaded, so start clean.
    if (trackersLoaded) window.location.reload();
  }

  function showBar(moveFocus) {
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'cookie-bar';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Cookie choices');
      bar.setAttribute('tabindex', '-1');
      bar.innerHTML =
        '<div class="cookie-bar-inner">' +
          '<p class="cookie-bar-text"><strong>Cookies.</strong> ' +
          'We would like to use cookies to see how this site is used and to measure our adverts. ' +
          'They stay off unless you accept. <a href="/privacy#cookies">Privacy policy</a></p>' +
          '<div class="cookie-bar-actions">' +
            '<button type="button" class="btn cookie-bar-btn" data-cookie-choice="rejected">Reject</button>' +
            '<button type="button" class="btn cookie-bar-btn" data-cookie-choice="accepted">Accept</button>' +
          '</div>' +
        '</div>';
      bar.addEventListener('click', function (event) {
        var button = event.target.closest('[data-cookie-choice]');
        if (button) choose(button.getAttribute('data-cookie-choice'));
      });
      // Straight after the skip link, so keyboard users reach it early.
      var skip = document.querySelector('.skip-link');
      if (skip && skip.parentNode === document.body) document.body.insertBefore(bar, skip.nextSibling);
      else document.body.insertBefore(bar, document.body.firstChild);
    }
    if (moveFocus) bar.focus();
  }

  var choice = readChoice();
  if (choice === 'accepted') loadTrackers();

  whenReady(function () {
    if (!choice) showBar(false);
    document.addEventListener('click', function (event) {
      var opener = event.target.closest('[data-cookie-settings]');
      if (!opener) return;
      event.preventDefault();
      showBar(true);
    });
  });
})();
