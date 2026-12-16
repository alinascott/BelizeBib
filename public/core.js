/* Belizean Authors Bibliography — shared engine for the prototypes.
   Search + filters + list + timeline + map. No dependencies except Leaflet (map only). */
(function () {
  'use strict';
  var D = window.BIB_DATA;
  var E = D.entries;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- prepare ---------- */
  var years = E.map(function (e) { return e.year; }).filter(Boolean);
  var MIN = Math.floor(Math.min.apply(null, years) / 10) * 10;
  var MAX = Math.ceil((Math.max.apply(null, years) + 1) / 10) * 10;
  E.forEach(function (e) {
    e.hay = norm([e.title, e.subtitle, e.authors, e.publisher, e.place, e.genre, e.journal,
      (e.kw || []).join(' '), e.notes, e.year_display, (e.langs || []).join(' ')].join(' | '));
    e.titleN = norm(e.title);
    /* library sort key: drop leading punctuation/brackets and a leading article. Numerals ("@40") file
       under the digit, before "A" (same rule as sortTitle in src/lib/data.ts). */
    e.sortT = e.titleN.replace(/^[^a-z0-9]+/, '').replace(/^(a|an|the|el|la|los|las)\s+/, '');
  });
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };
  var N_BOOKS = E.filter(function (e) { return e.genre !== 'Journal article'; }).length;
  var N_ARCH = E.length - N_BOOKS;

  var COLORS = ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#7a5195', '#8c564b', '#4d4d4d'];
  var DARKTEXT = { '#E69F00': 1, '#56B4E9': 1 };

  var S = {
    q: '', genre: '', lang: '', from: null, to: null, articles: false, sort: 'rel',
    group: 'publisher', mode: 'published', mapSel: null, mapGroup: '', shown: 40
  };
  var PAGE = 40;

  /* ---------- filtering ---------- */
  function matches(e, ignoreYear, ignoreMap) {
    if (!S.articles && e.genre === 'Journal article') return false;
    if (S.genre && e.genre !== S.genre) return false;
    if (S.lang && (e.langs || []).indexOf(S.lang) < 0) return false;
    if (!ignoreYear && (S.from != null || S.to != null)) {
      if (!e.year) return false;
      if (S.from != null && e.year < S.from) return false;
      if (S.to != null && e.year > S.to) return false;
    }
    if (S.q) {
      var toks = norm(S.q).split(/\s+/).filter(Boolean);
      for (var i = 0; i < toks.length; i++) if (e.hay.indexOf(toks[i]) < 0) return false;
    }
    if (!ignoreMap && S.mapSel) {
      var pts = pointsFor(e);
      if (!pts.some(function (p) { return p.key === S.mapSel.key; })) return false;
    }
    return true;
  }
  function filtered(ignoreYear, ignoreMap) { return E.filter(function (e) { return matches(e, ignoreYear, ignoreMap); }); }

  function score(e) {
    if (!S.q) return 0;
    var toks = norm(S.q).split(/\s+/).filter(Boolean), s = 0;
    toks.forEach(function (t) { if (e.titleN.indexOf(t) >= 0) s += 3; if (norm(e.authors).indexOf(t) >= 0) s += 2; });
    return s;
  }
  function sorted(list) {
    var l = list.slice();
    var yr = function (e, fallback) { return e.year == null ? fallback : e.year; };
    var cmpT = function (a, b) { return a.sortT.localeCompare(b.sortT); };
    var by = effSort();
    if (by === 'rel') l.sort(function (a, b) { return (score(b) - score(a)) || cmpT(a, b); });
    if (by === 'new') l.sort(function (a, b) { return (yr(b, -1) - yr(a, -1)) || cmpT(a, b); });
    if (by === 'old') l.sort(function (a, b) { return (yr(a, 9999) - yr(b, 9999)) || cmpT(a, b); });
    if (by === 'title') l.sort(cmpT);
    if (by === 'author') l.sort(function (a, b) { return (a.authors ? 0 : 1) - (b.authors ? 0 : 1) || norm(a.authors).localeCompare(norm(b.authors)) || cmpT(a, b); });
    return l;
  }

  /* "Best match" only means something when there is a search; otherwise the list is in title order. */
  function effSort() { return S.sort === 'rel' && !S.q ? 'title' : S.sort; }

  /* ---------- list ---------- */
  function entryHTML(e) {
    var meta = [];
    meta.push(e.year_display ? (e.year_certainty === 'circa' ? 'c. ' : '') + esc(e.year_display) : 'Date not recorded');
    if (e.journal) meta.push('<i>' + esc(e.journal) + '</i>' + (e.issue ? ', no. ' + esc(e.issue) : '') + (e.month ? ' (' + esc(e.month) + ')' : ''));
    else if (e.publisher || e.place) meta.push(esc([e.publisher, e.place].filter(Boolean).join(', ')));
    if (e.genre) meta.push(esc(e.genre));
    var dl = [];
    var row = function (k, v) { if (v) dl.push('<dt>' + k + '</dt><dd>' + v + '</dd>'); };
    row('Edition', esc(e.edition));
    row('Languages', esc((e.langs || []).join(', ')));
    row('Pages', e.pages ? esc(e.pages) : '');
    row('ISBN', esc(e.isbn));
    row('Held at', esc(e.held_at));
    row('Keywords', esc((e.kw || []).filter(function (k) { return k !== 'Belizean Studies' && k !== 'Belize Archives and Records Service'; }).join(', ')));
    row('Places discussed', esc((e.about || []).map(function (p) { return p.name; }).join(', ')));
    row('Notes', esc(e.notes));
    if (e.links && e.links.length) row('Links', e.links.map(function (l) {
      return '<a href="' + esc(l.url) + '" rel="noopener">' + esc(l.label && l.label !== 'Link' ? l.label : l.type || 'Link') + (l.type && l.label && l.label !== 'Link' ? ' (' + esc(l.type) + ')' : '') + '<span class="vh"> (opens external site)</span></a>';
    }).join('; '));
    var badge = e.genre === 'Journal article' ? '<p class="badge">Archival Record via BARS</p>' : '';
    var href = (window.BIB_BASE || '/') + 'works/' + esc(e.id) + '/';
    return '<li class="entry" id="w-' + esc(e.id) + '">' + badge + '<h3 class="entry-title"><a href="' + href + '">' + esc(e.title) + '</a>' +
      (e.subtitle ? '<span class="entry-sub">: ' + esc(e.subtitle) + '</span>' : '') + '</h3>' +
      '<p class="byline">' + (e.authors ? esc(e.authors) : '<span class="muted">Author not recorded</span>') + '</p>' +
      '<p class="meta">' + meta.join('<span aria-hidden="true"> · </span><span class="vh">, </span>') + '</p>' +
      (dl.length ? '<details><summary>More details<span class="vh"> about ' + esc(e.title) + '</span></summary><dl>' + dl.join('') + '</dl></details>' : '') + '</li>';
  }

  var lastList = [];
  function renderList(focusNew) {
    var box = $('#results'); if (!box) return;
    lastList = sorted(filtered());
    var n = Math.min(S.shown, lastList.length);
    var prev = box.children.length;
    box.innerHTML = lastList.slice(0, n).map(entryHTML).join('');
    var more = $('#more');
    if (more) {
      more.hidden = n >= lastList.length;
      more.textContent = 'Show ' + Math.min(PAGE, lastList.length - n) + ' more (' + n + ' of ' + lastList.length + ' shown)';
    }
    var empty = $('#empty'); if (empty) empty.hidden = lastList.length > 0;
    if (focusNew && box.children[prev]) {
      var h = box.children[prev].querySelector('h3'); h.tabIndex = -1; h.focus();
    }
    var total = filtered(false, true).length;
    var st = $('#status');
    if (st) {
      var all = S.articles ? E.length : N_BOOKS, txt;
      if (lastList.length !== all || S.q) txt = lastList.length + ' of ' + (S.articles ? E.length + ' works, including archival records' : N_BOOKS + ' books and documents') + (S.q ? ' matching “' + S.q + '”' : '');
      else if (S.articles) txt = E.length + ' works, including ' + plural(N_ARCH, 'archival record', 'archival records');
      else txt = plural(N_BOOKS, 'book or document', 'books and documents') + (N_ARCH ? ' · ' + plural(N_ARCH, 'archival record', 'archival records') + ' hidden (turn on “Include archival records” to search them)' : '');
      st.textContent = txt;
    }
  }

  /* ---------- active filter chips ---------- */
  function renderChips() {
    var c = $('#chips'); if (!c) return;
    var chips = [];
    if (S.q) chips.push(['q', 'Search: ' + S.q]);
    if (S.genre) chips.push(['genre', 'Type: ' + S.genre]);
    if (S.lang) chips.push(['lang', 'Language: ' + S.lang]);
    if (S.from != null || S.to != null) chips.push(['years', 'Years: ' + (S.from != null ? S.from : MIN) + '–' + (S.to != null ? S.to : MAX)]);
    if (S.articles) chips.push(['articles', 'Including archival records']);
    if (S.mapSel) chips.push(['map', 'Map: ' + S.mapSel.label]);
    c.innerHTML = chips.map(function (x) {
      return '<li><button type="button" class="chip" data-clear="' + x[0] + '">' + esc(x[1]) + ' <span aria-hidden="true">✕</span><span class="vh"> — remove this filter</span></button></li>';
    }).join('');
    var cl = $('#clear'); if (cl) cl.hidden = chips.length === 0;
    var fc = $('#filter-count');
    if (fc) { var n = panelFilterCount(); fc.textContent = n ? '(' + n + ' active)' : ''; }
  }
  /* filters that live inside the collapsible panel (search and map selection are outside it) */
  function panelFilterCount() {
    return (S.genre ? 1 : 0) + (S.lang ? 1 : 0) + (S.from != null || S.to != null ? 1 : 0) + (S.articles ? 1 : 0);
  }

  /* ---------- timeline ---------- */
  var MOMENTS = D.history_moments || [];
  function decadeCounts() {
    var base = filtered(true, true), out = {};
    base.forEach(function (e) { if (e.year) { var d = Math.floor(e.year / 10) * 10; out[d] = (out[d] || 0) + 1; } });
    return out;
  }
  function renderTimeline() {
    var host = $('#timeline'); if (!host) return;
    var base = filtered(true, true), byYear = {}, undated = 0, top = 1;
    base.forEach(function (e) { if (e.year) { byYear[e.year] = (byYear[e.year] || 0) + 1; top = Math.max(top, byYear[e.year]); } else undated++; });
    /* L leaves room for the count scale; R keeps the last year label inside the chart */
    var W = 1000, H = 170, L = 34, R = 24, base_y = 140, mh = 110;
    var step = [1, 2, 5, 10, 20, 50].filter(function (v) { return top / v <= 4; })[0] || 100;
    var yTop = Math.ceil(top / step) * step;
    var x = function (y) { return L + (y - MIN) / (MAX - MIN) * (W - L - R); };
    var bw = (W - L - R) / (MAX - MIN) * 0.78;
    var f = S.from != null ? S.from : MIN, t = S.to != null ? S.to : MAX;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-labelledby="tl-t tl-d" focusable="false">' +
      '<title id="tl-t">Works by year of publication</title><desc id="tl-d">Bar chart, ' + MIN + ' to ' + MAX + ', up to ' + plural(top, 'work', 'works') + ' in a single year. Use the decade buttons below the chart to filter by period.</desc>';
    for (var gv = step; gv <= yTop; gv += step) {
      var gy = base_y - gv / yTop * mh;
      s += '<line class="tl-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + gy + '" y2="' + gy + '"/><text class="tl-lab" x="' + (L - 6) + '" y="' + (gy + 4) + '" text-anchor="end">' + gv + '</text>';
    }
    s += '<text class="tl-lab" x="' + (L - 6) + '" y="' + (base_y + 4) + '" text-anchor="end">0</text>';
    if (S.from != null || S.to != null) s += '<rect class="tl-sel" x="' + x(f) + '" y="4" width="' + Math.max(2, x(t + 1) - x(f)) + '" height="' + (base_y - 4) + '"/>';
    for (var y = MIN; y < MAX; y++) {
      var n = byYear[y]; if (!n) continue;
      var h = Math.max(3, n / yTop * mh), inR = y >= f && y <= t;
      s += '<rect class="tl-bar' + (inR ? '' : ' off') + '" x="' + (x(y) + 0.5) + '" y="' + (base_y - h) + '" width="' + bw + '" height="' + h + '"><title>' + y + ': ' + n + (n === 1 ? ' work' : ' works') + '</title></rect>';
    }
    s += '<line class="tl-axis" x1="' + L + '" x2="' + (W - R) + '" y1="' + base_y + '" y2="' + base_y + '"/>';
    for (var d = MIN; d <= MAX; d += 10) s += '<line class="tl-tick" x1="' + x(d) + '" x2="' + x(d) + '" y1="' + base_y + '" y2="' + (base_y + 6) + '"/><text class="tl-lab" x="' + x(d) + '" y="' + (base_y + 22) + '" text-anchor="middle">' + d + '</text>';
    var onChart = MOMENTS.filter(function (m) { return m.year >= MIN && m.year <= MAX; });
    var early = MOMENTS.filter(function (m) { return m.year < MIN; });
    onChart.forEach(function (m, i) {
      s += '<g class="tl-mom"><line x1="' + x(m.year) + '" x2="' + x(m.year) + '" y1="22" y2="' + base_y + '"/><circle cx="' + x(m.year) + '" cy="14" r="9"/><text x="' + x(m.year) + '" y="18" text-anchor="middle">' + (i + 1) + '</text><title>' + m.year + ': ' + esc(m.label) + '</title></g>';
    });
    s += '</svg>';
    host.innerHTML = '<div class="tl-scroll" tabindex="0" role="group" aria-label="Timeline chart (scrolls sideways on small screens)">' + s + '</div>';

    var dec = $('#decades');
    if (dec) {
      var dc = decadeCounts(), btns = [];
      btns.push('<li><button type="button" class="dec" data-dec="all" aria-pressed="' + (S.from == null && S.to == null) + '">All years</button></li>');
      for (var k = MIN; k < MAX; k += 10) {
        if (!dc[k]) continue;
        var pressed = S.from === k && S.to === k + 9;
        btns.push('<li><button type="button" class="dec" data-dec="' + k + '" aria-pressed="' + pressed + '">' + k + 's <span class="count">' + dc[k] + '</span><span class="vh">' + (dc[k] === 1 ? ' work' : ' works') + '</span></button></li>');
      }
      dec.innerHTML = btns.join('');
    }
    var mo = $('#moments');
    if (mo) mo.innerHTML = onChart.map(function (m, i) {
      return '<li><span class="mn" aria-hidden="true">' + (i + 1) + '</span> <strong>' + m.year + '</strong> — ' + esc(m.label) +
        ' <button type="button" class="linkish" data-moment="' + m.year + '">Works within 5 years<span class="vh"> of ' + esc(m.label) + '</span></button></li>';
    }).join('');
    var me = $('#moments-early'), meh = $('#moments-early-h');
    if (me) {
      me.innerHTML = early.map(function (m) { return '<li><strong>' + m.year + '</strong> — ' + esc(m.label) + '</li>'; }).join('');
      me.hidden = !early.length; if (meh) meh.hidden = !early.length;
    }
    var nt = $('#tl-note'); if (nt) nt.textContent = !undated ? '' : undated === 1 ? '1 work has no recorded date and is not shown on the timeline.' : undated + ' works have no recorded date and are not shown on the timeline.';
  }

  /* ---------- map ---------- */
  var FALLBACK = {
    'belize city': [17.4995, -88.1976], 'belmopan': [17.2510, -88.7590], 'punta gorda': [16.1000, -88.8083],
    'caye caulker': [17.7427, -88.0245], 'benque viejo del carmen': [17.0753, -89.1386]
  };
  function canon(pub, genreOf) {
    if (!pub) return genreOf === 'Journal article' ? 'Archival Record via BARS' : 'Publisher not recorded';
    if (/cubola/i.test(pub)) return 'Cubola Productions / Books';
    if (/image factory|imagination factri|factory books/i.test(pub)) return 'Image Factory Art Foundation';
    if (/self-published|independently published|bookbaby|lulu|xlibris|smashwords/i.test(pub)) return 'Self-published';
    if (/national institute of culture|\bNICH\b/.test(pub)) return 'National Institute of Culture and History (NICH)';
    if (/spear/i.test(pub)) return 'SPEAR';
    if (/ministry of education/i.test(pub)) return 'Ministry of Education';
    return pub.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  }
  var pubLoc = null;
  function pubLocation(e) {
    if (!pubLoc) {
      var tally = {};
      E.forEach(function (x) {
        if (x.pc && x.pc.name && (x.publisher || x.genre === 'Journal article')) {
          var ll = x.pc.lat != null ? [x.pc.lat, x.pc.lng] : FALLBACK[norm(x.pc.name)];
          if (!ll) return;
          var k = canon(x.publisher, x.genre); (tally[k] = tally[k] || {}); var nm = x.pc.name; (tally[k][nm] = tally[k][nm] || { n: 0, ll: ll }).n++;
        }
      });
      pubLoc = {};
      Object.keys(tally).forEach(function (k) { var best = null; Object.keys(tally[k]).forEach(function (nm) { if (!best || tally[k][nm].n > best.n) best = { name: nm, n: tally[k][nm].n, ll: tally[k][nm].ll }; }); pubLoc[k] = best; });
      /* assumptions: the Belize Archives (BARS) are in Belmopan; government bodies are based in Belmopan */
      ['Archival Record via BARS', 'Ministry of Education'].forEach(function (k) { if (!pubLoc[k]) pubLoc[k] = { name: 'Belmopan', ll: FALLBACK['belmopan'] }; });
      if (!pubLoc['Government of Belize']) pubLoc['Government of Belize'] = { name: 'Belmopan', ll: FALLBACK['belmopan'] };
    }
    return pubLoc[canon(e.publisher, e.genre)] || null;
  }
  var ptCache = {};
  function pointsFor(e) {
    var k = e.id + '|' + S.mode + '|' + S.group;
    if (ptCache[k]) return ptCache[k];
    var pts = [];
    var grp = S.group === 'publisher' ? canon(e.publisher, e.genre) : (e.genre || 'Type not recorded');
    if (S.mode === 'published') {
      var pc = e.pc;
      if (pc && pc.name) {
        var ll = pc.lat != null ? [pc.lat, pc.lng] : FALLBACK[norm(pc.name)];
        pts.push({ name: pc.name, ll: ll || null, group: grp, key: pc.name + '||' + grp });
      } else { var pl = pubLocation(e); if (pl) pts.push({ name: pl.name, ll: pl.ll, group: grp, key: pl.name + '||' + grp, inferred: true }); }
    } else {
      (e.about || []).forEach(function (p) {
        var ll = p.lat != null ? [p.lat, p.lng] : FALLBACK[norm(p.name)];
        pts.push({ name: p.name, ll: ll || null, group: grp, key: p.name + '||' + grp });
      });
      if (!pts.length) { var pl2 = pubLocation(e); if (pl2) pts.push({ name: pl2.name, ll: pl2.ll, group: grp, key: pl2.name + '||' + grp, inferred: true }); }
    }
    return (ptCache[k] = pts);
  }

  var map, layer, mapReady = false;
  function groupsFor(list) {
    var counts = {};
    list.forEach(function (e) { pointsFor(e).forEach(function (p) { if (p.ll) counts[p.group] = (counts[p.group] || 0) + 1; }); });
    var names = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); });
    var colorOf = {}, top = names.slice(0, COLORS.length - 1);
    names.forEach(function (n) { colorOf[n] = top.indexOf(n) >= 0 ? COLORS[top.indexOf(n)] : COLORS[COLORS.length - 1]; });
    return { names: names, counts: counts, colorOf: colorOf };
  }
  function renderMap() {
    var legend = $('#map-legend'), table = $('#map-table'), note = $('#map-note');
    if (!legend && !table && !$('#map')) return;
    var list = filtered(false, true);
    var g = groupsFor(list);
    /* clusters */
    var clusters = {};
    var unmapped = 0, anyPt = 0;
    list.forEach(function (e) {
      var pts = pointsFor(e);
      if (!pts.length) return;
      var drawn = false;
      pts.forEach(function (p) {
        if (!p.ll) return; drawn = true;
        if (S.mapGroup && p.group !== S.mapGroup) return;
        var c = clusters[p.key] || (clusters[p.key] = { name: p.name, group: p.group, ll: p.ll, items: [], key: p.key });
        c.items.push(e);
      });
      if (!drawn) unmapped++; else anyPt++;
    });
    var arr = Object.keys(clusters).map(function (k) { return clusters[k]; });
    arr.sort(function (a, b) { return b.items.length - a.items.length; });

    /* legend (also a filter) */
    if (legend) {
      var lab = S.group === 'publisher' ? 'publisher' : 'type';
      legend.innerHTML = '<li><button type="button" class="lg' + (S.mapGroup ? '' : ' on') + '" data-lg="" aria-pressed="' + !S.mapGroup + '">All ' + lab + 's</button></li>' +
        g.names.map(function (n) {
          return '<li><button type="button" class="lg' + (S.mapGroup === n ? ' on' : '') + '" data-lg="' + esc(n) + '" aria-pressed="' + (S.mapGroup === n) + '"><span class="sw" style="background:' + g.colorOf[n] + '" aria-hidden="true"></span>' + esc(n) + ' <span class="count">' + g.counts[n] + '</span></button></li>';
        }).join('');
    }
    /* accessible table */
    if (table) {
      var places = {};
      arr.forEach(function (c) { (places[c.name] = places[c.name] || []).push(c); });
      var rows = Object.keys(places).sort().map(function (pl) {
        return places[pl].map(function (c, i) {
          return '<tr>' + (i === 0 ? '<th scope="row" rowspan="' + places[pl].length + '">' + esc(pl) + '</th>' : '') +
            '<td><span class="sw" style="background:' + g.colorOf[c.group] + '" aria-hidden="true"></span>' + esc(c.group) + '</td><td>' + c.items.length + '</td>' +
            '<td><button type="button" class="linkish" data-place="' + esc(c.key) + '" data-label="' + esc(c.group + ' · ' + c.name) + '">Show in list<span class="vh">: ' + plural(c.items.length, 'work', 'works') + ', ' + esc(c.group) + ', ' + esc(c.name) + '</span></button></td></tr>';
        }).join('');
      }).join('');
      table.innerHTML = arr.length ? '<thead><tr><th scope="col">Place</th><th scope="col">' + (S.group === 'publisher' ? 'Publisher' : 'Type') + '</th><th scope="col">Works</th><th scope="col"><span class="vh">Action</span></th></tr></thead><tbody>' + rows + '</tbody>' : '';
    }
    if (note) {
      var bits = [];
      var withPlace = list.filter(function (e) { return pointsFor(e).length; }).length;
      bits.push(arr.reduce(function (a, c) { return a + c.items.length; }, 0) + ' placements on the map from ' + plural(list.length, 'work', 'works') + ' in the current results.');
      if (S.mode === 'published') bits.push('Works are placed at their place of publication, or at the publisher’s base when only the publisher is known. Self-published and undated entries with no place on record cannot be mapped.');
      else bits.push('Works are placed at the places they discuss. Where none is recorded, they are placed at the publisher’s base.');
      if (unmapped) bits.push(unmapped + (unmapped === 1 ? ' work has a place but no coordinates' : ' works have a place but no coordinates') + ' yet (e.g. outside Belize).');
      note.textContent = bits.join(' ');
    }
    /* leaflet */
    if (!window.L || !$('#map')) { var m = $('#map'); if (m && !window.L && !m.dataset.warned) { m.dataset.warned = 1; m.innerHTML = '<p class="map-fallback">The interactive map could not load (it needs an internet connection). The table below lists the same information.</p>'; } return; }
    if (!mapReady) {
      map = L.map('map', { scrollWheelZoom: false, keyboard: true }).setView([17.15, -88.65], 8);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 14, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
      layer = (L.markerClusterGroup ? L.markerClusterGroup({
        maxClusterRadius: 30, showCoverageOnHover: false, spiderfyOnMaxZoom: true,
        animate: !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches),
        iconCreateFunction: clusterIcon
      }) : L.layerGroup()).addTo(map);
      mapReady = true;
    }
    layer.clearLayers();
    /* spread clusters sharing one place around it */
    var atPlace = {};
    arr.forEach(function (c) { (atPlace[c.name] = atPlace[c.name] || []).push(c); });
    Object.keys(atPlace).forEach(function (pl) {
      var cs = atPlace[pl];
      cs.forEach(function (c, i) {
        var ll = c.ll;
        if (cs.length > 1) { var a = i / cs.length * Math.PI * 2, r = 0.07 + 0.01 * cs.length; ll = [ll[0] + Math.sin(a) * r, ll[1] + Math.cos(a) * r * 1.1]; }
        var col = g.colorOf[c.group], size = Math.min(44, 24 + Math.sqrt(c.items.length) * 3);
        var label = plural(c.items.length, 'work', 'works') + ', ' + c.group + ', ' + c.name;
        var icon = new LabelIcon({ className: 'pin-wrap', iconSize: [size, size], iconAnchor: [size / 2, size / 2], label: label,
          html: '<span class="pin" aria-hidden="true" style="width:' + size + 'px;height:' + size + 'px;background:' + col + ';color:' + (DARKTEXT[col] ? '#111' : '#fff') + '">' + c.items.length + '</span>' });
        var mk = L.marker(ll, { icon: icon, keyboard: true, title: label, bibN: c.items.length, bibPlace: c.name, bibGroup: c.group });
        var pop = document.createElement('div');
        pop.innerHTML = '<strong>' + esc(c.name) + '</strong><br>' + esc(c.group) + ' — ' + c.items.length + (c.items.length === 1 ? ' work' : ' works') +
          '<ul class="pop-list">' + c.items.slice(0, 8).map(function (e) { return '<li>' + esc(e.title) + (e.year ? ' (' + e.year + ')' : '') + '</li>'; }).join('') + (c.items.length > 8 ? '<li>…and ' + (c.items.length - 8) + ' more</li>' : '') + '</ul>';
        var b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.textContent = 'Show these in the list';
        b.onclick = function () { setMapSel(c.key, c.group + ' · ' + c.name); map.closePopup(); };
        pop.appendChild(b);
        mk.bindPopup(pop); mk.addTo(layer);
      });
    });
  }
  /* a divIcon whose element carries an accessible name (Leaflet only sets alt on image icons) */
  var LabelIcon = window.L ? L.DivIcon.extend({
    createIcon: function (old) { var el = L.DivIcon.prototype.createIcon.call(this, old); if (this.options.label) el.setAttribute('aria-label', this.options.label); return el; }
  }) : null;
  /* merged pin: neutral colour, total count, and a name like "28 works near Belize City, 6 publishers" */
  function clusterIcon(cluster) {
    var kids = cluster.getAllChildMarkers(), n = 0, groups = {}, places = {};
    kids.forEach(function (k) { n += k.options.bibN; groups[k.options.bibGroup] = 1; places[k.options.bibPlace] = (places[k.options.bibPlace] || 0) + k.options.bibN; });
    var place = Object.keys(places).sort(function (a, b) { return places[b] - places[a]; })[0];
    var ng = Object.keys(groups).length;
    var label = plural(n, 'work', 'works') + ' near ' + place + ', ' + plural(ng, S.group === 'publisher' ? 'publisher' : 'type', S.group === 'publisher' ? 'publishers' : 'types') + '. Select to zoom in.';
    var size = Math.min(52, 30 + Math.sqrt(n) * 2.5);
    cluster.options.title = label;
    return new LabelIcon({ className: 'pin-wrap', iconSize: [size, size], iconAnchor: [size / 2, size / 2], label: label,
      html: '<span class="pin pin-cluster" aria-hidden="true" style="width:' + size + 'px;height:' + size + 'px">' + n + '</span>' });
  }
  function setMapSel(key, label) {
    S.mapSel = { key: key, label: label }; S.shown = PAGE; updateAll(['list', 'chips', 'timeline']);
    if (window.Bib && Bib.onMapSelect) Bib.onMapSelect();
    var r = $('#results'); if (r) { var h = $('#results-heading') || r; h.tabIndex = -1; h.focus(); h.scrollIntoView({ block: 'start' }); }
  }

  /* ---------- update + wiring ---------- */
  function updateAll(parts) {
    parts = parts || ['list', 'chips', 'timeline', 'map'];
    var has = function (p) { return parts.indexOf(p) >= 0; };
    if (has('list')) renderList();
    if (has('chips')) renderChips();
    if (has('timeline')) renderTimeline();
    if (has('map')) renderMap();
    syncInputs(); persist();
  }
  function syncInputs() {
    var set = function (id, v) { var el = $('#' + id); if (el && el.value !== String(v)) el.value = v; };
    set('q', S.q); set('genre', S.genre); set('lang', S.lang); set('sort', effSort());
    var rel = $('#sort option[value="rel"]'); if (rel) { rel.disabled = !S.q; rel.hidden = !S.q; }
    set('from', S.from == null ? '' : S.from); set('to', S.to == null ? '' : S.to);
    var a = $('#articles'); if (a) a.checked = S.articles;
    $$('input[name="mapmode"]').forEach(function (r) { r.checked = r.value === S.mode; });
    $$('input[name="mapgroup"]').forEach(function (r) { r.checked = r.value === S.group; });
  }
  function resetShown() { S.shown = PAGE; }

  /* ---- carry search settings across pages: URL query + sessionStorage ---- */
  function toQS() {
    var p = new URLSearchParams();
    if (S.q) p.set('q', S.q); if (S.genre) p.set('type', S.genre); if (S.lang) p.set('lang', S.lang);
    if (S.from != null) p.set('from', S.from); if (S.to != null) p.set('to', S.to);
    if (S.articles) p.set('archival', '1'); if (S.sort !== 'rel') p.set('sort', S.sort);
    return p.toString();
  }
  function fromQS(qs) {
    var p = new URLSearchParams(qs);
    if (!Array.from(p.keys()).length) return false;
    S.q = p.get('q') || ''; S.genre = p.get('type') || ''; S.lang = p.get('lang') || '';
    var n = function (k) { var v = parseInt(p.get(k), 10); return isNaN(v) ? null : v; };
    S.from = n('from'); S.to = n('to'); S.articles = p.get('archival') === '1'; S.sort = p.get('sort') || 'rel';
    return true;
  }
  function persist() {
    var qs = toQS();
    try { sessionStorage.setItem('bib-qs', qs); } catch (e) {}
    if (history.replaceState) history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    if (window.bibCarry) window.bibCarry(qs);
  }

  function init() {
    /* option lists */
    var g = $('#genre');
    if (g) {
      var counts = {}; E.forEach(function (e) { if (e.genre) counts[e.genre] = (counts[e.genre] || 0) + 1; });
      g.innerHTML = '<option value="">All types</option>' + D.genres.filter(function (x) { return counts[x]; }).map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + ' (' + counts[x] + ')</option>'; }).join('');
    }
    var l = $('#lang');
    if (l) {
      var lc = {}; E.forEach(function (e) { (e.langs || []).forEach(function (x) { lc[x] = (lc[x] || 0) + 1; }); });
      l.innerHTML = '<option value="">All languages</option>' + D.languages.filter(function (x) { return lc[x]; }).map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + ' (' + lc[x] + ')</option>'; }).join('');
    }
    var restored = fromQS(location.search); if (!restored) { try { fromQS(sessionStorage.getItem('bib-qs') || ''); } catch (e) {} }
    var f = $('#from'), t = $('#to'); if (f) { f.min = MIN; f.max = MAX; } if (t) { t.min = MIN; t.max = MAX; }
    var fp = $('#filter-panel');
    if (fp) {
      if (panelFilterCount() || S.sort !== 'rel') fp.open = true;
      fp.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && fp.open) { fp.open = false; fp.querySelector('summary').focus(); } });
    }

    var q = $('#q'), tm;
    if (q) q.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { S.q = q.value.trim(); resetShown(); updateAll(); }, 160); });
    var form = $('#search-form'); if (form) form.addEventListener('submit', function (ev) { ev.preventDefault(); S.q = q.value.trim(); resetShown(); updateAll(); var r = $('#results-heading'); if (r) { r.tabIndex = -1; r.focus(); } });
    var bind = function (id, key, conv) { var el = $('#' + id); if (el) el.addEventListener('change', function () { S[key] = conv ? conv(el) : el.value; resetShown(); updateAll(); }); };
    bind('genre', 'genre'); bind('lang', 'lang');
    /* with no search, Title A–Z is the default, stored as 'rel' so it isn't written to the URL */
    bind('sort', 'sort', function (el) { return el.value === 'title' && !S.q ? 'rel' : el.value; });
    bind('articles', 'articles', function (el) { return el.checked; });
    var yr = function (el) { var v = parseInt(el.value, 10); return isNaN(v) ? null : v; };
    bind('from', 'from', yr); bind('to', 'to', yr);
    $$('input[name="mapmode"]').forEach(function (r) { r.addEventListener('change', function () { S.mode = r.value; S.mapSel = null; S.mapGroup = ''; updateAll(['list', 'chips', 'map']); }); });
    $$('input[name="mapgroup"]').forEach(function (r) { r.addEventListener('change', function () { S.group = r.value; S.mapSel = null; S.mapGroup = ''; updateAll(['list', 'chips', 'map']); }); });

    document.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (b.id === 'more') { S.shown += PAGE; var before = $('#results').children.length; renderList(true); return; }
      if (b.id === 'clear') { S.q = ''; S.genre = ''; S.lang = ''; S.from = S.to = null; S.articles = false; S.mapSel = null; resetShown(); updateAll(); return; }
      if (b.dataset.clear) {
        var k = b.dataset.clear;
        if (k === 'q') S.q = ''; if (k === 'genre') S.genre = ''; if (k === 'lang') S.lang = ''; if (k === 'years') S.from = S.to = null;
        if (k === 'articles') S.articles = false; if (k === 'map') S.mapSel = null;
        resetShown(); updateAll(); var qq = $('#q'); if (qq) qq.focus(); return;
      }
      if (b.dataset.dec) {
        if (b.dataset.dec === 'all') { S.from = S.to = null; }
        else { var d = parseInt(b.dataset.dec, 10); if (S.from === d && S.to === d + 9) { S.from = S.to = null; } else { S.from = d; S.to = d + 9; } }
        resetShown(); updateAll(['list', 'chips', 'timeline']); return;
      }
      if (b.dataset.moment) { var y = parseInt(b.dataset.moment, 10); S.from = y - 5; S.to = y + 5; resetShown(); updateAll(['list', 'chips', 'timeline']); var h = $('#results-heading'); if (h) { h.tabIndex = -1; h.focus(); h.scrollIntoView(); } return; }
      if (b.dataset.lg !== undefined && b.classList.contains('lg')) { S.mapGroup = b.dataset.lg; S.mapSel = null; updateAll(['list', 'chips', 'map']); return; }
      if (b.dataset.place) { setMapSel(b.dataset.place, b.dataset.label); return; }
    });

    /* tabs (shells that use them) */
    var tabs = $$('[role="tab"]');
    if (tabs.length) {
      var show = function (tab, focus) {
        tabs.forEach(function (t) { var on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; var p = $('#' + t.getAttribute('aria-controls')); if (p) p.hidden = !on; });
        if (focus) tab.focus();
        if (tab.getAttribute('aria-controls') === 'panel-map') { renderMap(); setTimeout(function () { if (map) map.invalidateSize(); }, 60); }
      };
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { show(t); });
        t.addEventListener('keydown', function (ev) {
          var j = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? tabs.length - 1 : null;
          if (j == null) return; ev.preventDefault(); show(tabs[(j + tabs.length) % tabs.length], true);
        });
      });
      window.Bib = window.Bib || {}; Bib.showTab = function (id) { var t = tabs.filter(function (x) { return x.getAttribute('aria-controls') === id; })[0]; if (t) show(t); };
      Bib.onMapSelect = function () { Bib.showTab('panel-list'); };
    }
    window.Bib = window.Bib || {};
    updateAll(); S.shown = PAGE;
    var mapPanel = $('#panel-map');
    if (mapPanel && mapPanel.hidden) { /* map renders when its tab is opened */ }
  }
  window.Bib = window.Bib || {};
  Bib.init = init; Bib.state = S; Bib.range = [MIN, MAX];
  Bib.renderMap = renderMap;
})();
