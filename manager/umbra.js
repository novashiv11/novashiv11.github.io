// Law tree (Codex Umbra v2): the rules as a game. Phone: Web (a one-thumb globe) or Path (a level path), branch chips,
// a bottom strip and a full-screen card. Tablet landscape / PC: the globe plus a side panel. One search, in the header.
// Owner: codex.json from tijori through owner.js MGRDATA (key only, lazy, refreshed by the sync beacon).
// Visitor / demo: a small made-up sample stamped "Sample", never a fetch. textContent / createElement only (no HTML sinks).
(function () {
  var box = document.getElementById("codex"); if (!box) return;
  var W = window, D = W.DEMO || {}, root = document.documentElement, NS = "http://www.w3.org/2000/svg";
  var OWN = function () { return !D.on && root.classList.contains("owner") && !!W.MGRDATA; };
  var RM = function () { return W.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var BIG = function () { return W.matchMedia && matchMedia("(max-width:19.9em)").matches; }; // big browser text on a phone (em = his own text size): no room for the wheel, so it opens as the Path; Web stays one tap away
  var WIDE = function () { return W.matchMedia && matchMedia("(min-width:900px) and (orientation:landscape)").matches; };
  var SAMPLE = { demo: true, groups: [
    { name: "Daily habits", rules: [
      { id: "D1", rule: "Look at the plan before starting work.", why: "Made-up example: starting blind wasted a morning.", date: "2026-01-03", guard: "HONOR", check: null, new: true, breaches: { critical: 0, high: 0, normal: 1 } },
      { id: "D2", rule: "One task at a time on the phone.", why: "Made-up example: two half-done tasks felt like none.", date: "2026-01-04", guard: "HONOR", check: null },
      { id: "D3", rule: "Every page works one-handed.", why: "Made-up example: a button sat out of thumb reach.", date: "2026-01-05", guard: "MACHINE", check: "sample test" } ] },
    { name: "Safety", rules: [
      { id: "S1", rule: "Private notes need a valid key.", why: "Made-up example: keys keep notes private.", date: "2026-01-06", guard: "MACHINE", check: "sample test", new: true },
      { id: "S2", rule: "No outside scripts on the page.", why: "Made-up example: fewer moving parts, fewer surprises.", date: "2026-01-07", guard: "BLOCK", check: "sample hook" },
      { id: "S3", rule: "Say what will stop working before a change (see S1).", why: "Made-up example: a change broke a page without warning.", date: "2026-01-08", guard: "HONOR", check: null, breaches: { critical: 1, high: 0, normal: 0 }, block_due: true, due_note: "Sample: broken twice, ready to become a Block" } ] },
    { name: "Learning", rules: [
      { id: "L1", rule: "Every fix gets a test so it cannot come back.", why: "Made-up example: the same bug came back twice.", date: "2026-01-09", guard: "MACHINE", check: "sample test" },
      { id: "L2", rule: "Write down one lesson after each mistake (like L1).", why: "Made-up example: lessons forgotten were repeated.", date: "2026-01-10", guard: "HONOR", check: null } ] }
  ] };
  var mk = function (tag, cls, txt, at) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  var sv = function (n, at, p) { var e = document.createElementNS(NS, n); for (var k in at) e.setAttribute(k, at[k]); if (p) p.appendChild(e); return e; };
  var ic = function (d, w) { return W.CODEX && W.CODEX.icon ? W.CODEX.icon(d, w) : mk("span"); };
  var GN = { M: "Machine", B: "Block", H: "Honour", D: "Decision" };
  var GW = { M: "A machine check guards it", B: "A hook blocks the action", H: "Honour only: nothing checks it yet", D: "A decision on record" };
  var ago = function (t) { var s = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 1000)); return s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : Math.floor(s / 86400) + "d"; };

  // ---------- data ----------
  var data = null, err = "", loaded = false, M = null; // M = model
  function model(d) {
    var groups = (Array.isArray(d.groups) ? d.groups : []).filter(function (g) { return g && typeof g === "object"; });
    var L = [], R = {}, G = [], derived = false;
    groups.forEach(function (g, gi) {
      var ns = [];
      (Array.isArray(g.rules) ? g.rules : []).forEach(function (r) {
        if (!r || typeof r !== "object" || !r.id || R[r.id]) return;
        var b = r.breaches && typeof r.breaches === "object" ? r.breaches : {}, bn = (+b.critical || 0) + (+b.high || 0) + (+b.normal || 0);
        var o = { id: String(r.id), g: gi, gd: r.verdict ? "D" : r.guard === "MACHINE" ? "M" : r.guard === "BLOCK" ? "B" : "H", rule: String(r.rule || ""), why: r.why ? String(r.why) : "",
          check: r.check ? String(r.check) : "", date: r.date ? String(r.date) : "", br: { c: +b.critical || 0, h: +b.high || 0, n: +b.normal || 0 }, bn: bn, due: r.block_due === true, dueNote: r.due_note ? String(r.due_note) : "",
          verdict: r.verdict ? String(r.verdict) : "", who: r.who ? String(r.who) : "", rejected: r.rejected ? String(r.rejected) : "", lesson: r.lesson ? String(r.lesson) : "", ln: [], links: Array.isArray(r.links) ? r.links.map(String) : null, src: r.source ? String(r.source) : "" };
        R[o.id] = o; L.push(o); ns.push(o);
      });
      if (ns.length) G.push({ i: gi, n: String(g.name || "Rules"), ns: ns });
    });
    var add = function (a, b) { if (!a || !b || a === b) return; if (a.ln.indexOf(b.id) < 0) a.ln.push(b.id); if (b.ln.indexOf(a.id) < 0) b.ln.push(a.id); };
    var idrx = /\b([A-Z]{1,2}\d+(?:\.\d+)?|L\d{3})\b/g;
    L.forEach(function (o) {
      if (o.links) { o.links.forEach(function (x) { add(o, R[x]); }); return; }
      derived = true;
      var ns = G.filter(function (g) { return g.i === o.g; })[0].ns, i = ns.indexOf(o); add(o, ns[i + 1]); // same branch: a chain
      var m, t = o.rule + " " + o.why + " " + o.check + " " + o.dueNote; idrx.lastIndex = 0; while ((m = idrx.exec(t))) add(o, R[m[1]]); // shared ids in the text
    });
    var due = L.filter(function (o) { return o.due; });
    var dd = new Date(), pick = L.length ? L[Math.floor(Date.UTC(dd.getFullYear(), dd.getMonth(), dd.getDate()) / 864e5) % L.length] : null; // rule of the day
    var c = { M: 0, B: 0, H: 0, D: 0, br: 0 }; L.forEach(function (o) { c[o.gd]++; if (o.bn) c.br++; });
    var brk = L.filter(function (o) { return o.bn; }).sort(function (a, b) { return b.bn - a.bn; }), na = G.filter(function (g) { return /never/i.test(g.n); })[0];
    var start = due[0] || brk[0] || (pick && na && pick.g === na.i ? pick : na ? na.ns[0] : pick); // default: the branch with a due / broken rule, else Never again
    return { L: L, R: R, G: G, derived: derived, due: due, day: pick, start: start, c: c, demo: !!d.demo, as_of: d.as_of };
  }

  // ---------- DOM ----------
  var sec = mk("section", "lt", null, { id: "umbra", "aria-label": "Law tree" });
  var top = box.querySelector(".cx-top"); box.insertBefore(sec, top ? top.nextSibling : box.firstChild);
  var bar = mk("div", "lt-bar"), tog = mk("div", "lt-tog", null, { role: "group", "aria-label": "View" });
  var bWeb = mk("button", "", "Web", { type: "button", "data-v": "web", "aria-pressed": "false" }), bPath = mk("button", "", "Path", { type: "button", "data-v": "path", "aria-pressed": "false" });
  tog.append(bWeb, bPath);
  var duep = mk("button", "lt-due", "", { type: "button", hidden: "" }), how = mk("button", "lt-howb", "How drawn", { type: "button", "aria-haspopup": "dialog" });
  var stat = mk("p", "lt-stat", "");
  bar.append(tog, duep, how);
  var stage = mk("div", "lt-stage"), web = mk("div", "lt-web"), ptop = mk("div", "lt-ports"), pbot = mk("div", "lt-ports"), disc = mk("div", "lt-disc");
  var svg = sv("svg", { class: "lt-svg", role: "img", "aria-label": "One branch of rules as a wheel. Drag to spin, tap a rule." }), gl = sv("g", {}, svg), gn = sv("g", {}, svg), labs = mk("div", "lt-labs");
  disc.append(svg, labs); web.append(ptop, disc, pbot);
  var path = mk("div", "lt-path"), side = mk("aside", "lt-side", null, { "aria-label": "Rule" });
  stage.append(web, path, side);
  var strip = mk("div", "lt-strip"), back = mk("button", "lt-back", null, { type: "button", "aria-label": "Back one hop" }), card = mk("button", "lt-card", null, { type: "button" });
  back.appendChild(ic("M15 6l-6 6 6 6")); strip.append(back, card);
  var chips = mk("div", "lt-chips", null, { role: "tablist", "aria-label": "Branches" });
  var full = mk("div", "lt-full", null, { role: "dialog", "aria-modal": "true", "aria-label": "Rule card" }); full.hidden = true;
  var srch = mk("div", "lt-search", null, { role: "dialog", "aria-modal": "true", "aria-label": "Search rules" }); srch.hidden = true;
  var sh = mk("div", "lt-sh"), qi = mk("input", "lt-q", null, { type: "search", placeholder: "Search every rule", "aria-label": "Search every rule", autocomplete: "off" }), sx = mk("button", "lt-sx", null, { type: "button", "aria-label": "Close search" });
  sx.appendChild(ic("M6 6l12 12|M18 6 6 18")); sh.append(qi, sx); var res = mk("div", "lt-res", null, { role: "list" }); srch.append(sh, res);
  var hw = mk("div", "lt-how", null, { role: "dialog", "aria-modal": "true", "aria-label": "How this is drawn" }); hw.hidden = true;
  sec.append(bar, stat, stage, strip, chips);
  box.append(full, srch, hw);

  var VIEW = null, F = null, H = [], PG = 0, ROT = 0, VR = 0, RAF = 0, GOAL = null, DW = 360, DH = 400, DRAG = null, nodes = {}, links = [], LAY = null;
  // short name: the first clause of the rule when it is whole, else cut at a word boundary with an ellipsis; at most 28 characters. The card has the full rule
  function name(o) { var t = o.rule.replace(/\s+/g, " ").trim(), m = t.match(/[.;:](?=\s|$)|[,(\u2014\u2013]| - /), c = (m && t.slice(0, m.index).trim()) || t;
    if (c.length <= 28 && !(m && /[,(]/.test(m[0]))) return c; var w = c.split(" "), out = ""; for (var i = 0; i < w.length; i++) { var n = out ? out + " " + w[i] : w[i]; if (n.length > 27) break; out = n; }
    out = out || c.slice(0, 27); while (/\s(a|an|and|as|at|before|but|by|for|from|if|in|is|not|of|on|or|than|that|the|to|when|with|will)$/i.test(out)) out = out.replace(/\s+\S+$/, ""); return out + "\u2026"; }
  function imp(o) { return o.bn * 2 + Math.min(o.ln.length, 4) + (o.gd === "B" || o.gd === "M" ? 2 : 0) + (o.due ? 3 : 0); }

  function shape(o, p) { // Block = solid paper with a lock, Machine = blue ring + dot, Honour = dim ring, Decision = diamond; broken = red crack + count; block due = pulsing red ring
    if (o.gd === "M") { sv("circle", { r: 21, class: "s-m" }, p); sv("circle", { r: 6, class: "s-md" }, p); }
    else if (o.gd === "B") { sv("rect", { x: -20, y: -20, width: 40, height: 40, rx: 10, class: "s-b" }, p); sv("rect", { x: -7, y: -1, width: 14, height: 10, rx: 2, class: "s-bl" }, p); sv("path", { d: "M-4 -1v-4a4 4 0 0 1 8 0v4", class: "s-bs" }, p); }
    else if (o.gd === "D") sv("path", { d: "M0 -22L22 0L0 22L-22 0Z", class: "s-d" + (o.verdict === "MAHA" ? " maha" : "") }, p);
    else { sv("circle", { r: 20, class: "s-h" }, p); sv("circle", { r: 3, class: "s-hd" }, p); }
    if (o.due) sv("circle", { r: 21, class: "s-due" }, p);
    if (o.bn) { sv("path", { d: "M-7 -14L-2 -5L-7 1L1 8L-2 15", class: "s-cr" }, p); sv("circle", { cx: 15, cy: -15, r: 9, class: "s-bc" }, p); var t = sv("text", { x: 15, y: -10.5, "text-anchor": "middle", class: "s-bt" }, p); t.textContent = String(o.bn); }
    return p;
  }
  function glyph(o, size) { var s = sv("svg", { viewBox: "-26 -26 52 52", width: size, height: size, "aria-hidden": "true", class: "lt-gl" }); shape(o, s); return s; }
  var grp = function (gi) { return M.G.filter(function (g) { return g.i === gi; })[0]; };
  var lampOf = function (G) { return G.ns.some(function (o) { return o.bn; }) ? "r" : G.ns.some(function (o) { return o.gd === "M" || o.gd === "B"; }) ? "g" : "q"; };

  function build() {
    gl.textContent = ""; gn.textContent = ""; nodes = {}; links = []; chips.textContent = ""; LAY = null;
    M.G.forEach(function (G) {
      var b = mk("button", "lt-chip", null, { type: "button", role: "tab", "data-g": String(G.i), "aria-selected": "false" });
      b.append(mk("i", "lamp " + lampOf(G), null, { "aria-hidden": "true" }), mk("span", "", G.n), mk("b", "", String(G.ns.length))); chips.appendChild(b);
    });
    var seen = {};
    M.L.forEach(function (o) { o.ln.forEach(function (x) { var k = [o.id, x].sort().join("|"), t = M.R[x]; if (seen[k] || !t || t.g !== o.g) return; seen[k] = 1; links.push({ a: o, b: t, el: sv("path", { class: "lk" }, gl) }); }); });
    M.L.forEach(function (o) { var g = sv("g", { class: "nd", "data-id": o.id }, gn); sv("circle", { r: 26, class: "foc" }, g); var s = sv("g", { class: "gly" }, g); shape(o, s); sv("circle", { r: 22, class: "core" }, g); nodes[o.id] = g; });
    var dn = M.due.length; duep.hidden = !dn; duep.textContent = ""; if (dn) { duep.append(mk("i", "lamp r", null, { "aria-hidden": "true" }), mk("span", "", "Due " + dn)); duep.setAttribute("aria-label", "Block due on " + dn + (dn === 1 ? " rule" : " rules") + ": go to " + M.due[0].id); }
  }
  function stamp() {
    var cm = box.querySelector(".cx-mode"); if (!cm) return;
    if (!M) { cm.className = "cx-mode"; cm.textContent = ""; return; }
    if (M.demo) { cm.className = "cx-mode cx-smp"; cm.textContent = "Sample"; }
    else { cm.className = "cx-mode"; cm.textContent = M.as_of && !isNaN(Date.parse(M.as_of)) ? "data " + ago(M.as_of) + " old" : "data age unknown"; }
    var c = M.c; stat.textContent = M.L.length + " · " + c.M + " machine · " + c.B + " block · " + c.br + " broken";
  }

  // ---------- web: one branch as a spinning wheel, other branches as portals ----------
  function measure() { DW = disc.clientWidth || 360; DH = disc.clientHeight || 400; svg.setAttribute("viewBox", "0 0 " + DW + " " + DH); LAY = null; }
  function on() { return M && VIEW === "web" && !box.hidden && !document.hidden && full.hidden && srch.hidden; }
  function kick() { if (!RAF && on()) RAF = requestAnimationFrame(frame); }
  var MOST = 45;
  function stale() { return !LAY || LAY.g !== PG || !LAY.all && F && M.R[F] && M.R[F].g === PG && LAY.f !== F && [F].concat(M.R[F].ln).some(function (x) { return M.R[x] && M.R[x].g === PG && !LAY.by[x]; }); } // what he looks at, and its neighbours, are always on the wheel
  function layout() { // sunflower: the most important rules in the middle; every node smaller than its nearest gap (no overlaps)
    var G = grp(PG), ns = G.ns.slice().sort(function (a, b) { return imp(b) - imp(a); });
    if (ns.length > MOST) { var f = M.R[F], must = f && f.g === PG ? [f.id].concat(f.ln) : []; ns = ns.filter(function (o) { return must.indexOf(o.id) > -1; }).concat(ns.filter(function (o) { return must.indexOf(o.id) < 0; })).slice(0, MOST).sort(function (a, b) { return imp(b) - imp(a); }); } // a branch only grows: the wheel keeps the most important ones and whatever he looks at, Path and Search have them all
    var n = ns.length, R = Math.max(40, Math.min(DW, DH) / 2 - 16);
    var pts = ns.map(function (o, i) { return { o: o, r: R * Math.sqrt((i + 0.5) / n), a: i * 2.39996 }; });
    pts.forEach(function (p) { p.x0 = p.r * Math.cos(p.a); p.y0 = p.r * Math.sin(p.a); });
    pts.forEach(function (p) { var nn = 1e9; pts.forEach(function (q) { if (q !== p) nn = Math.min(nn, Math.hypot(p.x0 - q.x0, p.y0 - q.y0)); });
      var want = 20 + Math.min(imp(p.o), 8) * 2.5; p.d = Math.max(8, Math.min(want, nn - 6, 46)); });
    LAY = { g: PG, R: R, pts: pts, by: {}, f: F, all: n === G.ns.length }; pts.forEach(function (p) { LAY.by[p.o.id] = p; });
  }
  function frame() {
    RAF = 0; var moving = false;
    if (GOAL != null && !DRAG) { var d = Math.atan2(Math.sin(GOAL - ROT), Math.cos(GOAL - ROT)); if (Math.abs(d) < 0.002 || RM()) { ROT = GOAL; GOAL = null; } else { ROT += d * 0.18; moving = true; } }
    else if (Math.abs(VR) > 0.0005 && !DRAG) { ROT += VR; VR *= 0.93; moving = true; }
    draw(); if ((moving || DRAG) && on()) kick();
  }
  function goalFor(id) { var p = LAY && LAY.by[id]; if (!p || p.r < 1) return ROT; return -Math.PI / 2 - p.a; } // turn the focus to the top
  function draw() {
    if (!M) return; if (disc.clientWidth && (disc.clientWidth !== DW || disc.clientHeight !== DH)) measure(); if (stale()) layout(); var cx = DW / 2, cy = DH / 2, c = Math.cos(ROT), s = Math.sin(ROT);
    Object.keys(nodes).forEach(function (id) { var g = nodes[id], p = LAY.by[id]; if (!p) { g.style.display = "none"; return; } g.style.display = "";
      var o = p.o; o.sx = cx + p.x0 * c - p.y0 * s; o.sy = cy + p.x0 * s + p.y0 * c; o.wr = p.d / 2;
      g.setAttribute("transform", "translate(" + o.sx.toFixed(1) + " " + o.sy.toFixed(1) + ") scale(" + (p.d / 44).toFixed(3) + ")"); g.classList.toggle("f", id === F); });
    links.forEach(function (L) { if (L.a.g !== PG || !LAY.by[L.a.id] || !LAY.by[L.b.id]) { L.el.style.display = "none"; return; } L.el.style.display = ""; var hi = L.a.id === F || L.b.id === F;
      var mx = (L.a.sx + L.b.sx) / 2, my = (L.a.sy + L.b.sy) / 2, qx = cx + (mx - cx) * 1.25, qy = cy + (my - cy) * 1.25;
      L.el.setAttribute("d", "M" + L.a.sx.toFixed(1) + " " + L.a.sy.toFixed(1) + "Q" + qx.toFixed(1) + " " + qy.toFixed(1) + " " + L.b.sx.toFixed(1) + " " + L.b.sy.toFixed(1)); L.el.classList.toggle("hi", hi); });
    labels();
  }
  var pool = [];
  function labels() { // names, never bare ids: focus + neighbours always (at least 2 when they exist), then broken / machine / block rules where they fit
    var f = F && M.R[F] && M.R[F].g === PG ? M.R[F] : null, want = [], have = {}, Mg = 2;
    if (f) { want.push({ o: f, k: "f" }); have[f.id] = 1; f.ln.map(function (x) { return M.R[x]; }).filter(function (o) { return o && o.g === PG; }).forEach(function (o) { if (!have[o.id]) { have[o.id] = 1; want.push({ o: o, k: "n" }); } }); }
    LAY.pts.forEach(function (p) { var o = p.o; if (!have[o.id] && (o.bn || o.gd === "M" || o.gd === "B" || o.due)) { have[o.id] = 1; want.push({ o: o, k: "x" }); } });
    while (pool.length < want.length) { var d = mk("button", "lt-l", null, { type: "button" }); labs.appendChild(d); pool.push(d); }
    pool.forEach(function (d, i) { var w = want[i]; if (!w) { d.hidden = true; return; } var o = w.o, key = o.id + w.k;
      if (d._k !== key) { d._k = key; d.textContent = ""; d.append(mk("span", "lt-lid", o.id), mk("span", "lt-ln", name(o))); d.dataset.id = o.id; d.className = "lt-l" + (w.k === "f" ? " f" : "") + (o.bn ? " br" : ""); d.setAttribute("aria-label", (w.k === "f" ? "Open " : "Go to ") + o.id + ": " + o.rule); d._w = 0; }
      d.hidden = false; d.style.left = "-9999px"; d.style.top = "0px"; });
    pool.forEach(function (d, i) { if (want[i] && !d._w) { d._w = Math.ceil(d.offsetWidth) || 120; d._h = Math.ceil(d.offsetHeight) || 46; } });
    var boxes = [], circ = LAY.pts.map(function (p) { return { l: p.o.sx - p.d / 2, t: p.o.sy - p.d / 2, r: p.o.sx + p.d / 2, b: p.o.sy + p.d / 2, id: p.o.id }; });
    var hit = function (b, c, g) { return b.l < c.r + g && b.r > c.l - g && b.t < c.b + g && b.b > c.t - g; };
    var free = function (b, own, strict) { if (b.l < Mg || b.t < Mg || b.r > DW - Mg || b.b > DH - Mg) return false; for (var i = 0; i < boxes.length; i++) if (hit(b, boxes[i], 3)) return false;
      if (strict) for (var j = 0; j < circ.length; j++) if (circ[j].id !== own && hit(b, circ[j], 1)) return false; return true; };
    var placed = 0;
    want.forEach(function (w, i) { var o = w.o, d = pool[i], wd = d._w, Hh = d._h, r = o.wr || 10, cs = [];
      [0, 20, 44, 70].forEach(function (gp) { cs.push([o.sx - wd / 2, o.sy + r + 4 + gp], [o.sx - wd / 2, o.sy - r - 4 - Hh - gp], [o.sx + r + 4 + gp, o.sy - Hh / 2], [o.sx - r - 4 - wd - gp, o.sy - Hh / 2], [o.sx + r, o.sy + r + gp], [o.sx - r - wd, o.sy - r - Hh - gp]); });
      var got = null; [true, false].some(function (strict) { if (!strict && w.k === "x") return true; for (var k = 0; k < cs.length; k++) { var b = { l: cs[k][0], t: cs[k][1], r: cs[k][0] + wd, b: cs[k][1] + Hh };
        if (w.k !== "x") { b.l = Math.max(Mg, Math.min(DW - Mg - wd, b.l)); b.r = b.l + wd; b.t = Math.max(Mg, Math.min(DH - Mg - Hh, b.t)); b.b = b.t + Hh; }
        if (free(b, o.id, strict)) { got = b; return true; } } return false; });
      if (!got) { d.hidden = true; return; } boxes.push(got); placed++; d.style.left = got.l.toFixed(1) + "px"; d.style.top = got.t.toFixed(1) + "px"; });
  }
  function ports() { // the other branches: small orbs at the rim of the wheel, tap to travel
    ptop.textContent = ""; pbot.textContent = ""; var others = M.G.filter(function (G) { return G.i !== PG; }), wt = [0, 0];
    others.slice().sort(function (a, b) { return b.n.length - a.n.length; }).forEach(function (G) { var k = wt[0] <= wt[1] ? 0 : 1; wt[k] += G.n.length + 6; G._band = k; }); // balance the two rims
    others.forEach(function (G) { var i = G._band ? 99 : 0, half = 1; var b = mk("button", "lt-port", null, { type: "button", "data-g": String(G.i), "aria-label": "Travel to " + G.n + ", " + G.ns.length + " rules" });
      b.append(mk("i", "orb " + lampOf(G), null, { "aria-hidden": "true" }), mk("span", "", G.n), mk("b", "", String(G.ns.length))); (i < half ? ptop : pbot).appendChild(b); });
  }
  web.addEventListener("click", function (e) { var b = e.target.closest(".lt-port"); if (b) travel(+b.dataset.g); });
  function travel(gi) { var G = grp(gi); if (!G) return; var first = G.ns.slice().sort(function (a, b) { return imp(b) - imp(a); })[0]; hop(first.id); }
  function hop(id, noHist) {
    var o = M && M.R[id]; if (!o) return; if (F && F !== id && !noHist) { H.push(F); if (H.length > 20) H.shift(); }
    var moved = o.g !== PG; F = id; mark(o.g); if (moved) { LAY = null; ports(); measure(); }
    stripDraw(); if (WIDE()) sideDraw();
    if (VIEW === "web") { if (stale()) layout(); GOAL = goalFor(id); VR = 0; if (RM() || !on() || moved) { ROT = GOAL; GOAL = null; draw(); } kick(); }
  }
  function mark(gi) { PG = gi; [].forEach.call(chips.children, function (c) { var s = +c.dataset.g === gi; c.classList.toggle("on", s); c.setAttribute("aria-selected", String(s)); }); }
  function stripDraw() {
    var o = F && M.R[F]; card.textContent = ""; back.disabled = !H.length; if (!o) return;
    var t = mk("span", "lt-ct"); t.append(mk("b", "", o.id + " · " + GN[o.gd] + (o.bn ? " · broken " + o.bn + "×" : "") + (o.due ? " · Block due" : "")), mk("span", "lt-cr", VIEW === "web" && !WIDE() ? name(o) : o.rule));
    card.append(glyph(o, 40), t, ic("M6 15l6-6 6 6", 20)); card.className = "lt-card" + (o.due ? " due" : ""); card.setAttribute("aria-label", "Open card: " + o.id + " " + o.rule);
  }
  var ang = function (e) { var r = svg.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - DH / 2, e.clientX - r.left - DW / 2); };
  svg.addEventListener("pointerdown", function (e) { try { svg.setPointerCapture(e.pointerId); } catch (x) {} DRAG = { x: e.clientX, y: e.clientY, a: ang(e), t: performance.now(), m: 0, tg: e.target.closest ? e.target.closest(".nd") : null }; GOAL = null; VR = 0; kick(); });
  svg.addEventListener("pointermove", function (e) { if (!DRAG) return; DRAG.m = Math.max(DRAG.m, Math.hypot(e.clientX - DRAG.x, e.clientY - DRAG.y)); if (DRAG.m < 6) return;
    var a = ang(e), d = Math.atan2(Math.sin(a - DRAG.a), Math.cos(a - DRAG.a)), now = performance.now(); ROT += d; VR = RM() ? 0 : d * 16 / Math.max(8, now - DRAG.t); DRAG.a = a; DRAG.t = now; kick(); });
  function up() { if (!DRAG) return; var d = DRAG; DRAG = null; if (d.m < 6) { VR = 0; if (d.tg) { var id = d.tg.getAttribute("data-id"); if (id === F && !WIDE()) openFull(id); else hop(id); } } else if (performance.now() - d.t > 90) VR = 0; kick(); }
  svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
  labs.addEventListener("click", function (e) { var b = e.target.closest(".lt-l"); if (!b) return; if (b.dataset.id === F && !WIDE()) openFull(F); else hop(b.dataset.id); });
  back.onclick = function () { if (H.length) hop(H.pop(), true); };
  card.onclick = function () { if (F) openFull(F); };

  // ---------- path ----------
  function pathDraw(gi) {
    var G = M.G.filter(function (g) { return g.i === gi; })[0] || M.G[0]; if (!G) return; mark(G.i); path.textContent = "";
    var hd = mk("h3", "lt-ph"); hd.append(mk("span", "", G.n), mk("small", "", G.ns.length + (G.ns.length === 1 ? " rule" : " rules"))); path.appendChild(hd);
    var ol = mk("ol", "lt-pl");
    G.ns.forEach(function (o, i) { var li = mk("li", "lt-pi" + (i % 2 ? " r" : "")), b = mk("button", "lt-prow", null, { type: "button", "data-id": o.id });
      var tx = mk("span", "lt-pt"); tx.append(mk("b", "", o.id + " · " + GN[o.gd]), mk("span", "lt-pr", o.rule));
      if (o.bn || o.due) tx.appendChild(mk("span", "lt-pb", (o.bn ? "Broken " + o.bn + "×" : "") + (o.due ? (o.bn ? " · " : "") + "Block due" : "")));
      b.append(glyph(o, 56), tx); li.appendChild(b); ol.appendChild(li); });
    path.appendChild(ol);
  }
  path.addEventListener("click", function (e) { var b = e.target.closest(".lt-prow"); if (b) { F = b.dataset.id; if (WIDE()) { sideDraw(); hi(b); } else openFull(F); } });
  function hi(b) { [].forEach.call(path.querySelectorAll(".lt-prow.on"), function (x) { x.classList.remove("on"); }); if (b) b.classList.add("on"); }

  // ---------- card (full screen on phone, side panel when wide) ----------
  function cardBody(o, wrap) {
    var ns = M.G.filter(function (g) { return g.i === o.g; })[0].ns, i = ns.indexOf(o), bn = M.G.filter(function (g) { return g.i === o.g; })[0].n;
    var hd = mk("div", "lt-fh"); hd.append(mk("b", "", o.id), mk("span", "", GN[o.gd] + " · " + bn), mk("span", "lt-fn", (i + 1) + " / " + ns.length)); wrap.appendChild(hd);
    var big = mk("div", "lt-fbig"); big.appendChild(glyph(o, 88)); wrap.appendChild(big);
    wrap.appendChild(mk("p", "lt-frule", o.rule));
    var kv = mk("dl", "lt-kv"), row = function (k, v, c) { if (!v) return; kv.append(mk("dt", "", k), mk("dd", c || "", v)); };
    row("Why", o.why || "Not written down yet.");
    row("Who guards it", GW[o.gd] + (o.check ? ": " + o.check : o.gd === "M" || o.gd === "B" ? "" : "."));
    row("Breaches", o.bn ? [o.br.c ? o.br.c + " critical" : "", o.br.h ? o.br.h + " high" : "", o.br.n ? o.br.n + " normal" : ""].filter(Boolean).join(" · ") : "None recorded", o.bn ? "bad" : "");
    if (o.due) row("Block due", o.dueNote || "Broken often enough to become a Block.", "bad");
    row("Verdict", o.verdict); row("Decided by", o.who); row("Rejected", o.rejected); row("Lesson", o.lesson);
    row("Added", o.date);
    wrap.appendChild(kv); if (W.CAME) wrap.appendChild(W.CAME.strip({ rule: o.id }));
    var nb = o.ln.map(function (x) { return M.R[x]; }).filter(Boolean);
    if (nb.length) { wrap.appendChild(mk("h4", "lt-jh", "Linked rules" + (M.derived && !o.links ? " (derived)" : ""))); var j = mk("div", "lt-jump");
      nb.forEach(function (t) { var b = mk("button", "lt-j", null, { type: "button", "data-j": t.id }); var s = mk("span", "lt-jt"); s.append(mk("b", "", t.id), mk("span", "", t.rule)); b.append(glyph(t, 32), s); j.appendChild(b); }); wrap.appendChild(j); }
    return { i: i, n: ns.length, ns: ns };
  }
  var FC = null, opener = null;
  function openFull(id) {
    var o = M.R[id]; if (!o) return; if (WIDE()) { hop(id); return; }
    if (full.hidden) opener = document.activeElement; FC = o; F = id; mark(o.g); full.textContent = "";
    var bd = mk("div", "lt-fb"), info = cardBody(o, bd), ft = mk("div", "lt-ff");
    var pv = mk("button", "lt-pv", null, { type: "button", "aria-label": "Previous rule" }), nx = mk("button", "lt-nx", null, { type: "button", "aria-label": "Next rule" }), cl = mk("button", "lt-fx", null, { type: "button", "aria-label": "Close card" });
    pv.appendChild(ic("M15 6l-6 6 6 6")); nx.appendChild(ic("M9 6l6 6-6 6")); cl.appendChild(ic("M6 6l12 12|M18 6 6 18")); pv.disabled = info.i === 0; nx.disabled = info.i === info.n - 1;
    pv.onclick = function () { openFull(info.ns[info.i - 1].id); }; nx.onclick = function () { openFull(info.ns[info.i + 1].id); }; cl.onclick = closeFull;
    ft.append(pv, mk("span", "lt-fs", "Swipe for next"), nx, cl); full.append(bd, ft); full.hidden = false; cl.focus({ preventScroll: true });
  }
  function closeFull() { if (full.hidden) return; full.hidden = true; var o = FC; FC = null; if (o) { if (VIEW === "web") hop(o.id, o.id === F); else { var b = path.querySelector('.lt-prow[data-id="' + o.id + '"]'); if (b) { b.scrollIntoView({ block: "center" }); hi(b); b.focus({ preventScroll: true }); } } } stripDraw(); }
  full.addEventListener("click", function (e) { var j = e.target.closest("[data-j]"); if (j) openFull(j.dataset.j); });
  (function () { var sx0 = 0, sy0 = 0; full.addEventListener("touchstart", function (e) { sx0 = e.touches[0].clientX; sy0 = e.touches[0].clientY; }, { passive: true });
    full.addEventListener("touchend", function (e) { var dx = e.changedTouches[0].clientX - sx0, dy = e.changedTouches[0].clientY - sy0; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { var b = full.querySelector(dx < 0 ? ".lt-nx" : ".lt-pv"); if (b && !b.disabled) b.click(); } }, { passive: true }); })();
  function sideDraw() { side.textContent = ""; var o = F && M.R[F]; if (!o) { side.appendChild(mk("p", "lt-empty", "Tap a rule.")); return; } cardBody(o, side); }
  side.addEventListener("click", function (e) { var j = e.target.closest("[data-j]"); if (j) hop(j.dataset.j); });

  // ---------- search (the only one) ----------
  function openSearch() { if (!M) return; srch.hidden = false; qi.value = ""; results(); qi.focus(); }
  function closeSearch() { if (srch.hidden) return; srch.hidden = true; var f = box.querySelector(".cx-find"); if (f) f.focus(); kick(); }
  function results() {
    var s = qi.value.trim().toLowerCase(); res.textContent = "";
    if (!s) { res.appendChild(mk("p", "lt-empty", "Type a word: a rule, a reason, an id like N18, or the name of a check.")); return; }
    var hits = M.L.filter(function (o) { return (o.id + " " + o.rule + " " + o.why + " " + o.check + " " + o.lesson + " " + o.dueNote).toLowerCase().indexOf(s) >= 0; });
    res.appendChild(mk("p", "lt-rn", hits.length + (hits.length === 1 ? " rule" : " rules") + " match"));
    if (!hits.length) return;
    hits.slice(0, 60).forEach(function (o) { var b = mk("button", "lt-rc", null, { type: "button", role: "listitem", "data-id": o.id }), tx = mk("span", "lt-pt");
      tx.append(mk("b", "", o.id + " · " + GN[o.gd] + " · " + M.G.filter(function (g) { return g.i === o.g; })[0].n), mk("span", "lt-pr", o.rule)); b.append(glyph(o, 40), tx); res.appendChild(b); });
    if (hits.length > 60) res.appendChild(mk("p", "lt-rn", "Showing the first 60. Add a word to narrow it."));
  }
  qi.oninput = results; sx.onclick = closeSearch;
  res.addEventListener("click", function (e) { var b = e.target.closest(".lt-rc"); if (!b) return; srch.hidden = true; hop(b.dataset.id); if (VIEW === "path") pathDraw(M.R[b.dataset.id].g); openFull(b.dataset.id); });
  var fb = box.querySelector(".cx-find"); if (fb) fb.onclick = openSearch;

  // ---------- how this is drawn ----------
  how.onclick = function () { hw.textContent = ""; var b = mk("div", "lt-hb");
    b.append(mk("h3", "", "How this is drawn"),
      mk("p", "", M && M.demo ? "This is a made-up sample. Shiv's real rules are private and only load on his own device." : "Every dot is one rule from your rulebook (" + (M ? M.L.length : 0) + " rules). Counts are real; nothing is invented."),
      mk("p", "", "Shape = who guards it: blue ring = a machine check, white lock = a hook blocks it, hollow grey = honour only, diamond = a decision."),
      mk("p", "", "Red crack and number = times broken. Amber ring = Block due."),
      mk("p", "", M && M.derived ? "Lines: your rulebook has no links yet, so neighbours are derived: the next rule in the same branch, plus any rule whose id is named in the text." : "Lines come from the links in your rulebook."),
      mk("p", "", M ? "All rules: " + M.L.length + " · " + M.c.M + " machine · " + M.c.B + " block · " + M.c.H + " honour · " + M.c.D + " decisions · " + M.c.br + " broken." : ""),
      mk("p", "", "Web shows one branch at a time as a wheel: the most important rules (broken, guarded, most linked) sit in the middle and are drawn bigger. The other branches are the orbs at the edge: tap one to travel. A big branch shows its 45 most important rules; Path and Search have them all."),
      mk("p", "", "Starting rule: a Block-due rule, else the most broken rule, else Never again." + (M && M.day ? " Rule of the day: " + M.day.id + " (in search and the Path)." : "")));
    var c = mk("button", "lt-hx", "Close", { type: "button" }); c.onclick = function () { hw.hidden = true; how.focus(); }; b.appendChild(c); hw.appendChild(b); hw.hidden = false; c.focus(); };

  // ---------- view switching ----------
  function setView(v) {
    VIEW = v; sec.dataset.view = v; bWeb.setAttribute("aria-pressed", String(v === "web")); bPath.setAttribute("aria-pressed", String(v === "path"));
    if (!M) return;
    if (v === "web") { var f = F || (M.start && M.start.id); PG = M.R[f] ? M.R[f].g : PG; ports(); measure(); F = null; hop(f, true); draw(); kick(); } else { pathDraw(F ? M.R[F].g : PG); if (WIDE()) sideDraw(); }
  }
  bWeb.onclick = function () { setView("web"); }; bPath.onclick = function () { setView("path"); };
  chips.addEventListener("click", function (e) { var b = e.target.closest(".lt-chip"); if (!b) return; var gi = +b.dataset.g, G = M.G.filter(function (g) { return g.i === gi; })[0];
    if (VIEW === "web") travel(gi); else { pathDraw(gi); path.scrollTop = 0; } });
  duep.onclick = function () { var o = M && M.due[0]; if (!o) return; if (VIEW === "web") hop(o.id); else { pathDraw(o.g); var b = path.querySelector('.lt-prow[data-id="' + o.id + '"]'); if (b) { b.scrollIntoView({ block: "center" }); hi(b); } openFull(o.id); } };
  box.addEventListener("keydown", function (e) { if (e.key !== "Escape") return;
    if (!hw.hidden) { hw.hidden = true; e.preventDefault(); } else if (!full.hidden) { closeFull(); e.preventDefault(); } else if (!srch.hidden) { closeSearch(); e.preventDefault(); } }, true);

  function render() {
    stamp(); var showing = !!M; sec.classList.toggle("empty", !showing);
    if (fb) fb.hidden = !showing; // nothing to search
    if (!showing) { path.textContent = ""; sec.dataset.view = "path"; var nb = mk("div", "lt-none", null, { role: "status" }); nb.appendChild(mk("p", "", err || "Opening your rules…")); // VIEW stays as it was: a Retry that works opens the usual view
      if (err) { var rb = mk("button", "lt-retry", "Retry", { type: "button" }); rb.onclick = function () { again = true; err = ""; render(); load(true); }; nb.appendChild(rb); }
      path.appendChild(nb); if (again && err) { again = false; rb.focus({ preventScroll: true }); } return; }
    again = false;
    build(); if (!F || !M.R[F]) F = M.start && M.start.id; H = H.filter(function (id) { return M.R[id]; });
    setView(VIEW || (RM() || BIG() ? "path" : "web")); stripDraw(); if (WIDE()) sideDraw();
  }
  var again = false; // a Retry was tapped: if it fails too, the keyboard goes back to the button
  function set(j) { if (j && typeof j === "object" && Array.isArray(j.groups)) { data = j; err = ""; M = model(j); } else if (!data) err = "Your rules came back in a shape this screen cannot read. Nothing is lost."; loaded = true; render(); }
  function load(fresh) { if (!OWN()) { loaded = true; M = model(SAMPLE); render(); return; }
    W.MGRDATA("codex.json", fresh).then(set, function (s) { if (!data) err = s === 404 ? "Your rules are not in your private notes yet. They show here once they are saved." : "Could not load your rules. Check your connection, then try again."; loaded = true; render(); }); }
  var tick = 0;
  new MutationObserver(function () {
    if (box.hidden) { clearInterval(tick); tick = 0; full.hidden = srch.hidden = hw.hidden = true; return; }
    if (!loaded) load(false); else if (!M && OWN()) { err = ""; render(); load(true); } else render();
    if (!tick) tick = setInterval(function () { if (!box.hidden && M) stamp(); }, 30000);
  }).observe(box, { attributes: true, attributeFilter: ["hidden"] });
  addEventListener("resize", function () { if (!box.hidden && M) { if (VIEW === "web") { measure(); draw(); } if (WIDE()) sideDraw(); } });
  if (W.MGRSYNC && W.MGRSYNC.on) W.MGRSYNC.on(function () { if (loaded && OWN()) load(true); });
  W.UMBRA = { sample: SAMPLE, model: function () { return M; }, load: function () { if (!loaded) load(false); }, state: function () { return M ? "ok" : err ? "Not loaded" : loaded ? "Not loaded" : ""; }, guard: function (o) { return GN[o.gd]; } }; // the Core asks for the rules only when he opens that place, like the Codex itself
})();
