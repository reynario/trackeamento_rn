(function () {
  'use strict';

  var script = document.currentScript || document.querySelector('script[data-api-key]');
  var API_KEY = script ? script.getAttribute('data-api-key') : null;
  var ENDPOINT = script ? (script.getAttribute('data-endpoint') || 'https://api.trackhub.io/api/events') : 'https://api.trackhub.io/api/events';

  if (!API_KEY) {
    console.warn('[TrackHub] data-api-key not set');
    return;
  }

  // ─── IDs ────────────────────────────────────────────────────────────────────
  function getOrCreate(storageKey, storage) {
    var val = storage.getItem(storageKey);
    if (!val) {
      val = crypto.randomUUID ? crypto.randomUUID() : _uuid4();
      storage.setItem(storageKey, val);
    }
    return val;
  }

  function _uuid4() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  var visitorId = getOrCreate('_th_visitor_id', localStorage);
  var sessionId = getOrCreate('_th_session_id', sessionStorage);

  // ─── UTMs & campaign params ──────────────────────────────────────────────────
  function parseUtms() {
    var cached = sessionStorage.getItem('_th_utms');
    if (cached) return JSON.parse(cached);

    var sp = new URLSearchParams(window.location.search);
    var utms = {
      utm_source:   sp.get('utm_source'),
      utm_medium:   sp.get('utm_medium'),
      utm_campaign: sp.get('utm_campaign'),
      utm_content:  sp.get('utm_content'),
      utm_term:     sp.get('utm_term'),
      fbclid:       sp.get('fbclid'),
      gclid:        sp.get('gclid'),
      referrer:     document.referrer || null,
      landing_page: window.location.href,
    };

    sessionStorage.setItem('_th_utms', JSON.stringify(utms));
    return utms;
  }

  var utms = parseUtms();

  // ─── Send ────────────────────────────────────────────────────────────────────
  function send(eventType, properties, extra) {
    var payload = Object.assign({
      site_id:    API_KEY,
      visitor_id: visitorId,
      session_id: sessionId,
      event_type: eventType,
      page_url:   window.location.href,
      properties: properties || {},
    }, utms, extra || {});

    var body = JSON.stringify(payload);

    if (navigator.sendBeacon) {
      var blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(ENDPOINT, blob);
    } else {
      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
        keepalive: true,
      }).catch(function () {});
    }
  }

  // ─── page_view ───────────────────────────────────────────────────────────────
  send('page_view', { title: document.title });

  // ─── scroll depth ────────────────────────────────────────────────────────────
  var scrollFired = new Set();
  var thresholds = [25, 50, 75, 100];

  function checkScroll() {
    var scrolled = window.scrollY + window.innerHeight;
    var total = document.documentElement.scrollHeight;
    var pct = Math.round((scrolled / total) * 100);

    thresholds.forEach(function (t) {
      if (pct >= t && !scrollFired.has(t)) {
        scrollFired.add(t);
        send('scroll', { scroll_depth: t });
      }
    });
  }

  window.addEventListener('scroll', checkScroll, { passive: true });

  // ─── time on page ────────────────────────────────────────────────────────────
  var timeVisible = 0;
  var timeStart = Date.now();

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      timeVisible += Date.now() - timeStart;
    } else {
      timeStart = Date.now();
    }
  });

  window.addEventListener('beforeunload', function () {
    if (!document.hidden) timeVisible += Date.now() - timeStart;
    send('time_on_page', { seconds: Math.round(timeVisible / 1000) });
  });

  // ─── clicks ──────────────────────────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    var target = e.target.closest('a, button, [data-track]') || e.target;
    var href   = target.href || null;
    var text   = (target.innerText || target.value || target.getAttribute('aria-label') || '').trim().slice(0, 100);
    var selector = getSelector(target);

    // WhatsApp detection
    var isWhatsApp = href && /wa\.me|api\.whatsapp\.com|whatsapp:\/\//i.test(href);
    // External link detection
    var isExternal = href && target.hostname && target.hostname !== window.location.hostname;

    var eventType = isWhatsApp ? 'whatsapp_click' : (isExternal ? 'external_link' : 'click');

    send(eventType, { text: text, href: href }, { element: selector });
  }, true);

  function getSelector(el) {
    if (!el || el === document.body) return 'body';
    var id = el.id ? '#' + el.id : '';
    if (id) return el.tagName.toLowerCase() + id;
    var cls = el.className && typeof el.className === 'string'
      ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
      : '';
    return el.tagName.toLowerCase() + cls;
  }

  // ─── forms ───────────────────────────────────────────────────────────────────
  var formStarted = new Set();

  document.addEventListener('focusin', function (e) {
    var form = e.target.form || e.target.closest('form');
    if (!form) return;
    var formId = form.id || form.getAttribute('data-form-id') || getSelector(form);
    if (!formStarted.has(formId)) {
      formStarted.add(formId);
      send('form_start', { form_id: formId });
    }
  }, true);

  document.addEventListener('submit', function (e) {
    var form = e.target;
    var formId = form.id || form.getAttribute('data-form-id') || getSelector(form);

    // Extract lead data if present
    var data = new FormData(form);
    var name  = data.get('name')  || data.get('nome')  || null;
    var email = data.get('email') || null;
    var phone = data.get('phone') || data.get('telefone') || data.get('whatsapp') || null;

    send('form_submit', { form_id: formId, name: name, email: email, phone: phone });
  }, true);

  // ─── Public API ──────────────────────────────────────────────────────────────
  window.TrackHub = {
    track: function (eventType, properties) {
      send(eventType, properties || {});
    },
    identify: function (traits) {
      send('identify', traits || {});
    },
  };

})();
