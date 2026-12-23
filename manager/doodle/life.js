// life: a drawing becomes a creature. Drawn high it flies, drawn low it walks, a closed round one rolls
(function (D) {
  "use strict";
  var TAU = D.TAU, rand = Math.random, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  D.birth = function (list) {
    var b = D.box(list), w = b[2] - b[0], h = b[3] - b[1], pad = 24, k = Math.min(D.dpr, 2), cy = (b[1] + b[3]) / 2, ratio = w / Math.max(1, h);
    var big = list.slice().sort(function (x, y) { return y.p.length - x.p.length; })[0], n = big.p.length;
    var skins = [1, 2, 3].map(function (j) { // three slightly different tracings, so the line breathes
      var c = document.createElement("canvas"), x = c.getContext("2d"); c.width = Math.ceil((w + pad * 2) * k); c.height = Math.ceil((h + pad * 2) * k);
      x.setTransform(k, 0, 0, k, (pad - b[0]) * k, (pad - b[1]) * k); 
      // a body: a shape he closed, or nearly closed, is filled, so nobody is see-through; a soft light stands around it
      var hue = function (s) { return s.k === "rainbow" ? "#FFD23F" : s.c; }, solid = list.filter(function (s) { var q = D.box([s]), m = s.p.length; return m > 40 && Math.hypot(s.p[0] - s.p[m - 4], s.p[1] - s.p[m - 3]) < Math.max(q[2] - q[0], q[3] - q[1]) * .6; });
      solid.forEach(function (s) { x.beginPath(); for (var i = 0; i < s.p.length; i += 4) x.lineTo(s.p[i], s.p[i + 1]); x.closePath(); x.shadowColor = hue(s); x.shadowBlur = 18 * k; x.fillStyle = "#1B2140"; x.fill(); x.shadowBlur = 0; x.globalAlpha = .5; x.fillStyle = hue(s); x.fill(); x.globalAlpha = 1; });
      list.forEach(function (s) { D.ink(x, s, j); }); return c;
    });
    var closed = Math.hypot(big.p[0] - big.p[n - 4], big.p[1] - big.p[n - 3]) < Math.max(26, (w + h) * .1);
    var ownEyes = list.filter(function (s) { var q = D.box([s]), B = D.box([big]); return s !== big && q[0] > B[0] && q[2] < B[2] && q[1] > B[1] && q[3] < B[3] && q[2] - q[0] < w * .28 && q[3] - q[1] < h * .28 && q[3] < b[1] + h * .62; }).length > 1;
    var fly = cy < D.H * .36, roll = !fly && closed && ratio > .75 && ratio < 1.35 && list.length < 3;
    var c = { x: (b[0] + b[2]) / 2, y: cy, hx: (b[0] + b[2]) / 2, hy: cy, w: w, h: h, pad: pad, skins: skins, c: big.k === "rainbow" ? "#FFD23F" : big.c, fly: fly, roll: roll, eyes: !ownEyes,
      vx: 0, vy: fly ? 0 : -160 - rand() * 160, dir: rand() < .5 ? -1 : 1, a: 0, sq: 0, t: rand() * 9, size: 1, speed: 40 + rand() * 55, note: 180 + 26000 / (w + h + 60), blink: .6 + rand() * 4, legs: ratio > 1.5 ? 4 : 2, list: list };
    // the face sits on one shape he drew, the biggest closed one if there is one, never in the empty space between two
    var shape = function (s) { var q = D.box([s]), m = s.p.length, W = q[2] - q[0], H = q[3] - q[1], shut = Math.hypot(s.p[0] - s.p[m - 4], s.p[1] - s.p[m - 3]) < Math.max(26, (W + H) * .1); return { q: q, W: W, H: H, v: (W + 8) * (H + 8) * (shut ? 3 : 1) }; };
    var F = list.map(shape).sort(function (a, z) { return z.v - a.v; })[0]; c.fx = (F.q[0] + F.q[2]) / 2 - c.x; c.fy = (F.q[1] + F.q[3]) / 2 - c.y; c.fw = F.W; c.fh = F.H;
    c.leg = roll || fly ? 0 : clamp(h * .22 + 6, 12, 34); return c;
  };
  D.at = function (x, y) {
    for (var i = D.crowd.length - 1; i >= 0; i--) { var c = D.crowd[i]; if (!c.hero && !c.fixed && Math.abs(x - c.x) < c.w * c.size / 2 + 18 && Math.abs(y - c.y) < c.h * c.size / 2 + 18) return c; }
    return null;
  };
  D.puff = function (x, y, c, n) {
    for (var i = 0; i < n; i++) { var a = rand() * TAU, v = 60 + rand() * 170; D.bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, c: c, l: 1 }); }
    if (D.bits.length > 160) D.bits.splice(0, D.bits.length - 160);
  };

  function food(c, hw, hh) {
    var goal = null, best = 1e9;
    D.crumbs.forEach(function (m) {
      var d = Math.hypot(m.x - c.x, m.y - c.y); if (d < best) { best = d; goal = m; }
      if (!m.eaten && d < Math.max(26, Math.min(hw, hh) + 14 + c.leg)) { m.eaten = 1; c.size = Math.min(c.hero ? c.size : 1.8, c.size * 1.07); c.sq = .35; D.puff(m.x, m.y, m.c, 6); D.ping(c.note * 2, .1); D.ping(c.note * 2.5, .1, .08); D.buzz(12); }
    });
    return goal;
  }
  D.live = function (c, dt) {
    c.t += dt; c.blink -= dt; if (c.blink < -.13) c.blink = 1.5 + rand() * 4;
    if (c.back) { var f = 1 - Math.exp(-dt * 10); c.x += (c.hx - c.x) * f; c.y += (c.hy - c.y) * f; c.a *= 1 - f; c.sq *= 1 - f; c.size += (1 - c.size) * f; return; }
    if (c.fixed) { c.a = Math.sin(c.t * 2.2) * .05; return; }
    if (c.held) { c.a = Math.sin(c.t * 14) * .12; return; }
    var hw = c.w * c.size / 2, hh = c.h * c.size / 2, feet = c.y + hh + c.leg, ground = (D.story.on ? D.story.ground(c, feet) : D.floor()) - hh - c.leg, goal = food(c, hw, hh), pen = D.hover;
    if (c.goal !== undefined) goal = { x: c.goal, y: c.mate && c.fly ? c.hy : c.y }; else if (!goal && pen && !pen.on && performance.now() - pen.t < 2500) goal = pen;
    if (c.fly) {
      var near = goal === pen ? 1 : 0, gx = goal ? goal.x + near * Math.cos(c.t * 1.6 + c.note) * 80 : c.hx + Math.sin(c.t * .5 + c.note) * D.W * (c.roam || .22), gy = goal ? goal.y + near * Math.sin(c.t * 1.6 + c.note) * 60 : c.hy + Math.sin(c.t * 1.1) * 40;
      c.vx = (c.vx + (gx - c.x) * dt * 3.2) * (1 - dt * 1.7); c.vy = (c.vy + (gy - c.y) * dt * 3.2) * (1 - dt * 1.7); c.a = clamp(c.vx * .0016, -.5, .5); c.dir = c.vx < 0 ? -1 : 1;
    } else {
      var down = c.y >= ground - 2, there = goal && Math.abs(goal.x - c.x) < (c.hero ? 8 : 24); c.vy += 1500 * dt;
      if (down) {
        if (goal && !there) c.dir = goal.x < c.x ? -1 : 1; else if (!goal && rand() < dt * .16) c.dir *= -1;
        c.vx += (c.dir * (c.hero ? 170 : c.speed * (goal ? 2.6 : 1)) * (there ? 0 : 1) - c.vx) * Math.min(1, dt * 5);
        if (goal && goal !== pen && goal.y < c.y - hh && Math.abs(goal.x - c.x) < 60 && rand() < dt * 5) c.vy = -620; else if (!c.hero && c.h > c.w * 1.6 && rand() < dt * 1.4) c.vy = -330;
      }
      if (c.roll) c.a += c.vx * dt / Math.max(18, hh); else c.a = down ? Math.sin(c.t * 9) * .05 * Math.min(1, Math.abs(c.vx) / 40) : c.a * .96;
    }
    c.x += c.vx * dt; c.y += c.vy * dt; c.sq *= Math.exp(-dt * 7);
    if (!c.fly && c.y > ground) {
      if (c.vy > 260) { c.sq = Math.min(.45, c.vy / 1700); D.ping(c.note * .5, .07); if (c.vy > 620) D.puff(c.x, feet, c.c, 4); }
      c.y = ground; c.vy = c.vy > 260 ? -c.vy * (c.roll ? .5 : .28) : 0;
    }
    if (c.hero || c.mate) return;
    if (c.fly) { var m = Math.min(D.W / 2, hw + 40); if (c.x < m) c.vx += 900 * dt; if (c.x > D.W - m) c.vx -= 900 * dt; }
    if (c.x < hw * .6) { c.x = hw * .6; c.vx = Math.abs(c.vx) * .7; c.dir = 1; } if (c.x > D.W - hw * .6) { c.x = D.W - hw * .6; c.vx = -Math.abs(c.vx) * .7; c.dir = -1; }
    if (c.y < hh * .5) { c.y = hh * .5; c.vy = Math.abs(c.vy) * .4; }
  };

  function legs(g, c, hh) {
    g.strokeStyle = c.c; g.lineWidth = 4; g.lineCap = "round";
    for (var i = 0; i < c.legs; i++) {
      var f = c.legs === 2 ? (i ? .22 : -.22) : (i / 3 - .5) * .8, s = Math.sin(c.t * (6 + Math.abs(c.vx) * .07) + i * Math.PI) * Math.min(1, Math.abs(c.vx) / 40), x = f * c.w * c.size, top = hh * c.size * .82, foot = hh * c.size + c.leg, up = Math.max(0, -s) * 7;
      g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + s * 5, (top + foot) / 2, x + s * 12, foot - up); g.lineTo(x + s * 12 + c.dir * 7, foot - up); g.stroke();
    }
  }
  function wings(g, c, hw, hh) {
    var beat = Math.sin(c.t * 17) * .55, w = clamp(c.fw * .45, 26, 80); g.fillStyle = c.c;
    [-1, 1].forEach(function (d) { g.save(); g.translate(c.fx + d * c.fw * .4, c.fy - c.fh * .08); g.rotate(d * (beat - .3)); g.globalAlpha = .8; g.beginPath(); g.ellipse(d * w * .55, 0, w * .6, w * .28, 0, 0, TAU); g.fill(); g.restore(); });
  }
  function eyes(g, c, hh) {
    var r = clamp(Math.min(c.fw, c.fh) * .15 + 3, 6, 20), y = c.fy - c.fh * (c.roll ? .1 : .21), pen = D.hover, look = pen && !pen.on ? Math.atan2(pen.y - c.y, pen.x - c.x) - c.a : c.dir > 0 ? .1 - c.a : Math.PI - .1 - c.a;
    [-1, 1].forEach(function (d) {
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(c.fx + d * r * 1.12, y, r, c.blink < 0 ? r * .12 : r, 0, 0, TAU); g.fill();
      if (c.blink >= 0) { g.fillStyle = "#0B0E1A"; g.beginPath(); g.arc(c.fx + d * r * 1.12 + Math.cos(look) * r * .42, y + Math.sin(look) * r * .42, r * .5, 0, TAU); g.fill(); }
    });
    // a mouth: a smile, open when it flies up, falls or eats
    var my = y + r * 1.75, wide = Math.abs(c.vy) > 220 || c.sq > .2; if (c.fh > r * 4.4) { g.beginPath(); if (wide) { g.fillStyle = "#3A0F2E"; g.ellipse(c.fx, my, r * .5, r * .62, 0, 0, TAU); g.fill(); } else { g.strokeStyle = "#0B0E1A"; g.lineWidth = Math.max(2.5, r * .24); g.lineCap = "round"; g.arc(c.fx, my - r * .45, r * .7, .2 * Math.PI, .8 * Math.PI); g.stroke(); } }
  }
  D.paint = function (g, c, t) {
    var hw = c.w / 2, hh = c.h / 2, alive = !c.back;
    g.save(); g.translate(c.x, c.y); if (alive && c.leg) legs(g, c, hh);
    g.rotate(c.a); g.scale(c.size * (1 + c.sq * .5), c.size * (1 - c.sq * .5) * (1 + (alive ? Math.sin(c.t * 5) * .018 : 0)));
    if (alive && c.fly) wings(g, c, hw, hh);
    g.drawImage(c.skins[alive ? Math.floor(t * 7 + c.note) % 3 : 0], -hw - c.pad, -hh - c.pad, c.w + c.pad * 2, c.h + c.pad * 2);
    if (alive && c.eyes) eyes(g, c, hh);
    g.restore();
  };
})(window.DD);
