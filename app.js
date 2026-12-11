/* Aria Moniat · Variante H „Profil“ – Skript der Lebenslauf-Seite. JavaScript verbessert nur.
   Film-System unverändert aus Variante G (Anleitung dort in BAUSTEINE.md).
   Neu: Abschnitt in der Navigation, Werdegang aufklappen, Projektfilter, Projekt-Dialog (#projekt-05),
   Zahlen zählen hoch, Ablauf-Diagramm, Druckknopf. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)');
  var schmal = window.matchMedia('(max-width: 899px)');
  var ohneHover = window.matchMedia('(hover: none)');
  var alle = function (sel, wurzel) { return Array.prototype.slice.call((wurzel || document).querySelectorAll(sel)); };

  /* ---------- Sicherheitsnetz: nach 2,5 s ist alles sichtbar ---------- */
  window.setTimeout(function () { doc.classList.add('alles-da'); }, 2500);

  /* ---------- Navigation: Verdichten ---------- */
  var leiste = document.querySelector('.leiste');
  var dicht = null;
  function pruefeDicht() {
    var soll = (window.scrollY || 0) > 24;
    if (soll !== dicht) { dicht = soll; leiste.classList.toggle('dicht', soll); }
  }
  if (leiste) { pruefeDicht(); window.addEventListener('scroll', pruefeDicht, { passive: true }); }

  /* ---------- Mobil-Menü ---------- */
  var menueKnopf = document.querySelector('.menue-knopf');
  var menue = document.getElementById('menue');
  function menueZu(fokusZurueck) {
    if (!menue || menue.hidden) return;
    menue.hidden = true;
    menueKnopf.setAttribute('aria-expanded', 'false');
    if (fokusZurueck) menueKnopf.focus();
  }
  if (menueKnopf && menue) {
    menueKnopf.hidden = false;
    menueKnopf.addEventListener('click', function () {
      if (menueKnopf.getAttribute('aria-expanded') === 'true') { menueZu(false); return; }
      menue.hidden = false;
      menueKnopf.setAttribute('aria-expanded', 'true');
      var erster = menue.querySelector('a');
      if (erster) erster.focus();
    });
    menue.addEventListener('click', function (e) { if (e.target.closest('a')) menueZu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menueZu(true); });
    document.addEventListener('click', function (e) {
      if (!menue.hidden && !menue.contains(e.target) && !menueKnopf.contains(e.target)) menueZu(false);
    });
    if (schmal.addEventListener) schmal.addEventListener('change', function () { if (!schmal.matches) menueZu(false); });
  }

  /* ---------- Auftauchen (sparsam einsetzen) ---------- */
  var teileAlle = alle('.auftauchen');
  if ('IntersectionObserver' in window) {
    var beobachterAuf = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('da'); beobachterAuf.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    teileAlle.forEach(function (t) { beobachterAuf.observe(t); });
  } else {
    teileAlle.forEach(function (t) { t.classList.add('da'); });
  }

  /* ---------- Adresse kopieren ---------- */
  alle('.adresse').forEach(function (box) {
    var kopieren = box.querySelector('.kopieren');
    var adresse = box.querySelector('.adresse-text');
    var meldung = box.querySelector('[role="status"]');
    if (!kopieren || !adresse) return;
    kopieren.hidden = false;
    var text0 = kopieren.textContent, zurueck = 0;
    var gemeldet = function () {
      kopieren.textContent = 'Kopiert';
      if (meldung) { meldung.textContent = ''; window.setTimeout(function () { meldung.textContent = 'Adresse kopiert'; }, 50); }
      window.clearTimeout(zurueck);
      zurueck = window.setTimeout(function () { kopieren.textContent = text0; }, 2000);
    };
    var hinweis = box.parentNode ? box.parentNode.querySelector('.kopier-hinweis') : null;
    var markieren = function () {
      try {
        var r = document.createRange(); r.selectNodeContents(adresse);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      } catch (e) { /* Markieren nicht möglich, Adresse steht trotzdem als Text da */ }
    };
    /* Zwischenablage abgelehnt (z. B. eingebettete Seite): Adresse markiert zeigen */
    var abgelehnt = function () {
      markieren();
      adresse.classList.add('markiert');
      if (hinweis) hinweis.hidden = false;
      if (meldung) { meldung.textContent = ''; window.setTimeout(function () { meldung.textContent = 'Kopieren nicht möglich, Adresse ist markiert'; }, 50); }
    };
    var altKopieren = function () {
      markieren();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      if (ok) gemeldet(); else abgelehnt();
    };
    kopieren.addEventListener('click', function () {
      var wert = adresse.textContent.trim();
      try {
        if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
          navigator.clipboard.writeText(wert).then(gemeldet, altKopieren);
        } else altKopieren();
      } catch (e) { altKopieren(); }
    });
  });

  /* =====================================================================
     FILM-SYSTEM
     Ein Film ist <figure class="film" data-film="name"> (groß) oder
     <figure class="film film-mini" data-film="name"> (Kachel). Alle Teile in
     .film-kamera mit data-k="Zeitpunkt Angaben; …" werden hier gesteuert.
     Zeitpunkt: „S“ oder „S+Sekunden“ (Szene S, ab Szenenbeginn).
     Angaben: „x,y“ oder „x,y,Skala“ oder „x,y,Skala,Drehung“ (Mitte im Raum),
     „aus“ (ausblenden), „an“ (einblenden), jedes andere Wort = Zustand z-<Wort>.
     data-km = dieselbe Liste für den Hochkant-Raum 800 × 1000 (nur große Filme).
     ===================================================================== */
  var RAUM = { d: [1000, 625], m: [800, 1000], mini: [800, 600] };
  var probeZeit = /[?&]filmzeit=(\d+)/.exec(location.search);
  var pruefModus = /[?&]filmpruefung/.test(location.search);
  var SVGNS = 'http://www.w3.org/2000/svg';

  /* Zeichen für Kärtchen (data-zeichen), 24 × 24, nur Striche */
  var ZEICHEN = {
    zeilen: 'M5 7h14M5 12h14M5 17h9',
    angebot: 'M7 3.5h7l4 4v13H7zM14 3.5v4h4M9.8 12h5.4M9.8 15.5h5.4',
    brief: 'M4 6.5h16v11H4zM4.6 7.2l7.4 5.8 7.4-5.8',
    ordner: 'M3.5 6.5h6l2 2h9v10h-17z',
    haken: 'M5.5 12.5l4 4 9-9',
    kalender: 'M4.5 6h15v13.5h-15zM4.5 10.5h15M8.5 3.5v4M15.5 3.5v4M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01',
    play: 'M8.5 5.8v12.4l9.6-6.2z',
    raster: 'M4 4.5h7v6H4zM13 4.5h7v6h-7zM4 13.5h7v6H4zM13 13.5h7v6h-7z',
    szene: 'M4 5.5h16v13H4zM8 5.5v13M16 5.5v13M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4',
    ziel: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
    regler: 'M4 7.5h16M4 16.5h16M9 5v5M15 14v5',
    rechner: 'M6 3.5h12v17H6zM9 7.5h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
    beleg: 'M6.5 3.5h11v17l-2.2-1.5-2.1 1.5-2.2-1.5-2.2 1.5-2.3-1.5zM9.5 8.5h5M9.5 12h5M9.5 15.5h3',
    sprech: 'M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z',
    stern: 'M12 4l2.4 5 5.3.6-4 3.7 1.1 5.3L12 16l-4.8 2.6 1.1-5.3-4-3.7 5.3-.6z',
    gruppe: 'M12 8.5m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M6 11m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M18 11m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7.5 19c.6-2.8 2.3-4.3 4.5-4.3s3.9 1.5 4.5 4.3M2.8 18c.4-1.8 1.5-2.8 3.2-2.8M21.2 18c-.4-1.8-1.5-2.8-3.2-2.8',
    lupe: 'M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15 15l4.5 4.5',
    seite: 'M3.5 5h17v14h-17zM3.5 9h17M6 7h.01M8.5 7h.01M7 12.5h6M7 15.5h10',
    zurueck: 'M9 8L5 12l4 4M5.5 12h9.5a4 4 0 0 0 0-8h-2',
    stift: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
    tabelle: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14',
    balken: 'M6 19v-7M12 19V6M18 19v-9',
    folie: 'M3.5 5h17v11h-17zM12 16v4M8.5 20h7M7 9h6M7 12h9'
  };

  /* Kärtchen und Rollen ausbauen: Zeichen-Kachel, Wort, Status; Namensschild der Rolle */
  function ausbauen(wurzel) {
    alle('.fk', wurzel).forEach(function (k) {
      if (k.querySelector('.fk-inhalt')) return;
      var wort = k.textContent.replace(/\s+/g, ' ').trim();
      k.textContent = '';
      var name = k.getAttribute('data-zeichen');
      if (name) {
        var kachel = document.createElement('span');
        kachel.className = 'fk-zeichen';
        if (ZEICHEN[name]) {
          var s = document.createElementNS(SVGNS, 'svg'), p = document.createElementNS(SVGNS, 'path');
          s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
          p.setAttribute('d', ZEICHEN[name]); s.appendChild(p); kachel.appendChild(s);
        } else if (window.console) { console.warn('Film: Zeichen unbekannt', name); }
        k.appendChild(kachel);
      }
      var inhalt = document.createElement('span'), w = document.createElement('span');
      inhalt.className = 'fk-inhalt'; w.className = 'fk-wort'; w.textContent = wort; inhalt.appendChild(w);
      var status = k.getAttribute('data-status');
      if (status) {
        var worte = status.split('|'), st = document.createElement('span');
        st.className = 'fk-status';
        [worte[0], worte[1] || worte[0]].forEach(function (x, i) {
          var e = document.createElement('span'); e.className = 's' + (i + 1); e.textContent = x.trim(); st.appendChild(e);
        });
        inhalt.appendChild(st);
      }
      k.appendChild(inhalt);
    });
    alle('.fk-rolle', wurzel).forEach(function (r) {
      if (r.querySelector('.fk-name')) return;
      var wort = '';
      Array.prototype.slice.call(r.childNodes).forEach(function (n) { if (n.nodeType === 3) { wort += n.textContent; r.removeChild(n); } });
      wort = wort.replace(/ /g, ' ').trim();
      var n = document.createElement('span');
      n.className = 'fk-name' + (wort ? '' : ' fk-name-leer');
      n.textContent = wort || 'Team';
      r.appendChild(n);
    });
  }

  function leseListe(text, szDauer) {
    if (!text) return [];
    return text.split(';').map(function (s) { return s.trim(); }).filter(Boolean).map(function (teil) {
      var w = teil.split(/\s+/);
      var m = /^(\d+)(?:\+([\d.]+))?$/.exec(w.shift());
      if (!m) { if (window.console) console.warn('Film: Zeitpunkt unlesbar in', teil); return null; }
      var k = { t: ((parseInt(m[1], 10) - 1) * szDauer + (m[2] ? parseFloat(m[2]) : 0)) * 1000, pos: null, aus: false, kl: [] };
      w.forEach(function (x) {
        if (/^-?[\d.]+,-?[\d.]+/.test(x)) {
          var n = x.split(',').map(Number);
          k.pos = { x: n[0], y: n[1], s: isNaN(n[2]) ? 1 : n[2], r: n[3] || 0 };
        } else if (x === 'aus') { k.aus = true; } else if (x !== 'an') { k.kl.push('z-' + x); }
      });
      return k;
    }).filter(Boolean).sort(function (a, b) { return a.t - b.t; });
  }

  /* Aus den Schlüsselbildern fertige Zustände machen (Position wird vererbt) */
  function baueZustaende(liste) {
    var pos = null, sicht = false, seit = 0;
    for (var i = 0; i < liste.length; i++) { if (liste[i].pos) { pos = liste[i].pos; break; } }
    var erste = pos || { x: 0, y: 0, s: 1, r: 0 };
    pos = erste;
    var z = liste.map(function (k) {
      if (k.pos) pos = k.pos;
      var neuSicht = !k.aus;
      if (neuSicht && !sicht) seit = k.t;
      sicht = neuSicht;
      return { t: k.t, pos: pos, sicht: sicht, seit: seit, kl: k.kl };
    });
    return { erste: erste, z: z };
  }

  function Film(el) {
    this.el = el;
    this.mini = el.classList.contains('film-mini');
    this.buehne = el.querySelector('.film-buehne');
    this.raum = el.querySelector('.film-raum');
    this.kamera = el.querySelector('.film-kamera');
    if (!this.buehne || !this.raum || !this.kamera) return;
    ausbauen(this.kamera);
    this.titel = alle('.film-titel', this.raum);
    this.szDauer = parseFloat(el.getAttribute('data-szenendauer')) || (this.mini ? 3 : 4.5);
    this.halt = (el.hasAttribute('data-halt') ? parseFloat(el.getAttribute('data-halt')) : 2) * 1000;
    var max = 1;
    this.titel.forEach(function (t) { max = Math.max(max, parseInt(t.getAttribute('data-szene'), 10) || 1); });
    alle('[data-k],[data-km]', el).forEach(function (t) {
      ((t.getAttribute('data-k') || '') + ';' + (t.getAttribute('data-km') || '')).replace(/(?:^|;)\s*(\d+)/g, function (_, s) { max = Math.max(max, parseInt(s, 10)); });
    });
    this.szenen = parseInt(el.getAttribute('data-szenen'), 10) || max;
    this.ende = this.szenen * this.szDauer * 1000;
    this.schleife = !this.mini && !el.hasAttribute('data-ohne-schleife');
    this.zeit = 0; this.laeuft = false; this.raf = 0; this.letzt = 0;
    this.nutzerPause = false; this.modus = this.mini ? 'mini' : 'd';
    this.teile = [];
    this.namen = {};
    var self = this;
    alle('[data-k]', this.kamera).forEach(function (t) {
      if (t === self.kamera) return;
      var teil = {
        el: t,
        linie: t.classList.contains('film-linie'),
        feder: t.classList.contains('fk-feder') || t.classList.contains('film-haken'),
        liste: { d: baueZustaende(leseListe(t.getAttribute('data-k'), self.szDauer)), m: null },
        idx: -2, kl: [],
        karte: t.classList.contains('fk') && !t.classList.contains('fk-werkzeug')
      };
      teil.liste.m = t.hasAttribute('data-km') ? baueZustaende(leseListe(t.getAttribute('data-km'), self.szDauer)) : teil.liste.d;
      var n = t.getAttribute('data-name');
      if (n) self.namen[n] = teil;
      if (teil.linie) {
        var spur = document.createElementNS(SVGNS, 'path');
        spur.setAttribute('class', 'film-spur');
        t.parentNode.insertBefore(spur, t.parentNode.firstChild);
        teil.spur = spur;
        var punkt = document.createElementNS(SVGNS, 'circle');
        punkt.setAttribute('class', 'film-punkt');
        punkt.setAttribute('r', '8');
        punkt.style.opacity = '0';
        t.parentNode.appendChild(punkt);
        teil.punkt = punkt;
        teil.richtung = t.getAttribute('data-punkt') || 'vor';
      }
      self.teile.push(teil);
    });
    this.vorbuehne('d'); this.vorbuehne('m');
    this.teile.forEach(function (t) {
      if (t.linie) t.fenster = { d: self.spurFenster(t.liste.d), m: self.spurFenster(t.liste.m) };
    });
    this.kam = { liste: { d: baueZustaende(leseListe(this.kamera.getAttribute('data-k'), this.szDauer)), m: null }, idx: -2 };
    this.kam.liste.m = this.kamera.hasAttribute('data-km') ? baueZustaende(leseListe(this.kamera.getAttribute('data-km'), this.szDauer)) : this.kam.liste.d;
    this.svg = this.kamera.querySelector('.film-linien');
    if (!this.mini) this.baueLeiste();
    this.messen();
    if (window.ResizeObserver) new ResizeObserver(function () { self.messen(); }).observe(this.buehne);
    else window.addEventListener('resize', function () { self.messen(); });
  }

  Film.prototype.liste = function (teil) { return this.modus === 'm' ? teil.liste.m : teil.liste.d; };

  /* Vorbühne: Was in einer Szene erst später auftritt, steht ab Szenenbeginn gedämpft an seinem Platz
     (Szene 1 ab dem ersten Bild, sonst ab +0,3 s, leicht gestaffelt). Abschalten je Teil: data-vor="nein". */
  Film.prototype.vorbuehne = function (art) {
    var d = this.szDauer * 1000, kand = {};
    this.teile.forEach(function (teil) {
      var L = teil.liste[art];
      if (teil.linie || L._vb || teil.el.classList.contains('film-haken') || teil.el.getAttribute('data-vor') === 'nein') return;
      L._vb = true;
      if (!L.z.length || !L.z[0].sicht) return;
      var t0 = L.z[0].t, s = Math.floor(t0 / d), off = t0 - s * d;
      if (s === 0 ? off < 50 : off < 450) return;
      (kand[s] = kand[s] || []).push({ L: L, t0: t0 });
    });
    Object.keys(kand).forEach(function (s) {
      s = parseInt(s, 10);
      kand[s].sort(function (a, b) { return a.t0 - b.t0; }).forEach(function (c, r) {
        var tv = s === 0 ? 0 : s * d + 300 + Math.min(r, 3) * 30;
        c.L.z.unshift({ t: tv, pos: c.L.z[0].pos, sicht: true, seit: tv, kl: ['z-vor'] });
      });
    });
  };

  /* Spur einer Linie: punktiert ab Szenenbeginn (wie Vorbühne), bis die Linie wieder ausgeht */
  Film.prototype.spurFenster = function (liste) {
    var d = this.szDauer * 1000, f = [], offen = null;
    liste.z.forEach(function (z) {
      if (z.sicht && !offen) {
        var sz = Math.floor(z.t / d), off = z.t - sz * d;
        offen = { s: z.t, von: sz === 0 ? 0 : (off >= 450 ? sz * d + 300 : z.t), bis: Infinity };
        f.push(offen);
      } else if (!z.sicht && offen) { offen.bis = z.t; offen = null; }
    });
    return f;
  };

  Film.prototype.spurZeigen = function (teil, T) {
    var f = teil.fenster[this.modus === 'm' ? 'm' : 'd'], an = null;
    for (var i = 0; i < f.length; i++) { if (T >= f[i].von && T < f[i].bis) { an = f[i]; break; } }
    if (an !== teil.spurAn) {
      teil.spurAn = an;
      if (an) teil.spur.setAttribute('d', this.pfadFuer(teil, an.s));
      teil.spur.classList.toggle('ist-an', !!an);
    }
  };

  Film.prototype.messen = function () {
    var b = this.buehne.clientWidth, h = this.buehne.clientHeight;
    if (!b) return;
    var modus = this.mini ? 'mini' : (h > b ? 'm' : 'd');
    var raum = RAUM[modus];
    this.el.style.setProperty('--skala', (b / raum[0]).toFixed(5));
    if (modus !== this.modus || !this.gemessen) {
      this.modus = modus;
      this.gemessen = true;
      if (!this.mini) this.el.setAttribute('data-modus', modus);
      if (this.svg) { this.svg.setAttribute('width', raum[0]); this.svg.setAttribute('height', raum[1]); }
      this.teile.forEach(function (t) { t.idx = -2; t.d = null; t.spurAn = undefined; });
      this.kam.idx = -2;
      this.zeige(this.zeit, true);
    }
  };

  /* Zustand eines Teils zum Zeitpunkt T */
  function index(liste, T) {
    var i = -1;
    for (var j = 0; j < liste.z.length; j++) { if (liste.z[j].t <= T) i = j; else break; }
    return i;
  }
  function zustand(liste, T) { var i = index(liste, T); return i < 0 ? null : liste.z[i]; }

  Film.prototype.pfadFuer = function (teil, T) {
    var t = teil.el, attr = this.modus === 'm' && t.hasAttribute('data-dm') ? 'data-dm' : 'data-d';
    if (t.hasAttribute(attr)) return t.getAttribute(attr);
    var a = this.namen[t.getAttribute('data-von')], b = this.namen[t.getAttribute('data-nach')];
    if (!a || !b) return '';
    var za = zustand(this.liste(a), T) || { pos: this.liste(a).erste };
    var zb = zustand(this.liste(b), T) || { pos: this.liste(b).erste };
    return 'M' + za.pos.x + ' ' + za.pos.y + 'L' + zb.pos.x + ' ' + zb.pos.y;
  };

  Film.prototype.zeige = function (T, hart) {
    var self = this;
    if (hart) { this.el.classList.add('ohne'); }
    this.teile.forEach(function (teil) {
      var liste = self.liste(teil), i = index(liste, T);
      if (i !== teil.idx) {
        teil.idx = i;
        var z = i < 0 ? null : liste.z[i];
        var el = teil.el;
        if (teil.linie) {
          if (z && z.sicht) {
            var d = self.pfadFuer(teil, z.seit);
            if (d !== teil.d) { el.setAttribute('d', d); teil.d = d; teil.laenge = el.getTotalLength ? el.getTotalLength() : 0; }
            el.style.strokeDasharray = teil.laenge;
            if (!el.style.strokeDashoffset || el.style.opacity === '0') {
              el.style.strokeDashoffset = teil.laenge;
              void el.getBoundingClientRect();
            }
            el.style.strokeDashoffset = '0';
            el.style.opacity = '';
          } else {
            el.style.opacity = '0';
            if (!z) { el.style.strokeDashoffset = ''; }
          }
        } else {
          var p = z ? z.pos : liste.erste;
          var sicht = !!(z && z.sicht);
          var s = p.s, y = p.y;
          if (!sicht && !z) { if (teil.feder) s = p.s * 0.7; else y = p.y + 18; }
          if (!sicht && z) s = p.s * 0.96;
          if (z && z.kl.indexOf('z-vor') >= 0) { y = p.y + 6; s = p.s * 0.97; }
          el.style.transform = 'translate(' + p.x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + s + ')' + (p.r ? ' rotate(' + p.r + 'deg)' : '');
          el.style.opacity = sicht ? '' : '0';
          el.classList.toggle('ist-an', sicht);
          teil.kl.forEach(function (k) { el.classList.remove(k); });
          teil.kl = z ? z.kl : [];
          teil.kl.forEach(function (k) { el.classList.add(k); });
        }
      }
      if (teil.linie) { self.punkt(teil, liste, T); self.spurZeigen(teil, T); }
    });
    /* Aktiver Schritt: das zuletzt in dieser Szene bewegte Kärtchen trägt den Rosé-Akzent */
    var szStart = Math.floor(Math.min(T, this.ende - 1) / (this.szDauer * 1000)) * this.szDauer * 1000;
    var jetzt = null, jt = -1;
    this.teile.forEach(function (teil) {
      if (!teil.karte || teil.idx < 0) return;
      var z = self.liste(teil).z[teil.idx];
      if (!z.sicht || z.t < szStart || z.kl.indexOf('z-vor') >= 0 || z.kl.indexOf('z-leise') >= 0 || z.kl.indexOf('z-leer') >= 0) return;
      if (z.t >= jt) { jt = z.t; jetzt = teil; }
    });
    if (jetzt !== this.jetzt) {
      if (this.jetzt) this.jetzt.el.classList.remove('ist-jetzt');
      if (jetzt) jetzt.el.classList.add('ist-jetzt');
      this.jetzt = jetzt;
    }
    var kl = this.modus === 'm' ? this.kam.liste.m : this.kam.liste.d;
    var ki = index(kl, T);
    if (ki !== this.kam.idx) {
      this.kam.idx = ki;
      var raum = RAUM[this.modus];
      var kz = ki < 0 ? null : kl.z[ki];
      var c = kz ? kz.pos : { x: raum[0] / 2, y: raum[1] / 2, s: 1 };
      this.kamera.style.transform = 'translate(' + (raum[0] / 2 - c.x * c.s) + 'px,' + (raum[1] / 2 - c.y * c.s) + 'px) scale(' + c.s + ')';
    }
    var sz = Math.min(this.szenen, Math.floor(Math.min(T, this.ende - 1) / (this.szDauer * 1000)) + 1);
    if (sz !== this.szene) {
      this.szene = sz;
      this.titel.forEach(function (t) { t.classList.toggle('ist-an', parseInt(t.getAttribute('data-szene'), 10) === sz); });
    }
    if (this.fuellungen) {
      var d = this.szDauer * 1000;
      this.fuellungen.forEach(function (f, i) {
        var a = Math.max(0, Math.min(1, (Math.min(T, self.ende) - i * d) / d));
        f.style.transform = 'scaleX(' + a.toFixed(4) + ')';
      });
    }
    if (hart) { void this.el.offsetWidth; this.el.classList.remove('ohne'); }
  };

  /* Ein Punkt läuft einmal entlang, nachdem die Linie gezeichnet ist */
  Film.prototype.punkt = function (teil, liste, T) {
    var z = zustand(liste, T);
    var p = z && z.sicht ? (T - z.seit - 550) / 850 : -1;
    if (teil.richtung === 'nein' || p <= 0 || p >= 1 || !teil.laenge) { teil.punkt.style.opacity = '0'; return; }
    var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    if (teil.richtung === 'zurueck') e = 1 - e;
    var pt = teil.el.getPointAtLength(e * teil.laenge);
    teil.punkt.style.transform = 'translate(' + pt.x + 'px,' + pt.y + 'px)';
    teil.punkt.style.opacity = '1';
  };

  /* Pause-Knopf und Szenen-Segmente unter dem Rahmen */
  Film.prototype.baueLeiste = function () {
    var self = this;
    var leisteEl = document.createElement('div');
    leisteEl.className = 'film-leiste';
    var knopf = document.createElement('button');
    knopf.type = 'button'; knopf.className = 'film-pause';
    knopf.setAttribute('aria-pressed', 'false'); knopf.textContent = 'Pause';
    knopf.addEventListener('click', function () { self.setzePause(!self.nutzerPause); });
    knopf.addEventListener('mouseenter', function () { self.hoverPause = true; self.pruefe(); });
    knopf.addEventListener('mouseleave', function () { self.hoverPause = false; self.pruefe(); });
    var seg = document.createElement('div');
    seg.className = 'film-segmente';
    this.fuellungen = [];
    for (var i = 0; i < this.szenen; i++) {
      (function (n) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'film-segment';
        var t = self.titel.filter(function (x) { return parseInt(x.getAttribute('data-szene'), 10) === n + 1; })[0];
        b.setAttribute('aria-label', 'Szene ' + (n + 1) + (t ? ': ' + t.textContent.trim() : ''));
        var spur = document.createElement('span'), f = document.createElement('i');
        spur.appendChild(f); b.appendChild(spur);
        b.addEventListener('click', function () { self.springe(n * self.szDauer * 1000); });
        seg.appendChild(b);
        self.fuellungen.push(f);
      })(i);
    }
    leisteEl.appendChild(knopf); leisteEl.appendChild(seg);
    var rahmen = this.el.querySelector('.film-rahmen') || this.buehne;
    rahmen.parentNode.insertBefore(leisteEl, rahmen.nextSibling);
    this.leisteEl = leisteEl; this.pauseKnopf = knopf;
  };

  Film.prototype.setzePause = function (an) {
    this.nutzerPause = an;
    if (this.pauseKnopf) {
      this.pauseKnopf.setAttribute('aria-pressed', an ? 'true' : 'false');
      this.pauseKnopf.textContent = an ? 'Abspielen' : 'Pause';
    }
    this.pruefe();
  };

  Film.prototype.springe = function (T) {
    this.zeit = T;
    this.raum.classList.remove('blende');
    this.teile.forEach(function (t) { t.idx = -2; });
    this.kam.idx = -2;
    this.zeige(Math.max(0, T - 1), true);
    this.zeige(T, false);
  };

  Film.prototype.soll = function () {
    return this.laeuft && !this.nutzerPause && !this.hoverPause && !document.hidden && !ruhig.matches;
  };

  Film.prototype.pruefe = function () {
    var self = this;
    if (this.soll() && !this.raf) {
      this.letzt = performance.now();
      this.raf = requestAnimationFrame(function takt(jetzt) {
        if (!self.soll()) { self.raf = 0; return; }
        self.zeit += Math.min(jetzt - self.letzt, 100);
        self.letzt = jetzt;
        self.schritt();
        self.raf = self.laeuft ? requestAnimationFrame(takt) : 0;
      });
    } else if (!this.soll() && this.raf) {
      cancelAnimationFrame(this.raf); this.raf = 0;
    }
  };

  Film.prototype.schritt = function () {
    if (this.mini) {
      if (this.zeit >= this.ende) { this.zeit = this.ende; this.zeige(this.zeit); this.laeuft = false; MINI.fertig(this); return; }
      this.zeige(this.zeit); return;
    }
    var gesamt = this.ende + this.halt;
    if (this.schleife && this.zeit >= gesamt - 400) this.raum.classList.add('blende');
    if (this.zeit >= gesamt) {
      if (!this.schleife) { this.zeit = this.ende; this.laeuft = false; return; }
      this.zeit = 0;
      this.teile.forEach(function (t) { t.idx = -2; });
      this.kam.idx = -2;
      this.zeige(0, true);
      this.raum.classList.remove('blende');
      return;
    }
    this.zeige(this.zeit);
  };

  /* Standbild: Schlussszene vollständig */
  Film.prototype.standbild = function () {
    this.laeuft = false; this.pruefe();
    this.zeit = this.ende - 1;
    this.raum.classList.remove('blende');
    this.teile.forEach(function (t) { t.idx = -2; });
    this.kam.idx = -2;
    this.zeige(this.zeit, true);
  };

  /* Prüfhilfe ?filmpruefung: Hülle der sichtbaren Teile je Szene (Füllregel 78 % × 64 %) */
  /* Kleinste Schrift eines Teils in Bildschirm-Pixeln */
  function kleinsteSchrift(el, faktor) {
    var min = Infinity;
    [el].concat(alle('*', el)).forEach(function (x) {
      var hatText = Array.prototype.some.call(x.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
      if (!hatText) return;
      var cs = getComputedStyle(x);
      if (cs.display === 'none' || cs.visibility === 'hidden' || !x.getClientRects().length) return;
      min = Math.min(min, parseFloat(cs.fontSize) * faktor);
    });
    return min;
  }

  Film.prototype.pruefeFuellung = function () {
    var self = this, raum = RAUM[this.modus], zeilen = [], fehler = false;
    var skala = this.buehne.clientWidth / raum[0];
    var titelMin = Infinity;
    this.titel.forEach(function (t) { titelMin = Math.min(titelMin, parseFloat(getComputedStyle(t).fontSize) * skala); });
    var sichtbar = function (teil, T) { var z = zustand(self.liste(teil), T); return !!(z && z.sicht); };
    for (var s = 1; s <= this.szenen; s++) {
      var T = s * this.szDauer * 1000 - 10;
      /* Bühne gesetzt: 0,4 s nach Szenenbeginn steht schon der Großteil dessen, was am Ende zu sehen ist */
      var T0 = (s - 1) * this.szDauer * 1000 + 400, amEnde = 0, frueh = 0;
      this.teile.forEach(function (teil) {
        if (teil.linie || teil.el.classList.contains('film-haken') || !sichtbar(teil, T)) return;
        amEnde++;
        if (sichtbar(teil, T0)) frueh++;
      });
      var buehneOk = amEnde === 0 || frueh / amEnde >= 0.6;
      var schrift = titelMin;
      var kz = zustand(this.modus === 'm' ? this.kam.liste.m : this.kam.liste.d, T);
      var c = kz ? kz.pos : { x: raum[0] / 2, y: raum[1] / 2, s: 1 };
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, anzahl = 0;
      this.teile.forEach(function (teil) {
        if (teil.linie) return;
        var z = zustand(self.liste(teil), T);
        if (!z || !z.sicht) return;
        var w = teil.el.offsetWidth * z.pos.s * c.s, h = teil.el.offsetHeight * z.pos.s * c.s;
        var mx = raum[0] / 2 + (z.pos.x - c.x) * c.s, my = raum[1] / 2 + (z.pos.y - c.y) * c.s;
        x0 = Math.min(x0, mx - w / 2); x1 = Math.max(x1, mx + w / 2);
        y0 = Math.min(y0, my - h / 2); y1 = Math.max(y1, my + h / 2);
        if (teil.el.classList.contains('fk') && !teil.el.classList.contains('fk-werkzeug')) anzahl++;
        schrift = Math.min(schrift, kleinsteSchrift(teil.el, skala * z.pos.s * c.s));
      });
      var bw = Math.round((x1 - x0) / raum[0] * 100), bh = Math.round((y1 - y0) / raum[1] * 100);
      var rand = x0 < raum[0] * 0.05 - 1 || y0 < raum[1] * 0.05 - 1 || x1 > raum[0] * 0.95 + 1 || y1 > raum[1] * 0.95 + 1;
      var klein = schrift < 12;
      var ok = bw >= 78 && bh >= 64 && anzahl <= 5 && !rand && !klein && buehneOk;
      if (!ok) fehler = true;
      zeilen.push('S' + s + ' ' + bw + '×' + bh + ' % ' + (isFinite(schrift) ? schrift.toFixed(1) + ' px' : '') +
        (rand ? ' Rand!' : '') + (anzahl > 5 ? ' >5 Kärtchen' : '') + (klein ? ' Schrift!' : '') + (buehneOk ? '' : ' Bühne leer!') + (ok ? ' ok' : ' FEHLER'));
    }
    var text = (this.el.getAttribute('data-film') || 'film') + ' [' + this.modus + ']\n' + zeilen.join('\n');
    this.el.setAttribute('data-pruefung', text);
    if (window.console) console[fehler ? 'warn' : 'log']('Füllregel ' + text.replace(/\n/g, ' | '));
  };

  /* ---------- Große Filme: höchstens einer läuft, nur im Bild ---------- */
  var gross = [], MINI;
  alle('.film').forEach(function (el) {
    var f = new Film(el);
    if (!f.teile) return;
    el._film = f;
    if (!f.mini) gross.push(f);
  });

  function grossStart() {
    gross.forEach(function (f) {
      if (ruhig.matches) { f.el.classList.add('ist-ruhig'); if (f.leisteEl) f.leisteEl.hidden = true; f.standbild(); return; }
      f.el.classList.remove('ist-ruhig');
      if (f.leisteEl) f.leisteEl.hidden = false;
      if (probeZeit) { f.springe(Math.min(parseInt(probeZeit[1], 10), f.ende + f.halt - 1)); f.setzePause(true); }
      else f.springe(0);
    });
  }
  grossStart();
  if (ruhig.addEventListener) ruhig.addEventListener('change', function () { grossStart(); MINI.alleStand(); });

  var anteile = new Map();
  function waehleAktiven() {
    var bester = null, wert = 0.35;
    gross.forEach(function (f) { var a = anteile.get(f) || 0; if (a >= wert) { wert = a; bester = f; } });
    gross.forEach(function (f) {
      var soll = f === bester && !ruhig.matches;
      if (soll && !f.laeuft && !f.startUhr) {
        f.startUhr = window.setTimeout(function () { f.startUhr = 0; f.laeuft = true; f.pruefe(); }, 400);
      } else if (!soll) {
        if (f.startUhr) { window.clearTimeout(f.startUhr); f.startUhr = 0; }
        f.laeuft = false; f.pruefe();
      }
    });
  }
  if ('IntersectionObserver' in window && gross.length) {
    var io = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) { anteile.set(e.target._film, e.intersectionRatio); });
      waehleAktiven();
    }, { threshold: [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1] });
    gross.forEach(function (f) { io.observe(f.buehne); f.buehne._film = f; });
  } else {
    gross.forEach(function (f) { anteile.set(f, 1); });
    waehleAktiven();
  }
  document.addEventListener('visibilitychange', function () { gross.concat(MINI.liste).forEach(function (f) { f.pruefe(); }); });

  /* ---------- Mini-Szenen in Kacheln ---------- */
  MINI = {
    liste: alle('.film-mini').map(function (el) { return el._film; }).filter(Boolean),
    aktiv: null,
    spiele: function (f) {
      if (ruhig.matches) return;
      if (MINI.aktiv && MINI.aktiv !== f) { MINI.aktiv.laeuft = false; MINI.aktiv.pruefe(); MINI.aktiv.springe(MINI.aktiv.ende - 1); }
      MINI.aktiv = f;
      f.springe(0);
      f.laeuft = true; f.pruefe();
    },
    fertig: function (f) { if (MINI.aktiv === f) MINI.aktiv = null; },
    alleStand: function () {
      MINI.liste.forEach(function (f) {
        f.standbild();
        if (probeZeit && !ruhig.matches) f.springe(Math.min(parseInt(probeZeit[1], 10), f.ende - 1));
      });
    }
  };
  MINI.alleStand();
  MINI.liste.forEach(function (f) {
    var kachel = f.el.closest('.kachel') || f.el;
    kachel.addEventListener('mouseenter', function () { if (!ohneHover.matches && !f.laeuft) MINI.spiele(f); });
    kachel.addEventListener('focusin', function () { if (!f.laeuft) MINI.spiele(f); });
    if (ohneHover.matches && !ruhig.matches) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'film-nochmal';
      b.setAttribute('aria-label', 'Animation erneut abspielen');
      b.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M6 4.5v11l9-5.5z"/></svg>';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); MINI.spiele(f); });
      f.el.appendChild(b);
    }
  });
  if (ohneHover.matches && 'IntersectionObserver' in window && MINI.liste.length) {
    var ioMini = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        var f = e.target._film;
        if (e.intersectionRatio >= 0.7 && !f.gespielt && !MINI.aktiv) { f.gespielt = true; MINI.spiele(f); }
      });
    }, { threshold: [0.7] });
    MINI.liste.forEach(function (f) { f.buehne._film = f; ioMini.observe(f.buehne); });
  }

  if (pruefModus) {
    var allePruefen = function () { gross.concat(MINI.liste).forEach(function (f) { f.pruefeFuellung(); }); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(allePruefen); else allePruefen();
    window.addEventListener('resize', function () { window.setTimeout(allePruefen, 200); });
  }
  /* =====================================================================
     PROFIL-SEITE
     ===================================================================== */

  /* ---------- Navigation: aktueller Abschnitt ---------- */
  var navLinks = alle('.leiste-links a, .menue a').filter(function (a) { return /^#/.test(a.getAttribute('href')); });
  var abschnitte = [];
  navLinks.forEach(function (a) {
    var z = document.getElementById(a.getAttribute('href').slice(1));
    if (z && abschnitte.indexOf(z) < 0) abschnitte.push(z);
  });
  function markiereAbschnitt() {
    var grenze = window.innerHeight * 0.35, aktiv = null;
    abschnitte.forEach(function (s) { if (s.getBoundingClientRect().top <= grenze) aktiv = s; });
    if ((window.innerHeight + window.scrollY) >= document.documentElement.scrollHeight - 4) aktiv = abschnitte[abschnitte.length - 1];
    var id = aktiv ? aktiv.id : '';
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  var navTakt = 0;
  window.addEventListener('scroll', function () {
    if (navTakt) return;
    navTakt = requestAnimationFrame(function () { navTakt = 0; markiereAbschnitt(); });
  }, { passive: true });
  markiereAbschnitt();

  /* ---------- Werdegang: Punkte auf dem Handy aufklappen ---------- */
  alle('.station').forEach(function (st, i) {
    var knopf = st.querySelector('.station-mehr');
    var listen = alle('.punkte', st);
    if (!knopf || !listen.length) return;
    var ids = listen.map(function (l, j) { if (!l.id) l.id = 'punkte-' + i + '-' + j; return l.id; });
    knopf.setAttribute('aria-controls', ids.join(' '));
    knopf.setAttribute('aria-expanded', 'false');
    knopf.addEventListener('click', function () {
      var offen = !st.classList.contains('offen');
      st.classList.toggle('offen', offen);
      knopf.setAttribute('aria-expanded', offen ? 'true' : 'false');
      knopf.textContent = offen ? 'Weniger anzeigen' : 'Aufgaben anzeigen';
    });
  });

  /* ---------- Kennzahlen zählen beim Einblenden hoch ---------- */
  function zaehle(el) {
    var ziel = parseInt(el.getAttribute('data-zaehlen'), 10);
    var nach = el.getAttribute('data-nach') || '';
    var fertig = el.textContent;
    if (isNaN(ziel) || ruhig.matches) return;
    var start = null, dauer = ziel > 100 ? 1400 : 900;
    var format = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + nach; };
    el.textContent = format(0);
    requestAnimationFrame(function takt(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / dauer);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = p < 1 ? format(Math.round(e * ziel)) : fertig;
      if (p < 1) requestAnimationFrame(takt);
    });
    /* Sicherheitsnetz: steht nach der Laufzeit sicher auf dem Endwert, auch wenn Bilder gedrosselt werden */
    window.setTimeout(function () { el.textContent = fertig; }, dauer + 400);
  }
  var zahlen = alle('[data-zaehlen]');
  if ('IntersectionObserver' in window && zahlen.length && !ruhig.matches && !probeZeit) {
    var ioZahl = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) { if (e.isIntersecting) { ioZahl.unobserve(e.target); zaehle(e.target); } });
    }, { threshold: 0.6 });
    zahlen.forEach(function (z) { ioZahl.observe(z); });
  }

  /* ---------- Ablauf-Diagramm: einmal zeichnen, wenn es ins Bild kommt ---------- */
  alle('.ablauf').forEach(function (ab) {
    if (!('IntersectionObserver' in window) || ruhig.matches) { ab.classList.add('da'); return; }
    var ioAb = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) { if (e.isIntersecting) { ab.classList.add('da'); ioAb.disconnect(); } });
    }, { threshold: 0.45 });
    ioAb.observe(ab);
  });

  /* ---------- Projektfilter ---------- */
  var filter = document.querySelector('.filter');
  var kacheln = alle('.kachel[data-bereich]');
  var filterMeldung = document.querySelector('.filter-meldung');
  if (filter && kacheln.length) {
    var knoepfe = alle('button', filter);
    knoepfe.forEach(function (b) {
      var wert = b.getAttribute('data-filter');
      var n = wert === 'alle' ? kacheln.length : kacheln.filter(function (k) { return k.getAttribute('data-bereich') === wert; }).length;
      var a = b.querySelector('.anzahl');
      if (a) a.textContent = n;
      b.addEventListener('click', function () {
        knoepfe.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        var sichtbar = 0;
        kacheln.forEach(function (k) {
          var zeigen = wert === 'alle' || k.getAttribute('data-bereich') === wert;
          k.hidden = !zeigen;
          if (zeigen) sichtbar++;
        });
        if (filterMeldung) filterMeldung.textContent = sichtbar + (sichtbar === 1 ? ' Projekt' : ' Projekte') + ' angezeigt';
      });
    });
    filter.hidden = false;
  }

  /* ---------- Projekt-Dialog, per Adresse verlinkbar (#projekt-05) ---------- */
  var dialog = document.getElementById('projekt-dialog');
  var dialogZu = function () { if (dialog && dialog.open) dialog.close(); };
  if (dialog && typeof dialog.showModal === 'function' && kacheln.length) {
    var dEtikett = dialog.querySelector('.d-etikett');
    var dTitel = dialog.querySelector('#dialog-titel');
    var dKontext = dialog.querySelector('.d-kontext');
    var dInhalt = dialog.querySelector('.dialog-inhalt');
    var dZurueck = dialog.querySelector('[data-blaettern="-1"]');
    var dVor = dialog.querySelector('[data-blaettern="1"]');
    var offenIdx = -1, ausloeser = null;

    var sichtbareKacheln = function () { return kacheln.filter(function (k) { return !k.hidden; }); };
    var zeigeProjekt = function (k) {
      offenIdx = kacheln.indexOf(k);
      dEtikett.textContent = k.querySelector('.kachel-nr').textContent + ' · ' + k.querySelector('.kachel-etikett').textContent;
      dTitel.textContent = k.querySelector('.kachel-link').textContent;
      dKontext.textContent = k.querySelector('.kachel-kontext').textContent;
      dInhalt.textContent = '';
      dInhalt.appendChild(k.querySelector('.projekt-detail').cloneNode(true));
      dInhalt.scrollTop = 0;
      var liste = sichtbareKacheln(), pos = liste.indexOf(k);
      var vorher = liste[(pos - 1 + liste.length) % liste.length], nachher = liste[(pos + 1) % liste.length];
      dZurueck.hidden = dVor.hidden = liste.length < 2;
      dZurueck.setAttribute('aria-label', 'Vorheriges Projekt: ' + vorher.querySelector('.kachel-link').textContent);
      dVor.setAttribute('aria-label', 'Nächstes Projekt: ' + nachher.querySelector('.kachel-link').textContent);
      if (location.hash !== '#' + k.id) history.replaceState(null, '', '#' + k.id);
    };
    var oeffne = function (k, quelle) {
      if (!k) return;
      if (k.hidden) {
        var alleKnopf = document.querySelector('.filter button[data-filter="alle"]');
        if (alleKnopf) alleKnopf.click();
      }
      ausloeser = quelle || k.querySelector('.kachel-link');
      zeigeProjekt(k);
      if (!dialog.open) { dialog.showModal(); doc.classList.add('dialog-offen'); }
      dialog.querySelector('.dialog-zu').focus();
    };
    /* Aufräumen direkt beim Schließen (nicht nur über das close-Ereignis, das manche Ansichten verzögern) */
    var aufraeumen = function () {
      if (offenIdx < 0) return;
      doc.classList.remove('dialog-offen');
      if (/^#projekt-\d+$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#ki-projekte');
      var k = kacheln[offenIdx];
      offenIdx = -1;
      var ziel = (k && k.querySelector('.kachel-link')) || ausloeser;
      if (ziel) ziel.focus();
    };
    var schliesse = function () { if (dialog.open) dialog.close(); aufraeumen(); };
    dialogZu = schliesse;
    dialog.addEventListener('close', aufraeumen);
    dialog.addEventListener('cancel', function (e) { e.preventDefault(); schliesse(); });
    dialog.querySelector('.dialog-zu').addEventListener('click', schliesse);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) schliesse(); });
    [dZurueck, dVor].forEach(function (b) {
      b.addEventListener('click', function () {
        var liste = sichtbareKacheln(), pos = liste.indexOf(kacheln[offenIdx]);
        var schritt = parseInt(b.getAttribute('data-blaettern'), 10);
        zeigeProjekt(liste[(pos + schritt + liste.length) % liste.length]);
      });
    });
    kacheln.forEach(function (k) {
      k.querySelector('.kachel-link').addEventListener('click', function (e) { e.preventDefault(); oeffne(k, e.currentTarget); });
    });
    var ausAdresse = function () {
      var m = /^#(projekt-\d+)$/.exec(location.hash);
      if (!m) return;
      var k = document.getElementById(m[1]);
      if (k && kacheln.indexOf(k) >= 0 && kacheln.indexOf(k) !== offenIdx) {
        k.scrollIntoView({ block: 'center' });
        oeffne(k);
      }
    };
    window.addEventListener('hashchange', ausAdresse);
    ausAdresse();
  }

  /* ---------- Als PDF drucken ---------- */
  /* In einem Rahmen (eingebettete Seite) kann window.print scheitern: Knopf dann ausgeblendet lassen */
  var imRahmen = false;
  try { imRahmen = window.self !== window.top; } catch (e) { imRahmen = true; }
  alle('[data-drucken]').forEach(function (b) {
    if (imRahmen || typeof window.print !== 'function') { b.hidden = true; return; }
    b.hidden = false;
    b.addEventListener('click', function () {
      dialogZu();
      try { window.print(); } catch (e) { /* Drucken nicht möglich */ }
    });
  });
})();
