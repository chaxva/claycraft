/* Sashiko pattern maker geometry: turns pattern settings into stitches, thread length and print pages.
   All lengths are millimetres. No DOM access here, so it can also run in Node. */
(function (root) {
  'use strict';
  var S3 = Math.sqrt(3), MAX_EDGES = 90000;
  // Edge flags: leave half a gap at the start / end (lines cross or continue there), or force one single stitch.
  var START = 1, END = 2, OPEN = 3, SINGLE = 4;

  function line(x1, y1, x2, y2, f) { return { p: [x1, y1, x2, y2], f: f || 0 }; }
  function poly(pts, f) {               // closed polygon, one edge per side
    return pts.map(function (a, i) { var b = pts[(i + 1) % pts.length]; return line(a[0], a[1], b[0], b[1], f); });
  }
  // Quarter-circle arc between two points. dir = 1 or -1 picks the side it bulges to.
  function arc(x1, y1, x2, y2, dir, f) {
    var dx = x2 - x1, dy = y2 - y1, cx = (x1 + x2) / 2 - dy * dir / 2, cy = (y1 + y2) / 2 + dx * dir / 2;
    var a = Math.atan2(y1 - cy, x1 - cx), r = Math.hypot(x1 - cx, y1 - cy), p = [], n = 14;
    for (var i = 0; i <= n; i++) { var t = a + dir * Math.PI / 2 * i / n; p.push(cx + r * Math.cos(t), cy + r * Math.sin(t)); }
    p[0] = x1; p[1] = y1; p[2 * n] = x2; p[2 * n + 1] = y2;
    return { p: p, f: f || 0 };
  }
  // Color info for edges: c = part of the motif, ax/ay = the motif's own center (for rows, columns, diagonals).
  function tag(edges, c, ax, ay) { edges.forEach(function (d) { d.c = c; d.ax = ax || 0; d.ay = ay || 0; }); return edges; }
  function diamond(cx, cy, w, h, f) { return poly([[cx, cy - h], [cx + w, cy], [cx, cy + h], [cx - w, cy]], f); }

  function seigaiha(R) {
    var r = R / 2, out = [];
    function wave(cx, cy) {
      [r, r * 2 / 3, r / 3].forEach(function (q, ring) {
        // visible = upper half that is not covered by the three waves in front
        function vis(t) {
          var x = q * Math.cos(t), y = -q * Math.sin(t), e = r - 1e-6;
          return Math.hypot(x - r, y - r / 2) >= e && Math.hypot(x + r, y - r / 2) >= e && Math.hypot(x, y - r) >= e;
        }
        function edge(a, b) { for (var i = 0; i < 30; i++) { var m = (a + b) / 2; if (vis(m)) a = m; else b = m; } return a; }
        var lo = -Math.PI / 2, hi = Math.PI * 1.5, n = 120, run = null;
        for (var i = 0; i <= n; i++) {
          var t = lo + (hi - lo) * i / n, v = vis(t), prev = t - (hi - lo) / n;
          if (v && !run) run = [i ? edge(t, prev) : t, t];
          else if (v) run.push(t);
          if (run && (!v || i === n)) {
            if (!v) run.push(edge(prev, t));
            var p = [];
            run.forEach(function (k) { p.push(cx + q * Math.cos(k), cy - q * Math.sin(k)); });
            if (run[run.length - 1] - run[0] > 0.05) out.push({ p: p, f: 0, c: ring, ax: cx, ay: cy });
            run = null;
          }
        }
      });
    }
    wave(0, 0); wave(r, r / 2);
    return { w: R, h: r, dx: r, dy: r / 2, stag: true, e: out };
  }

  /* Pattern library. r = default repeat, min = smallest sensible repeat, travel = extra thread for hops between motifs. */
  var PATTERNS = {
    asanoha: { name: 'Asanoha', en: 'Hemp leaf', cat: 'Shapes', r: 50, min: 25, tile: function (R) {
      var s = R / S3, h = s / 2, w = R / 2, q = R / 6, e = [];
      [[0, 0], [w, h]].forEach(function (o) {
        var x = o[0], y = o[1];
        e = e.concat(tag([line(x, y, x, y + s, OPEN)], 2, x, y), tag([line(x, y, x + w, y + h, OPEN), line(x, y, x - w, y + h, OPEN)], 0, x, y));
        [[2 * q, 0], [q, h], [-q, h], [-2 * q, 0], [-q, -h], [q, -h]].forEach(function (c) { e = e.concat(tag([line(x, y, x + c[0], y + c[1], OPEN)], 1, x, y)); });
      });
      return { w: R, h: s, dx: w, dy: h, stag: true, e: e };
    } },
    shippo: { name: 'Shippo Tsunagi', en: 'Seven treasures', cat: 'Curves', r: 40, min: 15, tile: function (R) {
      var r = R / 2, e = [];
      [[0, 0], [r, r]].forEach(function (c, k) {
        var n = [[r, 0], [0, r], [-r, 0], [0, -r]];
        n.forEach(function (a, i) { var b = n[(i + 1) % 4]; e = e.concat(tag([arc(c[0] + a[0], c[1] + a[1], c[0] + b[0], c[1] + b[1], 1, OPEN)], k, c[0], c[1])); });
      });
      return { w: R, h: R, dx: r, dy: r, stag: true, e: e };
    } },
    seigaiha: { name: 'Seigaiha', en: 'Ocean waves', cat: 'Curves', r: 50, min: 25, tile: seigaiha },
    kikko: { name: 'Kikko', en: 'Tortoiseshell', cat: 'Shapes', r: 35, min: 15, tile: function (R) {
      var a = R / S3, e = [];
      function hex(cx, cy, k, f) {
        return poly([[0, -a], [R / 2, -a / 2], [R / 2, a / 2], [0, a], [-R / 2, a / 2], [-R / 2, -a / 2]].map(function (p) { return [cx + p[0] * k, cy + p[1] * k]; }), f);
      }
      [[0, 0], [R / 2, 1.5 * a]].forEach(function (c) { e = e.concat(tag(hex(c[0], c[1], 1, OPEN), 0, c[0], c[1]), tag(hex(c[0], c[1], 0.55, 0), 1, c[0], c[1])); });
      return { w: R, h: 3 * a, dx: R / 2, dy: 1.5 * a, stag: true, e: e };
    } },
    hishi: { name: 'Hishi', en: 'Diamonds', cat: 'Shapes', r: 35, min: 15, tile: function (R) {
      var h = R * 0.6;
      return { w: R, h: h, dx: R / 2, dy: h / 2, stag: true, e: tag(diamond(R / 2, h / 2, R / 2, h / 2, OPEN), 0, R / 2, h / 2).concat(tag(diamond(R / 2, h / 2, R / 4, h / 4), 1, R / 2, h / 2), tag(diamond(0, 0, R / 4, h / 4), 2)) };
    } },
    masu: { name: 'Masu', en: 'Nested squares', cat: 'Shapes', r: 35, min: 20, travel: 1.2, tile: function (R) {
      var e = [];
      [0.9, 0.56, 0.22].forEach(function (k, n) { var a = R * (1 - k) / 2, b = R - a; e = e.concat(tag(poly([[a, a], [b, a], [b, b], [a, b]]), n)); });
      return { w: R, h: R, e: e };
    } },
    uroko: { name: 'Uroko', en: 'Fish scales', cat: 'Shapes', r: 30, min: 10, tile: function (R) {
      var h = R * S3 / 2, e = [];
      [[0, 0], [R / 2, h]].forEach(function (o) {
        var x = o[0], y = o[1];
        e = e.concat(tag([line(x, y, x + R, y, OPEN)], 0, x, y), tag([line(x, y, x + R / 2, y + h, OPEN)], 1, x, y), tag([line(x, y, x - R / 2, y + h, OPEN)], 2, x, y));
      });
      return { w: R, h: 2 * h, dx: R / 2, dy: h, stag: true, e: e };
    } },
    yamagata: { name: 'Yamagata', en: 'Mountains', cat: 'Lines', r: 30, min: 12, tile: function (R) {
      var h = R / 3;
      return { w: R, h: h, e: [line(0, h, R / 2, 0), line(R / 2, 0, R, h)] };
    } },
    yabane: { name: 'Yabane', en: 'Arrow feathers', cat: 'Lines', r: 40, min: 20, tile: function (R) {
      var c = R / 2, h = R / 4;
      return { w: R, h: h, dx: c, e: tag([line(0, 0, 0, h, OPEN)], 0).concat(tag([line(c, 0, c, h, OPEN)], 0, c), tag([line(0, 0, c, h, OPEN)], 1), tag([line(c, h, R, 0, OPEN)], 2, c)) };
    } },
    fundo: { name: 'Fundo Tsunagi', en: 'Linked weights', cat: 'Curves', r: 50, min: 20, tile: function (R) {
      var a = R / 2, z = a / 2, e = [], i, j;   // shifted half a cell so the border cuts evenly
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) {
        var k = (i + j) % 2 ? -1 : 1, x = i * a + z, y = j * a + z;
        e = e.concat(tag([arc(x, y, x + a, y, k, OPEN)], 0, i * a, j * a), tag([arc(x, y, x, y + a, k, OPEN)], 1, i * a, j * a));
      }
      return { w: R, h: R, dx: a, dy: a, e: e };
    } },
    tatewaku: { name: 'Tatewaku', en: 'Rising steam', cat: 'Curves', r: 40, min: 20, tile: function (R) {
      var H = R * 1.4, A = R / 7, e = [];
      [[R / 4, 1], [R * 3 / 4, -1]].forEach(function (c, n) {
        [0, 1].forEach(function (k) {
          var p = [];
          for (var i = 0; i <= 16; i++) { var y = H / 2 * (k + i / 16); p.push(c[0] - c[1] * A * Math.cos(2 * Math.PI * y / H), y); }
          e.push({ p: p, f: OPEN, c: n, ax: n * R / 2, ay: k * H / 2 });
        });
      });
      return { w: R, h: H, dx: R / 2, dy: H / 2, e: e };
    } },
    koshi: { name: 'Koshi', en: 'Simple grid', cat: 'Lines', r: 20, min: 8, tile: function (R) {
      return { w: R, h: R, e: tag([line(0, 0, R, 0, OPEN)], 0).concat(tag([line(0, 0, 0, R, OPEN)], 1)) };
    } },
    juji: { name: 'Jujizashi', en: 'Little crosses', cat: 'Lines', r: 12, min: 8, travel: 2, tile: function (R) {
      var c = R / 2, a = R / 4;
      return { w: R, h: R, e: tag([line(c - a, c, c + a, c, SINGLE)], 0).concat(tag([line(c, c - a, c, c + a, SINGLE)], 1)) };
    } }
  };

  // Row codes for hitomezashi: v = vertical lines, h = horizontal lines. 1 starts with a stitch, 0 with a gap.
  var HITO = [
    { name: 'Persimmon flowers', v: '110', h: '110' },
    { name: 'Crosses & boxes', v: '1100', h: '1100' },
    { name: 'Nested diamonds', v: '10010', h: '10010' },
    { name: 'Big diamonds', v: '1011010', h: '1011010' },
    { name: 'Rolling waves', v: '1100', h: '10' },
    { name: 'Stairs', v: '10', h: '10' },
    { name: 'Little boxes', v: '1', h: '1' }
  ];

  // "0110" stays as it is; a word or name becomes vowels = 1, consonants = 0.
  function bits(s) {
    s = String(s || '').toUpperCase();
    var letters = /[A-Z]/.test(s), out = '';
    s.replace(letters ? /[A-Z]/g : /[01]/g, function (c) { out += letters ? (/[AEIOUY]/.test(c) ? '1' : '0') : c; return c; });
    return out.slice(0, 60) || '10';
  }

  function measure(p) {
    var c = [0];
    for (var i = 2; i < p.length; i += 2) c.push(c[c.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    return c;
  }
  function slice(p, c, a, b) {
    var out = [], i;
    function at(d) {
      for (i = 1; i < c.length - 1 && c[i] < d; i++);
      var t = (d - c[i - 1]) / ((c[i] - c[i - 1]) || 1), k = 2 * i;
      out.push(p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t);
    }
    at(a);
    for (var j = 0; j < c.length; j++) if (c[j] > a + 1e-6 && c[j] < b - 1e-6) out.push(p[2 * j], p[2 * j + 1]);
    at(b);
    return out;
  }
  // Fit a whole number of stitches on an edge, so corners and crossings always look tidy.
  function dash(edge, st, gp) {
    var c = measure(edge.p), L = c[c.length - 1], a = edge.f & START ? gp / 2 : 0, b = edge.f & END ? gp / 2 : 0;
    if (edge.f & SINGLE) return [edge.p];
    if (L < (a + b) * 2) { a = a && L * 0.12; b = b && L * 0.12; }
    var use = L - a - b, n = Math.max(1, Math.round((use + gp) / (st + gp))), k = use / (n * st + (n - 1) * gp), out = [];
    for (var i = 0; i < n; i++) { var s = a + i * (st + gp) * k; out.push(slice(edge.p, c, s, s + st * k)); }
    return out;
  }

  function clip(p, W, H) {             // polyline against 0..W x 0..H
    var out = [], cur = null, e = 1e-6;
    for (var i = 2; i < p.length; i += 2) {
      var x = p[i - 2], y = p[i - 1], dx = p[i] - x, dy = p[i + 1] - y, t0 = 0, t1 = 1, ok = true;
      [[-dx, x + e], [dx, W + e - x], [-dy, y + e], [dy, H + e - y]].forEach(function (q) {
        if (Math.abs(q[0]) < 1e-12) { if (q[1] < 0) ok = false; return; }
        var t = q[1] / q[0];
        if (q[0] < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
      });
      if (!ok || t0 >= t1) { cur = null; continue; }
      if (!cur || t0 > 0) { cur = [x + dx * t0, y + dy * t0]; out.push(cur); }
      cur.push(x + dx * t1, y + dy * t1);
      if (t1 < 1) cur = null;
    }
    return out;
  }
  function plen(p) { var c = measure(p); return c[c.length - 1]; }

  // Tile drawn by the user: segs = [x1,y1,x2,y2,bend] on an n x n grid.
  function drawnTile(R, n, segs, brick) {
    var k = R / n, e = segs.map(function (s) {
      return s[4] ? arc(s[0] * k, s[1] * k, s[2] * k, s[3] * k, s[4]) : line(s[0] * k, s[1] * k, s[2] * k, s[3] * k);
    });
    e.forEach(function (d, i) { d.c = segs[i][5] || 0; });
    var ends = {};
    e.forEach(function (d, i) {
      var p = d.p, m = p.length, s = segs[i];
      [[s[0], s[1], p[2] - p[0], p[3] - p[1], START], [s[2], s[3], p[m - 4] - p[m - 2], p[m - 3] - p[m - 1], END]].forEach(function (q) {
        var key = (q[0] % n) + ',' + (q[1] % n), l = Math.hypot(q[2], q[3]);
        (ends[key] = ends[key] || []).push({ d: d, x: q[2] / l, y: q[3] / l, f: q[4] });
      });
    });
    // Leave the usual small gap where lines run on or where several meet.
    Object.keys(ends).forEach(function (key) {
      var a = ends[key], dirs = {};
      a.forEach(function (q) { dirs[q.x.toFixed(1) + q.y.toFixed(1)] = 1; });
      var many = Object.keys(dirs).length > 2;
      a.forEach(function (q) {
        if (many || a.some(function (o) { return o !== q && o.x * q.x + o.y * q.y < -0.95; })) q.d.f |= q.f;
      });
    });
    return { w: R, h: R, e: e, brick: brick };
  }

  // Ways to spread 2 or 3 threads over the design. The first one is the default.
  function layouts(o) {
    if (o.nt < 2) return [];
    if (o.m === 'hito') return o.nt === 2 ? ['part', 'row'] : ['row'];
    if (o.m === 'draw') return ['part', 'row', 'col', 'diag'];
    var top = 0;
    (PATTERNS[o.p] || PATTERNS.asanoha).tile(40).e.forEach(function (d) { top = Math.max(top, d.c || 0); });
    return (top + 1 >= o.nt ? ['part'] : []).concat(['row', 'col', 'diag']);
  }

  /* o: { m:'lib'|'hito'|'draw', p, w, h, b, r, g, st, gp, vc, hc, n, segs, off, whole, nt (1-3 threads), ca (layout) }
     returns { W, H (stitched area), ox, oy (offset inside the finished piece), nx, ny, st:[polyline with .c = thread index], len, lens (per thread), step } */
  function build(o) {
    var AW = Math.max(5, o.w - 2 * o.b), AH = Math.max(5, o.h - 2 * o.b), out = [], lens = [0, 0, 0], nt = o.nt || 1, how = layouts(o), W = AW, H = AH, nx, ny, step, i, j;
    how = how.indexOf(o.ca) > -1 ? o.ca : how[0];
    function put(p, c) { p.c = c; out.push(p); }
    if (o.m === 'hito') {
      var g = o.g, v = bits(o.vc), h = bits(o.hc);
      nx = Math.max(1, Math.floor(AW / g + 1e-6)); ny = Math.max(1, Math.floor(AH / g + 1e-6));
      W = nx * g; H = ny * g; step = g;
      var d = Math.min(0.5, g * 0.07);
      var line1 = function (n, dir) { return nt < 2 ? 0 : how === 'part' ? dir : n % nt; };
      for (i = 0; i <= nx; i++) for (j = v[i % v.length] === '1' ? 0 : 1; j < ny; j += 2) put([i * g, j * g + d, i * g, (j + 1) * g - d], line1(i, 0));
      for (j = 0; j <= ny; j++) for (i = h[j % h.length] === '1' ? 0 : 1; i < nx; i += 2) put([i * g + d, j * g, (i + 1) * g - d, j * g], line1(j, 1));
      for (i = 0; i <= nx; i++) lens[line1(i, 0)] += H;
      for (j = 0; j <= ny; j++) lens[line1(j, 1)] += W;
    } else {
      var P = PATTERNS[o.p] || PATTERNS.asanoha, T = o.m === 'draw' ? drawnTile(o.r, o.n, o.segs, o.off) : P.tile(o.r), travel = o.m === 'draw' ? 1 : P.travel || 1;
      nx = AW / T.w; ny = AH / T.h; step = o.m === 'draw' ? o.r / o.n : null;
      if (nx * ny * T.e.length > MAX_EDGES) return { dense: true };
      var fx = Math.floor(nx + 1e-6), fy = Math.floor(ny + 1e-6), sx = 0, sy = 0;
      if (o.whole && fx && fy) { nx = fx; ny = fy; W = nx * T.w; H = ny * T.h; }
      else { sx = (AW - fx * T.w) / 2; sy = (AH - fy * T.h) / 2; }
      var seen = {}, cuts = T.e.map(function (e) { return { e: e, d: dash(e, o.st, o.gp) }; });
      for (j = -1; j <= Math.ceil(ny) + 1; j++) for (i = -2; i <= Math.ceil(nx) + 1; i++) {
        var X = sx + i * T.w + (T.brick && j & 1 ? T.w / 2 : 0), Y = sy + j * T.h;
        for (var k = 0; k < cuts.length; k++) {
          var p = cuts[k].e.p, m = p.length, hm = (m >> 2) * 2, x0 = X + p[0], y0 = Y + p[1], x1 = X + p[m - 2], y1 = Y + p[m - 1];
          var mx = m > 4 ? X + p[hm] : (x0 + x1) / 2, my = m > 4 ? Y + p[hm + 1] : (y0 + y1) / 2;
          if (Math.max(x0, x1, mx) < -1e-6 || Math.min(x0, x1, mx) > W + 1e-6 || Math.max(y0, y1, my) < -1e-6 || Math.min(y0, y1, my) > H + 1e-6) continue;
          var key = Math.round((x0 + x1) * 10) + '|' + Math.round((y0 + y1) * 10) + '|' + Math.round(mx * 10) + '|' + Math.round(my * 10) + '|' + Math.round(Math.abs(x0 - x1) * 10);
          if (m === 4) key += (x1 - x0) * (y1 - y0) > 0.01 ? '+' : '-';
          if (seen[key]) continue;
          seen[key] = 1;
          var mv = function (q) { var r = q.slice(); for (var z = 0; z < r.length; z += 2) { r[z] += X; r[z + 1] += Y; } return r; };
          var ed = cuts[k].e, col = 0;
          if (nt > 1) {
            var cx = Math.round((i * T.w + (ed.ax || 0)) / (T.dx || T.w)), cy = Math.round((j * T.h + (ed.ay || 0)) / (T.dy || T.h));
            col = how === 'part' ? ed.c || 0 : how === 'row' ? cy : how === 'col' ? cx : T.stag ? Math.round((cx + cy) / 2) : cx + cy;
            col = ((col % nt) + nt) % nt;
          }
          clip(mv(p), W, H).forEach(function (q) { lens[col] += plen(q) * travel; });
          cuts[k].d.forEach(function (s) { clip(mv(s), W, H).forEach(function (q) { if (plen(q) > 0.7) put(q, col); }); });
        }
      }
    }
    return { W: W, H: H, ox: (o.w - W) / 2, oy: (o.h - H) / 2, nx: nx, ny: ny, st: out, len: lens[0] + lens[1] + lens[2], lens: lens, step: step };
  }

  var PAPER = { letter: [215.9, 279.4], a4: [210, 297] }, MARGIN = 10, FOOT = 14, LAP = 10;
  function pages(W, H, paper) {
    var s = PAPER[paper] || PAPER.letter;
    function plan(pw, ph) {
      var cw = pw - 2 * MARGIN, ch = ph - 2 * MARGIN - FOOT;
      function n(L, c) { return L <= c + 0.01 ? 1 : Math.ceil((L - LAP - 0.01) / (c - LAP)); }
      return { pw: pw, ph: ph, cw: cw, ch: ch, cols: n(W, cw), rows: n(H, ch) };
    }
    var a = plan(s[0], s[1]), b = plan(s[1], s[0]);
    return b.cols * b.rows < a.cols * a.rows ? b : a;
  }

  // Print colors stay dark on paper whatever the real thread is; widths differ too, for black-and-white printers.
  var INK = [['0.15 0.15 0.15', '#262626', 0.55], ['0.78 0.16 0.12', '#c7291f', 0.95], ['0.08 0.36 0.72', '#145cb8', 0.35]];

  /* Full-size, tiled PDF. t: { title, info, solid (continuous lines), mirror, grid, inch } */
  function pdf(o, t) {
    var K = 72 / 25.4, B = build(t.solid ? Object.assign({}, o, { st: 1e5, gp: 0.01 }) : o), L = pages(B.W, B.H, o.paper), objs = [], kids = [];
    if (t.solid && o.m === 'hito') B = build(o);
    function esc(s) { return String(s).replace(/[^\x20-\x7e]/g, '').replace(/[\\()]/g, '\\$&'); }
    function f(n) { return +(n * K).toFixed(2); }
    var paths = B.st.map(function (p) {
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, q = [];
      for (var i = 0; i < p.length; i += 2) {
        var x = t.mirror ? B.W - p[i] : p[i], y = p[i + 1];
        q.push(x, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return { c: p.c, q: q, x0: x0, x1: x1, y0: y0, y1: y1 };
    });
    objs[1] = '<</Type/Catalog/Pages 2 0 R>>';
    objs[3] = '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>';
    for (var r = 0; r < L.rows; r++) for (var c = 0; c < L.cols; c++) {
      var X = c * (L.cw - LAP), Y = r * (L.ch - LAP), s = [];
      var px = function (x) { return f(MARGIN + x - X); }, py = function (y) { return f(L.ph - MARGIN - (y - Y)); };
      var ln = function (a, b, d, e) { s.push(px(a) + ' ' + py(b) + ' m ' + px(d) + ' ' + py(e) + ' l S'); };
      var text = function (x, y, size, str) { s.push('BT /F1 ' + size + ' Tf ' + f(x) + ' ' + f(y) + ' Td (' + esc(str) + ') Tj ET'); };
      var X2 = Math.min(B.W, X + L.cw), Y2 = Math.min(B.H, Y + L.ch);
      s.push('q ' + f(MARGIN - 0.5) + ' ' + f(L.ph - MARGIN - L.ch - 0.5) + ' ' + f(L.cw + 1) + ' ' + f(L.ch + 1) + ' re W n 1 J 1 j');
      if (t.grid && B.step) {
        s.push('0.8 G 0.25 w');
        for (var gx = Math.ceil(X / B.step - 1e-6) * B.step; gx <= X2 + 0.01; gx += B.step) ln(gx, Y, gx, Y2);
        for (var gy = Math.ceil(Y / B.step - 1e-6) * B.step; gy <= Y2 + 0.01; gy += B.step) ln(X, gy, X2, gy);
      }
      s.push('0.7 G 0.4 w ' + px(0) + ' ' + py(B.H) + ' ' + f(B.W) + ' ' + f(B.H) + ' re S');
      var ink = -1;
      paths.forEach(function (p) {
        if (p.x1 < X || p.x0 > X + L.cw || p.y1 < Y || p.y0 > Y + L.ch) return;
        if (p.c !== ink) { ink = p.c; s.push(INK[ink][0] + ' RG ' + f(INK[ink][2]) + ' w'); }
        var a = [];
        for (var i = 0; i < p.q.length; i += 2) a.push(px(p.q[i]) + ' ' + py(p.q[i + 1]) + (i ? ' l' : ' m'));
        s.push(a.join(' ') + ' S');
      });
      // Join lines: the same line is printed on both neighbouring pages.
      s.push('0.45 G 0.5 w [4 3] 0 d');
      if (c > 0) ln(X + LAP / 2, Y, X + LAP / 2, Y2);
      if (c < L.cols - 1) ln(X + L.cw - LAP / 2, Y, X + L.cw - LAP / 2, Y2);
      if (r > 0) ln(X, Y + LAP / 2, X2, Y + LAP / 2);
      if (r < L.rows - 1) ln(X, Y + L.ch - LAP / 2, X2, Y + L.ch - LAP / 2);
      s.push('[] 0 d Q 0.2 G 0.2 g 0.8 w');
      var bar = t.inch ? 50.8 : 50, bx = L.pw - MARGIN - bar, by = MARGIN + 4;
      s.push(f(bx) + ' ' + f(by) + ' m ' + f(bx + bar) + ' ' + f(by) + ' l S');
      [0, bar / 2, bar].forEach(function (d) { s.push(f(bx + d) + ' ' + f(by - 1.2) + ' m ' + f(bx + d) + ' ' + f(by + 1.2) + ' l S'); });
      text(bx, by + 2.6, 7, t.inch ? 'This line must measure 2 inches' : 'This line must measure 5 cm');
      text(MARGIN, by + 4.4, 9, t.title + (L.rows * L.cols > 1 ? '  -  row ' + (r + 1) + ', column ' + (c + 1) + ' of ' + L.rows + ' x ' + L.cols : ''));
      text(MARGIN, by + 0.6, 7, t.info);
      text(MARGIN, by - 2.8, 7, 'Print at 100% (actual size).' + (L.rows * L.cols > 1 ? ' Overlap pages so the dashed join lines match.' : '') + '  hyggemakers.com');
      var id = 4 + kids.length * 2, body = s.join('\n');
      kids.push(id + ' 0 R');
      objs[id] = '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + f(L.pw) + ' ' + f(L.ph) + ']/Resources<</Font<</F1 3 0 R>>>>/Contents ' + (id + 1) + ' 0 R>>';
      objs[id + 1] = '<</Length ' + body.length + '>>\nstream\n' + body + '\nendstream';
    }
    objs[2] = '<</Type/Pages/Kids[' + kids.join(' ') + ']/Count ' + kids.length + '>>';
    var parts = ['%PDF-1.4\n'], pos = parts[0].length, xref = ['0000000000 65535 f \n'];
    for (var n = 1; n < objs.length; n++) {
      var str = n + ' 0 obj\n' + objs[n] + '\nendobj\n';
      xref.push(('0000000000' + pos).slice(-10) + ' 00000 n \n'); parts.push(str); pos += str.length;
    }
    parts.push('xref\n0 ' + objs.length + '\n' + xref.join('') + 'trailer\n<</Size ' + objs.length + '/Root 1 0 R>>\nstartxref\n' + pos + '\n%%EOF');
    return parts.join('');
  }

  function svg(o, t) {
    var B = build(o), d = ['', '', ''];
    B.st.forEach(function (p) {
      var a = '';
      for (var i = 0; i < p.length; i += 2) a += (i ? 'L' : 'M') + (t.mirror ? B.W - p[i] : p[i]).toFixed(2) + ' ' + p[i + 1].toFixed(2);
      d[p.c] += a;
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + B.W.toFixed(2) + 'mm" height="' + B.H.toFixed(2) + 'mm" viewBox="0 0 ' + B.W.toFixed(2) + ' ' + B.H.toFixed(2) +
      '">' + d.map(function (q, i) { return q && '<path id="thread-' + (i + 1) + '" d="' + q + '" fill="none" stroke="' + INK[i][1] + '" stroke-width="' + INK[i][2] + '" stroke-linecap="round" stroke-linejoin="round"/>'; }).join('') + '</svg>';
  }

  root.SashikoCore = { PATTERNS: PATTERNS, HITO: HITO, bits: bits, layouts: layouts, build: build, pages: pages, pdf: pdf, svg: svg };
})(typeof window !== 'undefined' ? window : globalThis);
