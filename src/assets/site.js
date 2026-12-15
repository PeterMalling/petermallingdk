/* petermalling.dk – fælles script (ingen afhængigheder) */
(function () {
  'use strict';

  /* ---------- Gamle ankre fra én-side-versionen -> nye sider ---------- */
  var legacy = { '#booking': '/priser-og-booking/#book-tid', '#pris': '/priser-og-booking/', '#om': '/om-mig/',
                 '#tilgang': '/det-hjaelper-jeg-med/#tilgang', '#temaer': '/det-hjaelper-jeg-med/', '#lokation': '/gl-holte/' };
  if ((location.pathname === '/' || location.pathname === '/index.html') && legacy[location.hash]) {
    location.replace(legacy[location.hash]);
    return;
  }

  /* ---------- Analytics-events ----------
     Ingen platform installeres her. Events sendes til den analytics, der evt. findes på siden:
     window.dataLayer (Google Tag Manager), gtag, plausible eller umami.
     Event-navne: click_book_clinic, click_book_online, click_free_intro, click_phone, click_email */
  function track(name, params) {
    params = params || {};
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: name }, params));
      if (typeof window.gtag === 'function') window.gtag('event', name, params);
      if (typeof window.plausible === 'function') window.plausible(name, { props: params });
      if (window.umami && typeof window.umami.track === 'function') window.umami.track(name, params);
    } catch (e) { /* aldrig blokér klik */ }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-event]');
    if (!a) return;
    track(a.getAttribute('data-event'), {
      location: a.getAttribute('data-location') || ''
    });
  });

  /* ---------- Mobilmenu ---------- */
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('hovedmenu');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
    });
    nav.addEventListener('click', function () {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus();
      }
    });
  }

  /* ---------- "Book tid" -> valg mellem Gl. Holte og online ---------- */
  var chooser = document.getElementById('book-chooser');
  var lastTrigger = null;
  function openChooser(trigger) {
    if (!chooser) return;
    if (nav && toggle) {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
    lastTrigger = trigger;
    chooser.hidden = false;
    document.body.style.overflow = 'hidden';
    var first = chooser.querySelector('.chooser-option');
    if (first) first.focus();
    track('open_booking_choice');
  }
  function closeChooser() {
    if (!chooser || chooser.hidden) return;
    chooser.hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }
  document.querySelectorAll('[data-open-chooser]').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); openChooser(el); });
  });
  if (chooser) {
    chooser.querySelectorAll('[data-close-chooser]').forEach(function (el) { el.addEventListener('click', closeChooser); });
    chooser.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeChooser(); return; }
      if (e.key !== 'Tab') return;
      var f = chooser.querySelectorAll('a, button');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* ---------- Fast mobilknap: vises først, når sidens første bookingknapper er ude af syne ---------- */
  var sticky = document.querySelector('.sticky-book');
  var anchor = document.querySelector('[data-sticky-anchor]');
  if (sticky) {
    if (anchor && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        sticky.classList.toggle('is-visible', !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0);
      }).observe(anchor);
    } else {
      sticky.classList.add('is-visible');
    }
  }

  /* ---------- Kontaktformular ---------- */
  var form = document.querySelector('[data-contact-form]');
  if (form) {
    var params = new URLSearchParams(location.search);
    var emne = params.get('emne');
    var sel = form.querySelector('#emne');
    if (emne && sel && Array.from(sel.options).some(function (option) { return option.value === emne; })) sel.value = emne;
    var t = form.querySelector('input[name="t"]');
    if (t) t.value = String(Date.now());
    var fejl = params.get('fejl');
    if (fejl) {
      var msgs = { mangler: 'Udfyld venligst navn og besked.', email: 'Tjek venligst din e-mailadresse.',
                   send: 'Beskeden kunne ikke sendes. Prøv igen, eller skriv direkte til info@petermalling.dk.' };
      var box = document.createElement('p');
      box.className = 'form-error'; box.setAttribute('role', 'alert');
      box.textContent = msgs[fejl] || msgs.send;
      form.insertBefore(box, form.firstChild);
    }
    form.addEventListener('submit', function () {
      track('submit_contact');
    });
  }

  /* ---------- Google-kort: hentes først når man klikker (ingen cookies før) ---------- */
  document.querySelectorAll('.map-embed').forEach(function (box) {
    var btn = box.querySelector('.map-load');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = box.getAttribute('data-map-src');
      f.title = 'Kort over Egebækgård, Egebækvej 98, 2850 Nærum';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      box.innerHTML = '';
      box.appendChild(f);
      track('open_map');
    });
  });

  /* ---------- Tidio-chat: indlæses først efter siden er vist, så den ikke koster loading-tid ---------- */
  function loadTidio() {
    if (window.__tidioLoaded) return;
    window.__tidioLoaded = true;
    var s = document.createElement('script');
    s.src = 'https://code.tidio.co/axrfpzgeuahpougryszfyfp71mtrjjlr.js';
    s.async = true;
    document.body.appendChild(s);
  }
  // Hold emnesiderne fri for tredjepartschat.
  if (document.querySelector('.reading')) return;
  var tidioTimer = setTimeout(loadTidio, 6000);
  ['scroll', 'pointerdown', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function once() {
      clearTimeout(tidioTimer); setTimeout(loadTidio, 1500);
      window.removeEventListener(ev, once);
    }, { passive: true });
  });
})();
