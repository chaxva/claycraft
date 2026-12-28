/* Sashiko pattern maker: page controls. Geometry lives in sashiko-core.js. */
(function () {
  'use strict';
  var C = window.SashikoCore, $ = function (id) { return document.getElementById(id); };
  var all = function (q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); };
  var root = $('maker'), NAME = root.dataset.name, KEY = 'hm-sashiko-designs';
  var CLOTH = [['Indigo', '#34507a'], ['Navy', '#1f2c44'], ['Natural', '#efe6d5'], ['White', '#fbfaf6'], ['Sage', '#8fa58a'], ['Rust', '#a9523a'], ['Charcoal', '#3d3b3c']];
  var THREAD = [['White', '#ffffff'], ['Cream', '#f3e6c8'], ['Indigo', '#2b4570'], ['Red', '#b8423a'], ['Mustard', '#d9a441'], ['Sage', '#6f8a69'], ['Pink', '#e2a6a1']];
  var SIZES = [['Coaster', [4, 4], [10, 10]], ['Patch', [5, 5], [13, 13]], ['Mug rug', [10, 5], [25, 13]], ['Kitchen cloth', [13, 13], [33, 33]], ['Cushion', [16, 16], [40, 40]], ['Table runner', [36, 12], [90, 30]]];

  function starter(k) {
    if (k === 'star') return sym([[4, 0, 5, 3, 0], [5, 3, 8, 4, 0], [4, 2, 6, 4, 0]], 'four', 8);
    if (k === 'wave') return [[0, 2, 4, 2, 1], [4, 2, 8, 2, -1], [0, 4, 4, 4, 1], [4, 4, 8, 4, -1], [0, 6, 4, 6, 1], [4, 6, 8, 6, -1], [0, 0, 4, 0, 1], [4, 0, 8, 0, -1]];
    return sym([[4, 4, 4, 0, 1], [4, 4, 4, 0, -1], [2, 2, 0, 0, 0]], 'rot', 8);
  }

  var DEF = { m: 'lib', p: 'asanoha', u: 'in', w: 203.2, h: 203.2, b: 12.7, s: 12.7, r: 50.8, g: 6, st: 4.5, gp: 2.5, tk: 1, vc: '110', hc: '110', n: 8, segs: starter('flower'), off: 0, whole: 1, str: 1, sk: 20, al: 20, paper: 'letter', c: '#34507a', nt: 1, t: '#ffffff', t2: '#d9a441', t3: '#e2a6a1', ca: 'part' };
  var TK = ['t', 't2', 't3'];
  var LIM = { nt: [1, 3], w: [20, 1200], h: [20, 1200], b: [0, 300], s: [0, 100], r: [8, 160], g: [3, 15], st: [2, 10], gp: [1, 6], tk: [0.4, 2], n: [4, 12], off: [0, 1], whole: [0, 1], str: [1, 2], sk: [5, 500], al: [0, 100] };
  var usMetric = !/^en-US$|^en$/i.test(navigator.language || 'en-US');
  try { var lastUnit = localStorage.getItem('hm-sashiko-unit'); if (lastUnit) usMetric = lastUnit === 'cm'; } catch (e) { /* storage is off */ }
  if (usMetric) { DEF.u = 'cm'; DEF.paper = 'a4'; DEF.w = DEF.h = 200; DEF.b = DEF.s = 10; DEF.r = 50; }

  var S = Object.assign({}, DEF), B = null, view = 'fit', cat = 'All', sel = -1, pen = 0, undo = [], redo = [], geo = null;

  /* ---------- state <-> link ---------- */
  function clean(o) {                  // values may come from a shared link, so check every one
    var s = Object.assign({}, DEF);
    Object.keys(LIM).forEach(function (k) {
      var v = parseFloat(o[k]);
      if (isFinite(v)) s[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], v));
    });
    s.n = Math.round(s.n / 2) * 2; s.off = Math.round(s.off); s.whole = Math.round(s.whole); s.str = Math.round(s.str); s.nt = Math.round(s.nt);
    if (/^(part|row|col|diag)$/.test(o.ca)) s.ca = o.ca;
    if (/^(lib|hito|draw)$/.test(o.m)) s.m = o.m;
    if (Object.prototype.hasOwnProperty.call(C.PATTERNS, o.p)) s.p = o.p;
    if (/^(in|cm)$/.test(o.u)) s.u = o.u;
    if (/^(a4|letter)$/.test(o.paper)) s.paper = o.paper;
    ['c'].concat(TK).forEach(function (k) { if (/^#[0-9a-f]{6}$/i.test(o[k])) s[k] = o[k]; });
    ['vc', 'hc'].forEach(function (k) { if (typeof o[k] === 'string') s[k] = o[k].slice(0, 40); });
    if (typeof o.segs === 'string') {
      s.segs = o.segs.split('_').slice(0, 400).map(function (q) { return q.split('.').map(Number); }).filter(function (q) {
        return (q.length === 5 || q.length === 6) && q.every(function (v, i) { return Number.isInteger(v) && (i === 5 ? v >= 0 && v < 3 : i === 4 ? Math.abs(v - 1) <= 1 : v >= 0 && v <= s.n); }) && (q[0] !== q[2] || q[1] !== q[3]);
      }).map(function (q) { return [q[0], q[1], q[2], q[3], q[4] - 1, q[5] || 0]; });
    }
    var P = C.PATTERNS[s.p];
    if (s.m === 'lib') { if (o.r === undefined) s.r = unit(P.r, s.u); s.r = Math.max(P.min, s.r); }
    return s;
  }
  function encode() {
    var q = new URLSearchParams(), skip = { lib: ['vc', 'hc', 'g', 'n', 'segs', 'off'], hito: ['p', 'r', 'st', 'gp', 'n', 'segs', 'off', 'whole'], draw: ['p', 'vc', 'hc', 'g'] }[S.m];
    if (S.nt < 2) skip = skip.concat(['nt', 'ca', 't2', 't3']); else if (S.nt < 3) skip = skip.concat('t3');
    Object.keys(DEF).forEach(function (k) {
      if (skip.indexOf(k) > -1) return;
      var v = S[k];
      if (k === 'segs') v = v.map(function (a) { return a.slice(0, 4).concat(a[4] + 1, S.nt > 1 && a[5] ? a[5] : []).join('.'); }).join('_');
      else if (typeof v === 'number') v = +v.toFixed(2);
      q.set(k, v);
    });
    return q.toString();
  }
  function load(hash) {
    var o = {};
    new URLSearchParams(hash.replace(/^#/, '')).forEach(function (v, k) { o[k] = v; });
    if (!o.m && !o.p) return false;
    S = clean(o); undo = []; redo = []; sel = -1;
    return true;
  }

  /* ---------- units ---------- */
  function unit(mm, u) { return u === 'in' ? Math.round(mm / 3.175) * 3.175 : Math.round(mm); }
  function show(mm) { return S.u === 'in' ? +(mm / 25.4).toFixed(2) : +(mm / 10).toFixed(1); }
  function toMM(v) { return S.u === 'in' ? v * 25.4 : v * 10; }
  function dims(a, b) { return show(a) + ' × ' + show(b) + ' ' + S.u; }
  function other(a, b) { return S.u === 'in' ? (a / 10).toFixed(1) + ' × ' + (b / 10).toFixed(1) + ' cm' : (a / 25.4).toFixed(1) + ' × ' + (b / 25.4).toFixed(1) + ' in'; }

  /* ---------- drawing ---------- */
  function stitches(g, k, c) {         // c = thread index, or undefined for all
    g.beginPath();
    B.st.forEach(function (p) { if (c !== undefined && p.c !== c) return; g.moveTo(p[0] * k, p[1] * k); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i] * k, p[i + 1] * k); });
    g.stroke();
  }
  function paint(cv, cssW, cssH, dpr, mode) {
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    var g = cv.getContext('2d'), pad = mode === 'fit' ? (S.m === 'hito' ? 26 : 12) : 0;
    g.scale(dpr, dpr);
    var k = mode === 'close' ? 5 : Math.min((cssW - 2 * pad) / S.w, (cssH - 2 * pad) / S.h);
    var w = S.w * k, h = S.h * k, x = (cssW - w) / 2, y = (cssH - h) / 2;
    if (mode === 'close') { if (w > cssW) x = -B.ox * k + 14; if (h > cssH) y = -B.oy * k + 14; }
    g.save();
    if (mode === 'fit') { g.shadowColor = 'rgba(40,30,20,.28)'; g.shadowBlur = 14; g.shadowOffsetY = 4; }
    g.fillStyle = S.c; g.fillRect(x, y, w, h);
    g.restore(); g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    // faint weave
    g.globalAlpha = 0.05; g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath();
    for (var a = Math.max(0, x) % 4; a < cssW; a += 4) { g.moveTo(a, 0); g.lineTo(a, cssH); }
    g.stroke(); g.strokeStyle = '#000'; g.beginPath();
    for (a = 1; a < cssH; a += 4) { g.moveTo(0, a); g.lineTo(cssW, a); }
    g.stroke(); g.globalAlpha = 1;
    g.translate(x + B.ox * k, y + B.oy * k);
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(0.7, S.tk * k);
    if (mode !== 'fit' || k > 1.6) {
      g.save(); g.translate(0, Math.max(0.6, S.tk * k * 0.25)); g.strokeStyle = 'rgba(0,0,0,.22)'; stitches(g, k); g.restore();
    }
    for (var c = 0; c < S.nt; c++) { g.strokeStyle = S[TK[c]]; stitches(g, k, c); }
    g.restore();
    geo = { x: x + B.ox * k, y: y + B.oy * k, k: k };
    if (mode === 'fit' && S.m === 'hito' && B.step * k > 4) {
      var v = C.bits(S.vc), q = C.bits(S.hc), rad = Math.min(4.5, B.step * k * 0.36);
      var dot = function (cx, cy, on) { g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.lineWidth = 1.2; g.strokeStyle = '#34507a'; g.fillStyle = on ? '#34507a' : '#fffdf9'; g.fill(); g.stroke(); };
      for (var i = 0; i <= B.nx; i++) dot(geo.x + i * B.step * k, y - 13, v[i % v.length] === '1');
      for (i = 0; i <= B.ny; i++) dot(x - 13, geo.y + i * B.step * k, q[i % q.length] === '1');
      geo.top = y; geo.left = x;
    }
  }

  function title() {
    if (S.m === 'lib') return C.PATTERNS[S.p].name + ' (' + C.PATTERNS[S.p].en + ')';
    return S.m === 'hito' ? 'Hitomezashi ' + S.vc.toUpperCase().slice(0, 14) + ' / ' + S.hc.toUpperCase().slice(0, 14) : 'My own pattern';
  }

  var queued = false;
  function render() { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; draw(); }); } }
  function draw() {
    var cv = $('mk-canvas'), msg = '';
    B = C.build(S);
    var bad = B.dense;
    if (bad) { msg = 'That is too many tiny motifs for one piece. Make the repeat bigger or the piece smaller.'; B = { W: S.w, H: S.h, ox: 0, oy: 0, nx: 0, ny: 0, st: [], len: 0, lens: [0, 0, 0], step: null }; }
    else if (2 * S.b >= Math.min(S.w, S.h) - 5) msg = 'The plain border is wider than the piece. Make it smaller.';
    else if (S.m === 'draw' && !S.segs.length) msg = 'Your repeat is empty. Draw a line in the grid to begin.';
    else if (S.m !== 'hito' && S.whole && (B.nx !== Math.floor(B.nx) || B.ny !== Math.floor(B.ny))) msg = 'One full repeat does not fit, so the motif is cut off. Try a smaller repeat.';
    $('mk-msg').textContent = msg;
    var cssW = cv.parentNode.clientWidth, narrow = innerWidth < 900;
    var cssH = Math.round(Math.min(cssW * Math.max(0.5, Math.min(1, S.h / S.w)), narrow ? innerHeight * 0.3 : 560));
    cv.style.height = cssH + 'px';
    paint(cv, cssW, cssH, Math.min(2, devicePixelRatio || 1), view);
    cv.style.cursor = geo.top !== undefined ? 'pointer' : 'default';
    $('mk-name').textContent = title();
    cv.setAttribute('aria-label', 'Preview: ' + title() + ', ' + dims(S.w, S.h));

    var use = function (len) { return len / 1000 * S.str * (1 + S.al / 100); }, m = use(B.len), yd = m * 1.09361;
    var each = B.lens.slice(0, S.nt).map(use), skeins = function (v) { return Math.ceil(v / S.sk - 1e-9); }, n = each.reduce(function (a, v) { return a + skeins(v); }, 0);
    var num = function (v) { return v < 10 ? v.toFixed(1) : String(Math.ceil(v)); };
    $('r-thread').textContent = S.u === 'in' ? num(yd) + ' yd' : num(m) + ' m';
    $('r-skein').textContent = (S.u === 'in' ? num(m) + ' m' : num(yd) + ' yd') + ', ' + n + (n === 1 ? ' skein' : ' skeins') + ' of ' + S.sk + ' m';
    var box = $('r-threads'); box.textContent = '';
    if (S.nt > 1) each.forEach(function (v, i) {
      var row = document.createElement('div'), dot = document.createElement('i');
      dot.style.background = S[TK[i]]; row.appendChild(dot);
      row.appendChild(document.createTextNode('Thread ' + (i + 1) + ': ' + (S.u === 'in' ? num(v * 1.09361) + ' yd' : num(v) + ' m') + ', ' + skeins(v) + (skeins(v) === 1 ? ' skein' : ' skeins')));
      box.appendChild(row);
    });
    $('r-cut').textContent = dims(S.w + 2 * S.s, S.h + 2 * S.s);
    $('r-cut2').textContent = other(S.w + 2 * S.s, S.h + 2 * S.s) + ', with seams';
    $('r-area').textContent = dims(B.W, B.H);
    $('r-rep').textContent = other(B.W, B.H) + ', ' + (S.m === 'hito' ? B.nx + ' × ' + B.ny + ' squares' : +B.nx.toFixed(1) + ' × ' + +B.ny.toFixed(1) + ' repeats');
    $('r-st').textContent = B.st.length.toLocaleString('en-US');
    $('r-spi').textContent = 'about ' + ((S.u === 'in' ? 25.4 : 10) / (S.m === 'hito' ? 2 * S.g : S.st + S.gp)).toFixed(1) + (S.u === 'in' ? ' per inch' : ' per cm');
    var L = C.pages(B.W, B.H, S.paper), c = L.cols * L.rows;
    $('mk-pages').textContent = c === 1 ? 'Fits on 1 page. Print at 100%.' : c + ' pages (' + L.cols + ' across, ' + L.rows + ' down). Print at 100% and tape together.';
    ['mk-pdf', 'mk-svg', 'mk-png'].forEach(function (id) { $(id).disabled = !B.st.length; });
  }

  /* ---------- sync controls from state ---------- */
  function press(list, test) { list.forEach(function (b) { var on = test(b); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
  function sync() {
    press(all('[data-mode]'), function (b) { return b.dataset.mode === S.m; });
    press(all('[data-unit]'), function (b) { return b.dataset.unit === S.u; });
    press(all('[data-view]'), function (b) { return b.dataset.view === view; });
    all('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== S.m; });
    all('[data-not]').forEach(function (p) { p.hidden = p.dataset.not === S.m; });
    all('[data-only]').forEach(function (p) { p.hidden = p.dataset.only !== S.m; });
    all('[data-mm]').forEach(function (i) { if (document.activeElement !== i) i.value = show(S[i.dataset.mm]); i.step = S.u === 'in' ? 0.25 : 0.5; });
    var r = document.querySelector('[data-range="r"]'), min = S.m === 'lib' ? C.PATTERNS[S.p].min : 15, st = S.u === 'in' ? 3.175 : 1;
    r.step = st; r.min = Math.ceil(min / st - 1e-6) * st; r.max = S.u === 'in' ? 127 : 125;
    all('[data-u]').forEach(function (i) { i.textContent = '(' + S.u + ')'; });
    all('[data-range]').forEach(function (i) { i.value = S[i.dataset.range]; });
    $('o-r').textContent = S.u === 'in' ? show(S.r) + ' in (' + (S.r / 10).toFixed(1) + ' cm)' : (S.r / 10).toFixed(1) + ' cm (' + (S.r / 25.4).toFixed(2) + ' in)';
    ['g', 'st', 'gp', 'tk'].forEach(function (k) { $('o-' + k).textContent = +S[k].toFixed(1) + ' mm' + (S.u === 'in' && k !== 'tk' ? ' (' + (S[k] / 25.4).toFixed(2) + ' in)' : ''); });
    all('[data-sel]').forEach(function (i) { i.value = String(S[i.dataset.sel]); });
    all('[data-bool]').forEach(function (i) { i.checked = !!S[i.dataset.bool]; });
    all('[data-text]').forEach(function (i) { if (document.activeElement !== i) i.value = S[i.dataset.text]; });
    all('[data-color]').forEach(function (i) { i.value = S[i.dataset.color]; });
    $('mk-vc').textContent = C.bits(S.vc); $('mk-hc').textContent = C.bits(S.hc);
    press(all('#mk-lib button'), function (b) { return b.dataset.p === S.p; });
    press(all('#mk-cloth button'), function (b) { return b.dataset.v === S.c; });
    TK.forEach(function (k, i) { press(all('#mk-thread' + (i ? i + 1 : '') + ' button'), function (b) { return b.dataset.v === S[k]; }); });
    press(all('[data-nt]'), function (b) { return +b.dataset.nt === S.nt; });
    all('[data-thread]').forEach(function (d) { d.hidden = +d.dataset.thread > S.nt; });
    threadLayout();
    press(all('#mk-hito button'), function (b) { return b.dataset.v === S.vc && b.dataset.h === S.hc; });
    press(all('#mk-sizes button'), function (b) { var z = SIZES[b.dataset.i][S.u === 'in' ? 1 : 2]; return Math.abs(toMM(z[0]) - S.w) < 0.5 && Math.abs(toMM(z[1]) - S.h) < 0.5; });
    pad(); render();
  }
  function set(k, v) { S[k] = v; sync(); }

  function threadLayout() {
    var ways = C.layouts(S), way = ways.indexOf(S.ca) > -1 ? S.ca : ways[0], box = $('mk-ca');
    var names = { part: { lib: 'Different parts of the motif', hito: 'Vertical and horizontal lines', draw: 'Line by line, as I draw' }[S.m], row: S.m === 'hito' ? 'Every line in turn' : 'Rows', col: 'Columns', diag: 'Diagonal' };
    $('mk-layout').hidden = S.nt < 2;
    box.textContent = '';
    ways.forEach(function (w) { var o = document.createElement('option'); o.value = w; o.textContent = names[w]; box.appendChild(o); });
    if (way) box.value = way;
    pen = Math.min(pen, S.nt - 1);
    var pens = $('mk-pen'); pens.hidden = S.nt < 2 || way !== 'part'; pens.textContent = '';
    for (var i = 0; i < S.nt; i++) (function (i) {
      var on = sel > -1 ? (S.segs[sel][5] || 0) % S.nt === i : pen === i, dot = document.createElement('i');
      var b = button(' Thread ' + (i + 1), 'mk-chip' + (on ? ' on' : ''), {}, function () {
        pen = i;
        if (sel > -1) { var k = sel; edit(S.segs.map(function (s, n) { return n === k ? s.slice(0, 5).concat(i) : s; })); sel = k; }
        sync();
      });
      b.setAttribute('aria-pressed', on);
      dot.style.background = S[TK[i]]; b.insertBefore(dot, b.firstChild); pens.appendChild(b);
    })(i);
  }

  function button(text, cls, data, click) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = text;
    Object.keys(data).forEach(function (k) { b.dataset[k] = data[k]; });
    b.onclick = click; return b;
  }
  function thumb(o, size, k) {
    var cv = document.createElement('canvas'), keep = [S, B, geo], d = Math.min(2, devicePixelRatio || 1);
    S = Object.assign({}, DEF, o); B = C.build(S);
    if (B.dense) B.st = [];
    if (B.dense) { B.ox = B.oy = 0; }
    paint(cv, size, size, d, k || 'thumb');
    S = keep[0]; B = keep[1]; geo = keep[2];
    return cv;
  }

  /* ---------- drawing pad ---------- */
  function sym(list, how, n) {
    var out = list.slice();
    var lr = function (s) { return [n - s[0], s[1], n - s[2], s[3], -s[4], s[5]]; }, ud = function (s) { return [s[0], n - s[1], s[2], n - s[3], -s[4], s[5]]; };
    if (how === 'lr') out = out.concat(list.map(lr));
    if (how === 'four') { out = out.concat(list.map(lr)); out = out.concat(out.map(ud)); }
    if (how === 'rot') { var a = list; for (var i = 0; i < 3; i++) { a = a.map(function (s) { return rot(s, n); }); out = out.concat(a); } }
    return dedupe(out);
  }
  function rot(s, n) { return [n - s[1], s[0], n - s[3], s[2], s[4], s[5]]; }
  function id(s) { var a = s[0] + ',' + s[1], b = s[2] + ',' + s[3]; return a < b ? a + '|' + b + '|' + s[4] : b + '|' + a + '|' + (-s[4] || 0); }
  function dedupe(l) { var seen = {}; return l.map(function (s) { s[4] = s[4] || 0; s[5] = s[5] || 0; return s; }).filter(function (s) { var k = id(s); return seen[k] ? false : (seen[k] = 1); }); }
  function edit(next) { undo.push(S.segs); if (undo.length > 100) undo.shift(); redo = []; S.segs = dedupe(next).slice(0, 400); sel = -1; }

  var NS = 'http://www.w3.org/2000/svg', drag = null;
  function el(n, a) { var x = document.createElementNS(NS, n); Object.keys(a).forEach(function (k) { x.setAttribute(k, a[k]); }); return x; }
  function path(s) {
    var L = Math.hypot(s[2] - s[0], s[3] - s[1]) / Math.SQRT2;
    return 'M' + s[0] + ' ' + s[1] + (s[4] ? 'A' + L + ' ' + L + ' 0 0 ' + (s[4] > 0 ? 1 : 0) + ' ' : 'L') + s[2] + ' ' + s[3];
  }
  function pad() {
    if (S.m !== 'draw') return;
    var p = $('mk-pad'), n = S.n, i, j;
    p.setAttribute('viewBox', '-0.5 -0.5 ' + (n + 1) + ' ' + (n + 1)); p.textContent = '';
    p.appendChild(el('rect', { x: 0, y: 0, width: n, height: n, fill: S.c }));
    for (i = 0; i <= n; i++) {
      p.appendChild(el('path', { d: 'M' + i + ' 0V' + n + 'M0 ' + i + 'H' + n, stroke: S.t, 'stroke-opacity': i % (n / 2) ? 0.16 : 0.38, 'stroke-width': 0.03 }));
    }
    S.segs.forEach(function (s, k) { p.appendChild(el('path', { d: path(s), fill: 'none', stroke: k === sel ? '#ff7a1a' : S[TK[C.layouts(S)[0] === 'part' && $('mk-ca').value === 'part' ? (s[5] || 0) % S.nt : 0]], 'stroke-width': k === sel ? 0.24 : 0.16, 'stroke-linecap': 'round' })); });
    for (i = 0; i <= n; i++) for (j = 0; j <= n; j++) p.appendChild(el('circle', { cx: i, cy: j, r: 0.07, fill: S.t, 'fill-opacity': 0.55 }));
    if (drag && (drag.x !== drag.a || drag.y !== drag.b)) p.appendChild(el('path', { d: path([drag.a, drag.b, drag.x, drag.y, 0]), stroke: '#f0a93c', 'stroke-width': 0.18, 'stroke-linecap': 'round' }));
    all('[data-act]').forEach(function (b) {
      var a = b.dataset.act;
      b.disabled = a === 'undo' ? !undo.length : a === 'redo' ? !redo.length : a === 'bend' || a === 'del' ? sel < 0 : !S.segs.length;
    });
  }
  function where(e) {
    var r = $('mk-pad').getBoundingClientRect(), n = S.n, f = (n + 1) / r.width;
    return [(e.clientX - r.left) * f - 0.5, (e.clientY - r.top) * f - 0.5];
  }
  function snap(q) { return q.map(function (v) { return Math.min(S.n, Math.max(0, Math.round(v))); }); }
  function pick(q) {
    var best = -1, bd = 0.5;
    S.segs.forEach(function (s, k) {
      var dx = s[2] - s[0], dy = s[3] - s[1];
      for (var i = 0; i <= 24; i++) {
        var t = i / 24, b = s[4] * 0.207 * 4 * t * (1 - t), x = s[0] + dx * t + dy * b, y = s[1] + dy * t - dx * b, d = Math.hypot(x - q[0], y - q[1]);
        if (d < bd) { bd = d; best = k; }
      }
    });
    return best;
  }
  var P = $('mk-pad');
  P.addEventListener('pointerdown', function (e) { var a = snap(where(e)); drag = { a: a[0], b: a[1], x: a[0], y: a[1] }; P.setPointerCapture(e.pointerId); e.preventDefault(); });
  P.addEventListener('pointermove', function (e) { if (!drag) return; var a = snap(where(e)); if (a[0] !== drag.x || a[1] !== drag.y) { drag.x = a[0]; drag.y = a[1]; pad(); } });
  P.addEventListener('pointerup', function (e) {
    if (!drag) return;
    var d = drag; drag = null;
    if (d.a === d.x && d.b === d.y) sel = pick(where(e));
    else edit(S.segs.concat(sym([[d.a, d.b, d.x, d.y, 0, pen]], $('mk-sym').value, S.n)));
    sync();
  });
  P.addEventListener('pointercancel', function () { drag = null; pad(); });
  function act(a) {
    var l = S.segs, k = sel;
    if (a === 'undo' && undo.length) { redo.push(l); S.segs = undo.pop(); sel = -1; }
    else if (a === 'redo' && redo.length) { undo.push(l); S.segs = redo.pop(); sel = -1; }
    else if (a === 'bend' && k > -1) {
      var s = l[k].slice(); s[4] = s[4] === 0 ? 1 : s[4] === 1 ? -1 : 0;
      edit(l.map(function (x, i) { return i === k ? s : x; }));
      sel = S.segs.map(id).indexOf(id(s));
    }
    else if (a === 'del' && k > -1) edit(l.filter(function (x, i) { return i !== k; }));
    else if (a === 'rot') edit(l.map(function (x) { return rot(x, S.n); }));
    else if (a === 'clear') edit([]);
    sync();
  }
  all('[data-act]').forEach(function (b) { b.onclick = function () { act(b.dataset.act); }; });
  document.addEventListener('keydown', function (e) {
    if (S.m !== 'draw' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel > -1) { e.preventDefault(); act('del'); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); act(e.shiftKey ? 'redo' : 'undo'); }
  });
  $('mk-start').onchange = function () { if (this.value) { S.n = 8; edit(starter(this.value)); this.value = ''; sync(); } };

  /* ---------- saving ---------- */
  function saved() { try { var a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function store(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } }
  function listSaved() {
    var ul = $('mk-saved'); ul.textContent = '';
    saved().forEach(function (d, i) {
      var li = document.createElement('li'), o = {};
      new URLSearchParams(String(d.q)).forEach(function (v, k) { o[k] = v; });
      var open = button('', 'mk-open', {}, function () { load(String(d.q)); sync(); root.scrollIntoView(); });
      open.appendChild(thumb(clean(o), 56, 'thumb')); open.appendChild(document.createElement('span')).textContent = d.name;
      li.appendChild(open);
      var x = button('×', 'mk-x', {}, function () { var a = saved(); a.splice(i, 1); store(a); listSaved(); });
      x.setAttribute('aria-label', 'Delete ' + d.name); li.appendChild(x); ul.appendChild(li);
    });
  }
  function flash(b, text) { var t = b.dataset.t || (b.dataset.t = b.textContent); b.textContent = text; clearTimeout(b._t); b._t = setTimeout(function () { b.textContent = t; }, 1800); }
  $('mk-save').onclick = function () {
    var a = saved();
    if (a.length >= 12) return flash(this, 'Full (12)');
    a.unshift({ name: $('mk-title').value.trim() || title(), q: encode() });
    flash(this, store(a) ? 'Saved' : 'Not saved'); $('mk-title').value = ''; listSaved();
  };
  $('mk-share').onclick = function () {
    var b = this, url = location.origin + location.pathname + '#' + encode(), box = $('mk-link');
    function manual() { box.hidden = false; box.value = url; box.select(); flash(b, 'Copy the link below'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { flash(b, 'Link copied'); }, manual); else manual();
  };

  $('mk-reset').onclick = function () { var u = S.u; S = Object.assign({}, DEF, { segs: starter('flower') }); undo = []; redo = []; sel = -1; if (u !== S.u) document.querySelector('[data-unit="' + u + '"]').click(); sync(); };

  /* ---------- export ---------- */
  function save(data, type, ext) {
    var a = document.createElement('a'), blob = data instanceof Blob ? data : new Blob([data], { type: type });
    a.href = URL.createObjectURL(blob);
    a.download = 'sashiko-' + (S.m === 'lib' ? S.p : S.m === 'hito' ? 'hitomezashi' : 'my-pattern') + '-' + show(S.w) + 'x' + show(S.h) + S.u + '.' + ext;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }
  $('mk-pdf').onclick = function () {
    save(C.pdf(S, {
      title: title() + ' | HyggeMakers ' + NAME, solid: !!$('mk-solid').value, mirror: $('mk-mirror').checked, grid: S.m !== 'lib' && $('mk-grid').checked, inch: S.u === 'in',
      info: ('Finished ' + dims(S.w, S.h) + ', cut ' + $('r-cut').textContent + ', thread about ' + $('r-thread').textContent + (S.nt > 1 ? '. Thread 1 = black, 2 = red' + (S.nt > 2 ? ', 3 = blue' : '') : '')).replace(/×/g, 'x')
    }), 'application/pdf', 'pdf');
    flash(this, 'PDF ready');
  };
  $('mk-svg').onclick = function () { save(C.svg(S, { mirror: $('mk-mirror').checked }), 'image/svg+xml', 'svg'); };
  $('mk-png').onclick = function () {
    var cv = document.createElement('canvas'), k = 1600 / Math.max(S.w, S.h);
    paint(cv, S.w * k, S.h * k, 1, 'thumb'); render();
    cv.toBlob(function (b) { if (b) save(b, 'image/png', 'png'); });
  };

  /* ---------- wire up ---------- */
  function chooseMode(m) { if (m === 'draw' && S.r < 25) S.r = unit(40, S.u); if (m === 'lib') S.r = Math.max(S.r, C.PATTERNS[S.p].min); set('m', m); }
  all('[data-mode]').forEach(function (b) { b.onclick = function () { chooseMode(b.dataset.mode); }; });
  all('[data-view]').forEach(function (b) { b.onclick = function () { view = b.dataset.view; sync(); }; });
  all('[data-unit]').forEach(function (b) {
    b.onclick = function () {
      if (S.u === b.dataset.unit) return;
      S.u = b.dataset.unit; try { localStorage.setItem('hm-sashiko-unit', S.u); } catch (e) { /* storage is off */ }
      S.paper = S.u === 'in' ? 'letter' : 'a4';
      sync();   // lengths stay in mm, so switching back and forth never changes the design
    };
  });
  all('[data-mm]').forEach(function (i) {
    var k = i.dataset.mm;
    i.oninput = function () { var v = parseFloat(i.value); if (isFinite(v)) { v = toMM(v); if (v >= LIM[k][0] && v <= LIM[k][1]) set(k, v); } };
    i.onblur = function () { var v = parseFloat(i.value); if (isFinite(v)) S[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], toMM(v))); setTimeout(sync); };
  });
  all('[data-range]').forEach(function (i) { i.oninput = function () { set(i.dataset.range, parseFloat(i.value)); }; });
  all('[data-sel]').forEach(function (i) {
    i.onchange = function () {
      var k = i.dataset.sel, v = k === 'paper' ? i.value : parseFloat(i.value);
      if (k === 'n' && S.segs.length) { var f = v / S.n; edit(S.segs.map(function (s) { return [Math.round(s[0] * f), Math.round(s[1] * f), Math.round(s[2] * f), Math.round(s[3] * f), s[4], s[5]]; }).filter(function (s) { return s[0] !== s[2] || s[1] !== s[3]; })); undo = []; }
      set(k, v);
    };
  });
  all('[data-nt]').forEach(function (b) { b.onclick = function () { set('nt', +b.dataset.nt); }; });
  $('mk-ca').onchange = function () { set('ca', this.value); };
  all('[data-bool]').forEach(function (i) { i.onchange = function () { set(i.dataset.bool, i.checked ? 1 : 0); }; });
  all('[data-text]').forEach(function (i) { i.oninput = function () { set(i.dataset.text, i.value); }; });
  all('[data-color]').forEach(function (i) { i.oninput = function () { set(i.dataset.color, i.value); }; });
  $('mk-random').onclick = function () {
    function code() { var n = 3 + Math.floor(Math.random() * 6), s = ''; while (s.length < n) s += Math.random() < 0.5 ? '1' : '0'; return s; }
    S.vc = code(); S.hc = Math.random() < 0.5 ? S.vc : code(); sync();
  };
  $('mk-canvas').onclick = function (e) {
    if (!geo || geo.top === undefined) return;
    var r = this.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, k = B.step * geo.k, key, i;
    if (y < geo.top - 2) { key = 'vc'; i = Math.round((x - geo.x) / k); if (i < 0 || i > B.nx) return; }
    else if (x < geo.left - 2) { key = 'hc'; i = Math.round((y - geo.y) / k); if (i < 0 || i > B.ny) return; }
    else return;
    var b = C.bits(S[key]).split(''); i %= b.length; b[i] = b[i] === '1' ? '0' : '1'; set(key, b.join(''));
  };

  ['All', 'Lines', 'Shapes', 'Curves'].forEach(function (c) {
    $('mk-cats').appendChild(button(c, 'mk-chip' + (c === 'All' ? ' on' : ''), { c: c }, function () {
      cat = c;
      press(all('#mk-cats button'), function (b) { return b.dataset.c === cat; });
      all('#mk-lib button').forEach(function (b) { b.hidden = cat !== 'All' && C.PATTERNS[b.dataset.p].cat !== cat; });
    }));
  });
  Object.keys(C.PATTERNS).forEach(function (p) {
    var P = C.PATTERNS[p], b = button('', 'mk-pat', { p: p }, function () { S.p = p; S.r = unit(P.r, S.u); sync(); });
    b.appendChild(thumb({ m: 'lib', p: p, r: P.r, w: Math.max(60, P.r * 2.2), h: Math.max(60, P.r * 2.2), b: 0, whole: 0, st: 6, gp: 3, tk: 1.5 }, 96));
    b.appendChild(document.createElement('b')).textContent = P.name;
    b.appendChild(document.createElement('small')).textContent = P.en;
    $('mk-lib').appendChild(b);
  });
  C.HITO.forEach(function (h) { $('mk-hito').appendChild(button(h.name, 'mk-chip', { v: h.v, h: h.h }, function () { S.vc = h.v; S.hc = h.h; sync(); })); });
  SIZES.forEach(function (z, i) { $('mk-sizes').appendChild(button(z[0], 'mk-chip', { i: i }, function () { var q = z[S.u === 'in' ? 1 : 2]; S.w = toMM(q[0]); S.h = toMM(q[1]); sync(); })); });
  [['mk-cloth', CLOTH, 'c'], ['mk-thread', THREAD, 't'], ['mk-thread2', THREAD, 't2'], ['mk-thread3', THREAD, 't3']].forEach(function (q) {
    q[1].forEach(function (c) { var b = button('', 'mk-sw', { v: c[1] }, function () { set(q[2], c[1]); }); b.style.background = c[1]; b.title = c[0]; b.setAttribute('aria-label', c[0]); $(q[0]).appendChild(b); });
  });

  addEventListener('hashchange', function () { if (load(location.hash)) { sync(); root.scrollIntoView(); } });
  var lastW = innerWidth;
  addEventListener('resize', function () { if (innerWidth !== lastW) { lastW = innerWidth; render(); } });
  load(location.hash); listSaved(); sync();
})();
