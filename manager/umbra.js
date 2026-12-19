// Law tree (Codex Umbra v2): the rules as a game. Phone: Web (a one-thumb globe) or Path (a level path), branch chips,
// a bottom strip and a full-screen card. Tablet landscape / PC: the globe plus a side panel. One search, in the header.
// Owner: codex.json from tijori through owner.js MGRDATA (key only, lazy, refreshed by the sync beacon).
// Visitor / demo: a small made-up sample stamped "Sample", never a fetch. textContent / createElement only (no HTML sinks).
(function () {
  var box = document.getElementById("codex"); if (!box) return;
  var W = window, D = W.DEMO || {}, root = document.documentElement, NS = "http://www.w3.org/2000/svg";
  var OWN = function () { return !D.on && root.classList.contains("owner") && !!W.MGRDATA; };
  var RM = function () { return W.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };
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
    return { L: L, R: R, G: G, derived: derived, due: due, day: pick, demo: !!d.demo, as_of: d.as_of };
  }

  // ---------- DOM ----------
  var sec = mk("section", "lt", null, { id: "umbra", "aria-label": "Law tree" });
  var top = box.querySelector(".cx-top"); box.insertBefore(sec, top ? top.nextSibling : box.firstChild);
  var bar = mk("div", "lt-bar"), tog = mk("div", "lt-tog", null, { role: "group", "aria-label": "View" });
  var bWeb = mk("button", "", "Web", { type: "button", "data-v": "web", "aria-pressed": "false" }), bPath = mk("button", "", "Path", { type: "button", "data-v": "path", "aria-pressed": "false" });
  tog.append(bWeb, bPath);
  var duep = mk("button", "lt-due", "", { type: "button" }), how = mk("button", "lt-howb", "How drawn", { type: "button", "aria-haspopup": "dialog" });
  var stat = mk("p", "lt-stat", "");
  bar.append(tog, duep, how);
  var stage = mk("div", "lt-stage"), web = mk("div", "lt-web"), svg = sv("svg", { class: "lt-svg", role: "img", "aria-label": "Rules on a globe. Drag to spin, tap a rule." }), gl = sv("g", {}, svg), gn = sv("g", {}, svg), labs = mk("div", "lt-labs");
  web.append(svg, labs);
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

  var VIEW = null, F = null, H = [], PG = 0, WR = [1, 0, 0, 0, 1, 0, 0, 0, 1], WVX = 0, WVY = 0, RAF = 0, LAST = 0, GLIDE = false, WWd = 360, WHt = 400, DRAG = null, nodes = {}, links = [];
  var mm = function (A, B) { var C = []; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return C; };
  var mv = function (A, v) { return [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]]; };
  var nrm = function (v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  var crs = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var rot = function (k, t) { var c = Math.cos(t), s = Math.sin(t), C = 1 - c, x = k[0], y = k[1], z = k[2]; return [c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C]; };

  function shape(o, p, big) { // one glyph per guard: Machine ring, Block lock, Honour hollow, Decision diamond; red crack + count if broken
    if (o.gd === "M") { sv("circle", { r: 25, class: "s-mg" }, p); sv("circle", { r: 21, class: "s-m" }, p); sv("circle", { r: 5, class: "s-md" }, p); }
    else if (o.gd === "B") { sv("rect", { x: -21, y: -21, width: 42, height: 42, rx: 10, class: "s-b" }, p); sv("rect", { x: -7, y: -1, width: 14, height: 10, rx: 2, class: "s-bl" }, p); sv("path", { d: "M-4 -1v-4a4 4 0 0 1 8 0v4", class: "s-bs" }, p); }
    else if (o.gd === "D") sv("path", { d: "M0 -24L24 0L0 24L-24 0Z", class: "s-d" + (o.verdict === "MAHA" ? " maha" : "") }, p);
    else sv("circle", { r: 21, class: "s-h" }, p);
    if (o.due) sv("circle", { r: 27, class: "s-due" }, p);
    if (o.bn) { sv("path", { d: "M-8 -15L-2 -6L-7 1L1 8L-2 16", class: "s-cr" }, p); sv("circle", { cx: 19, cy: -19, r: 10, class: "s-bc" }, p); var t = sv("text", { x: 19, y: -14.5, "text-anchor": "middle", class: "s-bt" }, p); t.textContent = String(o.bn); }
    return p;
  }
  function glyph(o, size) { var s = sv("svg", { viewBox: "-30 -30 60 60", width: size, height: size, "aria-hidden": "true", class: "lt-gl" }); shape(o, s); return s; }

  function build() {
    gl.textContent = ""; gn.textContent = ""; nodes = {}; links = []; chips.textContent = "";
    var n = M.G.length;
    M.G.forEach(function (G, k) { // branch centres spread over the sphere, rules in a spiral cap around each
      var y = n === 1 ? 0 : 0.75 - 1.5 * k / (n - 1), rr = Math.sqrt(1 - y * y), th = k * 2.39996, c = [rr * Math.sin(th), y, rr * Math.cos(th)];
      var e1 = nrm(crs(Math.abs(c[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], c)), e2 = crs(c, e1), m = G.ns.length, cap = Math.min(0.62, 0.18 + 0.06 * Math.sqrt(m));
      G.ns.forEach(function (o, i) { var r = cap * Math.sqrt((i + 0.5) / m), t = i * 2.39996;
        o.v = nrm([0, 1, 2].map(function (j) { return c[j] * Math.cos(r) + (e1[j] * Math.cos(t) + e2[j] * Math.sin(t)) * Math.sin(r); })); });
      var b = mk("button", "lt-chip", null, { type: "button", role: "tab", "data-g": String(k), "aria-selected": "false" });
      var lamp = G.ns.some(function (o) { return o.bn; }) ? "r" : G.ns.some(function (o) { return o.gd === "M" || o.gd === "B"; }) ? "g" : "q";
      b.append(mk("i", "lamp " + lamp, null, { "aria-hidden": "true" }), mk("span", "", G.n), mk("b", "", String(G.ns.length))); chips.appendChild(b);
    });
    var seen = {};
    M.L.forEach(function (o) { o.ln.forEach(function (x) { var k = [o.id, x].sort().join("|"); if (seen[k]) return; seen[k] = 1; links.push({ a: o, b: M.R[x], el: sv("path", { class: "lk" }, gl) }); }); });
    M.L.forEach(function (o) { var g = sv("g", { class: "nd", "data-id": o.id }, gn); sv("circle", { r: 26, class: "hit" }, g); shape(o, g); sv("circle", { r: 31, class: "foc" }, g); nodes[o.id] = g; });
    var dn = M.due.length; duep.hidden = !dn; duep.textContent = ""; if (dn) { duep.append(mk("i", "lamp r", null, { "aria-hidden": "true" }), mk("span", "", "Due " + dn)); duep.setAttribute("aria-label", "Block due on " + dn + (dn === 1 ? " rule" : " rules") + ": go to " + M.due[0].id); }
  }
  function stamp() {
    var cm = box.querySelector(".cx-mode"); if (!cm) return;
    if (!M) { cm.className = "cx-mode"; cm.textContent = err || "Opening…"; return; }
    if (M.demo) { cm.className = "cx-mode cx-smp"; cm.textContent = "Sample"; }
    else { cm.className = "cx-mode"; cm.textContent = M.as_of && !isNaN(Date.parse(M.as_of)) ? "data " + ago(M.as_of) + " old" : "data age unknown"; }
    var c = { M: 0, B: 0, H: 0, D: 0 }, br = 0; M.L.forEach(function (o) { c[o.gd]++; if (o.bn) br++; });
    stat.textContent = M.L.length + " rules · " + c.M + " machine · " + c.B + " block · " + c.H + " honour" + (c.D ? " · " + c.D + " decisions" : "") + " · " + br + " broken" + (M.demo ? " · made-up sample" : "");
  }

  // ---------- web (globe) ----------
  function proj(v) { var p = mv(WR, v), R = Math.min(WWd, WHt) * 0.44; return { x: WWd / 2 + p[0] * R, y: WHt / 2 - p[1] * R, z: p[2] }; }
  function measure() { WWd = web.clientWidth || 360; WHt = web.clientHeight || 400; svg.setAttribute("viewBox", "0 0 " + WWd + " " + WHt); }
  function on() { return M && VIEW === "web" && !box.hidden && !document.hidden && full.hidden && srch.hidden; }
  function kick() { if (!RAF && on()) RAF = requestAnimationFrame(frame); }
  function frame() {
    RAF = 0; var moving = false;
    if (GLIDE && F) { var u = mv(WR, M.R[F].v), ang = Math.acos(Math.max(-1, Math.min(1, u[2])));
      if (ang < 0.003) GLIDE = false; else { var ax = ang > 3.1 ? [0, 1, 0] : nrm(crs(u, [0, 0, 1])), st = RM() ? ang : Math.max(ang * 0.16, Math.min(ang, 0.012)); WR = mm(rot(ax, st), WR); moving = true; } }
    else if (Math.abs(WVX) + Math.abs(WVY) > 0.0004 && !DRAG) { WR = mm(mm(rot([0, 1, 0], WVX), rot([1, 0, 0], WVY)), WR); WVX *= 0.94; WVY *= 0.94; moving = true; }
    draw();
    if ((moving || DRAG) && on()) kick();
  }
  function draw() {
    var order = [];
    M.L.forEach(function (o) { var q = proj(o.v), d = (q.z + 1) / 2, f = o.id === F, dia = f ? 56 : (WWd >= 700 ? 12 + 22 * d : 8 + 16 * d); o.sx = q.x; o.sy = q.y; o.z = q.z; o.wr = dia / 2;
      var g = nodes[o.id]; g.setAttribute("transform", "translate(" + q.x.toFixed(1) + " " + q.y.toFixed(1) + ") scale(" + (dia / 44).toFixed(3) + ")");
      g.style.opacity = f ? 1 : (0.15 + 0.85 * d * d).toFixed(2); g.style.pointerEvents = q.z > -0.3 ? "auto" : "none"; g.classList.toggle("f", f); order.push(o); });
    order.sort(function (a, b) { return a.z - b.z; }); order.forEach(function (o) { gn.appendChild(nodes[o.id]); });
    links.forEach(function (L) { var a = L.a, b = L.b, m = nrm([a.v[0] + b.v[0], a.v[1] + b.v[1], a.v[2] + b.v[2]]), c = proj([m[0] * 1.2, m[1] * 1.2, m[2] * 1.2]), hi = a.id === F || b.id === F;
      L.el.setAttribute("d", "M" + a.sx.toFixed(1) + " " + a.sy.toFixed(1) + "Q" + c.x.toFixed(1) + " " + c.y.toFixed(1) + " " + b.sx.toFixed(1) + " " + b.sy.toFixed(1));
      L.el.classList.toggle("hi", hi); L.el.style.opacity = hi ? 0.9 : (0.04 + 0.22 * ((a.z + b.z) / 2 + 1) / 2).toFixed(2); });
    labels();
  }
  var pool = [];
  function labels() { // labels only on the focus and its neighbours, placed so no two boxes touch
    var want = [], f = F && M.R[F], boxes = [], placed = [], Mg = 4, Hh = 44;
    if (f && f.z > -0.1) { want.push({ o: f, k: "f" }); f.ln.map(function (x) { return M.R[x]; }).filter(function (o) { return o && o.z > 0; }).slice(0, WWd >= 700 ? 10 : 6).forEach(function (o) { want.push({ o: o, k: "n" }); });
      boxes.push({ l: f.sx - 34, t: f.sy - 34, r: f.sx + 34, b: f.sy + 34 }); }
    var free = function (b) { if (b.l < Mg || b.t < Mg || b.r > WWd - Mg || b.b > WHt - Mg) return false; for (var i = 0; i < boxes.length; i++) { var c = boxes[i]; if (b.l < c.r + 3 && b.r > c.l - 3 && b.t < c.b + 3 && b.b > c.t - 3) return false; } return true; };
    want.forEach(function (w) { var o = w.o, wd = Math.max(48, 18 + 9.5 * o.id.length) + (o.bn ? 26 : 0), r = o.wr || 12, cs = [];
      if (w.k === "f") cs = [[o.sx - wd / 2, o.sy + r + 6], [o.sx - wd / 2, o.sy - r - 6 - Hh], [o.sx + r + 6, o.sy - Hh / 2], [o.sx - r - 6 - wd, o.sy - Hh / 2]];
      else [0, 24, 50].forEach(function (gp) { cs.push([o.sx + r + 4 + gp, o.sy - Hh / 2], [o.sx - r - 4 - wd - gp, o.sy - Hh / 2], [o.sx - wd / 2, o.sy - r - 4 - Hh - gp], [o.sx - wd / 2, o.sy + r + 4 + gp]); });
      for (var i = 0; i < cs.length; i++) { var b = { l: cs[i][0], t: cs[i][1], r: cs[i][0] + wd, b: cs[i][1] + Hh }; if (w.k === "f") { b.l = Math.max(Mg, Math.min(WWd - Mg - wd, b.l)); b.r = b.l + wd; b.t = Math.max(Mg, Math.min(WHt - Mg - Hh, b.t)); b.b = b.t + Hh; } if (free(b)) { boxes.push(b); placed.push({ w: w, b: b, wd: wd }); break; } } });
    while (pool.length < placed.length) { var d = mk("button", "lt-l", null, { type: "button" }); labs.appendChild(d); pool.push(d); }
    pool.forEach(function (d, i) { var p = placed[i]; if (!p) { d.hidden = true; return; } var o = p.w.o, key = o.id + p.w.k + o.bn;
      if (d._k !== key) { d._k = key; d.textContent = o.id; if (o.bn) d.appendChild(mk("span", "lt-lbr", String(o.bn))); d.dataset.id = o.id; d.className = "lt-l" + (p.w.k === "f" ? " f" : "") + (o.bn ? " br" : ""); d.setAttribute("aria-label", (p.w.k === "f" ? "Open " : "Go to ") + o.id + ": " + o.rule); }
      d.hidden = false; d.style.left = p.b.l.toFixed(1) + "px"; d.style.top = p.b.t.toFixed(1) + "px"; d.style.width = p.wd + "px"; });
  }
  function hop(id, noHist) {
    var o = M && M.R[id]; if (!o) return; if (F && F !== id && !noHist) { H.push(F); if (H.length > 20) H.shift(); }
    F = id; GLIDE = true; WVX = WVY = 0; LAST = performance.now(); mark(o.g); stripDraw(); if (WIDE()) sideDraw(); if (VIEW === "web") { kick(); if (RM() || !on()) { if (M) { while (GLIDE) { var u = mv(WR, o.v), ang = Math.acos(Math.max(-1, Math.min(1, u[2]))); if (ang < 0.003) { GLIDE = false; break; } WR = mm(rot(ang > 3.1 ? [0, 1, 0] : nrm(crs(u, [0, 0, 1])), ang), WR); } if (VIEW === "web") draw(); } } }
  }
  function mark(gi) { PG = gi; [].forEach.call(chips.children, function (c) { var s = +c.dataset.g === gi; c.classList.toggle("on", s); c.setAttribute("aria-selected", String(s)); }); }
  function stripDraw() {
    var o = F && M.R[F]; card.textContent = ""; back.disabled = !H.length; if (!o) return;
    var t = mk("span", "lt-ct"); t.append(mk("b", "", o.id + " · " + GN[o.gd] + (o.bn ? " · broken " + o.bn + "×" : "") + (o.due ? " · Block due" : "")), mk("span", "lt-cr", o.rule));
    card.append(glyph(o, 40), t, ic("M6 15l6-6 6 6", 20)); card.className = "lt-card" + (o.due ? " due" : ""); card.setAttribute("aria-label", "Open card: " + o.id + " " + o.rule);
  }
  svg.addEventListener("pointerdown", function (e) { try { svg.setPointerCapture(e.pointerId); } catch (x) {} DRAG = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), m: 0, tg: e.target.closest ? e.target.closest(".nd") : null }; GLIDE = false; WVX = WVY = 0; kick(); });
  svg.addEventListener("pointermove", function (e) { if (!DRAG) return; var dx = e.clientX - DRAG.lx, dy = e.clientY - DRAG.ly, now = performance.now(), dt = Math.max(8, now - DRAG.t);
    DRAG.m = Math.max(DRAG.m, Math.hypot(e.clientX - DRAG.x, e.clientY - DRAG.y)); if (DRAG.m < 6) return;
    var R = Math.min(WWd, WHt) * 0.44; WR = mm(mm(rot([0, 1, 0], dx / R), rot([1, 0, 0], dy / R)), WR); WVX = RM() ? 0 : dx / R * 16 / dt; WVY = RM() ? 0 : dy / R * 16 / dt; DRAG.lx = e.clientX; DRAG.ly = e.clientY; DRAG.t = now; kick(); });
  function up() { if (!DRAG) return; var d = DRAG; DRAG = null; if (d.m < 6) { WVX = WVY = 0; if (d.tg) { var id = d.tg.getAttribute("data-id"); if (id === F && !WIDE()) openFull(id); else hop(id); } } else if (performance.now() - d.t > 90) WVX = WVY = 0; kick(); }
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
    wrap.appendChild(kv);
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
    if (!s) { res.appendChild(mk("p", "lt-empty", "Type a word: a rule, a reason, an id like N18, or a check like sec.cjs.")); return; }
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
      mk("p", "", M && M.demo ? "This is a made-up sample. Shiv's real rules are private and only load on his own device." : "Every dot is one rule from codex.json (" + (M ? M.L.length : 0) + " rules). Counts are real; nothing is invented."),
      mk("p", "", "Shape = who guards it: blue ring = a machine check, white lock = a hook blocks it, hollow grey = honour only, diamond = a decision."),
      mk("p", "", "Red crack and number = times broken. Amber ring = Block due."),
      mk("p", "", M && M.derived ? "Lines: codex.json has no links yet, so neighbours are derived: the next rule in the same branch, plus any rule whose id is named in the text." : "Lines come from the links in codex.json."),
      mk("p", "", "Starting rule: the rule of the day (changes daily)."));
    var c = mk("button", "lt-hx", "Close", { type: "button" }); c.onclick = function () { hw.hidden = true; how.focus(); }; b.appendChild(c); hw.appendChild(b); hw.hidden = false; c.focus(); };

  // ---------- view switching ----------
  function setView(v) {
    VIEW = v; sec.dataset.view = v; bWeb.setAttribute("aria-pressed", String(v === "web")); bPath.setAttribute("aria-pressed", String(v === "path"));
    if (!M) return;
    if (v === "web") { measure(); hop(F || (M.day && M.day.id), true); draw(); kick(); } else { pathDraw(F ? M.R[F].g : PG); if (WIDE()) sideDraw(); }
  }
  bWeb.onclick = function () { setView("web"); }; bPath.onclick = function () { setView("path"); };
  chips.addEventListener("click", function (e) { var b = e.target.closest(".lt-chip"); if (!b) return; var gi = +b.dataset.g, G = M.G.filter(function (g) { return g.i === gi; })[0];
    if (VIEW === "web") hop(G.ns[0].id); else { pathDraw(gi); path.scrollTop = 0; } });
  duep.onclick = function () { var o = M && M.due[0]; if (!o) return; if (VIEW === "web") hop(o.id); else { pathDraw(o.g); var b = path.querySelector('.lt-prow[data-id="' + o.id + '"]'); if (b) { b.scrollIntoView({ block: "center" }); hi(b); } openFull(o.id); } };
  box.addEventListener("keydown", function (e) { if (e.key !== "Escape") return;
    if (!hw.hidden) { hw.hidden = true; e.preventDefault(); } else if (!full.hidden) { closeFull(); e.preventDefault(); } else if (!srch.hidden) { closeSearch(); e.preventDefault(); } }, true);

  function render() {
    stamp(); var showing = !!M; sec.classList.toggle("empty", !showing);
    if (!showing) { path.textContent = ""; path.appendChild(mk("p", "lt-empty", err || "Opening your rules…")); setView("path"); return; }
    build(); if (!F || !M.R[F]) F = M.day && M.day.id; H = H.filter(function (id) { return M.R[id]; });
    setView(VIEW || (RM() ? "path" : "web")); stripDraw(); if (WIDE()) sideDraw();
  }
  function set(j) { if (j && typeof j === "object" && Array.isArray(j.groups)) { data = j; err = ""; M = model(j); } else if (!data) err = "Your rulebook file can't be read yet."; loaded = true; render(); }
  function load(fresh) { if (!OWN()) { loaded = true; M = model(SAMPLE); render(); return; }
    W.MGRDATA("codex.json", fresh).then(set, function (s) { if (!data) err = s === 404 ? "No codex.json in your notes yet." : "Couldn't load your rules (" + (s || "no connection") + ")."; loaded = true; render(); }); }
  var tick = 0;
  new MutationObserver(function () {
    if (box.hidden) { clearInterval(tick); tick = 0; full.hidden = srch.hidden = hw.hidden = true; return; }
    if (!loaded) load(false); else render();
    if (!tick) tick = setInterval(function () { if (!box.hidden && M) stamp(); }, 30000);
  }).observe(box, { attributes: true, attributeFilter: ["hidden"] });
  addEventListener("resize", function () { if (!box.hidden && M) { if (VIEW === "web") { measure(); draw(); } if (WIDE()) sideDraw(); } });
  if (W.MGRSYNC && W.MGRSYNC.on) W.MGRSYNC.on(function () { if (loaded && OWN()) load(true); });
  W.UMBRA = { sample: SAMPLE, model: function () { return M; } };
})();
