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
    function fit() { var r = root.getBoundingClientRect(), n = D.getElementById("le-next"); if (!r.height) return; box.style.top = Math.max(8, opt.head.getBoundingClientRect().bottom - r.top + 6) + "px"; if (n && n.offsetHeight) box.style.bottom = Math.max(8, r.bottom - n.offsetTop + 10) + "px"; /* where it belongs, also while it has slid away for a moment */ }
    if (opt.head && !opt.still) { fit(); if (W.ResizeObserver) { var ro = new ResizeObserver(fit); ro.observe(root); ro.observe(opt.head); setTimeout(function () { var n = D.getElementById("le-next"); if (n) ro.observe(n); fit(); }, 0); } }
    D.addEventListener("keydown", function (e) { if (!on || opt.still || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; var i = "12345".indexOf(e.key); if (e.key.length === 1 && i > -1 && P[i]) press(P[i].id); });
    var api = { set: function (id, v) { var p = P.filter(function (q) { return q.id === id; })[0]; if (!p) return; var was = p.value; Object.assign(p, v); text(p); if (on && was && was !== "Loading" && was !== p.value && !calm() && p.el.animate) p.el.animate([{ transform: "scale(1)" }, { transform: "scale(1.03)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" }); },
      go: function (id) { press(id); }, play: function () { on = true; box.classList.add("bk-on"); }, pause: function () { on = false; box.classList.remove("bk-on"); }, reseed: function () { return { seed: 0, mood: "board" }; },
      state: function () { return { on: on, near: near, walking: !!busy, z: 1, seed: 0, mood: "board" }; } };
    api.play(); return api;
  }
  W.WORLD = WORLD; W.WORLDART = art; W.WORLDSAY = words; W.WORLDSPREAD = spread;
})();
