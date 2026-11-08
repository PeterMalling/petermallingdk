/* ==========================================================================
   petermalling.dk – fælles JavaScript
   1. KONFIGURATION (bookinglinks, kontakt, ventetid) – ret kun her
   2. Booking-komponent: <a data-booking="clinic|online|phone|all">
   3. Analytics-events (klar til GA4/GTM, Plausible m.fl. – intet installeret)
   4. Navigation, mobil "Book tid"-knap og valg mellem Gl. Holte / online
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     1. KONFIGURATION
     Alle booking-URL'er findes KUN her. Siderne refererer til dem via
     data-booking="clinic" / "online" / "phone" / "all".
     Service-ID'erne er de offentlige ydelser i Terapeut Booking
     (system.easypractice.net/book/petermalling).
     ------------------------------------------------------------------ */
  var BOOKING_BASE = 'https://system.easypractice.net/book/petermalling';

  var CONFIG = {
    booking: {
      clinic: {
        location: 'Gl. Holte',
        label: 'Book tid i Gl. Holte',
        bookingUrl: BOOKING_BASE + '?service=179648', // Psykologsamtale, 50 min, Egebækgård
        event: 'click_book_clinic'
      },
      online: {
        location: 'Online',
        label: 'Book online',
        bookingUrl: BOOKING_BASE + '?service=179649', // Psykologsamtale over video, 50 min
        event: 'click_book_online'
      },
      phone: {
        location: 'Telefon',
        label: 'Book samtale over telefon',
        bookingUrl: BOOKING_BASE + '?service=179650', // Psykologsamtale over telefon, 50 min
        event: 'click_book_online'
      },
      all: {
        location: 'Alle',
        label: 'Se alle ydelser',
        bookingUrl: BOOKING_BASE, // inkl. forsikringsforløb (Tryg, Falck, Prescriba)
        event: 'click_book_all'
      }
    },
    // Tidio-chat fra den hidtidige side. Indlæses først, når den besøgende
    // selv interagerer med siden (ingen pop-ups ved ankomst, bedre Core Web Vitals).
    // Sæt til '' for at slå chatten fra.
    tidioKey: 'axrfpzgeuahpougryszfyfp71mtrjjlr'
  };
  window.PM_CONFIG = CONFIG;

  document.documentElement.classList.remove('no-js');
  document.documentElement.classList.add('js');

  /* ------------------------------------------------------------------
     3. ANALYTICS
     Sender events til det analytics-system, der eventuelt bliver
     installeret senere (GTM/GA4 dataLayer, gtag, Plausible, Umami),
     og udsender altid et DOM-event "pm:track".
     Eventnavne: click_book_clinic, click_book_online, click_phone,
     click_email, click_contact, submit_contact_form
     (+ click_book_all, open_book_chooser).
     ------------------------------------------------------------------ */
  function track(name, params) {
    params = params || {};
    params.page_path = location.pathname;
    try {
      if (Array.isArray(window.dataLayer)) window.dataLayer.push(Object.assign({ event: name }, params));
      if (typeof window.gtag === 'function') window.gtag('event', name, params);
      if (typeof window.plausible === 'function') window.plausible(name, { props: params });
      if (window.umami && typeof window.umami.track === 'function') window.umami.track(name, params);
      document.dispatchEvent(new CustomEvent('pm:track', { detail: { name: name, params: params } }));
    } catch (e) { /* analytics må aldrig blokere navigation */ }
  }
  window.pmTrack = track;

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-track]');
    if (!el) return;
    track(el.getAttribute('data-track'), {
      cta_location: el.getAttribute('data-cta') || '',
      cta_text: (el.textContent || '').trim().slice(0, 80),
      link_url: el.getAttribute('href') || ''
    });
  });

  /* ------------------------------------------------------------------
     2. BOOKING-KOMPONENT
     <a href="/priser-og-booking/#booking" data-booking="clinic" data-cta="hero">…</a>
     - href udfyldes fra CONFIG (fallback uden JS: priser-siden)
     - data-track sættes automatisk til det rigtige eventnavn
     - tom linktekst udfyldes med standard-label
     ------------------------------------------------------------------ */
  function applyBooking(el) {
    var key = el.getAttribute('data-booking');
    var b = CONFIG.booking[key];
    if (!b) return;
    el.setAttribute('href', b.bookingUrl);
    el.setAttribute('data-track', b.event);
    el.setAttribute('data-location', b.location);
    if (!el.textContent.trim()) el.textContent = b.label;
  }
  document.querySelectorAll('[data-booking]').forEach(applyBooking);

  /* ------------------------------------------------------------------
     4a. MOBILNAVIGATION
     ------------------------------------------------------------------ */
  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('.nav-toggle');
  if (header && toggle) {
    toggle.addEventListener('click', function () {
      var open = header.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) {
        header.classList.remove('nav-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  /* ------------------------------------------------------------------
     4b. "BOOK TID"-VALG (Gl. Holte / Online)
     Åbnes kun når den besøgende selv klikker på "Book tid".
     ------------------------------------------------------------------ */
  var dialog = null;
  function buildDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'book-dialog';
    dialog.setAttribute('aria-labelledby', 'book-dialog-title');
    dialog.innerHTML =
      '<div class="book-dialog-inner">' +
        '<button type="button" class="book-dialog-close" aria-label="Luk">&times;</button>' +
        '<h2 id="book-dialog-title">Hvor vil du gerne mødes?</h2>' +
        '<p class="muted small">Psykologsamtale, 50 minutter, 1.200 kr. Du vælger selv tidspunkt i kalenderen.</p>' +
        '<div class="choice-btns">' +
          '<a class="btn btn--primary" data-booking="clinic" data-cta="chooser">Gl. Holte<span class="btn-meta">Klinik på Egebækgård, Nærum</span></a>' +
          '<a class="btn btn--primary" data-booking="online" data-cta="chooser">Online<span class="btn-meta">Videosamtale, hvor du er</span></a>' +
        '</div>' +
        '<p class="help-link">Har du spørgsmål først? <a href="/kontakt/" data-track="click_contact" data-cta="chooser">Skriv til mig</a></p>' +
      '</div>';
    document.body.appendChild(dialog);
    dialog.querySelectorAll('[data-booking]').forEach(applyBooking);
    dialog.querySelector('.book-dialog-close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    return dialog;
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-book-chooser]');
    if (!trigger) return;
    var d = buildDialog();
    if (typeof d.showModal !== 'function') return; // meget gamle browsere: følg link til priser-siden
    e.preventDefault();
    if (header) { header.classList.remove('nav-open'); if (toggle) toggle.setAttribute('aria-expanded', 'false'); }
    d.showModal();
    track('open_book_chooser', { cta_location: trigger.getAttribute('data-cta') || '' });
  });

  /* Sticky knap (kun mobil via CSS). Skjules, mens andre booking-knapper er synlige. */
  var sticky = document.createElement('div');
  sticky.className = 'sticky-book';
  sticky.innerHTML = '<a class="btn btn--primary" href="/priser-og-booking/#booking" data-book-chooser data-cta="sticky">Book tid</a>';
  document.body.appendChild(sticky);

  var watched = document.querySelectorAll('[data-hide-sticky]');
  var visibleCount = 0;
  var pastTop = false;
  function updateSticky() {
    sticky.classList.toggle('is-visible', pastTop && visibleCount === 0);
  }
  if ('IntersectionObserver' in window && watched.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && !en.target._pmVis) { en.target._pmVis = true; visibleCount++; }
        else if (!en.isIntersecting && en.target._pmVis) { en.target._pmVis = false; visibleCount--; }
      });
      updateSticky();
    });
    watched.forEach(function (el) { io.observe(el); });
  }
  window.addEventListener('scroll', function () {
    var p = window.scrollY > 320;
    if (p !== pastTop) { pastTop = p; updateSticky(); }
  }, { passive: true });

  /* ------------------------------------------------------------------
     4c. KONTAKTFORMULAR
     Sendes til /kontakt.php (PHP på webhotellet), som mailer til
     info@petermalling.dk. Uden JavaScript poster formularen helt normalt.
     ------------------------------------------------------------------ */
  var MSG = {
    navn: 'Skriv dit navn.',
    email: 'Skriv en gyldig e-mailadresse, så jeg kan svare dig.',
    besked: 'Skriv en kort besked.',
    samtykke: 'Sæt kryds for at give samtykke, før du sender.'
  };
  function validate(form) {
    var first = null;
    ['navn', 'email', 'besked', 'samtykke'].forEach(function (name) {
      var el = form.elements[name];
      if (!el) return;
      var ok = el.type === 'checkbox' ? el.checked : el.value.trim() !== '' && (name !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
      el.setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (!ok && !first) first = { el: el, msg: MSG[name] };
    });
    return first;
  }
  document.querySelectorAll('[data-contact-form]').forEach(function (form) {
    var status = form.querySelector('.form-status');
    var btn = form.querySelector('button[type="submit"]');
    function show(text, kind) {
      status.textContent = text;
      status.className = 'form-status' + (kind ? ' is-' + kind : '');
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = validate(form);
      if (err) { show(err.msg, 'error'); err.el.focus(); return; }
      if (!window.fetch || !window.FormData) { form.submit(); return; }
      btn.disabled = true;
      show('Sender …');
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (res) { return res.json().catch(function () { return { ok: false }; }); })
        .then(function (data) {
          if (data && data.ok) {
            form.reset();
            form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
            show(data.message || 'Tak for din besked. Jeg vender tilbage hurtigst muligt.', 'ok');
            track('submit_contact_form', { cta_location: form.getAttribute('data-cta') || '' });
          } else {
            show((data && data.message) || 'Beskeden kunne ikke sendes. Prøv igen, eller ring/send en SMS på 42 44 44 50.', 'error');
          }
        })
        .catch(function () {
          show('Beskeden kunne ikke sendes. Prøv igen, eller ring/send en SMS på 42 44 44 50.', 'error');
        })
        .then(function () { btn.disabled = false; });
    });
  });

  /* ------------------------------------------------------------------
     5. Tidio-chat – indlæses først ved brugerinteraktion
     ------------------------------------------------------------------ */
  if (CONFIG.tidioKey) {
    var loaded = false;
    var loadChat = function () {
      if (loaded) return; loaded = true;
      ['scroll', 'pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { window.removeEventListener(ev, loadChat); });
      var s = document.createElement('script');
      s.src = 'https://code.tidio.co/' + CONFIG.tidioKey + '.js';
      s.async = true;
      document.body.appendChild(s);
    };
    ['scroll', 'pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, loadChat, { once: true, passive: true });
    });
  }
})();
