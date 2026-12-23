// school: six small games, one for each thing the pen can do. It watches the real pen (press, lean, button, height) and says what to change
(function (D) {
  "use strict";
  var TAU = D.TAU, k = 0, stash = null, pass = 0, press = [], lean = 0, palms = 0, tries = 0, fly = null, sent = "nothing", cells = {}, best = 0, S = D.school = { on: false, part: function () { return k; }, passed: function () { return !!pass; } };
  var area = function () { var top = D.H <= 480 ? 96 : D.W <= 760 ? 250 : 170; return { x: D.W * .1, y: top, w: D.W * .9 - (D.W <= 760 ? 60 : 110) - D.W * .1, h: D.floor() - 24 - top }; };
  var mid = function () { var a = area(); return { x: a.x + a.w / 2, y: a.y + a.h / 2, r: Math.min(a.w, a.h) * .36 }; };
  var avg = function (l) { return l.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, l.length); };
  var wave = function (f) { var a = area(); return { x: a.x + a.w * f, y: a.y + a.h / 2 + Math.sin(f * TAU * 1.5) * a.h * .26 }; };
  var lamp = function () { var a = area(); return { x: a.x + a.w * .94, y: a.y + a.h * .3 }; };

  var L = [
    { t: "Press softly, then harder", h: "One line, thin at the start, fat at the end", stroke: function (s) {
      var a = area(), n = press.length, one = avg(press.slice(0, Math.ceil(n / 3))), end = avg(press.slice(-Math.ceil(n / 3)));
      if (s.len < a.w * .4) return "Make it longer, right across"; if (end >= one * 1.6 && end - one > .12) return true; return one > .35 ? "Start softer, barely touching" : "Now press harder near the end"; },
      paint: function (g) { var a = area(), y = a.y + a.h / 2; g.fillStyle = "#1A2036"; g.beginPath(); g.moveTo(a.x, y - 2); g.lineTo(a.x + a.w, y - 24); g.arc(a.x + a.w, y, 24, -Math.PI / 2, Math.PI / 2); g.lineTo(a.x, y + 2); g.fill(); } },
    { t: "Lean the pen over and shade the cloud", h: "Lay it low, like the side of a pencil", stroke: function (s) {
      var m = mid(), wide = 0; for (var i = 0; i < s.p.length; i += 4) if (s.p[i + 3]) { wide++; var X = Math.floor((s.p[i] - m.x + m.r * 1.5) / (m.r * .75)), Y = Math.floor((s.p[i + 1] - m.y + m.r) / (m.r * .67)); if (X >= 0 && X < 4 && Y >= 0 && Y < 3) cells[X + "," + Y] = 1; }
      if (Object.keys(cells).length >= 7) return true; return wide ? "Good, that is shading. Fill the rest" : lean ? "Lean it lower, about " + Math.max(5, Math.round(54 - lean)) + " degrees more" : "Tip the pen until it nearly lies down"; },
      paint: function (g) { var m = mid(), r = m.r; g.fillStyle = "#1A2036"; g.beginPath(); [[-.8, .25, .55], [-.25, -.2, .7], [.45, -.05, .62], [.95, .3, .45]].forEach(function (c) { g.moveTo(m.x + (c[0] + c[2]) * r, m.y + c[1] * r); g.arc(m.x + c[0] * r, m.y + c[1] * r, c[2] * r, 0, TAU); }); g.rect(m.x - r * .8, m.y + r * .2, r * 1.75, r * .6); g.fill(); } },
    { t: "Rub out the spots", h: "Scribble over one, fast, back and forth", start: function () {
      var a = area(); [[.15, .3], [.38, .7], [.55, .25], [.75, .65], [.92, .35]].forEach(function (q, i) { var p = []; for (var n = 0; n < 16; n++) p.push(a.x + a.w * q[0] + Math.cos(n * 1.9) * (4 + n), a.y + a.h * q[1] + Math.sin(n * 1.9) * (4 + n), 5, 0); D.strokes.push({ c: "#A98BFF", k: "pen", s: i + 1, p: p, spot: 1 }); }); D.redraw(); },
      stroke: function () { return "Faster, back and forth over a spot. Held the button? This tablet sent " + sent; }, rub: function () { return !D.shown().some(function (s) { return s.spot; }); } },
    { t: "Lift the pen a little. Lead the firefly to the lamp", h: "Do not touch the glass. It sees the pen just above", start: function () { var a = area(); fly = { x: a.x + 20, y: a.y + a.h * .75 }; },
      stroke: function () { var a = area(); fly = { x: a.x + 20, y: a.y + a.h * .75 }; return "Too low, that touched. Stay just above the glass"; },
      paint: function (g, t, dt) {
        var q = lamp(), H = D.hover; if (H && !H.on && !pass) { fly.x += (H.x - fly.x) * Math.min(1, dt * 2.6); fly.y += (H.y - fly.y) * Math.min(1, dt * 2.6); } if (!pass && Math.hypot(fly.x - q.x, fly.y - q.y) < 46) S.won();
        g.strokeStyle = "#A3A9BE"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(q.x, q.y + 24); g.lineTo(q.x, D.floor()); g.stroke(); g.fillStyle = pass ? "#FFD23F" : "#1A2036"; g.beginPath(); g.arc(q.x, q.y, 26, 0, TAU); g.fill(); g.strokeStyle = "#FFD23F"; g.lineWidth = 3; g.stroke();
        var x = fly.x + Math.sin(t * 5) * 5, y = fly.y + Math.cos(t * 6) * 5; [[26, .1], [15, .2], [6, 1]].forEach(function (c) { g.globalAlpha = c[1]; g.fillStyle = "#FFD23F"; g.beginPath(); g.arc(x, y, c[0], 0, TAU); g.fill(); }); g.globalAlpha = 1; } },
    { t: "Rest your hand on the glass. Draw around the moon", h: "Only the pen draws, so lean on it as on paper", stroke: function (s) {
      var m = mid(), hit = {}, off = 0, n = s.p.length / 4; for (var i = 0; i < s.p.length; i += 4) { off += Math.abs(Math.hypot(s.p[i] - m.x, s.p[i + 1] - m.y) - m.r); hit[Math.floor((Math.atan2(s.p[i + 1] - m.y, s.p[i] - m.x) + Math.PI) / TAU * 23.99)] = 1; }
      if (Object.keys(hit).length < 20) return "Go all the way round in one line"; return off / n < m.r * .2 ? true : "Nearly. Stay closer to the edge"; },
      paint: function (g) { var m = mid(); g.fillStyle = "#1A2036"; g.beginPath(); g.arc(m.x, m.y, m.r, 0, TAU); g.fill(); g.fillStyle = "#0B0E1A"; [[-.3, -.25, .18], [.3, .1, .24], [-.15, .45, .12]].forEach(function (c) { g.beginPath(); g.arc(m.x + c[0] * m.r, m.y + c[1] * m.r, c[2] * m.r, 0, TAU); g.fill(); }); },
      won: function () { return palms ? "Your hand touched " + (palms > 1 ? palms + " times" : "once") + " and drew nothing" : ""; } },
    { t: "Go slowly along the path", h: "Move your whole arm, not only your fingers", stroke: function (s) {
      var a = area(), d = 0, n = 0, ends = [1e9, -1e9]; for (var i = 0; i < s.p.length; i += 4) { var f = (s.p[i] - a.x) / a.w; ends = [Math.min(ends[0], f), Math.max(ends[1], f)]; if (f >= 0 && f <= 1) { d += Math.abs(s.p[i + 1] - wave(f).y); n++; } }
      if (ends[1] - ends[0] < .85) return "Go from one end to the other"; var score = Math.max(0, Math.round(100 - d / Math.max(1, n) * 2.2)); best = Math.max(best, score); return score >= 70 ? true : score + " out of 100. Slower, 70 passes"; },
      paint: function (g) { g.strokeStyle = "#1A2036"; g.lineWidth = 26; g.lineCap = g.lineJoin = "round"; g.beginPath(); for (var i = 0; i <= 60; i++) { var q = wave(i / 60); g.lineTo(q.x, q.y); } g.stroke(); }, won: function () { return best + " out of 100"; } }];

  var words = function () { D.headline("Pen school, " + (k + 1) + " of " + L.length, L[k].t, L[k].h); };
  function enter(n) {
    k = n; pass = 0; tries = 0; palms = 0; cells = {}; best = 0; press = []; D.strokes = []; D.redraw();
    if (k >= L.length) { D.headline("Pen school", "You know your pen", "Now play a story with it"); D.say("Also try: button held above the glass opens the pen menu"); D.puff(D.W / 2, D.H * .45, "#FFD23F", 40); D.puff(D.W / 2, D.H * .45, "#FF6FB5", 40); [392, 494, 587, 784].forEach(function (f, i) { D.ping(f, .1, i * .14); }); return; }
    if (L[k].start) L[k].start(); words();
  }
  S.start = function () { if (!S.on) stash = D.strokes; S.on = true; enter(0); };
  S.leave = function () { S.on = false; D.strokes = stash || []; stash = null; D.redraw(); };
  S.over = function () { return k >= L.length; };
  S.skip = function () { enter(k + 1); };
  S.again = function () { if (k < L.length) enter(k); };
  S.won = function () {
    if (pass) return; pass = 1; var m = mid(), at = k, more = L[k].won && L[k].won(); D.puff(m.x, m.y, "#5EE08A", 30); D.buzz([12, 30, 20]); D.ping(523, .1); D.ping(784, .1, .12); D.say(more ? "Yes! " + more : "Yes!"); setTimeout(function () { if (S.on && k === at) enter(k + 1); }, 1700);
  };
  // every move of the pen; a hand on the glass is counted, never drawn
  S.feel = function (e) {
    if (e.type === "pointerdown") { if (e.pointerType === "touch") palms++; else press = []; }
    if (e.type === "pointerdown" && e.pointerType === "pen") sent = e.button || e.buttons > 1 ? "signal " + e.button + "/" + e.buttons : "nothing to web pages";
    if (e.pointerType === "pen") lean = Math.max(Math.abs(e.tiltX || 0), Math.abs(e.tiltY || 0)); if (e.buttons && e.pointerType !== "touch") press.push(e.pressure || 0);
  };
  S.stroke = function (s) { if (pass || k >= L.length) return; var r = L[k].stroke(s); if (r === true) { S.won(); return; } D.say(r); tries++; if (k !== 1 && k !== 2) setTimeout(function () { if (S.on && !pass && D.strokes[D.strokes.length - 1] === s) { D.strokes = []; D.redraw(); } }, 1500); };
  S.rubbed = function () { if (k < L.length && !pass && L[k].rub && L[k].rub()) S.won(); };
  S.paint = function (g, t, dt) {
    if (k >= L.length) return; if (L[k].paint) L[k].paint(g, t, dt);
    if (k > 1) return; // a small picture of his own pen: how hard, and how far over
    var a = area(), x = a.x + 26, y = D.floor() - 22, H = D.hover, now = H && H.on && press.length ? press[press.length - 1] : 0, r = k ? Math.min(85, lean) * Math.PI / 180 : .5;
    if (k) { g.strokeStyle = "#5EE08A"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 58, -Math.PI / 2 + 54 * Math.PI / 180, -.06); g.stroke(); }
    g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = "#F5F0E4"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-6, -14); g.lineTo(-6, -62); g.lineTo(6, -62); g.lineTo(6, -14); g.fill(); g.restore();
    if (!k) { g.fillStyle = "#FFD23F"; g.beginPath(); g.arc(x, y, 3 + now * 20, 0, TAU); g.fill(); }
  };
  S.resize = function () { if (S.on && k < L.length) enter(k); };
})(window.DD);
