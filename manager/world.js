// World: the endless place ShivOps opens on. Drawn by code only: no images, no libraries.
// A seed makes every tile (roads, water, parks, buildings), so it never ends and every load gives new ground.
// The places (HQ, Map, Quests, Dak, You, Codex) keep their positions, so the way to them never changes.
// WORLD(root, { places, onEnter, seed }) -> { set(id, {value, n, tone}), reseed(), go(id), pause(), play(), state() }
(function () {
  "use strict";
  var HW = 32, HH = 16, B = 8, PI2 = Math.PI * 2;
  var MOODS = [
    { name: "Clear night", bg: "#0A0C12", land: "#151A24", road: "#232938", park: "#14271F", water: "#10263B", wave: "#2B5F8C", tree: "#2C6B4A", wall: [[52, 62, 88], [44, 54, 80], [66, 60, 86]], lit: "#FFD48A" },
    { name: "Dusk", bg: "#130E18", land: "#211A28", road: "#342A3B", park: "#252A22", water: "#2A2240", wave: "#A8628F", tree: "#5B6B3C", wall: [[92, 62, 82], [78, 58, 88], [104, 72, 72]], lit: "#FFB86B" },
    { name: "Aurora", bg: "#07100F", land: "#101D1D", road: "#1D2E30", park: "#123026", water: "#0C2E36", wave: "#3FBF9C", tree: "#2F8B66", wall: [[40, 76, 84], [48, 66, 92], [38, 84, 74]], lit: "#C9FFE3" },
    { name: "First snow", bg: "#0D1118", land: "#2A313D", road: "#1C222D", park: "#343D49", water: "#1A3247", wave: "#7FB4D8", tree: "#8FA6B5", wall: [[70, 80, 100], [84, 88, 106], [62, 76, 98]], lit: "#FFE0A3" }];
  var TONE = { pink: "#FF4FA3", blue: "#5CB8FF", green: "#3FE08C", amber: "#F5B041", quiet: "#A8A49A", red: "#FF6B5E" };
  var mod = function (a, n) { return ((a % n) + n) % n; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var rgb = function (c, k) { return "rgb(" + c.map(function (v) { return Math.round(clamp(v * k, 0, 255)); }) + ")"; };

  window.WORLD = function (root, opt) {
    var D = document, still = !!opt.still, calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    var cv = D.createElement("canvas"), g = cv.getContext("2d"), tags = D.createElement("div"), say = D.createElement("p");
    cv.className = "wd-cv"; cv.tabIndex = 0; cv.setAttribute("role", "application");
    cv.setAttribute("aria-label", "World. Arrow keys or W A S D to walk, Enter to go in, 1 to 6 to travel, R for new ground.");
    tags.className = "wd-tags"; say.className = "wd-say"; say.setAttribute("role", "status");
    if (still) { cv.tabIndex = -1; cv.removeAttribute("role"); cv.removeAttribute("aria-label"); cv.setAttribute("aria-hidden", "true"); }
    root.append(cv, tags, say);
    var seed, mood, W = 0, H = 0, dpr = 1, spr = {}, born = 0, on = false, raf = 0, last = 0, clock = 0, seen = 0;
    var me = { x: 8, y: 5, dir: -1, step: 0 }, dog = { x: 8.7, y: 4.4 }, cam = { x: 0, y: 40, z: 1 }, base = 1, fitted = true, roof = opt.top || 12, path = [], goal = null, keys = {}, follow = false, near = null;
    var P = opt.places.map(function (p) { return { id: p.id, name: p.name, value: p.value || "", n: p.n || 0, of: p.of || 0, tone: p.tone || "quiet", x: p.at[0] * B + 4, y: p.at[1] * B + 4 }; });
    var byTile = {}, byBlock = {}; P.forEach(function (p) { byTile[p.x + "," + p.y] = p; byBlock[(p.x - 4) / B + "," + (p.y - 4) / B] = p; });

    // ---- ground: a hash per tile, smooth noise for regions ----
    function rnd(x, y, k) { var h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed + k * 7919, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
    function noise(x, y, k) { var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
      var a = rnd(i, j, k), b = rnd(i + 1, j, k), c = rnd(i, j + 1, k), d = rnd(i + 1, j + 1, k); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
    // kind: 0 road, 1 water, 2 park, 3 land, 4 plaza; h = building height, t = tree
    function tile(x, y) {
      if (!mod(x, B) || !mod(y, B)) return { k: 0 };
      if (byBlock[Math.floor(x / B) + "," + Math.floor(y / B)]) return { k: 4 };
      var n = noise(x / 19, y / 19, 1), r = rnd(x, y, 2);
      if (n < .3) return { k: 1 };
      if (n < .47) return { k: 2, t: r < .34 ? 1 + Math.floor(r * 9) % 3 : 0 };
      var up = noise(x / 13, y / 13, 3); if (r < .42) return { k: 3, t: r < .05 ? 1 : 0 };
      return { k: 3, h: 1 + Math.floor(up * up * 7 + r * 1.6), c: Math.floor(rnd(x, y, 4) * 3), v: Math.floor(rnd(x, y, 5) * 3) };
    }
    function solid(x, y) { var a = tile(Math.round(x), Math.round(y)); if (a.k === 1 || a.h) return true; return P.some(function (p) { return Math.abs(p.x - x) < 1.7 && Math.abs(p.y - y) < 1.7; }); }

    // ---- sprites: each shape is drawn once, then stamped ----
    function sprite(key, w, h, draw) { if (spr[key]) return spr[key]; var s = 1.5 * dpr, c = D.createElement("canvas"); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); var q = c.getContext("2d"); q.scale(s, s); draw(q, w, h); return spr[key] = { c: c, w: w, h: h }; }
    function poly(q, pts, fill) { q.beginPath(); pts.forEach(function (p, i) { i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]); }); q.closePath(); q.fillStyle = fill; q.fill(); }
    // a box standing on (cx, cy = centre of its base), half width r in tiles, height z in px
    function box(q, cx, cy, r, z, col, lit, vary) {
      var w = HW * r * 2, h = HH * r * 2, a = w / 2, b = h / 2, L = rgb(col, .72), R = rgb(col, .48), T = rgb(col, 1.12);
      poly(q, [[cx - a, cy], [cx, cy + b], [cx, cy + b - z], [cx - a, cy - z]], L); poly(q, [[cx + a, cy], [cx, cy + b], [cx, cy + b - z], [cx + a, cy - z]], R);
      poly(q, [[cx, cy - b - z], [cx + a, cy - z], [cx, cy + b - z], [cx - a, cy - z]], T);
      if (!lit) return; q.fillStyle = lit;
      for (var f = 0; f * 13 + 14 < z; f++) for (var s = 0; s < 4; s++) { if ((f * 5 + s * 3 + vary * 7) % 5 > 1) continue;
        var u = (s % 2 + .5) / 2.2 + .06, side = s < 2 ? -1 : 1, px = cx + side * a * (1 - u), py = cy + b * u - 9 - f * 13; q.globalAlpha = side < 0 ? .95 : .6;
        q.beginPath(); q.moveTo(px, py); q.lineTo(px - side * 5, py + 2.5); q.lineTo(px - side * 5, py - 3); q.lineTo(px, py - 5.5); q.fill(); } q.globalAlpha = 1; }
    function ground(k) { return sprite("g" + k, 66, 34, function (q) { poly(q, [[33, .5], [65.5, 17], [33, 33.5], [.5, 17]], [mood.road, mood.water, mood.park, mood.land, "#1F2636"][k]); }); }
    function block(t) { var z = t.h * 17; return sprite("b" + t.h + t.c + t.v, 60, z + 34, function (q, w, h) { box(q, 30, h - 16, .43, z, mood.wall[t.c], mood.lit, t.v); if (t.h > 4) { q.fillStyle = "#FF6B5E"; q.fillRect(29, 2, 2, 5); } }); }
    function tree(v) { return sprite("t" + v, 34, 46, function (q, w, h) { q.fillStyle = "#3A2D28"; q.fillRect(15.5, h - 14, 3, 9); q.fillStyle = mood.tree; for (var i = 0; i < 3; i++) { var y = h - 13 - i * (6 + v), r = 11 - i * 3; q.globalAlpha = .8 + i * .1; q.beginPath(); q.moveTo(17, y - 15); q.lineTo(17 + r, y); q.lineTo(17 - r, y); q.fill(); } q.globalAlpha = 1; }); }

    // ---- places: each one is a shape that shows its own live number ----
    function glow(x, y, r, c, a) { var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, "transparent"); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
    function place(p, x, y) {
      var c = TONE[p.tone] || TONE.quiet, beat = calm ? .5 : .5 + .5 * Math.sin(clock * 2.4), i, a;
      glow(x, y, 130, c, .2 + .08 * beat);
      if (p.id === "hq") { box(g, x, y, 1.25, 26, [48, 58, 84], mood.lit, 1); box(g, x, y - 26, .72, 92, [62, 76, 112], mood.lit, 2); box(g, x, y - 118, .95, 12, [78, 94, 138]);
        g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - 142, 26, 10, 0, 0, PI2); g.stroke();
        for (i = 0; i < Math.min(p.n, 6); i++) { a = clock * .7 + i * PI2 / Math.min(p.n, 6); g.fillStyle = TONE.blue; g.beginPath(); g.arc(x + Math.cos(a) * 60, y - 96 + Math.sin(a) * 20, 4, 0, PI2); g.fill(); } }
      else if (p.id === "map") for (i = 0; i < (p.of || 6); i++) { a = i / (p.of || 6) * PI2 - 2.2; var mx = x + Math.cos(a) * 58, my = y + Math.sin(a) * 29, done = i < p.n; box(g, mx, my, .3, 16 + i * 11, done ? [44, 150, 98] : [58, 66, 88]); if (i === p.n) glow(mx, my - 16 - i * 11, 24, TONE.pink, .5 + .4 * beat); }
      else if (p.id === "quests") { box(g, x - 38, y - 19, .42, 88, [112, 58, 98]); box(g, x + 38, y + 19, .42, 88, [112, 58, 98]); poly(g, [[x - 52, y - 108], [x + 52, y - 56], [x + 52, y - 78], [x - 52, y - 130]], "#7C3D6B");
        for (i = 0; i < Math.min(p.n, 7); i++) { var fx = x - 45 + i * 15, fy = y - 123 + i * 7.5; g.fillStyle = TONE.pink; g.fillRect(fx, fy - 20, 1.6, 20); poly(g, [[fx + 1, fy - 20], [fx + 12, fy - 16 + beat * 2], [fx + 1, fy - 11]], TONE.pink); } }
      else if (p.id === "dak") { box(g, x, y, 1.1, 40, [128, 62, 52], mood.lit, 1); poly(g, [[x - 74, y - 38], [x, y - 82], [x + 74, y - 38], [x, y - 1]], "#9A4A3E"); poly(g, [[x - 74, y - 38], [x, y - 82], [x, y - 1]], "#B25B4B");
        for (i = 0; i < Math.min(p.n, 5); i++) { var ly = y - 92 - i * 13 - beat * 4; g.fillStyle = "#F3EFE6"; g.fillRect(x - 9, ly, 18, 11); g.strokeStyle = "#B25B4B"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 9, ly); g.lineTo(x, ly + 6); g.lineTo(x + 9, ly); g.stroke(); } }
      else if (p.id === "you") { box(g, x, y, .95, 34, [92, 78, 62], "#FFD48A", 1); poly(g, [[x - 66, y - 32], [x, y - 80], [x + 66, y - 32], [x, y + 1]], "#5B4A74"); poly(g, [[x - 66, y - 32], [x, y - 80], [x, y + 1]], "#735E90"); box(g, x + 26, y - 46, .16, 26, [92, 78, 62]);
        if (!calm) for (i = 0; i < 3; i++) { a = (clock * .35 + i / 3) % 1; g.globalAlpha = .3 * (1 - a); g.fillStyle = "#F3EFE6"; g.beginPath(); g.arc(x + 26 + Math.sin(a * 5) * 6, y - 74 - a * 40, 3 + a * 7, 0, PI2); g.fill(); } g.globalAlpha = 1; }
      else if (p.id === "apps") [[0, -26, .4, 62, 0], [-50, 0, .42, 44, 1], [50, 0, .42, 84, 2], [0, 27, .44, 34, 0]].forEach(function (b, k) { box(g, x + b[0], y + b[1], b[2], b[3], mood.wall[b[4]], mood.lit, k); });
      else if (p.id === "walk") { for (i = 0; i < 7; i++) { g.fillStyle = "#8E8778"; g.globalAlpha = .45 + i * .08; g.beginPath(); g.ellipse(x + Math.sin(i * 1.1) * 24, y + 40 - i * 13, 10 - i * .6, 5 - i * .3, 0, 0, PI2); g.fill(); } g.globalAlpha = 1;
        g.fillStyle = "#6B4B38"; g.fillRect(x - 3, y - 108, 6, 76); poly(g, [[x - 4, y - 104], [x + 40, y - 104], [x + 52, y - 94], [x + 40, y - 84], [x - 4, y - 84]], "#9A6E4C"); poly(g, [[x + 4, y - 78], [x - 34, y - 78], [x - 46, y - 69], [x - 34, y - 60], [x + 4, y - 60]], "#7E583E"); }
      else if (p.id === "pulse") { box(g, x, y, .7, 14, [48, 58, 84]); g.strokeStyle = "#8C97B8"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 24, y - 14); g.lineTo(x, y - 142); g.lineTo(x + 24, y - 14); for (i = 0; i < 5; i++) { a = 22 - i * 4.2; g.moveTo(x - a, y - 24 - i * 23); g.lineTo(x + a - 4, y - 46 - i * 23); g.moveTo(x + a, y - 24 - i * 23); g.lineTo(x - a + 4, y - 46 - i * 23); } g.stroke();
        g.strokeStyle = TONE.blue; g.lineWidth = 2; for (i = 0; i < 2; i++) { g.globalAlpha = .75 - i * .35; g.beginPath(); g.arc(x, y - 142, 14 + i * 11, -.9, .9); g.moveTo(x + Math.cos(2.24) * (14 + i * 11), y - 142 + Math.sin(2.24) * (14 + i * 11)); g.arc(x, y - 142, 14 + i * 11, 2.24, 4.04); g.stroke(); } g.globalAlpha = 1; g.fillStyle = TONE.blue; g.beginPath(); g.arc(x, y - 142, 4.5, 0, PI2); g.fill(); }
      else if (p.id === "plan") { box(g, x - 8, y, 1, 58, [62, 72, 100], mood.lit, 3); box(g, x - 8, y - 58, .86, 26, [44, 52, 74]); g.strokeStyle = "#C9A15A"; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 50, y + 6); g.lineTo(x + 50, y - 136); g.moveTo(x + 66, y - 126); g.lineTo(x - 48, y - 126); g.moveTo(x + 50, y - 142); g.lineTo(x - 30, y - 126); g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 26, y - 126); g.lineTo(x - 26, y - 102); g.stroke(); g.fillStyle = "#C9A15A"; g.fillRect(x - 33, y - 102, 14, 9); }
      else if (p.id === "soul") { box(g, x, y, 1.05, 18, [58, 48, 92]); box(g, x, y - 18, .6, 20, [78, 64, 124]); glow(x, y - 84, 78, "#8A7DFF", .55); g.fillStyle = "#8A7DFF"; g.beginPath(); g.arc(x, y - 84, 26, 0, PI2); g.fill(); g.fillStyle = "#CFC8FF"; g.beginPath(); g.arc(x - 7, y - 92, 9, 0, PI2); g.fill(); g.strokeStyle = "#B7ADFF"; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y - 84, 46, 14, -.25, 0, PI2); g.stroke(); }
      else { box(g, x, y, 1.2, 16, [70, 76, 100]); for (i = 0; i < 5; i++) box(g, x - 44 + i * 22, y - 12 - Math.abs(i - 2) * -2, .15, 50, [170, 164, 146]); box(g, x, y - 62, 1.1, 10, [96, 102, 130]); glow(x, y - 86, 34, TONE.blue, .35 + .2 * beat); poly(g, [[x - 20, y - 92], [x, y - 84], [x + 20, y - 92], [x + 20, y - 106], [x, y - 98], [x - 20, y - 106]], "#CFE6FF"); }
    }
    function person(x, y) { var b = path.length || moving() ? Math.sin(me.step * 11) * 3 : 0; g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.ellipse(x, y, 11, 5, 0, 0, PI2); g.fill();
      g.strokeStyle = "#1B1F2A"; g.lineWidth = 4.5; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 2.5, y - 11); g.lineTo(x - 2.5 + b, y - 1); g.moveTo(x + 2.5, y - 11); g.lineTo(x + 2.5 - b, y - 1); g.stroke();
      g.fillStyle = TONE.pink; g.beginPath(); g.roundRect(x - 7, y - 27, 14, 18, 6); g.fill(); g.fillStyle = "#C98F68"; g.beginPath(); g.arc(x, y - 32, 6, 0, PI2); g.fill(); g.fillStyle = "#15171E"; g.beginPath(); g.arc(x, y - 34, 6, Math.PI, 0); g.fill(); }
    function pup(x, y) { var d = me.dir, b = path.length || moving() ? Math.sin(me.step * 15) * 2 : 0; g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.ellipse(x, y, 10, 4, 0, 0, PI2); g.fill(); g.strokeStyle = "#D9A25F"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 5, y - 7); g.lineTo(x - 5 + b, y); g.moveTo(x + 5, y - 7); g.lineTo(x + 5 - b, y); g.moveTo(x - 7 * d, y - 11); g.lineTo(x - 12 * d, y - 17 + b); g.stroke();
      g.fillStyle = "#E3B06E"; g.beginPath(); g.roundRect(x - 8, y - 14, 16, 8, 4); g.fill(); g.beginPath(); g.arc(x + 9 * d, y - 16, 5, 0, PI2); g.fill(); g.fillStyle = "#8A5C2E"; g.fillRect(x + 6 * d - 1.5, y - 21, 3, 6); }

    // ---- view ----
    var sx = function (x, y) { return ((x - y) * HW - cam.x) * cam.z + W / 2; }, sy = function (x, y) { return ((x + y) * HH - cam.y) * cam.z + H * .54; };
    var back = function (px, py) { var a = ((px - W / 2) / cam.z + cam.x) / HW, b = ((py - H * .54) / cam.z + cam.y) / HH; return [(a + b) / 2, (b - a) / 2]; };
    var moving = function () { return keys.u || keys.d || keys.l || keys.r; };
    function draw() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = mood.bg; g.fillRect(0, 0, W, H);
      g.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (W / 2 - cam.x * cam.z), dpr * (H * .54 - cam.y * cam.z));
      var x0 = cam.x - W / 2 / cam.z - 40, x1 = cam.x + W / 2 / cam.z + 40, y0 = cam.y - H * .54 / cam.z - 20, y1 = cam.y + H * .46 / cam.z + 200;
      var s0 = Math.floor(y0 / HH), s1 = Math.ceil(y1 / HH), d0 = Math.floor(x0 / HW), d1 = Math.ceil(x1 / HW), s, d, tall = [], age = clock - born;
      for (s = s0; s <= s1; s++) for (d = d0 + (mod(d0, 2) !== mod(s, 2) ? 1 : 0); d <= d1; d += 2) {
        var x = (s + d) / 2, y = (s - d) / 2, px = d * HW, py = s * HH, r = calm ? 1 : clamp((age * 26 - Math.hypot(x - me.x, y - me.y)) / 5, 0, 1); if (r <= 0) continue;
        var t = tile(x, y), dy = (1 - r) * (1 - r) * 60; g.globalAlpha = r; g.drawImage(ground(t.k).c, px - 33, py - 17 + dy, 66, 34);
        if (t.k === 1 && !calm) { var q = Math.sin(clock * 1.3 + x * .9 + y * 1.7); if (q > .72) { g.globalAlpha = (q - .72) * 2 * r; g.fillStyle = mood.wave; g.fillRect(px - 9, py, 18, 1.6); } }
        if (t.k === 0 && mod(x + y, 2) === 0 && mod(x, B) + mod(y, B)) { g.globalAlpha = .28 * r; g.fillStyle = "#F3EFE6"; g.fillRect(px - 2, py - 1, 4, 2); }
        var p = byTile[x + "," + y]; if (t.h || t.t || p) tall.push([s, px, py, r, t, p]);
      }
      g.globalAlpha = 1;
      var ps = me.x + me.y, ds = dog.x + dog.y, wp = false, wd = false;
      var mine = function (lim) { if (!wd && ds < lim) { wd = true; pup((dog.x - dog.y) * HW, (dog.x + dog.y) * HH); } if (!wp && ps < lim) { wp = true; person((me.x - me.y) * HW, (me.x + me.y) * HH); } };
      if (goal) { g.strokeStyle = TONE.pink; g.globalAlpha = .8; g.lineWidth = 2; g.beginPath(); g.ellipse((goal[0] - goal[1]) * HW, (goal[0] + goal[1]) * HH, 15, 7.5, 0, 0, PI2); g.stroke(); g.globalAlpha = 1; }
      tall.forEach(function (o) { mine(o[0]); var k = o[3], t = o[4]; if (o[5]) { if (k > .4) place(o[5], o[1], o[2]); return; }
        var i = t.h ? block(t) : tree(t.t), front = o[0] > ps && o[0] < ps + 9 && Math.abs(o[1] - (me.x - me.y) * HW) < 44 && t.h > 1; // a building in front of you turns to glass
        g.globalAlpha = front ? .28 : k; g.drawImage(i.c, 0, 0, i.c.width, i.c.height * k, o[1] - i.w / 2, o[2] + (t.h ? 16 : 6) - i.h * k, i.w, i.h * k); g.globalAlpha = 1; });
      mine(Infinity);
      // calm ground for the header words: the city sinks into the sky colour behind them (no box), and is clear again just under the header
      if (opt.head) { g.setTransform(dpr, 0, 0, dpr, 0, 0); var end = roof + 56, f = g.createLinearGradient(0, 0, 0, end); f.addColorStop(0, mood.bg); f.addColorStop((roof - 14) / end, mood.bg + "E6"); f.addColorStop((roof + 14) / end, mood.bg + "80"); f.addColorStop(1, mood.bg + "00"); g.fillStyle = f; g.fillRect(0, 0, W, end); }
      label();
    }
    // how high above its base a place reaches (letters and stage towers grow with their number), so its sign stands on top of it
    function height(p) { return { hq: 160, quests: 156, you: 104, codex: 122, apps: 110, walk: 112, pulse: 172, plan: 146, soul: 118, dak: Math.max(104, 88 + 13 * Math.min(p.n, 5)), map: Math.max(108, 40 + 11 * (p.of || 6)) }[p.id] || 100; }
    // the opening view: every place with its sign, between the header and the bottom edge
    var SIGN = 48, FOOT = 26;
    function reach() { var t = Infinity, b = -Infinity; P.forEach(function (p) { var y = (p.x + p.y) * HH; t = Math.min(t, y - height(p)); b = Math.max(b, y + FOOT); }); return [t, b]; }
    // name tags are real buttons; a place off screen waits at the edge, in its direction
    function label() { var top = roof, bot = opt.bottom || 12;
      P.forEach(function (p) { var w = p.w || (p.w = p.el.offsetWidth), h = p.hh || (p.hh = p.el.offsetHeight), up = height(p);
        var x = sx(p.x, p.y), y = sy(p.x, p.y) - up * cam.z - h / 2, X = clamp(x, w / 2 + 8, W - w / 2 - 8), Y = clamp(y, top + h / 2, H - bot - h / 2), off = Math.abs(X - x) > w / 2 + 6 || Math.abs(Y - y) > 60;
        p.X = X; p.Y = Y; p.off = off; });
      // tags never cover each other: push the later one down (or up at the bottom edge)
      var L = P.slice().sort(function (a, b) { return a.Y - b.Y; }); for (var pass = 0; pass < 3; pass++) for (var i = 0; i < L.length; i++) for (var j = 0; j < i; j++) { var a = L[j], b = L[i]; if (Math.abs(a.X - b.X) < (a.w + b.w) / 2 + 6 && Math.abs(a.Y - b.Y) < (a.hh + b.hh) / 2 + 6) { b.Y = a.Y + (a.hh + b.hh) / 2 + 6; if (b.Y > H - bot - b.hh / 2) { b.Y = H - bot - b.hh / 2; a.Y = b.Y - (a.hh + b.hh) / 2 - 6; } } }
      // a low screen (a phone on its side) has no room to stack them: a tag that still covers another goes to the nearest free place, beside it if need be
      var hits = function (a, x, y) { return L.filter(function (b) { return b !== a && b.set && Math.abs(b.X - x) < (a.w + b.w) / 2 + 5 && Math.abs(b.Y - y) < (a.hh + b.hh) / 2 + 5; }); };
      L.forEach(function (a) { a.set = false; }); L.forEach(function (a) { a.set = true; if (!hits(a, a.X, a.Y).length) return; var best = null, d = Infinity;
        L.forEach(function (b) { if (b === a || !b.set) return; var dx = (a.w + b.w) / 2 + 6, dy = (a.hh + b.hh) / 2 + 6; [[a.X, b.Y - dy], [a.X, b.Y + dy], [b.X - dx, a.Y], [b.X + dx, a.Y], [b.X - dx, b.Y], [b.X + dx, b.Y]].forEach(function (q) {
          if (q[0] < a.w / 2 + 8 || q[0] > W - a.w / 2 - 8 || q[1] < top + a.hh / 2 || q[1] > H - bot - a.hh / 2 || hits(a, q[0], q[1]).length) return; var m = Math.hypot(q[0] - a.X, q[1] - a.Y); if (m < d) { d = m; best = q; } }); });
        if (best) { a.X = best[0]; a.Y = best[1]; } });
      P.forEach(function (p) { p.el.style.transform = "translate(" + Math.round(p.X - p.w / 2) + "px," + Math.round(p.Y - p.hh / 2) + "px)"; p.el.classList.toggle("wd-off", p.off); p.el.classList.toggle("wd-near", near === p); });
    }

    // ---- moving ----
    var AGAIN = 350, TURN = 700, QUICK = 550, tapAt = 0, spot = null, now = function () { return new Event("t").timeStamp; }; // the clock the taps are stamped with
    function route(tx, ty, then, enter, quick) { var gy = Math.round(me.y / B) * B, gx = Math.round(tx / B) * B; path = [[me.x, gy], [gx, gy], [gx, ty], [tx, ty]].filter(function (q, i, a) { var o = i ? a[i - 1] : [me.x, me.y]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > .05; }); path.then = then; path.to = enter ? enter : ""; path.at = tapAt || now(); path.spot = spot; goal = [tx, ty]; follow = true; fitted = false; if (quick) path.due = now() + QUICK; wake(); if (!path.length) arrive(); }
    function arrive() { var f = path.then; path = []; goal = null; if (f) f(); }
    function go(id, enter) { var p = P.filter(function (q) { return q.id === id; })[0]; if (!p) return; route(p.x, p.y + 4, function () { near = p; if (enter === false) return; opt.onEnter(p.id); if (window.LE && LE.settle) LE.settle(true); }, enter === false ? "" : id, enter !== false && opt.known && opt.known(id)); }
    // A tap on a sign or a building. 1) A second tap within 350 ms belongs to the first (a double tap opens one thing). 2) From 350 ms on, a tap on the SAME sign
    // (or on the spot he tapped: the sign has slid away from under his finger) means "now": he is there at once.
    // 3) From 700 ms on a tap on another sign changes the way: a wrong place is never a trap. Measured by when he tapped, not by when a slow phone got to it.
    function press(id, e) { if (still) return id && opt.onEnter(id); var t = e ? e.timeStamp : now(), at = e && (e.detail || e.type === "pointerup") ? [e.clientX, e.clientY] : null;
      if (path.length && path.to) { var d = t - path.at, o = path.spot, same = id === path.to || d < TURN && at && o && Math.hypot(at[0] - o[0], at[1] - o[1]) < 32; if (d >= AGAIN && same) return jump(); if (d < TURN) return; }
      if (!id) return; tapAt = t; spot = at; go(id); tapAt = 0; spot = null; }
    function jump() { me.x = goal[0]; me.y = goal[1]; cam.x = (me.x - me.y) * HW; cam.y = (me.x + me.y) * HH; path.length = 0; arrive(); }
    // the first tap wins against a fast second one: the signs slide under the finger as the walk starts, so it would hit another place. Drag, pinch and keys always work
    function bound(e) { return path.length && path.to && e.timeStamp - path.at < TURN; }
    function step(dt) {
      var vx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), vy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0), sp = 5.5 * dt, ox = me.x, oy = me.y;
      if (vx || vy) { path = []; goal = null; follow = true; fitted = false; var mx = vx / 2 + vy, my = vy - vx / 2, l = Math.hypot(mx, my); mx = mx / l * sp; my = my / l * sp; if (!solid(me.x + mx, me.y)) me.x += mx; if (!solid(me.x, me.y + my)) me.y += my; }
      else if (path.length) { var left = path.reduce(function (s, q, i) { var o = i ? path[i - 1] : [me.x, me.y]; return s + Math.hypot(q[0] - o[0], q[1] - o[1]); }, 0), v = calm ? 1e6 : path.due ? (now() >= path.due ? 1e6 : left * Math.min(1, dt * 1000 / (path.due - now()))) : Math.max(sp, left * dt * 1.5); // far places: you run, never a long wait. A place he has been to today: there in about half a second
        while (path.length && v > 0) { var q = path[0], dx = q[0] - me.x, dy = q[1] - me.y, m = Math.hypot(dx, dy); if (m <= v) { me.x = q[0]; me.y = q[1]; v -= m; path.shift(); } else { me.x += dx / m * v; me.y += dy / m * v; v = 0; } } if (!path.length) arrive(); }
      var mvx = (me.x - ox) - (me.y - oy); if (Math.abs(mvx) > .001) me.dir = mvx > 0 ? 1 : -1; if (me.x !== ox || me.y !== oy) me.step += dt;
      var ax = me.x - dog.x, ay = me.y - dog.y, am = Math.hypot(ax, ay); if (am > .75) { var f = Math.min(1, (am - .75) / am); dog.x += ax * f; dog.y += ay * f; }
      if (follow) { var k = calm ? 1 : 1 - Math.pow(.002, dt); cam.x += ((me.x - me.y) * HW - cam.x) * k; cam.y += ((me.x + me.y) * HH - cam.y) * k; }
      var was = near; near = null; P.forEach(function (p) { if (Math.hypot(me.x - p.x, me.y - p.y) < 4.6) near = p; }); if (near && near !== was) tell(); }
    function tell() { var v = near.value === "Loading" ? "" : near.value; say.textContent = near.name + (v ? ". " + v : "") + ". Press Enter to go in."; }
    // draws 30 times a second while something moves (you walk, drag or the camera follows), 10 when you only look; after 10 quiet seconds it rests on the last picture until a touch, a key or a new number wakes it. While the other parts of the app are still arriving it only draws now and then, so they are there sooner. It stops completely when a screen is open or the page is hidden
    function busy() { return path.length || Object.keys(pts).length || keys.l || keys.r || keys.u || keys.d || clock - born < 1 || follow && Math.abs((me.x - me.y) * HW - cam.x) + Math.abs((me.x + me.y) * HH - cam.y) > 1; }
    function frame(ts) { raf = 0; if (!on || D.hidden) return; var b = busy(), dt = Math.min(path.length ? .25 : b ? .05 : .12, /* a walk takes the time it takes, also on a phone that draws few pictures a second */ (ts - last) / 1000 || .016); if (ts - last < (b ? 30 : D.readyState === "loading" ? 400 : 95)) { raf = requestAnimationFrame(frame); return; } last = ts; clock += dt; step(dt); if (!on) return; draw(); if (b) seen = clock; if (clock - seen > 10) return; if (!calm || path.length || moving() || clock - born < .2) raf = requestAnimationFrame(frame); }
    function wake() { if (still) return; seen = clock; if (on && !raf) raf = requestAnimationFrame(frame); }
    function size() { var r = root.getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); if (opt.head) roof = Math.max(opt.top || 12, opt.head.getBoundingClientRect().bottom - r.top + 6);
      var v = reach(), room = H - roof - SIGN - 16, b = clamp(Math.min(W / 660, room / (v[1] - v[0])), .5, 1.05); cam.z *= b / base; base = b;
      if (fitted) { cam.z = b; cam.x = 0; var spare = room - (v[1] - v[0]) * b; cam.y = spare < -1 ? -14 : v[0] - (roof + SIGN + 4 + spare / 2 - H * .54) / b; } // nobody has moved the view yet: keep it whole at every size (a phone on its side is too low for all: look at the middle)
      spr = {}; P.forEach(function (p) { p.w = p.hh = 0; }); if (on) { draw(); wake(); } }
    function reseed(s) { seed = s || (Math.random() * 2147483647) | 0; mood = MOODS[0]; /* one theme (C221): the city is laid out anew, its colours stay */ spr = {}; born = clock; root.style.background = mood.bg; if (on) { draw(); wake(); } return { seed: seed, mood: mood.name }; }

    // ---- hands: drag to look, tap to walk, pinch or wheel to zoom ----
    var pts = {}, moved = 0, pinch = 0;
    var gap = function () { var k = Object.keys(pts); return Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]); };
    var zoom = function (f) { fitted = false; cam.z = clamp(cam.z * f, base * .6, base * 2.4); if (calm) draw(); wake(); };
    var down = function (e) { if (this === cv) cv.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; var n = Object.keys(pts).length; if (n === 1) moved = 0; if (n === 2) { pinch = gap(); moved = 99; } };
    var drag = function (e) { var p = pts[e.pointerId]; if (!p) return; if (e.pointerType === "mouse" && !e.buttons) { delete pts[e.pointerId]; return; } var dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (Object.keys(pts).length === 2) { var n = gap(); zoom(n / pinch); pinch = n; return; } moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { if (this !== cv && e.pointerType === "mouse" && !e.target.hasPointerCapture(e.pointerId)) e.target.setPointerCapture(e.pointerId); follow = fitted = false; cam.x -= dx / cam.z; cam.y -= dy / cam.z; if (calm) draw(); wake(); } };
    var up = function (e) { var had = pts[e.pointerId]; delete pts[e.pointerId]; if (!had || this !== cv || e.type === "pointercancel" || moved > 8) return; var r = root.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      var hit = P.filter(function (p) { var x = sx(p.x, p.y), y = sy(p.x, p.y); return Math.abs(px - x) < 62 * cam.z && py < y + 34 * cam.z && py > y - 140 * cam.z; }).sort(function (a, b) { return b.x + b.y - a.x - a.y; })[0]; if (hit || bound(e)) return press(hit ? hit.id : "", e);
      var w = back(px, py), rx = Math.round(w[0] / B) * B, ry = Math.round(w[1] / B) * B; Math.abs(w[0] - rx) < Math.abs(w[1] - ry) ? route(rx, w[1]) : route(w[0], ry); };
    if (!still) [cv, tags].forEach(function (n) { n.addEventListener("pointerdown", down); n.addEventListener("pointermove", drag); n.addEventListener("pointerup", up); n.addEventListener("pointercancel", up); }); // a drag or a pinch may start on a sign too; a tap on it is its own click
    if (!still) cv.addEventListener("wheel", function (e) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.1 : .91); }, { passive: false });
    var KEY = { ArrowUp: "u", w: "u", ArrowDown: "d", s: "d", ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r" };
    var typing = function (e) { return e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable; };
    if (!still) addEventListener("keydown", function (e) { if (!on || typing(e)) return; var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (KEY[k]) { keys[KEY[k]] = 1; e.preventDefault(); wake(); } else if (k === "Enter" && near && e.target.tagName !== "BUTTON") opt.onEnter(near.id); else if (k === "r") reseed(); else if (k === "+" || k === "=") zoom(1.15); else if (k === "-") zoom(.87); else if (P[+k - 1]) go(P[+k - 1].id); });
    if (!still) addEventListener("keyup", function (e) { var k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) delete keys[k]; });
    if (!still) { addEventListener("blur", function () { keys = {}; }); D.addEventListener("visibilitychange", wake); } var ro = new ResizeObserver(size); ro.observe(root); if (opt.head) ro.observe(opt.head);

    function text(p) { p.el.style.setProperty("--c", TONE[p.tone] || TONE.quiet); p.el.firstChild.textContent = p.name; p.el.lastChild.textContent = p.value; p.el.lastChild.hidden = !p.value; p.w = p.hh = 0; }
    P.forEach(function (p) { var b = p.el = D.createElement("button"); b.type = "button"; b.className = "wd-tag"; b.dataset.place = p.id; b.append(D.createElement("b"), D.createElement("span")); b.onclick = function (e) { if (e.detail && moved > 8) return; press(p.id, e); }; tags.append(b); text(p); });
    var api = { set: function (id, v) { P.forEach(function (p) { if (p.id === id) { var early = p.value === "Loading"; Object.assign(p, v); text(p); if (early && near === p) tell(); } }); if (on && calm) draw(); wake(); }, reseed: reseed, go: go,
      pause: function () { on = false; keys = {}; cancelAnimationFrame(raf); raf = 0; }, play: function () { if (on) return; on = true; last = performance.now(); size(); wake(); },
      state: function () { return { seed: seed, mood: mood.name, x: me.x, y: me.y, z: cam.z, on: on, near: near && near.id, walking: !!path.length }; } };
    if (still && opt.here) { near = P.filter(function (p) { return p.id === opt.here; })[0] || null; if (near) { me.x = near.x + 1.35; me.y = near.y + 1.35; dog.x = me.x + .5; dog.y = me.y - .4; } } // the map in a sheet: one picture, he stands where he is, a tap on a sign goes there
    reseed(opt.seed); api.play(); return api;
  };
})();
