// Map tab: the Life Engine road, one night scene that fills the screen. A road climbs past one landmark per stage; the lit ring around a landmark =
// proven exit checks / all checks. YOU ARE HERE on the here stage (lit), later stages dark and locked. Tap a stage: its meaning, exit checks (next proof marked) and asks. Under the road: the programs as city blocks.
// Owner: stages.json + projects.json through MGRDATA, sharing the copy cockpit.js / projects.js already asked for (never a second fetch).
// Visitor and demo: made-up SAMPLE below, stamped "Sample", no private request. textContent only, inline SVG icons, no emoji.
(function () {
  var D = document, W = window, root = D.documentElement, sec = D.getElementById("road"); if (!sec) return;
  var demo = function () { return !!(W.DEMO || {}).on; }, OWN = function () { return root.classList.contains("owner") && !demo(); };
  var NS = "http://www.w3.org/2000/svg";
  var ck = function (t, p) { return { text: t, proven: !!p }; };
  var SAMPLE = { sample: true, as_of: "", stages: [
    { id: "S1", name: "Roots", gloss: "seeds in the ground", meaning: "The first bed is dug and planted.", checks: [ck("Soil turned over", 1), ck("Carrot seeds planted", 1), ck("Watering can found", 1), ck("Slug fence up", 0)], asks: 3, here: true },
    { id: "S2", name: "Walls", gloss: "a brick edge", meaning: "A low wall keeps the football out of the flowers.", checks: [ck("Bricks delivered", 0), ck("Gate painted blue", 0), ck("Football moved elsewhere", 0)], asks: 2 },
    { id: "S3", name: "Roof", gloss: "the greenhouse", meaning: "Tomatoes stay warm in the rain.", checks: [ck("Glass panes fitted", 0), ck("Tomatoes moved in", 0)], asks: 1 },
    { id: "S4", name: "Doors", gloss: "neighbours visit", meaning: "The gate is open on Sundays.", checks: [ck("Bench built", 0), ck("Lemonade made", 0)], asks: 0 },
    { id: "S5", name: "Garden", gloss: "it blooms", meaning: "Something is in flower every month.", checks: [ck("Spring bulbs in", 0), ck("Autumn asters in", 0)], asks: 0 },
    { id: "S6", name: "Home", gloss: "supper outside", meaning: "Everything on the table grew here.", checks: [ck("First supper from the garden", 0)], asks: 0 }] };
  var data = { stages: null, projects: null }, err = { stages: "", projects: "" }, sel = "", wide = false;
  var mk = function (t, c, x) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = String(x); return e; };
  var sv = function (t, a) { var e = D.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); return e; };
  var num = function (v) { return +v || 0; };
  function icon(kind) { var s = sv("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", class: "mp-ic" });
    var P = { tick: "M5 12l5 5 9-10", lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z", pin: "M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z", close: "M6 6l12 12M18 6L6 18", flag: "M5 21V4M5 4h13l-3 4 3 4H5" };
    s.appendChild(sv("path", { d: P[kind] })); return s; }
  function ago(t) { var s = Math.round((Date.now() - Date.parse(t)) / 1e3); if (isNaN(s)) return ""; s = Math.max(0, s);
    return "checked " + (s < 90 ? s + "s" : s < 5400 ? Math.round(s / 60) + "m" : s < 172800 ? Math.round(s / 3600) + "h" : Math.round(s / 86400) + "d") + " ago"; }
  function src() { if (!OWN()) return { st: SAMPLE, pj: W.MGRPROJ && W.MGRPROJ.SAMPLE || { programs: [] }, sample: true };
    return { st: data.stages, pj: data.projects, sample: false }; }
  function stat(x) { var c = x.checks || [], t = num(x.checks_total) || c.length, p = x.checks_proven != null ? num(x.checks_proven) : c.filter(function (k) { return k.proven; }).length; return { t: t, p: Math.min(p, t) }; }
  function ring(x, size) { var s = stat(x), r = 34, C = 2 * Math.PI * r, f = s.t ? s.p / s.t : 0;
    var g = sv("svg", { viewBox: "0 0 84 84", width: size, height: size, "aria-hidden": "true", class: "mp-ring" });
    g.appendChild(sv("circle", { cx: 42, cy: 42, r: r, class: "mp-ring-bg" }));
    var a = sv("circle", { cx: 42, cy: 42, r: r, class: "mp-ring-arc", "stroke-dasharray": (f * C).toFixed(2) + " " + C.toFixed(2), transform: "rotate(-90 42 42)", "data-arc": f.toFixed(4) });
    if (f > 0) g.appendChild(a);
    var tx = sv("text", { x: 42, y: 48, "text-anchor": "middle", class: "mp-ring-n" }); tx.textContent = s.p + "/" + s.t; g.appendChild(tx);
    return g; }
  // ---- the scene's art: isometric shapes, SVG paths only
  function pt(g, c, d) { g.appendChild(sv("path", { d: d, class: c })); }
  // a box standing on (x, y = its lowest point): half width a, height z
  function box(g, x, y, a, z) { var b = a / 2; pt(g, "mp-f1", "M" + (x - a) + " " + (y - b) + "L" + x + " " + y + "V" + (y - z) + "L" + (x - a) + " " + (y - b - z) + "z"); pt(g, "mp-f2", "M" + (x + a) + " " + (y - b) + "L" + x + " " + y + "V" + (y - z) + "L" + (x + a) + " " + (y - b - z) + "z");
    pt(g, "mp-f3", "M" + (x - a) + " " + (y - b - z) + "L" + x + " " + (y - 2 * b - z) + "L" + (x + a) + " " + (y - b - z) + "L" + x + " " + (y - z) + "z"); }
  function pine(g, x, y, k) { pt(g, "mp-tr", "M" + x + " " + (y - 26 * k) + "l" + 9 * k + " " + 14 * k + "h" + -5 * k + "l" + 7 * k + " " + 9 * k + "h" + -22 * k + "l" + 7 * k + " " + -9 * k + "h" + -5 * k + "z"); }
  var MARKS = [
    function (g) { box(g, 60, 88, 34, 9); box(g, 60, 78, 23, 9); box(g, 60, 67, 12, 26); pt(g, "mp-w", "M50 52l6 3v8l-6-3zM50 38l6 3v8l-6-3z"); }, // the floor it all stands on
    function (g) { box(g, 34, 82, 9, 20); box(g, 86, 82, 9, 20); box(g, 60, 88, 14, 48); box(g, 60, 42, 21, 13); pt(g, "mp-w", "M42 27l7 3.5v6l-7-3.5zM52 32l6 3v6l-6-3zM63 35l6-3v6l-6 3zM72 30.5l6-3v6l-6 3z"); }, // the watchtower
    function (g) { box(g, 60, 88, 24, 10); pt(g, "mp-f1", "M49 74L60 79V26l-5 1z"); pt(g, "mp-f2", "M71 74L60 79V26l5 1z"); pt(g, "mp-w", "M52 62l5 2.5v7l-5-2.5z"); var b = sv("g", { class: "mp-blades" }); pt(b, "mp-bl", "M60 28L56 0h8zM60 28L88 24v8zM60 28L64 56h-8zM60 28L32 32v-8z"); g.appendChild(b); g.appendChild(sv("circle", { cx: 60, cy: 28, r: 4, class: "mp-w" })); }, // the mill that runs itself
    function (g) { box(g, 32, 78, 11, 46); pt(g, "mp-door", "M43 72L77 89V50L43 33z"); box(g, 88, 92, 11, 46); pt(g, "mp-f1", "M21 26L88 58V44L21 12z"); pt(g, "mp-f3", "M21 12L32 6L99 39L88 44z"); pt(g, "mp-f2", "M88 58L99 52V39L88 44z"); }, // the gate
    function (g) { pine(g, 34, 74, 1.5); pine(g, 62, 62, 1.7); pine(g, 90, 76, 1.4); pine(g, 48, 90, 1.3); pine(g, 76, 92, 1.5); pt(g, "mp-w", "M59 84l3-3 3 3-3 3zM34 86l2.5-2.5 2.5 2.5-2.5 2.5z"); }, // the garden
    function (g) { box(g, 60, 90, 30, 26); pt(g, "mp-f2", "M76 28h8v18h-8z"); pt(g, "mp-r1", "M24 52L60 24V72z"); pt(g, "mp-r2", "M96 52L60 24V72z"); pt(g, "mp-w", "M38 60l8 4v10l-8-4zM68 70l9-4.5v13L68 83z"); }]; // home
  // the landmark of stage i on its plaza; the plaza's ring is lit for the proven share
  function mark(x, i) { var s = stat(x), f = s.t ? s.p / s.t : 0, g = sv("svg", { viewBox: "0 0 120 108", "aria-hidden": "true", class: "mp-ring mp-mark" });
    g.appendChild(sv("ellipse", { cx: 60, cy: 78, rx: 54, ry: 25, class: "mp-halo" })); g.appendChild(sv("ellipse", { cx: 60, cy: 78, rx: 54, ry: 25, class: "mp-ring-bg" }));
    if (f > 0) g.appendChild(sv("ellipse", { cx: 60, cy: 78, rx: 54, ry: 25, class: "mp-ring-arc", pathLength: 100, "stroke-dasharray": (f * 100).toFixed(2) + " 100", "data-arc": f.toFixed(4) }));
    MARKS[i % MARKS.length](g); return g; }
  function block(n) { var g = sv("svg", { viewBox: "0 0 96 78", "aria-hidden": "true", class: "mp-block" }), at = [[48, 44, 40], [26, 55, 26], [70, 55, 33], [48, 66, 20], [48, 77, 8]].slice(0, Math.max(1, Math.min(5, n)));
    pt(g, "mp-lot", "M2 53L48 30L94 53L48 76z"); at.forEach(function (b) { box(g, b[0], b[1], 10, b[2]); for (var w = 6; w < b[2] - 6; w += 9) pt(g, "mp-w", "M" + (b[0] - 7) + " " + (b[1] - w - 7) + "l4 2v4l-4-2z"); }); return g; }
  function hereIdx(st) { var i = -1; st.forEach(function (x, k) { if (x.here) i = k; }); return i < 0 ? 0 : i; }
  function lampOf(o, asOf) { var l = String(o.lamp || ""); if (!l) l = num(o.running) ? "working" : num(o.open) ? "idle" : "live";
    if (l === "live" && asOf && Date.now() - Date.parse(asOf) > 15 * 60e3) l = "stale"; // green only while fresh
    return l; }
  // ---- the stage detail (sheet on phone, right pane on wide screens)
  function detail(x, idx, here) {
    var box = mk("div", "mp-detail"); box.setAttribute("data-testid", "map-detail"); box.setAttribute("data-id", x.id || "");
    var s = stat(x), hd = mk("div", "mp-dh"); hd.append(ring(x, 72));
    var t = mk("div", "mp-dt"); t.append(mk("span", "mp-k", "Stage " + (idx + 1) + (idx === here ? " · you are here" : idx > here ? " · locked" : " · behind you")), mk("h3", "mp-dn", x.name || x.id), mk("p", "mp-gl", x.gloss || ""));
    hd.append(t); box.append(hd);
    if (x.meaning) box.append(mk("p", "mp-mean", x.meaning));
    box.append(mk("h4", "mp-k", "Checks to pass · " + s.p + " of " + s.t + " passed"));
    var ul = mk("ul", "mp-checks"), nextDone = false;
    (x.checks || []).forEach(function (c) { var li = mk("li", c.proven ? "ok" : ""); li.setAttribute("data-testid", "map-check"); li.setAttribute("data-proven", c.proven ? "1" : "0");
      var b = mk("span", "mp-box"); if (c.proven) b.append(icon("tick")); li.append(b);
      var all = String(c.text || "").replace(/\s+/g, " ").trim(), few = c.say || (W.LE && W.LE.short ? W.LE.short(c.text, 16, 90) : all) || "", cut = !c.say && few.split(" ").length < all.split(" ").length;
      var tx = mk(cut ? "button" : "span", "mp-ct" + (cut ? " mp-cut" : "")), words = mk("span", "", cut ? few.replace(/[\s,:;.]+$/, "") + "…" : few); tx.append(words); li.append(tx);
      if (cut) { tx.type = "button"; tx.setAttribute("aria-expanded", "false"); tx.addEventListener("click", function () { var on = tx.getAttribute("aria-expanded") !== "true"; tx.setAttribute("aria-expanded", String(on)); words.textContent = on ? all : few.replace(/[\s,:;.]+$/, "") + "…"; }); }
      if (!c.proven && !nextDone && idx <= here) { nextDone = true; li.className = "next"; li.setAttribute("data-testid", "map-check"); li.setAttribute("data-next", "1"); tx.prepend(mk("b", "mp-nx", "Next check")); }
      ul.append(li); });
    if (!(x.checks || []).length) ul.append(mk("li", "mp-none", "No exit checks written yet"));
    box.append(ul);
    var n = num(x.asks); box.append(mk("h4", "mp-k", "Asks in this stage"));
    var ag = mk("div", "mp-asks"), card = mk("div", "mp-ask"); card.setAttribute("data-testid", "map-asks");
    card.append(icon("flag"), mk("span", "", n ? n + (n === 1 ? " ask belongs to this stage" : " asks belong to this stage") : "No asks in this stage"));
    ag.append(card); box.append(ag);
    return box; }
  function closeBtn(fn) { var b = mk("button", "mp-x"); b.type = "button"; b.setAttribute("aria-label", "Close"); b.append(icon("close")); b.addEventListener("click", fn); return b; }
  var sheetId = 0;
  function openSheet(body, label) { var o = mk("div", "mp-sheet"); o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", label); o.setAttribute("data-testid", "map-sheet");
    var close = function () { W.LE.sheet.close(sheetId); sheetId = 0; };
    var bar = mk("div", "mp-sbar"), inn = mk("div", "mp-sin"), y0 = null, x0 = 0; bar.append(mk("i", "mp-grab"), mk("span", "mp-k", label), closeBtn(close)); inn.append(bar, body); o.append(inn);
    o.addEventListener("click", function (e) { if (e.target === o) close(); }); // the strip of road above or beside the sheet
    inn.addEventListener("touchstart", function (e) { y0 = inn.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; }, { passive: true });
    inn.addEventListener("touchend", function (e) { var t = e.changedTouches[0], dy = t.clientY - y0; if (y0 !== null && dy > 80 && dy > Math.abs(t.clientX - x0)) close(); y0 = null; }, { passive: true });
    inn.addEventListener("touchcancel", function () { y0 = null; }, { passive: true }); // Escape and Back: the shell's sheet layer
    sheetId = W.LE.sheet.open([o], function () { sheetId = 0; }); var f = o.querySelector("button"); if (f) f.focus(); }
  function projSheet(g, asOf) { var b = mk("div", "mp-detail"); b.append(mk("p", "mp-mean", g.meaning || ""));
    var ul = mk("div", "mp-projs");
    (g.projects || []).forEach(function (p) { var c = mk("div", "mp-pc"); c.setAttribute("data-testid", "map-project");
      var h = mk("div", "mp-pch"), l = mk("i", "mp-lamp"); l.setAttribute("data-l", lampOf(p, p.as_of || asOf)); l.setAttribute("aria-hidden", "true");
      h.append(l, mk("b", "", p.name || p.id), mk("span", "mp-id", p.id || "")); c.append(h);
      if (p.goal) c.append(mk("p", "", p.goal));
      if (p.done_means) { var dm = mk("p", "mp-q"); dm.append(mk("b", "", "Finished when: "), String(p.done_means)); c.append(dm); }
      c.append(mk("p", "mp-q", num(live(p).run) + " running · " + num(live(p).open) + " open · " + num(p.done) + " done" + (p.owner ? " · " + p.owner : "")));
      ul.append(c); });
    if (!(g.projects || []).length) ul.append(mk("p", "mp-none", "No projects yet"));
    b.append(ul); openSheet(b, g.name || g.code); }
  // one count per project on Quests and here: projects.js counts the queue; projects.json only until the queue is read
  function live(p) { var c = OWN() && W.MGRPROJ && W.MGRPROJ.counts ? W.MGRPROJ.counts() : null; return c ? { run: (c[p.id] || {}).run || 0, open: (c[p.id] || {}).open || 0 } : { run: p.running, open: p.open }; }
  function sumOpen(g) { return OWN() ? (g.projects || []).reduce(function (n, p) { return n + (+live(p).open || 0); }, 0) : g.open; }
  // ---- paint
  function sorry(t) { var b = mk("div", "mp-sorry"), r = mk("button", "mp-retry", "Retry"); r.type = "button"; r.addEventListener("click", function () { r.disabled = true; load(true); }); b.setAttribute("role", "status"); b.append(mk("p", "", t), r); return b; }
  function render() {
    var s = src(), st = s.st && s.st.stages || null, kids = [];
    sec.toggleAttribute("data-sample", s.sample);
    var top = mk("div", "mp-top"), h = mk("h2", "mp-h", "Road"); top.append(h);
    if (s.sample) { var sm = mk("span", "mp-stamp", "Sample"); sm.setAttribute("data-testid", "map-sample"); top.append(sm); }
    if (!st) { kids.push(top, err.stages ? sorry("Could not load your stages.") : mk("p", "mp-q", "Loading your stages…")); }
    else if (!st.length) kids.push(top, mk("p", "mp-q", "No stages written yet."));
    else {
      var here = hereIdx(st), cur = st[here] || {}; if (st.length) top.append(mk("p", "mp-sub", "Stage " + (here + 1) + " of " + st.length)); if (s.st.as_of) top.append(mk("p", "mp-age", ago(s.st.as_of)));
      if (!sel || !st.some(function (x) { return x.id === sel; })) sel = wide ? cur.id : sel && "";
      var grid = mk("div", "mp-grid"), road = mk("div", "mp-road"); road.setAttribute("data-testid", "map-road");
      var path = sv("svg", { class: "mp-path", "aria-hidden": "true" }); road.append(path, top); road.style.setProperty("--n", Math.max(1, st.length - 1));
      st.forEach(function (x, i) { var row = mk("div", "mp-stop" + ((st.length - i) % 2 ? " r" : "")), b = mk("button", "mp-node"); row.style.setProperty("--i", st.length > 1 ? st.length - 1 - i : .5); row.style.setProperty("--x", [0, .8, .1, .94, .22, 1][i % 6]); b.type = "button";
        b.setAttribute("data-testid", "map-stage"); b.setAttribute("data-id", x.id || ""); var sx = stat(x);
        b.setAttribute("data-state", i < here ? "done" : i === here ? "here" : "locked"); if (i === here) b.setAttribute("data-here", "1");
        b.setAttribute("aria-label", "Stage " + (i + 1) + " " + (x.name || "") + ", " + sx.p + " of " + sx.t + " checks passed" + (i === here ? ", you are here" : i > here ? ", locked" : ""));
        if (wide && sel === x.id) b.setAttribute("aria-current", "true");
        var rw = mk("span", "mp-rw"); rw.append(mark(x, i)); if (i > here) { var lk = mk("span", "mp-lock"); lk.append(icon("lock")); rw.append(lk); }
        var lab = mk("span", "mp-lab"); lab.append(mk("span", "mp-nm", x.name || x.id), mk("span", "mp-gl", x.gloss || ""), mk("span", "mp-ct2", sx.t ? sx.p + " of " + sx.t + " passed" : "no checks yet"));
        if (i === here) { var yh = mk("span", "mp-here"); yh.setAttribute("data-testid", "map-here"); yh.append(icon("pin"), "You are here"); lab.append(yh); }
        b.append(rw, lab); row.append(b); road.append(row); });
      grid.append(road);
      if (wide) { var pane = mk("div", "mp-pane"), k = -1; st.forEach(function (x, i) { if (x.id === sel) k = i; }); if (k > -1) pane.append(detail(st[k], k, here)); grid.append(pane); }
      kids.push(grid);
    }
    // districts
    var pj = s.pj, progs = pj && pj.programs || [];
    var dh = mk("div", "mp-dh2"); dh.append(mk("h2", "mp-h", "Districts")); kids.push(dh);
    if (!s.sample && !pj) kids.push(err.projects ? sorry("Could not load your programs.") : mk("p", "mp-q", "Loading your programs…"));
    else { var nP = 0; progs.forEach(function (g) { nP += (g.projects || []).length; }); dh.append(mk("span", "mp-q", progs.length + (progs.length === 1 ? " program, " : " programs, ") + nP + (nP === 1 ? " project" : " projects"))); if (!s.sample && pj.as_of) dh.append(mk("span", "mp-age", ago(pj.as_of)));
      var dg = mk("div", "mp-dist"); progs.forEach(function (g) { var b = mk("button", "mp-tile"); b.type = "button"; b.setAttribute("data-testid", "map-district"); b.setAttribute("data-code", g.code || g.name);
        var l = mk("i", "mp-lamp"); l.setAttribute("data-l", lampOf(g, g.as_of || pj.as_of)); l.setAttribute("aria-hidden", "true");
        var top2 = mk("span", "mp-th"); top2.append(l, mk("b", "", g.name || g.code)); b.append(block((g.projects || []).length), top2, mk("span", "mp-q", num(sumOpen(g)) + " open"));
        dg.append(b); }); kids.push(dg); }
    sec.replaceChildren.apply(sec, kids);
    W.requestAnimationFrame(drawPath);
  }
  function drawPath() { var road = sec.querySelector(".mp-road"), svg = road && road.querySelector(".mp-path"); if (!svg) return;
    var R = road.getBoundingClientRect(); if (!R.width) return; var top = Math.round(Math.min(240, Math.max(0, R.top + W.scrollY))), was = parseFloat(road.style.getPropertyValue("--mp-y")); if (!(Math.abs(top - was) <= 2)) { road.style.setProperty("--mp-y", top + "px"); R = road.getBoundingClientRect(); }
    var tb = road.querySelector(".mp-top"), tt = Math.ceil(tb.offsetTop + tb.offsetHeight) + 4; if (parseFloat(road.style.getPropertyValue("--tt")) !== tt) { road.style.setProperty("--tt", tt + "px"); R = road.getBoundingClientRect(); } // the landmarks start under the title, however tall it is
    var key = Math.round(R.width) + "x" + Math.round(R.height) + "x" + tt; if (svg.getAttribute("data-key") === key) return; svg.setAttribute("data-key", key); // same size = same picture, never drawn twice
    /* ends above the World button whatever the header holds */ svg.setAttribute("viewBox", "0 0 " + R.width + " " + R.height); svg.setAttribute("width", R.width); svg.setAttribute("height", R.height);
    var pts = [].map.call(road.querySelectorAll(".mp-ring"), function (r) { var b = r.getBoundingClientRect(); return [b.left - R.left + b.width / 2, b.top - R.top + b.height * 78 / 108]; });
    while (svg.firstChild) svg.removeChild(svg.firstChild); if (pts.length < 2) return;
    var here = -1; [].forEach.call(road.querySelectorAll(".mp-node"), function (n, k) { if (n.getAttribute("data-here")) here = k; });
    var line = function (to) { var d = "M" + pts[0][0] + " " + pts[0][1]; for (var i = 1; i <= to; i++) { var a = pts[i - 1], c = pts[i], dy = (c[1] - a[1]) * .96; d += " C" + a[0] + " " + (a[1] + dy) + " " + c[0] + " " + (c[1] - dy) + " " + c[0] + " " + c[1]; } return d; };
    var all = line(pts.length - 1), edge = sv("path", { d: all, class: "mp-edge" }), land = sv("g", { class: "mp-land" }); svg.append(land, edge, sv("path", { d: all, class: "mp-asphalt" }), sv("path", { d: all, class: "mp-dash" }));
    if (here > 0) svg.appendChild(sv("path", { d: line(here), class: "mp-walked" }));
    // the land beside the road: blocks and pines from a fixed pattern, never on the road, a landmark or a word
    var keep = [].map.call(road.querySelectorAll(".mp-ring,.mp-lab,.mp-top"), function (e) { var b = e.getBoundingClientRect(); return [b.left - R.left - 5, b.top - R.top - 3, b.right - R.left + 5, b.bottom - R.top + 5]; }), L = edge.getTotalLength(), way = [];
    for (var q = 0; q <= L; q += 14) { var p = edge.getPointAtLength(q); way.push([p.x, p.y]); }
    var step = R.width > 600 ? 52 : 38, n = 0;
    for (var y = 34; y < R.height + 30; y += step * .62) for (var x = (Math.round(y / step * 1.6) % 2) * step / 2 - 6; x < R.width + 20; x += step) { n++; var h = (n * 7919 + Math.round(y) * 31) % 97, a = step * .24, tree = h % 3 === 0, z = tree ? 28 : 12 + h % 5 * 11, X = x + h % 9 - 4, Y = y + h % 7;
      if (h % 8 === 0 || keep.some(function (k) { return X + a > k[0] && X - a < k[2] && Y > k[1] && Y - z - a < k[3]; }) || way.some(function (w) { return Math.abs(w[0] - X) < 24 + a && w[1] - Y < 22 && Y - z - w[1] < 20; })) continue;
      if (tree) pine(land, X, Y, step / 42); else { box(land, X, Y, a, z); for (var f = 5; f < z - 6; f += 9) if ((f + h) % 4 < 2) pt(land, "mp-w", "M" + (X - a * .7) + " " + (Y - f - a * .35 - 5) + "l3.5 1.7v4l-3.5-1.7z"); } } }
  sec.addEventListener("click", function (e) {
    var n = e.target.closest(".mp-node"), t = e.target.closest(".mp-tile"), s = src();
    if (n && s.st) { var st = s.st.stages, id = n.getAttribute("data-id"), k = -1; st.forEach(function (x, i) { if (x.id === id) k = i; }); if (k < 0) return;
      if (wide) { sel = id; render(); var f = sec.querySelector('.mp-node[data-id="' + CSS.escape(id) + '"]'); if (f) f.focus(); }
      else openSheet(detail(st[k], k, hereIdx(st)), "Stage " + (k + 1) + " · " + (st[k].name || "")); }
    else if (t && s.pj) { var c = t.getAttribute("data-code"); (s.pj.programs || []).forEach(function (g) { if ((g.code || g.name) === c) projSheet(g, s.pj.as_of); }); }
  });
  function measure() { var w = W.matchMedia("(min-width: 1024px) and (orientation: landscape)").matches; if (w !== wide) { wide = w; if (w && sheetId) { W.LE.sheet.close(sheetId); sheetId = 0; } render(); } else drawPath(); }
  // owner: the copy the cockpit (stages) and the Quests list (projects) asked for; fresh=false shares it, so no second fetch
  function load(fresh) { if (!OWN() || !W.MGRDATA) return;
    [["stages", "stages.json"], ["projects", "projects.json"]].forEach(function (f) {
      if (fresh && !err[f[0]]) return; W.MGRDATA(f[1], fresh === true).then(function (j) { data[f[0]] = j; err[f[0]] = ""; render(); }, function (x) { err[f[0]] = typeof x === "number" && x ? String(x) : "no connection"; render(); }); }); }
  wide = W.matchMedia("(min-width: 1024px) and (orientation: landscape)").matches;
  render(); load();
  if (W.MGRSYNC && MGRSYNC.on) MGRSYNC.on(function () { setTimeout(function () { load(); }, 0); }); // after cockpit.js and projects.js re-asked (fresh): reuse their request
  D.addEventListener("mgr-data", function (e) { if (/^(stages|projects)\.json$/.test(e.detail.name) && !e.detail.err) load(); }); // a failed load that recovered: the shared copy, no request
  W.addEventListener("resize", measure);
  if (W.ResizeObserver) { var ro = new ResizeObserver(function () { drawPath(); }), seen = null, watch = function () { var e = sec.querySelector(".mp-road"); if (e !== seen) { if (seen) ro.unobserve(seen); seen = e; if (e) ro.observe(e); } }; new MutationObserver(watch).observe(sec, { childList: true, subtree: true }); watch(); ro.observe(D.body); } // the road follows its landmarks when the scene changes size
  D.addEventListener("mgr-tab", function (e) { if (e.detail === "road") { render(); } });
  D.addEventListener("mgr-queue", function () { if (OWN()) W.setTimeout(render, 0); }); // the districts follow the queue
  W.addEventListener("demo-change", render);
  W.MGRMAP = { render: render, SAMPLE: SAMPLE, stages: function () { return src().st; }, stat: stat, here: hereIdx, err: function () { return OWN() ? err.stages : ""; } }; // read by the Core too: one count per stage
})();
