// LAWSKY: one group of laws as a constellation you fly through (C252). The law you look at stands in the middle and its words are below, never on top.
// Each law keeps its place in the sky. What broke or guards itself stands near the middle; red = it broke. Drag to fly, let go and you land on the nearest law.
// Uses the lights of the Map (STARKIT in atlas.js). host = the box; o = { on(): may it move, pick(id): he landed on a law, open(id): he tapped the one he is on, name(law) }.
(function () {
  "use strict";
  var W = window, TAU = Math.PI * 2, still = matchMedia("(prefers-reduced-motion: reduce)");
  var COL = { r: "#FF7A6B", M: "#7CC6FF", B: "#FFC27A", H: "#A9B6D6", D: "#BBA6FF" }, INK = { r: "#C2321F", M: "#1F5FA8", B: "#8A5200", H: "#5B6474", D: "#6A4BC4" };
  W.LAWSKY = function (host, o) {
    var cv = document.createElement("canvas"), box = document.createElement("div"), P = [], by = {}, T = [], F = "", cam = { x: 0, y: 0 }, raf = 0, last = 0, clock = 0, awake = 0, drag = null, moved = 0, w = 0, h = 0, dpr = 1;
    cv.setAttribute("aria-hidden", "true"); box.className = "lt-stars"; host.append(cv, box);
    function size() { w = host.clientWidth; h = host.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); var a = Math.round(w * dpr), b = Math.round(h * dpr); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } }
    var Z = 1, zoom = function () { return Math.max(1, Math.min(1.7, Math.min(w, h) / 500)); }; // a big screen spreads the same sky wider
    // the most telling laws in the middle, the others around them like the seeds of a sunflower: every law has room for a finger
    function set(ns, weight) {
      box.textContent = ""; P = []; by = {}; T = [];
      ns.slice().sort(function (a, b) { return weight(b) - weight(a); }).forEach(function (l, i) { var r = 47 * Math.sqrt(i + .2), a = i * 2.39996, b = document.createElement("button"); b.type = "button"; b.className = "lt-star"; b.dataset.id = l.id; b.setAttribute("aria-label", l.rule); box.append(b); P.push(by[l.id] = { o: l, b: b, x: Math.cos(a) * r, y: Math.sin(a) * r, k: l.bn ? "r" : l.gd, r: l.bn ? 15 : l.gd === "H" ? 9 : 12, q: 0, i: i }); });
      P.forEach(function (p) { p.o.ln.forEach(function (x) { var z = by[x]; if (z && z.i > p.i) T.push([p, z]); }); });
    }
    function go(id, jump) { var p = by[id]; if (!p) return; F = id; P.forEach(function (z) { z.b.setAttribute("aria-current", String(z.o.id === id)); }); if (jump || still.matches) { cam.x = p.x; cam.y = p.y; P.forEach(function (z) { z.q = z === p ? 1 : 0; }); draw(); } kick(); }
    function draw() {
      var K = W.STARKIT, g = cv.getContext && cv.getContext("2d"); if (!g || !K) return; size(); if (!w || !h) return;
      var ink = getComputedStyle(document.documentElement).colorScheme === "light", C = ink ? INK : COL, far = Math.max(w, h) * .72, near = by[F]; Z = zoom();
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.globalCompositeOperation = ink ? "source-over" : "lighter";
      P.forEach(function (p) { p.sx = w / 2 + (p.x - cam.x) * Z; p.sy = h / 2 + (p.y - cam.y) * Z; var mine = near && (p === near || near.o.ln.indexOf(p.o.id) > -1); p.d = Math.max(0, 1 - Math.hypot(p.sx - w / 2, p.sy - h / 2) / far) * (mine ? 1 : .85); p.R = (p.r + (30 - p.r) * p.q + (mine && p !== near ? 3 : 0)) * Math.sqrt(Z); });
      T.forEach(function (t) { var a = t[0], b = t[1], hot = a === near || b === near, s = Math.min(a.d, b.d); if (!hot && s <= 0) return; var dx = b.sx - a.sx, dy = b.sy - a.sy, L = Math.hypot(dx, dy) || 1, cx = (a.sx + b.sx) / 2 + dy * .14, cy = (a.sy + b.sy) / 2 - dx * .14, pt = function (u) { var v = 1 - u; return [v * v * a.sx + 2 * v * u * cx + u * u * b.sx, v * v * a.sy + 2 * v * u * cy + u * u * b.sy]; }, u0 = Math.min(.45, (a.R + 5) / L), u1 = Math.max(.55, 1 - (b.R + 5) / L), col = C[(hot && near === a ? b : a).k];
        g.strokeStyle = col; g.lineWidth = hot ? 1.8 : 1; g.globalAlpha = hot ? .75 : .2 * s; g.beginPath(); for (var j = 0; j <= 12; j++) { var q = pt(u0 + (u1 - u0) * j / 12); if (j) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } g.stroke();
        if (hot) { var z = pt(u0 + (u1 - u0) * ((clock * .3 + a.i * .37) % 1)); g.globalAlpha = 1; g.drawImage(K.dot(col, ink), z[0] - 4, z[1] - 4, 8, 8); } });
      P.forEach(function (p) { var on = p.sx > -40 && p.sx < w + 40 && p.sy > -40 && p.sy < h + 40, hit = on && p.sx > 8 && p.sx < w - 8 && p.sy > 8 && p.sy < h - 8; if (on) K.put(g, p.q > .5 ? "you" : "room", p.sx, p.sy, p.R, C[p.k], clock + p.i, Math.max(.4, p.d), ink, false); p.b.hidden = !hit; if (hit) { p.b.style.left = p.sx + "px"; p.b.style.top = p.sy + "px"; } }); g.globalAlpha = 1;
    }
    function frame(t) {
      raf = 0; if (!o.on()) { last = 0; return; } var dt = last ? Math.min(.06, (t - last) / 1000) : .016, p = by[F], far = false; if (p && !drag) { far = Math.hypot(p.x - cam.x, p.y - cam.y) > .4 || p.q < .99; }
      if (!far && !drag && last && t - last < 40) { raf = requestAnimationFrame(frame); return; } last = t; clock += still.matches ? 0 : dt; var e = still.matches ? 1 : 1 - Math.exp(-dt * 6);
      if (p && !drag) { cam.x += (p.x - cam.x) * e; cam.y += (p.y - cam.y) * e; } P.forEach(function (z) { z.q += ((z === p ? 1 : 0) - z.q) * e; }); draw(); if (far || drag || !still.matches && t - awake < 3e4) raf = requestAnimationFrame(frame); else last = 0;
    }
    function kick() { awake = performance.now(); if (!raf && o.on()) raf = requestAnimationFrame(frame); }
    var nearest = function () { return P.slice().sort(function (a, b) { return Math.hypot(a.x - cam.x, a.y - cam.y) - Math.hypot(b.x - cam.x, b.y - cam.y); })[0]; };
    host.addEventListener("pointerdown", function (e) { if (e.button) return; drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, id: e.pointerId, m: 0 }; moved = 0; });
    host.addEventListener("pointermove", function (e) { if (!drag || drag.id !== e.pointerId) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.m && Math.hypot(dx, dy) < 7) return; if (!drag.m) { drag.m = 1; try { host.setPointerCapture(e.pointerId); } catch (x) {} } cam.x = drag.cx - dx / Z; cam.y = drag.cy - dy / Z; kick(); });
    var up = function (e) { if (!drag || drag.id !== e.pointerId) return; var m = drag.m; drag = null; if (m) { moved = performance.now(); var n = nearest(); if (n) { if (n.o.id === F) go(F); else o.pick(n.o.id); } } };
    host.addEventListener("pointerup", up); host.addEventListener("pointercancel", up);
    box.addEventListener("click", function (e) { var b = e.target.closest(".lt-star"); if (!b || moved && performance.now() - moved < 350) return; if (b.dataset.id === F) o.open(F); else o.pick(b.dataset.id); });
    return { set: set, go: go, draw: draw, kick: kick, at: function () { return { focus: F, laws: P.length, cam: [cam.x, cam.y], threads: T.filter(function (t) { return by[F] && (t[0] === by[F] || t[1] === by[F]); }).length }; } };
  };
})();
