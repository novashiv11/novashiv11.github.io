// world: six places painted by code, in layers that slide against each other, with weather in front
(function (D) {
  "use strict";
  var TAU = D.TAU, rnd = D.rnd, W = D.world = { place: "city", kind: "" }, far = null, near = null, base = null, flakes = [], seed = 1, WIDE = 1.16;
  // sky from top to horizon, far shapes, near shapes, ground, light
  var P = W.P = {
    city: { sky: ["#0B0E1A", "#2A1B5E", "#B0407F"], far: "#33246B", near: "#1C1647", land: "#130F33", lit: "#FFC45E", drift: "car" },
    forest: { sky: ["#07131A", "#0D3A44", "#3E9A6B"], far: "#14504C", near: "#0C3537", land: "#08231F", lit: "#B8FF7A", drift: "firefly" },
    sea: { sky: ["#0A1230", "#0C3C78", "#1EA0B4"], far: "#125A8C", near: "#0D3F6E", land: "#0A2A50", lit: "#FF8FB1", drift: "bubble" },
    moon: { sky: ["#05060F", "#171A44", "#4A4C9A"], far: "#3B3E7E", near: "#2A2C60", land: "#1D1F49", lit: "#9FD8FF", drift: "star" },
    cave: { sky: ["#0E0716", "#33124E", "#7A2F8F"], far: "#4C1F6E", near: "#2F1149", land: "#1E0A30", lit: "#6FF2E4", drift: "spark" },
    hills: { sky: ["#141033", "#5A2B7E", "#FF8F6B"], far: "#A3487E", near: "#6C2C6A", land: "#401A4C", lit: "#FFE07A", drift: "petal" } };
  function sheet(w, h) { var c = document.createElement("canvas"), x = c.getContext("2d"), k = Math.min(D.dpr, 1.5); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); x.setTransform(k, 0, 0, k, 0, 0); return [c, x]; }
  function glow(x, X, Y, r, c, a) { var z = x.createRadialGradient(X, Y, 0, X, Y, r); z.addColorStop(0, c); z.addColorStop(1, c + "00"); x.globalAlpha = a; x.fillStyle = z; x.fillRect(X - r, Y - r, r * 2, r * 2); x.globalAlpha = 1; }

  // one shape standing at X on the ground f; l = 0 far, 1 near
  var DRAW = {
    city: function (x, p, X, f, l, n) {
      var w = (l ? 70 : 48) * (.7 + rnd(n) * .8), h = D.H * (l ? .2 : .38) * (.45 + rnd(n + 7) * .7); x.fillRect(X, f - h, w, h); if (rnd(n + 3) > .5) x.fillRect(X + w / 2 - 2, f - h - 30, 4, 30); else { x.beginPath(); x.arc(X + w / 2, f - h, w / 2, Math.PI, TAU); x.fill(); }
      x.fillStyle = p.lit; for (var a = X + 9; a < X + w - 10; a += 14) for (var b = f - h + 14; b < f - 12; b += 18) if (rnd(a * 3 + b) > .55) { x.globalAlpha = .35 + rnd(a + b) * .6; x.fillRect(a, b, 6, 8); } x.globalAlpha = 1; return w + 6; },
    forest: function (x, p, X, f, l, n) {
      var h = D.H * (l ? .24 : .4) * (.6 + rnd(n) * .6), w = h * .5; x.fillRect(X + w / 2 - w * .06, f - h * .5, w * .12, h * .5); for (var i = 0; i < 3; i++) { x.beginPath(); x.ellipse(X + w / 2, f - h * (.42 + i * .2), w * (.5 - i * .11), h * .17, 0, 0, TAU); x.fill(); }
      if (l && rnd(n + 9) > .4) { var m = X + w, s = 10 + rnd(n) * 12; x.fillStyle = "#F5F0E4"; x.fillRect(m - 3, f - s, 6, s); glow(x, m, f - s, s * 3, p.lit, .5); x.fillStyle = p.lit; x.beginPath(); x.arc(m, f - s, s * .8, Math.PI, TAU); x.fill(); } return w * (l ? 1.1 : .75); },
    sea: function (x, p, X, f, l, n) {
      var h = D.H * (l ? .2 : .32) * (.5 + rnd(n) * .8), w = 40 + rnd(n + 2) * 50; x.lineCap = "round"; x.strokeStyle = x.fillStyle; for (var i = 0; i < 4; i++) { x.lineWidth = l ? 15 : 11; var q = X + w * (i / 3), z = h * (.55 + rnd(n + i) * .5); x.beginPath(); x.moveTo(X + w / 2, f + 6); x.quadraticCurveTo(q, f - z * .4, q + Math.sin(i + n) * 16, f - z); x.stroke(); if (l) { x.fillStyle = p.lit; x.globalAlpha = .8; x.beginPath(); x.arc(q + Math.sin(i + n) * 16, f - z, 6, 0, TAU); x.fill(); x.globalAlpha = 1; } } return w + 26; },
    moon: function (x, p, X, f, l, n) {
      var w = (l ? 170 : 260) * (.7 + rnd(n) * .7), h = D.H * (l ? .09 : .2) * (.6 + rnd(n + 4)); x.beginPath(); x.moveTo(X, f + 4); x.quadraticCurveTo(X + w * .2, f - h, X + w * .5, f - h); x.quadraticCurveTo(X + w * .8, f - h, X + w, f + 4); x.fill(); if (l) { x.fillStyle = "#1D1F49"; x.beginPath(); x.ellipse(X + w * .5, f - h * .5, w * .16, h * .14, 0, 0, TAU); x.fill(); if (rnd(n + 1) > .5) { glow(x, X + w * .7, f - h - 6, 40, p.lit, .7); x.fillStyle = p.lit; x.beginPath(); x.arc(X + w * .7, f - h * .84, 5, 0, TAU); x.fill(); } } return w * .8; },
    cave: function (x, p, X, f, l, n) {
      var w = 34 + rnd(n) * 44, h = D.H * (l ? .2 : .34) * (.4 + rnd(n + 5) * .8); if (rnd(n + 8) > .5) { x.beginPath(); x.moveTo(X, -4); x.lineTo(X + w / 2, h * .9); x.lineTo(X + w, -4); x.fill(); }
      if (rnd(n + 2) > .55) { glow(x, X + w / 2, f - h * .5, h * .7, p.lit, .3); x.fillStyle = p.lit; x.globalAlpha = l ? .8 : .4; } x.beginPath(); x.moveTo(X + w * .1, f + 4); x.lineTo(X + w * .3, f - h * .8); x.lineTo(X + w * .55, f - h); x.lineTo(X + w * .9, f + 4); x.fill(); x.globalAlpha = 1; return w + 10; },
    hills: function (x, p, X, f, l, n) {
      var w = (l ? 260 : 380) * (.7 + rnd(n) * .6), h = D.H * (l ? .12 : .27) * (.7 + rnd(n + 4) * .5); x.beginPath(); x.moveTo(X, f + 4); x.bezierCurveTo(X + w * .25, f - h * 1.25, X + w * .75, f - h * 1.25, X + w, f + 4); x.fill();
      if (l) for (var i = 0; i < 2; i++) { var q = X + w * (.35 + i * .3), t = f - h * .9, s = 15 + rnd(n + i) * 14; x.strokeStyle = "#F5F0E4"; x.lineWidth = 4; x.beginPath(); x.moveTo(q, t + 6); x.lineTo(q, t - 42); x.stroke(); x.fillStyle = i ? p.lit : "#FF6FB5"; x.beginPath(); x.arc(q, t - 50, s, 0, TAU); x.fill(); x.strokeStyle = "#FFFFFF88"; x.lineWidth = 3; x.beginPath(); x.arc(q, t - 50, s * .5, 0, 4); x.stroke(); } return w * .72; } };

  function layer(l) {
    var p = P[W.place], w = D.W * WIDE, c = sheet(w, D.H), x = c[1], f = D.floor(); for (var X = -50, n = seed * 31 + l * 97; X < w; n++) { x.fillStyle = l ? p.near : p.far; X += DRAW[W.place](x, p, X, f, l, n); }
    x.globalCompositeOperation = "source-atop"; var fog = x.createLinearGradient(0, f - D.H * .4, 0, f); fog.addColorStop(0, p.sky[2] + "00"); fog.addColorStop(1, p.sky[2] + (l ? "2A" : "55")); x.fillStyle = fog; x.fillRect(0, 0, w, f); return c[0];
  }
  W.set = function (place, n, gap) {
    W.place = place; seed = n || seed; var p = P[place], c = sheet(D.W, D.H), x = c[1], f = D.floor(), s = x.createLinearGradient(0, 0, 0, f), i; s.addColorStop(0, p.sky[0]); s.addColorStop(.28, p.sky[0]); s.addColorStop(.66, p.sky[1]); s.addColorStop(1, p.sky[2]); x.fillStyle = s; x.fillRect(0, 0, D.W, D.H);
    if (place !== "sea" && place !== "cave") { for (i = 0; i < D.W * D.H / 7000; i++) { x.globalAlpha = .2 + rnd(i + seed) * .7; x.fillStyle = "#fff"; x.beginPath(); x.arc(rnd(i * 3 + seed) * D.W, rnd(i * 7 + 2) * f * .7, .6 + rnd(i) * 1.1, 0, TAU); x.fill(); } x.globalAlpha = 1;
      var mx = D.W * (.3 + rnd(seed) * .35), my = f * .36, r = Math.min(D.W, D.H) * .075; glow(x, mx, my, r * 4, p.lit, .4); x.fillStyle = p.lit; x.beginPath(); x.arc(mx, my, r, 0, TAU); x.fill(); x.fillStyle = p.sky[1]; x.globalAlpha = .25; x.beginPath(); x.arc(mx - r * .3, my + r * .1, r * .24, 0, TAU); x.arc(mx + r * .35, my - r * .3, r * .16, 0, TAU); x.fill(); x.globalAlpha = 1;
      if (place === "moon") { x.strokeStyle = "#FFFFFFAA"; x.lineWidth = 4; x.beginPath(); x.ellipse(mx, my, r * 1.9, r * .45, -.3, 0, TAU); x.stroke(); } }
    if (place === "sea") for (i = 0; i < 6; i++) { x.globalAlpha = .07; x.fillStyle = "#fff"; x.beginPath(); x.moveTo(D.W * i / 5 - 40, 0); x.lineTo(D.W * i / 5 + 30, 0); x.lineTo(D.W * i / 5 + 190, f); x.lineTo(D.W * i / 5 + 20, f); x.fill(); x.globalAlpha = 1; }
    base = c[0]; far = layer(0); near = layer(1); W.gap = gap || null; flakes = []; for (i = 0; i < Math.min(46, D.W / 22); i++) flakes.push({ x: rnd(i * 5 + seed) * D.W, y: rnd(i * 9 + 1) * f, s: .4 + rnd(i * 3), n: i });
  };
  // a small look into another place, for a door
  W.peek = function (g, place, X, f, w, n) { var p = P[place], H = D.H, x = X - 20; D.H = w * 1.5; try { for (var i = 0; x < X + w && i < 40; i++) { g.fillStyle = p.near; x += DRAW[place](g, p, x, f, 0, n * 13 + i); } } finally { D.H = H; } g.globalAlpha = 1; g.fillStyle = p.land; g.fillRect(X, f, w, w); g.fillStyle = p.lit; g.fillRect(X, f - 1, w, 4); };
  function drift(g, t, dt) {
    var p = P[W.place], f = D.floor(); g.fillStyle = p.lit;
    flakes.forEach(function (o) {
      var a = .75, r = 2 + o.s * 2; if (p.drift === "bubble") { o.y -= 34 * o.s * dt; o.x += Math.sin(t * 2 + o.n) * .4; g.strokeStyle = "#CFF6FF"; g.globalAlpha = .6; g.lineWidth = 1.5; g.beginPath(); g.arc(o.x, o.y, 3 + o.s * 6, 0, TAU); g.stroke(); if (o.y < -10) o.y = f; return; }
      if (p.drift === "petal") { o.y += 26 * o.s * dt; o.x += Math.sin(t + o.n) * .8; if (o.y > f) o.y = -5; } else if (p.drift === "firefly") { o.x += Math.sin(t * .8 + o.n * 2) * .7; o.y += Math.cos(t * .7 + o.n) * .5; a = .5 + .5 * Math.sin(t * 2 + o.n); if (o.y < f * .35) return; } else if (p.drift === "car") { if (o.n > 9) return; o.x += (o.n % 2 ? 1 : -1) * (60 + 70 * o.s) * dt; if (o.x > D.W + 30) o.x = -30; if (o.x < -30) o.x = D.W + 30; var y = f * (.62 + o.n % 5 * .045); g.globalAlpha = .5; g.fillRect(o.x, y, 20, 2); g.globalAlpha = 1; g.beginPath(); g.arc(o.x + (o.n % 2 ? 20 : 0), y + 1, 2.6, 0, TAU); g.fill(); return; } else a = .3 + .5 * Math.abs(Math.sin(t * (.6 + o.s) + o.n));
      g.globalAlpha = Math.max(0, a); g.beginPath(); g.arc(o.x, o.y, r, 0, TAU); g.fill(); }); g.globalAlpha = 1;
  }
  // at = where the hero is, 0 to 1: the layers slide a little the other way
  W.paint = function (g, t, dt, at) {
    if (!base) return; var s = D.W * (WIDE - 1), p = P[W.place], f = D.floor(); g.drawImage(base, 0, 0, D.W, D.H); g.drawImage(far, -s * .35 * at, 0, D.W * WIDE, D.H); drift(g, t, dt); g.drawImage(near, -s * at, 0, D.W * WIDE, D.H);
    var land = function (a, b) { var z = g.createLinearGradient(0, f, 0, D.H); z.addColorStop(0, p.near); z.addColorStop(.25, p.land); z.addColorStop(1, "#0B0E1A"); g.fillStyle = z; g.fillRect(a, f, b - a, D.H - f); g.fillStyle = p.lit; g.fillRect(a, f - 1, b - a, 5); g.globalAlpha = .25; g.fillRect(a, f + 4, b - a, 5); g.globalAlpha = 1; };
    if (W.gap) { g.fillStyle = "#05060C"; g.fillRect(W.gap[0], f, W.gap[1] - W.gap[0], D.H - f); land(-2, W.gap[0]); land(W.gap[1], D.W + 2); } else land(-2, D.W + 2);
  };
})(window.DD);
