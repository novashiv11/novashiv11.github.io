// The stage: what every drawn theme shares. One 2D canvas behind the app, one thing for each place, dust in the air, drag to look around, rest when nobody touches it.
// A theme calls LETHEME.stage(id, { col, home, tall, make(id, size), back(g, S), tip, board, edge, size }) and only says what things look like. The page says where a thing stands (.bk-art[data-art]).
(() => {
  const W = window, D = document, root = D.documentElement, X = .866, rgba = (c, a) => "rgba(" + c.map(Math.round) + "," + a + ")", mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), seeded = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
  const iso = (x, y, z) => [(x - y) * X, (x + y) * .5 - z];
  // room for a thing made of boxes [x, y, width, depth, floor, height] (and single points more): a canvas of the right size, put(point) into it, one unit in pixels, and the light on the floor under it
  function room(B, more, s0, k) { const P = more.slice(); B.forEach(b => [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(q => [0, 1].forEach(z => P.push(iso(b[0] + b[2] * q[0], b[1] + b[3] * q[1], b[4] + b[5] * z)))));
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = 2 * s0 / Math.max(w, h), pad = s0 * .62, c2 = D.createElement("canvas"), c = c2.getContext("2d"); c2.width = Math.ceil(w * s + pad * 2); c2.height = Math.ceil(h * s + pad * 2);
    const put = p => [pad + (p[0] - x0) * s, pad + (p[1] - y0) * s], foot = put(iso(B[0][2] / 2, B[0][3] / 2, 0)), wide = Math.min(foot[0], c2.width - foot[0]), glow = c.createRadialGradient(0, 0, 0, 0, 0, wide); glow.addColorStop(0, rgba(k, .5)); glow.addColorStop(1, rgba(k, 0)); c.save(); c.translate(foot[0], foot[1]); c.scale(1, .34); c.fillStyle = glow; c.fillRect(-c2.width, -c2.width, c2.width * 2, c2.width * 2); c.restore();
    return { c2, c, s, put }; }
  function stage(name, T) { const cv = D.createElement("canvas"), g = cv.getContext("2d"), motion = matchMedia("(prefers-reduced-motion:reduce)"), COL = T.col, bag = {}; if (!g) { root.classList.add("th-dim"); return; }
  cv.className = "th-cv"; cv.setAttribute("aria-hidden", "true"); D.body.prepend(cv);
  let vw = 0, vh = 0, dpr = 1, on = true, raf = 0, still = motion.matches, last = 0, quiet = performance.now(), clock = 0, pace = 1, skip = false, at = "", hand = null, pan = 0, push = 0, tint = T.home.slice(), goal = T.home, slow = 0, count = 0;
  const ents = Object.keys(COL).map(id => ({ id, x: 0, y: 0, r: 0, a: 0, gx: 0, gy: 0, gr: 0, ga: 0, live: false, home: false }));
  const S = () => ({ vw, vh, dpr, clock, still, pan: Math.max(-1, Math.min(1, pan)), push, tint, home: D.body.dataset.tab === "world" });
  function thing(id, r) { const s0 = Math.round(r * dpr / 6) * 6, key = id + s0; if (bag[key]) return bag[key]; for (const k in bag) if (k.startsWith(id) && Object.keys(bag).length > 24) delete bag[k]; const t = T.make(id, s0); t.s0 = s0; return bag[key] = t; } // drawn once for each size, then only copied
  const motes = (r => Array.from({ length: 54 }, () => [r(), r(), .3 + r() * .7, r() * 6.3]))(seeded(77));
  function aim() { const tab = D.body.dataset.tab, home = tab === "world", pt = D.querySelector(".pt:not([hidden]) .bk-art");
    for (const e of ents) { const s = home ? D.querySelector('#world .wd-tag[data-place="' + e.id + '"] .bk-art') : pt && pt.dataset.art === e.id ? pt : null, r = s && s.getBoundingClientRect(), live = !!r && r.width > 4 && r.bottom > -60;
      if (live) { const tall = !home && T.tall[e.id] ? .86 : 1, nr = Math.min(r.width, r.height) * (home && e.id === "quests" ? .5 : .47) * tall, x = r.left + r.width / 2, y = r.top + r.height / 2 + (1 - tall) * r.height * .5; if (e.a < .02 && !e.live) { e.x = x; e.y = y + nr * .4; e.r = nr * .8; } if (!home && e.live && at === tab) e.y += y - e.gy; e.gx = x; e.gy = y; e.gr = nr; e.ga = 1; } else e.ga = 0;
      e.live = live; e.home = home; }
    if (at !== tab) { at = tab; push = still ? 0 : 1; goal = home ? T.home : COL[pt && pt.dataset.art] || T.home; } }
  function sign() { // the board in front of the middle thing: the page's own words stand on it
    const e = ents[0]; if (!e.home || !e.live || e.a < .05) return; const box = [...D.querySelectorAll('#world .wd-tag[data-place="quests"]>b,#world .wd-tag[data-place="quests"] .bk-v')].map(n => { const q = D.createRange(); q.selectNodeContents(n); return q.getBoundingClientRect(); }).filter(r => r.width); if (!box.length) return;
    const l = Math.min(...box.map(r => r.left)) - 22, t = Math.min(...box.map(r => r.top)) - 9, w = Math.max(...box.map(r => r.right)) + 22 - l, h = Math.max(...box.map(r => r.bottom)) + 11 - t, k = T.edge || COL.quests; g.globalAlpha = e.a; g.beginPath(); if (g.roundRect) g.roundRect(l, t, w, h, 14); else g.rect(l, t, w, h); g.fillStyle = T.board; g.fill(); g.lineWidth = 2; g.strokeStyle = rgba(k, 1); g.shadowColor = rgba(k, 1); g.shadowBlur = 18 * dpr; g.stroke(); g.shadowBlur = 0; g.globalAlpha = 1; }
  function paint() { g.setTransform(dpr, 0, 0, dpr, 0, 0); T.back(g, S());
    for (const p of motes) { const y = ((p[1] - clock * .012 * p[2]) % 1 + 1) % 1, a = (.18 + .3 * Math.sin(clock * .8 + p[3])) * p[2]; if (a <= 0) continue; g.fillStyle = rgba(mix(tint, [255, 226, 180], .55), a); g.beginPath(); g.arc((p[0] + Math.sin(clock * .2 + p[3]) * .012) * vw, y * vh, .8 + p[2] * 1.1, 0, 7); g.fill(); }
    for (const e of ents) { if (e.a < .01 || e.r < 3) continue; const t = thing(e.id, e.gr || e.r), k = e.r * dpr / t.s0 / dpr, w = t.c.width * k, h = t.c.height * k; g.globalAlpha = e.a; g.drawImage(t.c, e.x - w / 2, e.y - h / 2, w, h); if (t.tip && T.tip) T.tip(g, S(), e.x + t.tip[0] * k, e.y + t.tip[1] * k, e.r, e.a); g.globalAlpha = 1; }
    sign(); }
  function size() { vw = W.innerWidth; vh = W.innerHeight; dpr = Math.min(slow ? 1 : 2, W.devicePixelRatio || 1); cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); T.size && T.size(); }
  const covered = () => root.classList.contains("cx-on") || root.classList.contains("core-on");
  function kick() { quiet = performance.now(); if (on && !raf && !D.hidden) raf = requestAnimationFrame(frame); }
  function frame(t) { raf = 0; if (!on || D.hidden) { last = 0; return; } const idle = t - quiet, real = last ? (t - last) / 1000 : 0, dt = Math.min(.05, real); pace = idle > 28000 ? Math.max(0, pace - dt * .5) : Math.min(1, pace + dt * 2);
    if (still || covered() || pace <= 0) { last = 0; if (covered()) return; } else raf = requestAnimationFrame(frame); if (!still && idle > 4000 && (skip = !skip)) return; last = still || pace <= 0 ? 0 : t; // half the pictures when nobody touches it, none after half a minute
    if (!slow && real > 0 && real < .5 && idle < 4000 && ++count > 20) { if (real > .03) slow = -~slow; if (count > 80) { slow = slow > 30 ? 1 : 0; count = 0; if (slow) size(); } else slow = 0; }
    if (!still) clock += dt * pace; aim(); const f = still ? 1 : 1 - Math.exp(-dt * 7); for (const e of ents) { e.x += (e.gx - e.x) * f; e.y += (e.gy - e.y) * f; e.r += (e.gr - e.r) * f; e.a += (e.ga - e.a) * (still ? 1 : 1 - Math.exp(-dt * (e.live ? 7 : 11))); } tint = mix(tint, goal, still ? 1 : 1 - Math.exp(-dt * 3)); push *= still ? 0 : Math.exp(-dt * 2.4); if (!hand) pan *= still ? 0 : Math.exp(-dt * .8); paint(); }
  addEventListener("pointerdown", e => { hand = [e.clientX, pan]; kick(); }, { capture: true, passive: true }); addEventListener("pointermove", e => { if (hand && e.buttons && !still) pan = hand[1] + (e.clientX - hand[0]) / vw * 1.6; kick(); }, { passive: true }); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { hand = null; kick(); }, { passive: true });
  addEventListener("scroll", kick, { passive: true }); addEventListener("keydown", kick, { passive: true }); addEventListener("resize", () => { size(); kick(); }); D.addEventListener("mgr-tab", kick); addEventListener("mgr-world", kick); D.addEventListener("visibilitychange", () => { last = 0; kick(); }); motion.addEventListener("change", () => { still = motion.matches; kick(); });
  new MutationObserver(kick).observe(root, { attributes: true, attributeFilter: ["class"] });
  W.LETHEME.scene(name, { on: v => { on = v; cv.hidden = !v; if (v) { at = ""; size(); kick(); } }, state: () => ({ on, running: !!raf, pace, shapes: ents.filter(e => e.live).map(e => ({ id: e.id, x: Math.round(e.x), y: Math.round(e.y), r: Math.round(e.r), a: +e.a.toFixed(2) })) }) });
  size(); kick(); }
  Object.assign(W.LETHEME, { stage, draw: { rgba, mix, seeded, iso, room, X } });
})();
