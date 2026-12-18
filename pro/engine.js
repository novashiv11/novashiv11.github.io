/* Linework engine: canvas drawing, walking/jumping, puzzles and input. Monochrome; ACCENT is used once (the lamp). */
(function () {
  "use strict";
  var VH = 360, G = 290, INK = "#0b0b0b", PAPER = "#f2f1ee", ACCENT = "#ffb347";
  var SPEED = 175, JUMP = 470, GRAV = 1350, HW = 8, PERIOD = 1400, CHUNK = 600;
  var cv, ctx, dpr = 1, W = 0, H = 0, s = 1, oy = 0, viewW = 640, sky, fog, padEl;
  var levels, li = 0, L, P, cam = 0, t = 0, last = 0, running = false, raf = 0, fade = 0, fadeTo = -1, fadeX = 0;
  var keys = { left: 0, right: 0 }, jumpQ = 0, useQ = 0, hooks = {}, cardKey = "", playEl, lastPx = -1;
  var LAYERS = {};

  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function sfx(k) { if (window.PRO_SFX) window.PRO_SFX(k); }

  // ---------- background layers (Path2D built once, repeated every PERIOD units) ----------
  function skyline(p, r, base, h0, h1, w0, w1, roofs) {
    for (var x = 0; x < PERIOD;) {
      var w = w0 + r() * (w1 - w0), h = h0 + r() * (h1 - h0); if (x + w > PERIOD) w = PERIOD - x;
      p.rect(x, base - h, w, h + 200);
      if (roofs && r() < .35) { p.moveTo(x, base - h); p.lineTo(x + w / 2, base - h - 14); p.lineTo(x + w, base - h); }
      if (r() < .25) p.rect(x + w * .3, base - h - 26, 3, 26);
      x += w + r() * 26;
    }
  }
  function hills(p, r, base, amp, k) {
    var a = r() * 6, b = r() * 6; p.moveTo(0, VH);
    for (var x = 0; x <= PERIOD; x += 20) p.lineTo(x, base - amp * (0.55 + 0.3 * Math.sin(x / PERIOD * 6.283 * k + a) + 0.15 * Math.sin(x / PERIOD * 6.283 * (k * 3) + b)));
    p.lineTo(PERIOD, VH); p.closePath();
  }
  function crane(p, x, base, h, jib) { p.rect(x - 3, base - h, 6, h); p.rect(x - jib * .35, base - h, jib, 4); p.rect(x - jib * .35, base - h, 10, 12); p.rect(x + jib * .55, base - h + 4, 1.2, h * .35); }
  function poles(p, r, base, every, hgt) { for (var x = 10; x < PERIOD; x += every * (0.7 + r() * .6)) { p.rect(x, base - hgt, 4, hgt + 100); p.rect(x - 10, base - hgt + 6, 24, 3); } }
  function trees(p, r, base, n) { for (var i = 0; i < n; i++) { var x = r() * (PERIOD - 40) + 20, h = 30 + r() * 40; p.moveTo(x - h * .3, base); p.lineTo(x, base - h); p.lineTo(x + h * .3, base); p.closePath(); } }
  function layersFor(scene) {
    if (LAYERS[scene]) return LAYERS[scene];
    var r = rng(scene.length * 7919 + scene.charCodeAt(0)), far = new Path2D(), mid = new Path2D(), near = new Path2D(), fg = new Path2D();
    if (scene === "yard") { skyline(far, r, 258, 40, 150, 40, 90, true); for (var i = 0; i < 4; i++) crane(far, 150 + i * 330 + r() * 80, 258, 150 + r() * 60, 160);
      hills(mid, r, 278, 22, 2); for (var j = 0; j < 6; j++) { var x = 80 + j * 230; mid.rect(x, 200, 3, 80); mid.rect(x + 40, 200, 3, 80); mid.rect(x, 200, 43, 3); mid.rect(x, 235, 43, 3); }
      poles(near, r, 300, 260, 110); }
    else if (scene === "works") { skyline(far, r, 258, 30, 90, 60, 120, true); for (var c = 0; c < 7; c++) far.rect(60 + c * 200 + r() * 60, 258 - 190 - r() * 40, 10, 230);
      hills(mid, r, 278, 18, 3); for (var q = 0; q < 5; q++) { var px = 100 + q * 270; mid.rect(px, 230, 160, 6); mid.rect(px + 150, 230, 6, 60); }
      poles(near, r, 300, 300, 120); }
    else if (scene === "kites") { hills(far, r, 255, 70, 2); hills(mid, r, 280, 40, 3); trees(mid, r, 282, 14); poles(near, r, 300, 340, 70); }
    else { far.rect(0, 246, PERIOD, 200); far.moveTo(380, 246); far.lineTo(470, 214); far.lineTo(560, 230); far.lineTo(640, 246); far.closePath();
      for (var w = 0; w < PERIOD; w += 70) mid.rect(w + r() * 30, 262 + r() * 10, 30 + r() * 30, 1.6);
      hills(mid, r, 286, 20, 4); poles(near, r, 300, 380, 60); }
    for (var f = 0; f < PERIOD; f += 90 + r() * 160) { var hh = 8 + r() * 22; fg.moveTo(f, VH); fg.lineTo(f + 4, VH - hh); fg.lineTo(f + 8, VH - hh * .4); fg.lineTo(f + 13, VH - hh * .8); fg.lineTo(f + 18, VH); fg.closePath(); if (r() < .12) fg.rect(f + 40, 120, 9, 300); }
    return (LAYERS[scene] = [{ f: .15, c: "#d4d2cd", p: far }, { fog: 1 }, { f: .4, c: "#aeaca7", p: mid }, { f: .7, c: "#777673", p: near }, { f: 1.3, c: INK, p: fg, front: 1 }]);
  }

  // ---------- static world shapes (one Path2D per chunk, so only nearby chunks are filled) ----------
  function shapes(p, o) {
    var x = o.x;
    switch (o.k) {
      case "sign": p.rect(x - 2.5, G - 54, 5, 54); break;
      case "crane": crane(p, x, G, o.h, 190); p.rect(x - 14, G - 10, 28, 10); break;
      case "crates": o.boxes = []; var row = [4, 3, 2], n = 0;
        for (var rI = 0; rI < 3; rI++) for (var b = 0; b < row[rI]; b++) { var bx = x + b * 46 + rI * 23, by = G - 31 * (rI + 1); p.rect(bx, by, 44, 30); o.boxes.push({ x: bx, y: by, l: o.labels[n++] }); }
        break;
      case "school": p.rect(x, G - 70, 120, 70); p.moveTo(x - 8, G - 70); p.lineTo(x + 60, G - 112); p.lineTo(x + 128, G - 70); p.closePath(); p.rect(x + 50, G - 140, 20, 34); p.moveTo(x + 46, G - 140); p.lineTo(x + 60, G - 158); p.lineTo(x + 74, G - 140); p.closePath(); break;
      case "chimney": p.rect(x, G - 80, 110, 80); p.rect(x + 76, G - o.h - 40, 18, o.h + 40); p.moveTo(x, G - 80); for (var z = 0; z < 4; z++) { p.lineTo(x + z * 27.5 + 14, G - 98); p.lineTo(x + (z + 1) * 27.5, G - 80); } p.closePath(); break;
      case "gearhouse": p.rect(x, G - 96, 120, 96); p.rect(x + 20, G - 112, 80, 16); break;
      case "tower": p.rect(x + 10, G - o.h, 6, o.h); p.rect(x + 74, G - o.h, 6, o.h); p.rect(x + 10, G - o.h * .5, 70, 4); p.rect(x - 4, G - o.h - 60, 98, 60); p.moveTo(x - 8, G - o.h - 60); p.lineTo(x + 45, G - o.h - 84); p.lineTo(x + 98, G - o.h - 60); p.closePath(); break;
      case "dome": p.rect(x, G - 70, 130, 70); p.moveTo(x + 10, G - 70); p.arc(x + 65, G - 70, 55, Math.PI, 0); p.closePath(); p.rect(x + 62, G - 150, 6, 30); break;
      case "rock": p.moveTo(x - 30, G); p.lineTo(x - 10, G - 60); p.lineTo(x + 40, G - 86); p.lineTo(x + 100, G - 70); p.lineTo(x + 130, G - 30); p.lineTo(x + 140, G); p.closePath(); break;
      case "stone": p.moveTo(x - 14, G); p.lineTo(x - 10, G - o.h); p.lineTo(x + 2, G - o.h - 8); p.lineTo(x + 14, G - o.h + 4); p.lineTo(x + 16, G); p.closePath(); break;
      case "lighthouse": p.moveTo(x - 30, G); p.lineTo(x - 18, G - 190); p.lineTo(x + 18, G - 190); p.lineTo(x + 30, G); p.closePath(); p.rect(x - 28, G - 196, 56, 6); p.rect(x - 16, G - 226, 4, 30); p.rect(x + 12, G - 226, 4, 30); p.moveTo(x - 22, G - 226); p.lineTo(x, G - 246); p.lineTo(x + 22, G - 226); p.closePath(); break;
      case "ledge": p.rect(x, o.y, o.w, 6); p.rect(x + 6, o.y, 4, G - o.y); p.rect(x + o.w - 10, o.y, 4, G - o.y); break;
      case "lever": p.rect(x - 10, G - 8, 20, 8); break;
      case "plate": p.rect(o.x - 4, G - 2, o.w + 8, 2); break;
    }
  }
  function buildStatics(l) {
    if (l.chunks) return;
    l.chunks = []; l.signs = []; l.dyn = [];
    l.objs.forEach(function (o) {
      var c = Math.floor(o.x / CHUNK); (l.chunks[c] = l.chunks[c] || new Path2D()); shapes(l.chunks[c], o);
      if (o.k === "sign") l.signs.push(o); else if (o.k !== "ledge") l.dyn.push(o);
      if (o.k === "crate") l.crate = o; if (o.k === "plate") l.plate = o; if (o.k === "lamp") l.lamp = o;
    });
    l.ledges = l.objs.filter(function (o) { return o.k === "ledge"; });
    // ground with tufts
    var g = new Path2D(), r = rng(l.len); g.rect(-50, G, l.len + 100, VH);
    for (var x = 0; x < l.len; x += 14 + r() * 30) { g.moveTo(x, G); g.lineTo(x + 2, G - 3 - r() * 5); g.lineTo(x + 5, G); g.closePath(); }
    l.ground = g; l.gateOpen = l.unlocked ? 1 : 0;
  }

  // ---------- drawing ----------
  function txt(str, x, y, size, color, align) { ctx.font = "700 " + size + "px system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif"; ctx.fillStyle = color; ctx.textAlign = align || "center"; ctx.textBaseline = "middle"; ctx.fillText(str, x, y); }
  function drawSign(o, near) {
    var w = 120, x = o.x - w / 2, y = G - 80;
    ctx.fillStyle = INK; ctx.fillRect(x, y, w, 28);
    if (near) { ctx.strokeStyle = PAPER; ctx.lineWidth = 1.2; ctx.strokeRect(x + 3, y + 3, w - 6, 22); }
    txt(o.label, o.x, y + 14.5, 10, PAPER);
  }
  function drawDyn(o) {
    var x = o.x;
    switch (o.k) {
      case "crates": o.boxes.forEach(function (b) { if (b.l) { ctx.font = "600 6.5px system-ui,Segoe UI,Arial,sans-serif"; var l = b.l; while (ctx.measureText(l).width > 40 && l.length > 3) l = l.slice(0, -2) + "…"; txt(l, b.x + 22, b.y + 15, 6.5, PAPER); } }); break;
      case "gearhouse": ctx.save(); ctx.translate(x + 60, G - 128); ctx.rotate(t * .6); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 6.283); ctx.fill();
        for (var i = 0; i < 10; i++) { ctx.rotate(.6283); ctx.fillRect(-4, -27, 8, 9); } ctx.fillStyle = "#8a8a8a"; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 6.283); ctx.fill(); ctx.restore(); break;
      case "chimney": ctx.fillStyle = "rgba(60,60,60,.18)"; for (var k = 0; k < 4; k++) { var ph = (t * .25 + k / 4) % 1; ctx.beginPath(); ctx.arc(x + 85 + ph * 40, G - o.h - 50 - ph * 90, 8 + ph * 22, 0, 6.283); ctx.fill(); } break;
      case "kite": var sx = x + Math.sin(t * .9 + x) * 10, sy = o.y + Math.sin(t * 1.3 + x) * 6;
        ctx.strokeStyle = INK; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(x - 40, G); ctx.quadraticCurveTo(x - 10, (G + sy) / 2 + 30, sx, sy + 22); ctx.stroke();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(sx, sy - 22); ctx.lineTo(sx + 16, sy); ctx.lineTo(sx, sy + 22); ctx.lineTo(sx - 16, sy); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(sx, sy + 22); for (var q = 1; q <= 8; q++) ctx.lineTo(sx + Math.sin(t * 2 + q) * 5 + q * 2, sy + 22 + q * 8); ctx.stroke();
        for (var tb = 0; tb < o.tail; tb++) { var yy = sy + 30 + tb * 9; ctx.fillRect(sx + Math.sin(t * 2 + tb + 1) * 5 + tb * 2 - 3, yy, 6, 3); } break;
      case "lever": var a = o.on ? .7 : -.7; ctx.save(); ctx.translate(x, G - 6); ctx.rotate(a); ctx.fillStyle = INK; ctx.fillRect(-1.5, -30, 3, 30); ctx.beginPath(); ctx.arc(0, -31, 4, 0, 6.283); ctx.fill(); ctx.restore(); break;
      case "crate": ctx.fillStyle = INK; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.strokeStyle = "#555"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(o.x + 4, o.y + 4); ctx.lineTo(o.x + o.w - 4, o.y + o.h - 4); ctx.moveTo(o.x + o.w - 4, o.y + 4); ctx.lineTo(o.x + 4, o.y + o.h - 4); ctx.stroke(); ctx.strokeRect(o.x + 3, o.y + 3, o.w - 6, o.h - 6); break;
      case "plate": ctx.fillStyle = o.on ? "#555" : INK; ctx.fillRect(o.x, G - (o.on ? 1 : 4), o.w, o.on ? 1 : 4); break;
      case "switch": ctx.fillStyle = INK; ctx.fillRect(x - 6, G - 14, 12, 14);
        if (!o.on) { var g = .25 + .25 * Math.max(0, Math.sin(t * 2.4)); ctx.fillStyle = "rgba(242,241,238," + g + ")"; ctx.fillRect(x - 1, G - 11, 2, 2); }
        else { ctx.fillStyle = PAPER; ctx.fillRect(x - 2, G - 12, 4, 8); } break;
      case "lighthouse": if (L.lit) { var ang = Math.sin(t * .8) * .5; ctx.save(); ctx.translate(x, G - 211); ctx.rotate(ang);
          var gr = ctx.createLinearGradient(0, 0, -420, 0); gr.addColorStop(0, "rgba(255,179,71,.55)"); gr.addColorStop(1, "rgba(255,179,71,0)");
          ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-420, -60); ctx.lineTo(-420, 60); ctx.lineTo(0, 4); ctx.fill(); ctx.restore();
          ctx.fillStyle = ACCENT; ctx.fillRect(x - 12, G - 222, 24, 22); }
        else { ctx.fillStyle = "#555"; ctx.fillRect(x - 12, G - 222, 24, 22); } break;
    }
  }
  function drawGate(l) {
    if (!l.gate) return; var x = l.gate, up = l.gateOpen * 100;
    ctx.fillStyle = INK; ctx.fillRect(x - 10, G - 130, 10, 130); ctx.fillRect(x + 40, G - 130, 10, 130); ctx.fillRect(x - 14, G - 138, 68, 10);
    for (var i = 0; i < 5; i++) ctx.fillRect(x + 2 + i * 8.5, G - 128 - up, 3, 128);
    ctx.fillRect(x, G - 100 - up, 40, 3); ctx.fillRect(x, G - 50 - up, 40, 3);
  }
  function drawPlayer() {
    var p = P, x = p.x, y = p.y, f = p.face, sw = p.ground ? Math.sin(p.walk) * Math.min(1, Math.abs(p.vx) / SPEED) : .6;
    ctx.fillStyle = INK; ctx.save(); ctx.translate(x, y);
    // drawing tube across the back
    ctx.save(); ctx.translate(-f * 2, -20); ctx.rotate(-f * .85); ctx.fillRect(-1.6, -24, 3.2, 30); ctx.fillRect(-2.4, -25, 4.8, 2.4); ctx.fillRect(-2.4, 4, 4.8, 2.4); ctx.restore();
    // legs
    ctx.fillRect(-4 + sw * 4, -9, 3, 9); ctx.fillRect(1 - sw * 4, -9, 3, 9);
    // coat with swinging hem
    ctx.beginPath(); ctx.moveTo(-6, -27); ctx.lineTo(6, -27); ctx.lineTo(9 - f * sw * 1.5, -7); ctx.lineTo(-9 - f * sw * 1.5, -7); ctx.closePath(); ctx.fill();
    // head + hat
    ctx.beginPath(); ctx.arc(f * .5, -31, 5, 0, 6.283); ctx.fill();
    ctx.fillRect(-11, -36.5, 22, 2.6); ctx.fillRect(-5.5, -43, 11, 7); ctx.fillStyle = "#bdbdbd"; ctx.fillRect(-5.5, -38.5, 11, 1.6);
    ctx.restore();
  }
  function frame() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#fbfaf7"; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(s, 0, 0, s, 0, oy); ctx.fillStyle = sky; ctx.fillRect(0, 0, viewW, VH);
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.arc(viewW * .78, 70, 26, 0, 6.283); ctx.fill();
    var lay = layersFor(L.scene), i, k;
    for (i = 0; i < lay.length; i++) {
      var y = lay[i]; if (y.front) continue;
      if (y.fog) { ctx.setTransform(s, 0, 0, s, 0, oy); ctx.fillStyle = fog; ctx.fillRect(0, 170, viewW, 130); continue; }
      ctx.fillStyle = y.c; var off = -((cam * y.f) % PERIOD);
      for (k = 0; off + k * PERIOD < viewW; k++) { ctx.setTransform(s, 0, 0, s, Math.round((off + k * PERIOD) * s), oy); ctx.fill(y.p); }
    }
    var ox = Math.round(-cam * s); ctx.setTransform(s, 0, 0, s, ox, oy);
    ctx.fillStyle = INK; ctx.fill(L.ground);
    var c0 = Math.floor((cam - 300) / CHUNK), c1 = Math.floor((cam + viewW + 300) / CHUNK);
    for (k = Math.max(0, c0); k <= c1; k++) if (L.chunks[k]) ctx.fill(L.chunks[k]);
    var lo = cam - 250, hi = cam + viewW + 250;
    L.dyn.forEach(function (o) { if (o.x > lo && o.x < hi) drawDyn(o); });
    L.signs.forEach(function (o) { if (o.x > lo && o.x < hi) drawSign(o, Math.abs(o.x - P.x) < 80); });
    drawGate(L); drawPlayer();
    var fr = lay[lay.length - 1], off2 = -((cam * fr.f) % PERIOD); ctx.fillStyle = fr.c;
    for (k = 0; off2 + k * PERIOD < viewW; k++) { ctx.setTransform(s, 0, 0, s, Math.round((off2 + k * PERIOD) * s), oy); ctx.fill(fr.p); }
    if (fade > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "rgba(11,11,11," + Math.min(1, fade) + ")"; ctx.fillRect(0, 0, W, H); }
  }

  // ---------- physics + puzzles ----------
  function gateSolid() { return L.gate && L.gateOpen < .85 ? { x0: L.gate - 10, x1: L.gate + 50 } : null; }
  function step(dt) {
    var p = P, ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (fade > 0 || fadeTo >= 0) ax = 0;
    p.vx += (ax * SPEED - p.vx) * Math.min(1, dt * 14); if (ax) p.face = ax;
    if (jumpQ && p.ground) { p.vy = -JUMP; p.ground = false; sfx("jump"); } jumpQ = 0;
    if (useQ) { use(); useQ = 0; }
    var dx = p.vx * dt, nx = p.x + dx, gs = gateSolid(), c = L.crate;
    if (gs) { if (dx > 0 && p.x + HW <= gs.x0 + .5 && nx + HW > gs.x0) nx = gs.x0 - HW; if (dx < 0 && p.x - HW >= gs.x1 - .5 && nx - HW < gs.x1) nx = gs.x1 + HW; }
    if (c && p.y > c.y + 2) {
      if (dx > 0 && p.x + HW <= c.x + .5 && nx + HW > c.x) { var cx = nx + HW; if (gs && c.x < gs.x0 && cx + c.w > gs.x0) cx = gs.x0 - c.w; c.x = Math.min(cx, L.len - c.w); nx = c.x - HW; }
      else if (dx < 0 && p.x - HW >= c.x + c.w - .5 && nx - HW < c.x + c.w) { c.x = Math.max(0, nx - HW - c.w); nx = c.x + c.w + HW; }
    }
    if (li > 0 && nx <= HW && ax < 0 && fadeTo < 0) { go(li - 1, true); return; }
    p.x = Math.max(HW, Math.min(L.len - HW, nx));
    if (Math.abs(p.vx) > 5 && p.ground) p.walk += dt * 13;
    p.vy = Math.min(900, p.vy + GRAV * dt); var ny = p.y + p.vy * dt, floor = G;
    if (p.vy >= 0) {
      var tops = L.ledges.map(function (o) { return { a: o.x, b: o.x + o.w, y: o.y }; }); if (c) tops.push({ a: c.x, b: c.x + c.w, y: c.y });
      tops.forEach(function (o) { if (p.x + HW * .6 > o.a && p.x - HW * .6 < o.b && p.y <= o.y + .5 && ny >= o.y) floor = Math.min(floor, o.y); });
    }
    var wasAir = !p.ground; p.ground = false;
    if (ny >= floor) { ny = floor; if (wasAir && p.vy > 300) sfx("land"); p.vy = 0; p.ground = true; }
    p.y = ny;
    if (L.plate && c && !L.plate.on && c.x + c.w / 2 > L.plate.x && c.x + c.w / 2 < L.plate.x + L.plate.w) { L.plate.on = true; unlock(); }
    if (L.unlocked && L.gateOpen < 1) L.gateOpen = Math.min(1, L.gateOpen + dt * 1.3);
    if (L.gate && L.gateOpen >= .85 && p.x > L.gate + 90 && li < levels.length - 1 && fadeTo < 0) go(li + 1);
    var target = p.x - viewW * .38; cam += (Math.max(0, Math.min(L.len - viewW, target)) - cam) * Math.min(1, dt * 6);
    if (L.len < viewW) cam = 0;
  }
  function unlock() { if (!L.unlocked) { L.unlocked = true; sfx("gate"); cardKey = ""; } }
  function use() {
    var best = null, bd = 99;
    L.objs.forEach(function (o) { var d = Math.abs(o.x - P.x); if ((o.k === "lever" || o.k === "switch" || o.k === "lamp") && d < (o.hidden ? 46 : 72) && d < bd) { bd = d; best = o; } });
    if (!best || best.on) return; best.on = true; sfx(best.k);
    if (best.k === "lamp") L.lit = true; else unlock();
    cardKey = "";
  }
  function pickCard() {
    var x = P.x, best = null, bd = 80, nextL = levels[li + 1];
    if (L.lit && L.lamp && x > L.lamp.x - 90) return ["done", L.done];
    L.signs.forEach(function (o) { var d = Math.abs(o.x - x); if (d < bd) { bd = d; best = o; } });
    if (best) return ["s" + best.x, best.card];
    var it = null; L.objs.forEach(function (o) { if ((o.k === "lever" || o.k === "lamp" || o.k === "switch") && !o.on && Math.abs(o.x - x) < (o.hidden ? 40 : 70)) it = o; });
    if (it) return ["i" + it.x, it.k === "lever" ? { kicker: "Puzzle", title: "A lever", lines: ["Press E (or ✋) to pull it."] } : it.k === "switch" ? { kicker: "Puzzle", title: "You found the switch", lines: ["Press E (or ✋) to flip it."] } : { kicker: "Last step", title: "The lamp", lines: ["Press E (or ✋) to light it."] }];
    if (L.gate && x > L.gate - 180) return L.unlocked ? ["open", { kicker: "Gate open", title: "The way is open", lines: ["Walk on to " + (nextL ? nextL.name + " (" + nextL.section + ")" : "the end") + "."] }] : ["lock", { kicker: "Locked gate", title: "The gate is shut", lines: [L.lock] }];
    return null;
  }

  // ---------- loop ----------
  function loop(now) {
    raf = requestAnimationFrame(loop);
    var dt = Math.min(1 / 30, (now - (last || now)) / 1000); last = now; t += dt;
    if (fadeTo >= 0) { fade += dt * 3.5; if (fade >= 1) { enter(fadeTo, fadeX); fadeTo = -1; } }
    else if (fade > 0) fade = Math.max(0, fade - dt * 3);
    step(dt); frame();
    var pick = pickCard(), key = pick ? pick[0] : "";
    if (key !== cardKey) { cardKey = key; if (hooks.onCard) hooks.onCard(pick ? pick[1] : null); }
    var px = Math.round(P.x / 10) * 10; if (px !== lastPx) { lastPx = px; playEl.dataset.px = px; }
  }
  function enter(i, back) {
    li = i; L = levels[i]; buildStatics(L);
    P = { x: back ? L.gate + 70 : 40, y: G, vx: 0, vy: 0, ground: true, face: back ? -1 : 1, walk: 0 };
    cam = Math.max(0, Math.min(L.len - viewW, P.x - viewW * .38)); cardKey = "-";
    playEl.dataset.level = i + 1; if (hooks.onLevel) hooks.onLevel(L, i, levels.length);
    sfx("level");
  }
  function go(i, back) { fadeTo = i; fadeX = back; fade = Math.max(fade, 0.001); }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
    W = cv.width = Math.round(r.width * dpr); H = cv.height = Math.round(r.height * dpr);
    // show at least 400 units across (phones in portrait get more sky, not a zoomed-in world); keep the ground above the touch pad
    var padH = padEl && padEl.offsetHeight ? Math.round((padEl.offsetHeight - 8) * dpr) : 0, Ha = H - padH;
    s = Math.min(Ha / VH, W / 400); viewW = W / s; oy = Math.round(Ha - VH * s);
    sky = ctx.createLinearGradient(0, 0, 0, VH); sky.addColorStop(0, "#fbfaf7"); sky.addColorStop(.7, "#e4e2dd"); sky.addColorStop(1, "#cfcdc8");
    fog = ctx.createLinearGradient(0, 170, 0, 300); fog.addColorStop(0, "rgba(242,241,238,0)"); fog.addColorStop(1, "rgba(242,241,238,.85)");
  }

  // ---------- input ----------
  var KEYMAP = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "jump", w: "jump", W: "jump", " ": "jump", e: "use", E: "use", Enter: "use", ArrowDown: "use" };
  function press(k, on) {
    if (k === "left" || k === "right") keys[k] = on ? 1 : 0;
    else if (on && k === "jump") jumpQ = 1; else if (on && k === "use") useQ = 1;
  }
  function onKey(e) {
    if (!running || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = KEYMAP[e.key]; if (!k) return;
    var tg = e.target, tag = tg && tg.tagName;
    if ((tag === "BUTTON" || tag === "A" || tag === "INPUT") && (e.key === " " || e.key === "Enter")) return;
    e.preventDefault(); press(k, e.type === "keydown");
  }
  function touch() {
    var sx = 0, sy = 0, st = 0, id = null, moved = false;
    cv.addEventListener("pointerdown", function (e) { if (id !== null) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; st = performance.now(); moved = false; try { cv.setPointerCapture(id); } catch (x) {} });
    cv.addEventListener("pointermove", function (e) {
      if (e.pointerId !== id) return; var dx = e.clientX - sx, dy = e.clientY - sy;
      if (dy < -40 && Math.abs(dy) > Math.abs(dx)) { jumpQ = 1; sy = e.clientY; moved = true; }
      if (Math.abs(dx) > 18) { keys.right = dx > 0 ? 1 : 0; keys.left = dx < 0 ? 1 : 0; moved = true; }
    });
    function up(e) { if (e.pointerId !== id) return; id = null; keys.left = keys.right = 0; if (!moved && performance.now() - st < 300) useQ = 1; }
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  }

  function start() { if (running) return; running = true; resize(); last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); keys.left = keys.right = 0; }
  function init(canvas, lv, h) {
    cv = canvas; ctx = cv.getContext("2d", { alpha: false }); levels = lv; hooks = h || {}; playEl = cv.parentNode; padEl = document.getElementById("pad");
    resize(); enter(0); touch();
    addEventListener("keydown", onKey); addEventListener("keyup", onKey);
    addEventListener("resize", function () { if (running) resize(); });
    addEventListener("blur", function () { keys.left = keys.right = 0; });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { cancelAnimationFrame(raf); } else if (running) { last = 0; raf = requestAnimationFrame(loop); } });
  }
  window.PRO_GAME = { init: init, start: start, stop: stop, press: press, go: function (i) { go(i); }, get level() { return li; } };
})();
