// ink: how a line looks, and which lines belong together. A stroke is {c colour, k kind, s seed, p [x, y, width, shaded, ...]}
window.DD = { W: 0, H: 0, dpr: 1, hover: null, awake: false, crowd: [], crumbs: [], bits: [], TAU: Math.PI * 2 };
(function (D) {
  "use strict";
  var TAU = D.TAU, rnd = D.rnd = function (n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  D.floor = function () { return D.H - (D.H <= 480 ? 92 : D.W <= 760 ? 190 : 124); };

  // the piece of stroke s that ends at point i; j = the wobble of a living line
  D.dab = function (c, s, i, j) {
    var p = s.p, N = i + (s.o || 0), a = (i - 1) * 4, b = i * 4, o = i > 1 ? (i - 2) * 4 : a;
    var J = function (k) { return j ? (rnd(k * 1.7 + j * 31 + s.s) - .5) * 2.4 : 0; };
    var x0 = (p[o] + p[a]) / 2 + J(i - 1), y0 = (p[o + 1] + p[a + 1]) / 2 + J(i + 90), x1 = (p[a] + p[b]) / 2 + J(i), y1 = (p[a + 1] + p[b + 1]) / 2 + J(i + 91), w = p[b + 2];
    var line = function (lw, al, dx, dy) { c.globalAlpha = al; c.lineWidth = lw; c.beginPath(); c.moveTo(x0 + dx, y0 + dy); c.quadraticCurveTo(p[a] + dx, p[a + 1] + dy, x1 + dx, y1 + dy); c.stroke(); };
    c.lineCap = c.lineJoin = "round"; c.strokeStyle = s.k === "rainbow" ? "hsl(" + (N * 5 + s.s * 40) % 360 + " 92% 66%)" : s.c;
    if (s.k === "glow") {
      c.globalCompositeOperation = "lighter"; line(w * 4.5, .05, 0, 0); line(w * 2.4, .13, 0, 0); c.globalCompositeOperation = "source-over";
      line(w, .95, 0, 0); c.strokeStyle = "#fff"; line(w * .35, .8, 0, 0);
    } else if (s.k === "chalk") {
      for (var q = 0; q < 5; q++) line(Math.max(.6, w * .22), .25 + rnd(N * 9 + q) * .45, (rnd(N * 5 + q + s.s) - .5) * w * 1.5, (rnd(N * 7 + q + 3) - .5) * w * 1.5);
    } else line(w, p[b + 3] ? .2 : 1, 0, 0);
    c.globalAlpha = 1;
  };
  D.ink = function (c, s, j) {
    var p = s.p;
    if (p.length <= 8) { c.fillStyle = s.k === "rainbow" ? "hsl(" + s.s * 40 % 360 + " 92% 66%)" : s.c; c.beginPath(); c.arc(p[0], p[1], Math.max(1.2, p[2] * .62), 0, TAU); c.fill(); }
    for (var i = 1; i < p.length / 4; i++) D.dab(c, s, i, j);
  };
  D.add = function (s, x, y, w, shade) {
    var p = s.p, n = p.length;
    // a slow hand shakes, a fast one does not: the smaller the step, the more of it is held back. D.tail draws the last bit to the tip, so nothing trails.
    // The width changes over a stretch of paper, not over a number of reports: the same line on every tablet, thin where it starts
    if (n) { var d = Math.hypot(x - p[n - 4], y - p[n - 3]); if (d < 1.2) return false; var a = Math.max(.4, Math.min(1, d / 7)); x = p[n - 4] + (x - p[n - 4]) * a; y = p[n - 3] + (y - p[n - 3]) * a; w = p[n - 2] + (w - p[n - 2]) * (1 - Math.exp(-d / 9)); }
    else { s.dot = w; w *= .4; }
    p.push(+x.toFixed(1), +y.toFixed(1), +w.toFixed(1), shade ? 1 : 0); return true;
  };
  // from the last fixed piece to where the pen is now, and one step further where the tablet can tell: drawn new each frame, never kept
  D.tail = function (c, s) {
    var p = s.p, n = p.length, t = s.tips; if (n < 8 || !t || !t.length) return; var q = { c: s.c, k: s.k, s: s.s, o: n / 4 - 2, p: p.slice(n - 8) }, w = p[n - 2];
    t.concat([t[t.length - 1]]).forEach(function (o) { q.p.push(o[0], o[1], w, p[n - 1]); }); for (var i = 2; i < q.p.length / 4; i++) D.dab(c, q, i, 0);
  };
  // the pen leaves the paper: the line reaches the last point and gets thin there
  D.lift = function (s) {
    var p = s.p, n = p.length, t = s.tips && s.tips[0]; if (n <= 8) { p[2] = s.dot || p[2]; if (n > 4) p[6] = p[2]; } else { if (t) p.push(+t[0].toFixed(1), +t[1].toFixed(1), p[n - 2], p[n - 1]); n = p.length; p.push(p[n - 4], p[n - 3], p[n - 2], p[n - 1]); n = p.length; [.25, .4, .64, .84].forEach(function (k, i) { var j = n - 4 - i * 4; if (j > 8 && (!i || Math.hypot(p[j] - p[n - 4], p[j + 1] - p[n - 3]) < 26)) p[j + 2] = +(p[j + 2] * k).toFixed(1); }); }
    delete s.tips; delete s.dot; delete s.done;
  };
  D.box = function (list) {
    var b = [1e9, 1e9, -1e9, -1e9];
    list.forEach(function (s) { for (var i = 0; i < s.p.length; i += 4) { var w = s.p[i + 2] / 2 + 1; b = [Math.min(b[0], s.p[i] - w), Math.min(b[1], s.p[i + 1] - w), Math.max(b[2], s.p[i] + w), Math.max(b[3], s.p[i + 1] + w)]; } });
    return b;
  };
  // a fast back and forth over something means: rub it out. Works with the pen tip alone, because many tablets keep the pen's button from web pages.
  // A spiral or a wave is a drawing: a rub goes mostly along one direction and turns back at least 4 times. Only what lies mostly under it goes.
  D.scrub = function (s, list) {
    var p = s.p, n = p.length, turns = 0, ratio = 0;
    for (var a = 0; a < 8; a++) {
      var c = Math.cos(a * Math.PI / 8), q = Math.sin(a * Math.PI / 8), along = 0, across = 0, flips = 0, far = p[0] * c + p[1] * q, way = 0;
      for (var i = 4; i < n; i += 4) { var dx = p[i] - p[i - 4], dy = p[i + 1] - p[i - 3], u = p[i] * c + p[i + 1] * q; along += Math.abs(dx * c + dy * q); across += Math.abs(dy * c - dx * q); if (way >= 0 && u > far || way <= 0 && u < far) { if (!way && Math.abs(u - far) > 8) way = u > far ? 1 : -1; if (way) far = u; } else if (Math.abs(u - far) > 10) { flips++; way = -way; far = u; } }
      if (along / Math.max(1, across) > ratio) { ratio = along / Math.max(1, across); turns = flips; }
    }
    if (turns < 4 || ratio < 1.8) return [];
    var b = D.box([s]); return list.filter(function (o) { var m = 0; for (var i = 0; i < o.p.length; i += 4) if (o.p[i] > b[0] - 12 && o.p[i] < b[2] + 12 && o.p[i + 1] > b[1] - 12 && o.p[i + 1] < b[3] + 12) m++; return m / (o.p.length / 4) > .6; });
  };
  // lines that touch, or sit inside another, are one drawing
  D.groups = function (list) {
    var up = list.map(function (_, i) { return i; }), cells = {}, Q = 18, out = {}, B = list.map(function (s) { return D.box([s]); });
    var root = function (i) { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    list.forEach(function (s, i) {
      for (var k = 0; k < s.p.length; k += 4) {
        var X = Math.floor(s.p[k] / Q), Y = Math.floor(s.p[k + 1] / Q);
        for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) { var o = cells[(X + a) + "," + (Y + b)]; if (o !== undefined) up[root(i)] = root(o); }
        cells[X + "," + Y] = i;
      }
    });
    B.forEach(function (a, i) { B.forEach(function (b, j) { if (i !== j && a[0] > b[0] && a[1] > b[1] && a[2] < b[2] && a[3] < b[3]) up[root(i)] = root(j); }); });
    list.forEach(function (s, i) { (out[root(i)] = out[root(i)] || []).push(s); });
    return Object.keys(out).map(function (k) { return out[k]; });
  };
})(window.DD);
