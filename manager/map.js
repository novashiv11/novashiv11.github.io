// Map tab: the Life Engine road. Six stages on a winding road (ring = proven exit checks / all checks), YOU ARE HERE on the here stage,
// later stages locked. Tap a stage: its meaning, exit checks (next proof marked) and asks. Under the road: the programs as district tiles.
// Owner: stages.json + projects.json through MGRDATA, sharing the copy cockpit.js / projects.js already asked for (never a second fetch).
// Visitor and demo: made-up SAMPLE below, stamped "Sample", no private request. textContent only, inline SVG icons, no emoji.
(function () {
  var D = document, W = window, root = D.documentElement, sec = D.getElementById("road"); if (!sec) return;
  var demo = function () { return !!(W.DEMO || {}).on; }, OWN = function () { return root.classList.contains("owner") && !demo(); };
  var NS = "http://www.w3.org/2000/svg";
  var ck = function (t, p) { return { text: t, proven: !!p }; };
  var SAMPLE = { sample: true, as_of: "", stages: [
    { id: "S1", name: "Roots", gloss: "a true floor", meaning: "Every number on screen is true and dated.", checks: [ck("Tests green on the live version", 1), ck("No unproved ticks", 1), ck("Every file says how old it is", 1), ck("Counters audited", 0)], asks: 3, here: true },
    { id: "S2", name: "Walls", gloss: "guarded", meaning: "Only the owner can see or change the real thing.", checks: [ck("Private site behind a login", 0), ck("Guards merged by the owner", 0), ck("Rules blocked by machine", 0)], asks: 2 },
    { id: "S3", name: "Roof", gloss: "it runs itself", meaning: "Work moves without being pushed.", checks: [ck("Queue drains on its own", 0), ck("Nightly run green 7 days", 0)], asks: 1 },
    { id: "S4", name: "Doors", gloss: "open to friends", meaning: "Friends can use the apps without help.", checks: [ck("Three friends onboarded", 0), ck("No help needed for a week", 0)], asks: 0 },
    { id: "S5", name: "Garden", gloss: "it grows", meaning: "New apps come from ideas without a fight.", checks: [ck("Idea to live in a day", 0), ck("Two apps shipped this way", 0)], asks: 0 },
    { id: "S6", name: "Home", gloss: "it is lived in", meaning: "The system is calm, quiet and trusted.", checks: [ck("A month with no surprises", 0)], asks: 0 }] };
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
    box.append(mk("h4", "mp-k", "Exit checks · " + s.p + " of " + s.t + " proven"));
    var ul = mk("ul", "mp-checks"), nextDone = false;
    (x.checks || []).forEach(function (c) { var li = mk("li", c.proven ? "ok" : ""); li.setAttribute("data-testid", "map-check"); li.setAttribute("data-proven", c.proven ? "1" : "0");
      var b = mk("span", "mp-box"); if (c.proven) b.append(icon("tick")); li.append(b);
      var tx = mk("span", "mp-ct", c.text || ""); li.append(tx);
      if (!c.proven && !nextDone && idx <= here) { nextDone = true; li.className = "next"; li.setAttribute("data-testid", "map-check"); li.setAttribute("data-next", "1"); tx.prepend(mk("b", "mp-nx", "Next proof")); }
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
    var bar = mk("div", "mp-sbar"); bar.append(mk("span", "mp-k", label), closeBtn(close)); o.append(bar, body);
    o.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    sheetId = W.LE.sheet.open([o], function () { sheetId = 0; }); var f = o.querySelector("button"); if (f) f.focus(); }
  function projSheet(g, asOf) { var b = mk("div", "mp-detail"); b.append(mk("p", "mp-mean", g.meaning || ""));
    var ul = mk("div", "mp-projs");
    (g.projects || []).forEach(function (p) { var c = mk("div", "mp-pc"); c.setAttribute("data-testid", "map-project");
      var h = mk("div", "mp-pch"), l = mk("i", "mp-lamp"); l.setAttribute("data-l", lampOf(p, p.as_of || asOf)); l.setAttribute("aria-hidden", "true");
      h.append(l, mk("b", "", p.name || p.id), mk("span", "mp-id", p.id || "")); c.append(h);
      if (p.goal) c.append(mk("p", "", p.goal));
      if (p.done_means) { var dm = mk("p", "mp-q"); dm.append(mk("b", "", "Done means: "), String(p.done_means)); c.append(dm); }
      c.append(mk("p", "mp-q", num(p.running) + " running · " + num(p.open) + " open · " + num(p.done) + " done" + (p.owner ? " · " + p.owner : "")));
      ul.append(c); });
    if (!(g.projects || []).length) ul.append(mk("p", "mp-none", "No projects yet"));
    b.append(ul); openSheet(b, g.name || g.code); }
  // ---- paint
  function render() {
    var s = src(), st = s.st && s.st.stages || null, kids = [];
    sec.toggleAttribute("data-sample", s.sample);
    var top = mk("div", "mp-top"), h = mk("h2", "mp-h", "The road"); top.append(h);
    if (s.sample) { var sm = mk("span", "mp-stamp", "Sample"); sm.setAttribute("data-testid", "map-sample"); top.append(sm); }
    kids.push(top);
    if (!st) { kids.push(mk("p", "mp-q", err.stages ? "Your stages are not available right now. They load again on the next sync." : "Loading your stages…")); }
    else {
      var here = hereIdx(st), cur = st[here] || {}, sum = mk("p", "mp-sub");
      sum.append("Stage " + (here + 1) + " of " + st.length + ": ", mk("b", "", cur.name || ""), " · " + (cur.gloss || ""));
      kids.push(sum); if (s.st.as_of) kids.push(mk("p", "mp-age", ago(s.st.as_of)));
      if (!sel || !st.some(function (x) { return x.id === sel; })) sel = wide ? cur.id : sel && "";
      var grid = mk("div", "mp-grid"), road = mk("div", "mp-road"); road.setAttribute("data-testid", "map-road");
      var path = sv("svg", { class: "mp-path", "aria-hidden": "true" }); road.append(path);
      st.forEach(function (x, i) { var row = mk("div", "mp-stop" + (i % 2 ? " r" : "")), b = mk("button", "mp-node"); b.type = "button";
        b.setAttribute("data-testid", "map-stage"); b.setAttribute("data-id", x.id || ""); var sx = stat(x);
        b.setAttribute("data-state", i < here ? "done" : i === here ? "here" : "locked"); if (i === here) b.setAttribute("data-here", "1");
        b.setAttribute("aria-label", "Stage " + (i + 1) + " " + (x.name || "") + ", " + sx.p + " of " + sx.t + " checks proven" + (i === here ? ", you are here" : i > here ? ", locked" : ""));
        if (wide && sel === x.id) b.setAttribute("aria-current", "true");
        var rw = mk("span", "mp-rw"); rw.append(ring(x, 84)); if (i > here) { var lk = mk("span", "mp-lock"); lk.append(icon("lock")); rw.append(lk); }
        var lab = mk("span", "mp-lab"); lab.append(mk("span", "mp-k", "Stage " + (i + 1)), mk("span", "mp-nm", x.name || x.id), mk("span", "mp-gl", x.gloss || ""));
        if (i === here) { var yh = mk("span", "mp-here"); yh.setAttribute("data-testid", "map-here"); yh.append(icon("pin"), "You are here"); lab.append(yh); }
        b.append(rw, lab); row.append(b); road.append(row); });
      grid.append(road);
      if (wide) { var pane = mk("div", "mp-pane"), k = -1; st.forEach(function (x, i) { if (x.id === sel) k = i; }); if (k > -1) pane.append(detail(st[k], k, here)); grid.append(pane); }
      kids.push(grid);
    }
    // districts
    var pj = s.pj, progs = pj && pj.programs || [];
    var dh = mk("div", "mp-top"); dh.append(mk("h2", "mp-h", "Districts")); kids.push(dh);
    if (!s.sample && !pj) kids.push(mk("p", "mp-q", err.projects ? "Your programs are not available right now. They load again on the next sync." : "Loading your programs…"));
    else { var nP = 0; progs.forEach(function (g) { nP += (g.projects || []).length; }); kids.push(mk("p", "mp-sub", progs.length + " programs · " + nP + " projects"));
      var dg = mk("div", "mp-dist"); progs.forEach(function (g) { var b = mk("button", "mp-tile"); b.type = "button"; b.setAttribute("data-testid", "map-district"); b.setAttribute("data-code", g.code || g.name);
        var l = mk("i", "mp-lamp"); l.setAttribute("data-l", lampOf(g, g.as_of || pj.as_of)); l.setAttribute("aria-hidden", "true");
        var top2 = mk("span", "mp-th"); top2.append(l, mk("b", "", g.name || g.code)); b.append(top2,
          mk("span", "mp-q", (g.projects || []).length + ((g.projects || []).length === 1 ? " project" : " projects")), mk("span", "mp-q", num(g.open) + " open asks"));
        dg.append(b); }); kids.push(dg); }
    sec.replaceChildren.apply(sec, kids);
    W.requestAnimationFrame(drawPath);
  }
  function drawPath() { var road = sec.querySelector(".mp-road"), svg = road && road.querySelector(".mp-path"); if (!svg) return;
    var R = road.getBoundingClientRect(); if (!R.width) return; svg.setAttribute("viewBox", "0 0 " + R.width + " " + R.height); svg.setAttribute("width", R.width); svg.setAttribute("height", R.height);
    var pts = [].map.call(road.querySelectorAll(".mp-ring"), function (r) { var b = r.getBoundingClientRect(); return [b.left - R.left + b.width / 2, b.top - R.top + b.height / 2]; });
    if (pts.length < 2) return; var d = "M" + pts[0][0] + " " + pts[0][1];
    for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], c = pts[i], my = (a[1] + c[1]) / 2; d += " C" + a[0] + " " + my + " " + c[0] + " " + my + " " + c[0] + " " + c[1]; }
    var here = -1; [].forEach.call(road.querySelectorAll(".mp-node"), function (n, k) { if (n.getAttribute("data-here")) here = k; });
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.appendChild(sv("path", { d: d, class: "mp-asphalt" })); svg.appendChild(sv("path", { d: d, class: "mp-dash" }));
    if (here > 0) { var d2 = "M" + pts[0][0] + " " + pts[0][1]; for (var j = 1; j <= here; j++) { var p = pts[j - 1], q = pts[j], m = (p[1] + q[1]) / 2; d2 += " C" + p[0] + " " + m + " " + q[0] + " " + m + " " + q[0] + " " + q[1]; } svg.appendChild(sv("path", { d: d2, class: "mp-walked" })); } }
  sec.addEventListener("click", function (e) {
    var n = e.target.closest(".mp-node"), t = e.target.closest(".mp-tile"), s = src();
    if (n && s.st) { var st = s.st.stages, id = n.getAttribute("data-id"), k = -1; st.forEach(function (x, i) { if (x.id === id) k = i; }); if (k < 0) return;
      if (wide) { sel = id; render(); var f = sec.querySelector('.mp-node[data-id="' + CSS.escape(id) + '"]'); if (f) f.focus(); }
      else openSheet(detail(st[k], k, hereIdx(st)), "Stage " + (k + 1) + " · " + (st[k].name || "")); }
    else if (t && s.pj) { var c = t.getAttribute("data-code"); (s.pj.programs || []).forEach(function (g) { if ((g.code || g.name) === c) projSheet(g, s.pj.as_of); }); }
  });
  function measure() { var w = W.matchMedia("(min-width: 1024px) and (orientation: landscape)").matches; if (w !== wide) { wide = w; if (w && sheetId) { W.LE.sheet.close(sheetId); sheetId = 0; } render(); } else drawPath(); }
  // owner: the copy the cockpit (stages) and the Quests list (projects) asked for; fresh=false shares it, so no second fetch
  function load() { if (!OWN() || !W.MGRDATA) return;
    [["stages", "stages.json"], ["projects", "projects.json"]].forEach(function (f) {
      W.MGRDATA(f[1]).then(function (j) { data[f[0]] = j; err[f[0]] = ""; render(); }, function (x) { err[f[0]] = typeof x === "number" && x ? String(x) : "no connection"; render(); }); }); }
  wide = W.matchMedia("(min-width: 1024px) and (orientation: landscape)").matches;
  render(); load();
  if (W.MGRSYNC && MGRSYNC.on) MGRSYNC.on(function () { setTimeout(load, 0); }); // after cockpit.js and projects.js re-asked (fresh): reuse their request
  W.addEventListener("resize", measure);
  D.addEventListener("mgr-tab", function (e) { if (e.detail === "road") { render(); } });
  W.addEventListener("demo-change", render);
  W.MGRMAP = { render: render, SAMPLE: SAMPLE };
})();
