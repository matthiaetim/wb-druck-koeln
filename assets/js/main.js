/* Grundgerüst für Scroll- und Cursor-Effekte, Reiter, Öffnungsstatus und mobiles Menü.
   Ohne Abhängigkeiten. Ohne JavaScript und bei "Bewegung reduzieren" bleibt die Seite
   vollständig lesbar: alles hier setzt nur Klassen und CSS-Variablen, das Aussehen steht im CSS.

   Haken im HTML (alle freiwillig, was fehlt, wird übersprungen):
     .reveal, [data-reveal]        bekommt .is-in, sobald es in den Bildschirm kommt
     [data-p="view|read|pin"]      bekommt --p von 0 bis 1 (Scroll-Fortschritt, siehe unten)
     [data-scrub]                  Text wird in Worte (.w) geteilt, jedes mit --i von 0 bis 0.9
     [data-words]                  Text wird in Worte (.cw) geteilt, jedes mit --n = 0, 1, 2 ...
     [data-hero]                   bekommt .is-ready nach dem Laden der Schrift und --hero-p beim Wegscrollen
     [data-bar]                    bekommt .is-scrolled, wenn der Hero zur Hälfte weg ist
     [data-nav] a[href^="#"]       der Link zum sichtbaren Abschnitt bekommt aria-current
     [data-cursor]                 folgt der Maus (.is-on, .is-link, .is-photo, .is-down)
     [data-magnet]                 zieht sich leicht zur Maus
     [data-tilt]                   neigt sich zur Maus (--rx, --ry)
     [data-tabs] mit role="tab"    Reiter mit Pfeiltasten
     [data-hours] tr[data-day][data-times="10:00-14:00,15:00-18:30"]   Tag 0 = Sonntag
     [data-status] > [data-status-text]   "Jetzt geöffnet, heute bis 19 Uhr"
     [data-menu-toggle], [data-menu], [data-menu-label]   mobiles Menü

   --p je Modus:
     view  0, wenn die Oberkante unten in den Bildschirm kommt, 1, wenn die Unterkante oben verschwindet
     read  wie view, aber früher fertig: für Text, der beim Lesen Wort für Wort erscheint
     pin   für einen hohen Abschnitt mit sticky-Bühne: 0 beim Andocken, 1 beim Loslassen
*/
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ------------------------------------------------ Text in Worte teilen -- */

  function splitWords(el, cls, each) {
    var words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.textContent = '';
    words.forEach(function (word, i) {
      var span = document.createElement('span');
      span.className = cls;
      span.textContent = word;
      span.setAttribute('aria-hidden', 'true');
      each(span, i, words.length);
      el.appendChild(span);
      // Vor einem Gedankenstrich steht ein geschütztes Leerzeichen, damit er nicht an den Zeilenanfang rutscht.
      if (i < words.length - 1) el.appendChild(document.createTextNode(words[i + 1] === '–' ? ' ' : ' '));
    });
  }

  if (!reduce) {
    $$('[data-scrub]').forEach(function (el) {
      splitWords(el, 'w', function (span, i, n) { span.style.setProperty('--i', ((i / n) * 0.9).toFixed(3)); });
    });
  }
  $$('[data-words]').forEach(function (el) {
    splitWords(el, 'cw', function (span, i) { span.style.setProperty('--n', i); });
  });

  /* ------------------------------------------------ Einblenden beim Scrollen -- */

  var revealTargets = $$('.reveal, [data-reveal], [data-words]');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
    revealTargets.forEach(function (el) { io.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ------------------------------------------------------- Scroll-Fortschritt -- */

  var tracked = $$('[data-p]');
  var hero = $('[data-hero]');
  var bar = $('[data-bar]');
  var navLinks = $$('[data-nav] a[href^="#"]');
  var sections = navLinks.map(function (a) {
    try { return $(a.getAttribute('href')); } catch (err) { return null; }
  });
  var ticking = false;

  function measure() {
    var vh = window.innerHeight;

    if (!reduce) {
      tracked.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        var mode = el.getAttribute('data-p');
        var p;
        if (mode === 'pin') p = -r.top / Math.max(1, r.height - vh);
        else if (mode === 'read') p = (vh * 0.92 - r.top) / (vh * 0.52 + r.height);
        else p = (vh - r.top) / (vh + r.height);
        el.style.setProperty('--p', clamp(p, 0, 1).toFixed(4));
      });
    }

    var y = window.scrollY;
    var heroH = hero ? hero.offsetHeight : vh;
    if (hero && !reduce) hero.style.setProperty('--hero-p', clamp(y / (heroH * 0.85), 0, 1).toFixed(4));
    if (bar) bar.classList.toggle('is-scrolled', y > heroH * 0.55);

    var current = -1;
    sections.forEach(function (s, i) {
      if (s && s.getBoundingClientRect().top <= vh * 0.45) current = i;
    });
    navLinks.forEach(function (a, i) {
      if (i === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });

    ticking = false;
  }

  function requestMeasure() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(measure);
  }
  window.addEventListener('scroll', requestMeasure, { passive: true });
  window.addEventListener('resize', requestMeasure);
  measure();

  /* ------------------- Start: erst wenn die Schrift da ist, sonst springt der Auftritt -- */

  if (hero) {
    var started = false;
    var go = function () { if (!started) { started = true; hero.classList.add('is-ready'); } };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(go);
      setTimeout(go, 1200);
    } else {
      go();
    }
  }

  /* ------------------------------------------------------------- Cursor -- */

  if (fine && !reduce) {
    var cursor = $('[data-cursor]');
    if (cursor) {
      var cx = 0, cy = 0, tx = 0, ty = 0, seen = false;
      window.addEventListener('pointermove', function (e) {
        tx = e.clientX; ty = e.clientY;
        if (!seen) { seen = true; cx = tx; cy = ty; cursor.classList.add('is-on'); }
        var t = e.target;
        var overPhoto = t.closest && t.closest('[data-tilt], [data-cursor-photo]');
        var overLink = t.closest && t.closest('a, button, [role="tab"]');
        cursor.classList.toggle('is-photo', !!overPhoto && !overLink);
        cursor.classList.toggle('is-link', !!overLink);
      }, { passive: true });
      document.addEventListener('pointerdown', function () { cursor.classList.add('is-down'); });
      document.addEventListener('pointerup', function () { cursor.classList.remove('is-down'); });
      root.addEventListener('pointerleave', function () { cursor.classList.remove('is-on'); seen = false; });
      // Über einer eingebetteten Karte bekommt die Seite keine Mausbewegung mehr: Ring ausblenden.
      $$('iframe').forEach(function (f) {
        f.addEventListener('pointerenter', function () { cursor.classList.remove('is-on'); seen = false; });
      });
      (function follow() {
        cx += (tx - cx) * 0.2;
        cy += (ty - cy) * 0.2;
        cursor.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
        requestAnimationFrame(follow);
      })();
    }

    $$('[data-magnet]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.transition = 'translate .15s';
        el.style.translate = ((e.clientX - (r.left + r.width / 2)) * 0.28).toFixed(1) + 'px ' +
          ((e.clientY - (r.top + r.height / 2)) * 0.36).toFixed(1) + 'px';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transition = 'translate .7s cubic-bezier(.22,1,.36,1)';
        el.style.translate = '0px 0px';
      });
    });

    $$('[data-tilt]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', (((e.clientY - r.top) / r.height - 0.5) * -6).toFixed(2) + 'deg');
      });
      el.addEventListener('pointerleave', function () {
        el.style.setProperty('--ry', '0deg');
        el.style.setProperty('--rx', '0deg');
      });
    });
  }

  /* ------------------------------------------------------------- Reiter -- */

  $$('[data-tabs]').forEach(function (list) {
    var tabs = $$('[role="tab"]', list);
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (!panel) return;
        panel.hidden = !on;
        panel.classList.toggle('is-active', on);
      });
      if (focus) tab.focus();
      if (tab.scrollIntoView && list.scrollWidth > list.clientWidth) {
        tab.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
      }
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  });

  /* ------------------------------------------------------ Öffnungsstatus -- */
  /* Die Zeiten stehen einmal im HTML (Tabelle), nicht zusätzlich hier: so können sich
     Tabelle und Status nie widersprechen. */

  var DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var HOURS = {};
  $$('[data-hours] [data-day]').forEach(function (row) {
    var day = parseInt(row.getAttribute('data-day'), 10);
    var spans = (row.getAttribute('data-times') || '').split(',').map(function (part) {
      var m = part.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*-\s*(\d{1,2})(?::(\d{2}))?$/);
      if (!m) return null;
      var from = parseInt(m[1], 10) + parseInt(m[2] || '0', 10) / 60;
      var to = parseInt(m[3], 10) + parseInt(m[4] || '0', 10) / 60;
      if (to <= from) to += 24; // bis nach Mitternacht
      return [from, to];
    }).filter(Boolean);
    if (spans.length) HOURS[day] = spans;
  });

  function clock(t) {
    t = t % 24;
    var h = Math.floor(t + 1e-9);
    var m = Math.round((t - h) * 60);
    return m ? h + ':' + (m < 10 ? '0' : '') + m + ' Uhr' : h + ' Uhr';
  }

  function berlinNow() {
    try {
      var parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      return {
        day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(map.weekday),
        time: (parseInt(map.hour, 10) % 24) + parseInt(map.minute, 10) / 60
      };
    } catch (err) {
      var d = new Date();
      return { day: d.getDay(), time: d.getHours() + d.getMinutes() / 60 };
    }
  }

  function updateStatus() {
    var now = berlinNow();
    $$('[data-hours] [data-day]').forEach(function (row) {
      row.classList.toggle('is-today', parseInt(row.getAttribute('data-day'), 10) === now.day);
    });
    var box = $('[data-status]');
    var text = $('[data-status-text]');
    if (!box || !text || !Object.keys(HOURS).length) return;

    var today = HOURS[now.day] || [];
    var yesterday = HOURS[(now.day + 6) % 7] || [];
    var openUntil = null;
    today.forEach(function (s) { if (now.time >= s[0] && now.time < s[1]) openUntil = s[1]; });
    yesterday.forEach(function (s) { if (s[1] > 24 && now.time < s[1] - 24) openUntil = s[1] - 24; });

    box.classList.toggle('is-open', openUntil !== null);
    if (openUntil !== null) {
      text.textContent = 'Jetzt geöffnet, heute bis ' + clock(openUntil);
      return;
    }
    var later = today.filter(function (s) { return s[0] > now.time; })[0];
    if (later) {
      text.textContent = 'Heute ab ' + clock(later[0]) + ' geöffnet';
      return;
    }
    for (var i = 1; i <= 7; i++) {
      var d = (now.day + i) % 7;
      if (HOURS[d]) {
        text.textContent = 'Gerade geschlossen. ' + (i === 1 ? 'Morgen' : DAYS[d]) + ' wieder ab ' + clock(HOURS[d][0][0]);
        return;
      }
    }
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  /* --------------------------------------------------------- Mobiles Menü -- */

  var toggle = $('[data-menu-toggle]');
  var menu = $('[data-menu]');
  if (toggle && menu) {
    var label = $('[data-menu-label]', toggle);
    var closeTimer;
    var setMenu = function (open) {
      clearTimeout(closeTimer);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (label) label.textContent = open ? 'Schließen' : 'Menü';
      if (open) {
        menu.hidden = false;
        // Zwei Frames Abstand, damit der Übergang startet.
        requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('menu-open'); }); });
      } else {
        root.classList.remove('menu-open');
        closeTimer = setTimeout(function () { menu.hidden = true; }, reduce ? 0 : 650);
      }
    };
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
    });
  }
})();
