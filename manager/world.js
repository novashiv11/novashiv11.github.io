// Home: the board. Five solid blocks fill the screen, one for each place: its name, its number, one toy built of blocks. No scroll, no walking.
// A tap opens the place: its colour spreads from the finger over the whole screen and stays as the top of that page, so the colour always says where he is.
// Same door as before, so home.js and the map sheet need not know what is drawn: WORLD(root, { places, onEnter, still, here }) -> { set, go, play, pause, state }
(function () {
  var W = window, D = document, NS = "http://www.w3.org/2000/svg";
  var calm = function () { return W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches; };
  function el(t, a, kids) { var e = D.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); (kids || []).forEach(function (c) { e.append(c); }); return e; }
  function pts(l) { return l.map(function (p) { return p[0] + "," + p[1]; }).join(" "); }
  // one block, seen from above: x, y = its near bottom corner, w = half its width, h = its height. Light comes from the left, so the right side is the dark one
  function cube(x, y, w, h, c) { var d = w / 2, t = y - h; c = c || "";
    return [el("polygon", { class: "bk-l" + c, points: pts([[x - w, t - d], [x, t], [x, y], [x - w, y - d]]) }), el("polygon", { class: "bk-r" + c, points: pts([[x + w, t - d], [x, t], [x, y], [x + w, y - d]]) }), el("polygon", { class: "bk-t" + c, points: pts([[x, t - 2 * d], [x + w, t - d], [x, t], [x - w, t - d]]) })]; }
  function g(c, l) { return el("g", { class: c }, [].concat.apply([], l)); }
  function floor(x, y, w) { return [el("polygon", { class: "bk-s", points: pts([[x, y - w], [x + w, y - w / 2], [x, y], [x - w, y - w / 2]]) })]; }
  var ART = {
    // a stair to a flag
    quests: function () { return [g("", [floor(108, 196, 92)]), g("", [cube(148, 112, 36, 62)]), g("bk-up", [[el("path", { class: "bk-pole", d: "M148 32V-22" }), el("path", { class: "bk-ink", d: "M149-22l36 11-36 12z" })]]), g("", [cube(108, 146, 36, 58)]), g("", [cube(68, 180, 36, 40)])]; },
    // a tower that sends
    hq: function () { return [g("", [floor(104, 196, 84)]), g("", [cube(104, 184, 52, 34)]), g("", [cube(104, 130, 34, 66)]), g("", [[84, 100, 116, 134].slice(0, 2).map(function (x, i) { return el("polygon", { class: "bk-ink", points: pts([[x - 6, 84 + i * 8], [x + 4, 89 + i * 8], [x + 4, 101 + i * 8], [x - 6, 96 + i * 8]]) }); })]), g("bk-up", [[el("path", { class: "bk-pole", d: "M104 48V14" }), el("circle", { class: "bk-ink", cx: 104, cy: 10, r: 8 }), el("path", { class: "bk-wave", d: "M82-8a26 26 0 0 0 0 36M126-8a26 26 0 0 1 0 36" })]])]; },
    // a post box with a letter coming out
    dak: function () { return [g("", [floor(104, 196, 88)]), g("bk-up", [[el("polygon", { class: "bk-w", points: "66,66 140,29 140,82 66,119" }), el("path", { class: "bk-fold", d: "M66 66l42 14 32-51" })]]), g("", [cube(104, 184, 64, 74)]), g("", [[el("polygon", { class: "bk-ink", points: "50,97 94,119 94,127 50,105" })]])]; },
    // a small town of apps
    apps: function () { return [g("", [floor(104, 196, 92)]), g("", [cube(104, 116, 34, 48)]), g("", [cube(66, 140, 34, 26)]), g("bk-up", [cube(142, 140, 34, 78)]), g("", [cube(104, 172, 34, 40)]), g("", [[el("circle", { class: "bk-ink", cx: 66, cy: 97, r: 7 }), el("circle", { class: "bk-ink", cx: 104, cy: 115, r: 7 })]])]; },
    // the block with a face
    you: function () { return [g("", [floor(104, 196, 84)]), g("bk-up", [cube(104, 180, 62, 78)]), g("bk-up bk-eyes", [[el("ellipse", { class: "bk-ink", cx: 66, cy: 118, rx: 6, ry: 9 }), el("ellipse", { class: "bk-ink", cx: 92, cy: 131, rx: 6, ry: 9 }), el("path", { class: "bk-smile", d: "M66 142q12 16 26 13" })]])]; }
  };
  // other toys for the next visits (C260): a list for each place, with other sizes every time. top = where a block of half width w2 stands in the middle of the last one
  var turn = W.LETHEME && W.LETHEME.turn || 0, seed = 1; function rnd(a, b) { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; } function whole(a, b) { return Math.floor(rnd(a, b + .999)); } function top(y, w, h, w2) { return y - h - w / 2 + w2 / 2; }
  function flag(x, y, h) { return g("bk-up", [[el("path", { class: "bk-pole", d: "M" + x + " " + y + "v-" + h }), el("path", { class: "bk-ink", d: "M" + (x + 1) + " " + (y - h) + "l32 10-32 11z" })]]); }
  function pile(x, y, w, n, h, k) { var o = [], i, q = h / n; for (i = 0; i < n; i++) { o.push(g("", [cube(x, y, w, q)])); var v = w * k; y = top(y, w, q, v); w = v; } o.y = y - w / 2; return o; } // each block a little smaller than the one it stands on; y = the middle of the top
  function town(l) { return l.sort(function (a, b) { return a[1] - b[1]; }).map(function (b, i) { return g(i === 1 ? "bk-up" : "", [cube(b[0], b[1], b[2], b[3])]); }); }
  function face(x, y, k) { var a = rnd(9, 14); return g("bk-up bk-eyes", [[el("ellipse", { class: "bk-ink", cx: x - a, cy: y - a / 2, rx: 5.5 * k, ry: 8.5 * k }), el("ellipse", { class: "bk-ink", cx: x + a, cy: y + a / 2, rx: 5.5 * k, ry: 8.5 * k }), el("path", { class: "bk-smile", d: "M" + (x - a) + " " + (y + 14) + "q12 " + rnd(10, 20) + " 24 12" })]]); }
  var MORE = {
    quests: [function () { var p = pile(104, 184, rnd(56, 66), whole(3, 4), rnd(96, 116), .74); return [g("", [floor(104, 196, 92)])].concat(p, flag(104, p.y, 40)); }, // a hill of steps with the flag on top
      function () { var h = rnd(20, 27), o = [g("", [floor(108, 196, 92)])], i; for (i = 3; i >= 0; i--) { o.push(g("", [cube(58 + i * 30, 182 - i * 15, 30, h * (i + 1))])); if (i === 3) o.push(flag(148, 122 - h * 4, 34)); } return o; }],
    hq: [function () { var p = pile(104, 184, 46, 4, rnd(120, 136), .7); return [g("", [floor(104, 196, 84)])].concat(p, g("bk-up", [[el("circle", { class: "bk-ink", cx: 104, cy: p.y - 12, r: 8 }), el("path", { class: "bk-wave", d: "M84 " + (p.y - 28) + "a24 24 0 0 0 0 32M124 " + (p.y - 28) + "a24 24 0 0 1 0 32" })]])); },
      function () { var h = rnd(96, 116), l = rnd(48, 72); return [g("", [floor(104, 196, 88)]), g("", [cube(134, 150, 30, h)]), g("bk-up", [[el("path", { class: "bk-pole", d: "M134 " + (135 - h) + "v-28" }), el("circle", { class: "bk-ink", cx: 134, cy: 107 - h, r: 8 })]]), g("", [cube(74, 180, 34, l)]), g("", [[0, 1].map(function (i) { var y = 184 - l + i * 17; return el("polygon", { class: "bk-ink", points: pts([[80, y - 1], [102, y - 12], [102, y - 4], [80, y + 7]]) }); })])]; }],
    dak: [function () { var n = whole(3, 4), o = [g("", [floor(104, 196, 92)])], i, y = 184; for (i = 0; i < n; i++) o.push(g(i === n - 1 ? "bk-up" : "", [cube(104 + (i % 2 ? 5 : -5), y - i * 27, 62, 19)])); y -= (n - 1) * 27 + 19; o.push(g("bk-up", [[el("path", { class: "bk-fold", d: "M" + (104 + (n % 2 ? -5 : 5) - 62) + " " + (y - 31) + "h62l0-31M" + (104 + (n % 2 ? -5 : 5)) + " " + (y - 31) + "l62 0" })]])); return o; }, // parcels on top of each other
      function () { var k = rnd(-6, 6); return [g("", [floor(104, 196, 88)]), g("bk-up", [[46, 84].map(function (x, i) { return el("polygon", { class: "bk-w", points: pts([[x + i * 14, 74 + k * i], [x + 60 + i * 14, 44 + k * i], [x + 60 + i * 14, 100], [x + i * 14, 130]]) }); })]), g("", [cube(104, 184, 66, rnd(48, 60))]), g("", [[el("circle", { class: "bk-ink", cx: 72, cy: 144, r: 8 })]])]; }],
    apps: [function () { var l = [], i, j; for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) l.push([104 + (i - j) * 27, 130 + (i + j) * 13.5, 23, rnd(16, 72) * (1.25 - (i + j) * .18)]); return [g("", [floor(104, 196, 92)])].concat(town(l)); }, // nine small houses
      function () { return [g("", [floor(104, 196, 92)])].concat(town([[104, 118, 32, rnd(50, 84)], [66, 137, 32, rnd(20, 60)], [142, 137.5, 32, rnd(20, 60)], [104, 156, 32, rnd(14, 40)]])); }],
    you: [function () { var w = rnd(50, 58), h = rnd(58, 70), y = top(182, w, h, 26); return [g("", [floor(104, 196, 84)]), g("bk-up", [cube(104, 182, w, h)]), g("bk-up", [cube(104, y, 26, rnd(18, 28))]), face(104 - w / 2, 182 - h / 2 - w / 4 - 6, 1)]; }, // the same face with a hat
      function () { var h = rnd(44, 54), y = top(184, 60, h, 38); return [g("", [floor(104, 196, 88)]), g("", [cube(104, 184, 60, h)]), g("bk-up", [cube(104, y, 38, 46)]), face(85, y - 36, .8), g("bk-up", [[el("path", { class: "bk-pole", d: "M104 " + (y - 65) + "v-20" }), el("circle", { class: "bk-ink", cx: 104, cy: y - 88, r: 6 })]])]; }] };
  if (turn) Object.keys(MORE).forEach(function (d, i) { var f = MORE[d].concat(ART[d])[(turn - 1 + i % 2 * (1 + Math.floor((turn - 1) / 3))) % 3]; ART[d] = function () { seed = (turn * 7919 + i * 104729) % 2147483646 + 1; rnd(0, 1); rnd(0, 1); return f(); }; });
  function art(id) { return ART[id] ? el("svg", { viewBox: "0 -26 208 226", class: "bk-art", "data-art": id, "aria-hidden": "true" }, ART[id]()) : null; }
  // "2 need you" -> a big 2 with its words under it. A value without a number is one plain line
  function words(e, v) { var m = String(v || "").match(/^(\d+)\s+(.+)$/), b; e.replaceChildren(); if (!m) { e.textContent = v || ""; e.className = "bk-v"; return; } b = D.createElement("strong"); b.textContent = m[1]; e.className = "bk-v bk-num"; e.append(b, " " + m[2]); }

  // the colour spreads from the finger, then draws back to the top of the page. Only a picture: the screen under it has already changed and takes taps
  function spread(id, x, y, done) {
    if (calm() || !D.body.animate || W.LETHEME && W.LETHEME.now() !== "blocks") return done(); /* another theme moves in its own way */ var s = D.createElement("i"), far = Math.hypot(Math.max(x, W.innerWidth - x), Math.max(y, W.innerHeight - y)) + 8; s.className = "bk-spread"; s.dataset.place = id; s.setAttribute("aria-hidden", "true"); D.body.append(s);
    var a = s.animate([{ clipPath: "circle(24px at " + x + "px " + y + "px)" }, { clipPath: "circle(" + far + "px at " + x + "px " + y + "px)" }], { duration: 240, easing: "cubic-bezier(.3,0,.2,1)", fill: "forwards" }), went = false;
    var go = function () { if (went) return; went = true; done(); var top = D.querySelector(".pt"), h = top ? Math.max(0, W.innerHeight - top.getBoundingClientRect().bottom) : 0; s.animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 " + h + "px 0)", offset: .8, opacity: 1 }, { clipPath: "inset(0 0 " + h + "px 0)", opacity: 0 }], { duration: 300, easing: "cubic-bezier(.3,0,.1,1)" }).onfinish = function () { s.remove(); }; setTimeout(function () { s.remove(); }, 700); };
    a.onfinish = go; setTimeout(go, 320);
  }

  function WORLD(root, opt) {
    var P = opt.places.map(function (p) { return Object.assign({}, p); }), box = D.createElement("div"), on = false, near = opt.here || null, busy = false; box.className = "wd-tags bk" + (opt.still ? " bk-still" : "");
    function text(p) { words(p.el.querySelector(".bk-v"), p.value); p.el.setAttribute("aria-label", p.name + (p.value ? ": " + p.value : "")); p.el.dataset.tone = p.tone || "quiet"; }
    // the colour opens from his finger, then the page. A place he has been to today opens at once; a second tap on the same block does not wait; a tap on another block goes there instead
    function press(id, e) { if (opt.still) return opt.onEnter(id); var p = P.filter(function (q) { return q.id === id; })[0]; if (!p) return;
      var enter = function () { if (near !== id || busy !== id) return; busy = false; opt.onEnter(id); if (W.LE && LE.settle) LE.settle(true); }, fast = busy === id || opt.known && opt.known(id); near = id; busy = id; if (fast) return enter();
      var r = p.el.getBoundingClientRect(), tap = e && e.detail; spread(id, tap ? e.clientX : r.left + r.width / 2, tap ? e.clientY : r.top + r.height / 2, enter); }
    P.forEach(function (p) { var b = p.el = D.createElement("button"), n = D.createElement("b"), v = D.createElement("span"); b.type = "button"; b.className = "wd-tag"; b.dataset.place = p.id; n.textContent = p.name; v.className = "bk-v" + (p.id === "quests" ? " bk-main" : ""); b.append(n, v); var a = art(p.id); if (a) b.append(a); if (opt.here === p.id) b.classList.add("wd-near"); var dx = 0, dy = 0; b.onpointerdown = function (e) { dx = e.clientX; dy = e.clientY; }; b.onclick = function (e) { if (e.detail && Math.hypot(e.clientX - dx, e.clientY - dy) > 30 && dx) return; /* a drag is not a tap */ press(p.id, e); }; box.append(b); text(p); });
    root.replaceChildren(box);
    // the blocks start under the title and end above the bar at the foot, whatever the size of his text
    function fit() { var r = root.getBoundingClientRect(), n = D.documentElement.classList.contains("td-in") && D.getElementById("le-find") || D.getElementById("le-next"); /* today's job stands inside the big shape: then Find is the foot, else the shape would shrink and throw it out again */ if (!r.height) return; box.style.top = Math.max(8, opt.head.getBoundingClientRect().bottom - r.top + 6) + "px"; if (n && n.offsetHeight) box.style.bottom = Math.max(8, r.bottom - n.offsetTop + 10) + "px"; /* where it belongs, also while it has slid away for a moment */ }
    if (opt.head && !opt.still) { fit(); if (W.ResizeObserver) { var ro = new ResizeObserver(fit); ro.observe(root); ro.observe(opt.head); setTimeout(function () { var n = D.getElementById("le-next"); if (n) ro.observe(n); fit(); }, 0); } }
    D.addEventListener("keydown", function (e) { if (!on || opt.still || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; var i = "12345".indexOf(e.key); if (e.key.length === 1 && i > -1 && P[i]) press(P[i].id); });
    var api = { set: function (id, v) { var p = P.filter(function (q) { return q.id === id; })[0]; if (!p) return; var was = p.value; Object.assign(p, v); text(p); if (on && was && was !== "Loading" && was !== p.value && !calm() && p.el.animate) p.el.animate([{ transform: "scale(1)" }, { transform: "scale(1.03)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" }); },
      go: function (id) { press(id); }, play: function () { on = true; box.classList.add("bk-on"); }, pause: function () { on = false; box.classList.remove("bk-on"); }, reseed: function () { return { seed: 0, mood: "board" }; },
      state: function () { return { on: on, near: near, walking: !!busy, z: 1, seed: 0, mood: "board" }; } };
    api.play(); return api;
  }
  W.WORLD = WORLD; W.WORLDART = art; W.WORLDSAY = words; W.WORLDSPREAD = spread;
})();
