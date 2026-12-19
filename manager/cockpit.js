// Cockpit (Chowk, the first screen): one pulse ring, YOUR MOVE, four gauges, ON NOW chips, LAST SHIPS film strip.
// Real data only. Owner: state.json, live.json, patrol.json, pulse.json, stages.json, forecast.json (plan.json when stages.json is missing)
// through owner.js MGRDATA (key only, never a public copy) + the queue control.js already read (mgr-queue). Demo: a made-up sample, stamped "Sample";
// a visitor never reaches this screen (tabs.js) and nothing private is asked for without the key.
// Every number carries data-ck-at (its source time); older than data-ck-max it turns amber "stale", never green.
(function () {
  var D = document, W = window, root = D.getElementById("cockpit"); if (!root) return;
  var demo = function () { return !!(W.DEMO || {}).on; }, own = function () { return D.documentElement.classList.contains("owner") && !demo(); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var M = 6e4, H = 36e5;
  var FRESH = { ship: 7 * 24 * H, gate: 6 * H, live: 5 * M, limits: 60 * M, queue: 60 * M, stage: 24 * H, guard: 6 * H, on: 30 * M, forecast: 6 * H };
  var t = function (x) { var d = x ? new Date(x) : null; return d && !isNaN(d) ? +d : 0; };
  function ago(ms) { var s = Math.max(0, Math.round((Date.now() - ms) / 1e3)); return s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m" : s < 172800 ? Math.floor(s / 3600) + "h" : Math.floor(s / 86400) + "d"; }
  var two = function (n) { return ("0" + n).slice(-2); };
  var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var when = function (ms) { var d = new Date(ms); return DAY[d.getDay()] + " " + two(d.getHours()) + ":" + two(d.getMinutes()); };
  var data = {}, q = null;

  // ---------- sample (demo) ----------
  function sample() {
    var n = Date.now(), iso = function (m) { return new Date(n + m * M).toISOString(); };
    return { sample: true,
      state: { queue: { open: 12, running: 2, done_today: 5, as_of: iso(-3) }, gate: { green: true, version: "v14", at: iso(-21) }, last_ship: { v: "v14", at: iso(-18) },
        limits: { s5h: 41, wkall: 58, wkfable: 72, as_of: iso(-6), reset_at: iso(150), week_reset_at: iso(3700) },
        builders: [{ name: "garden-reminders", age_min: 12, as_of: iso(0) }, { name: "recipe-list", age_min: 4, as_of: iso(0) }] },
      live: { at: iso(-0.2), task: "Building garden reminders", step: "tests running" },
      patrol: { as_of: iso(-40), findings_by_severity: { critical: 0, high: 1, normal: 3 } },
      stages: { as_of: iso(-60), current: 2, stages: [{ name: "Neev", pct: 100 }, { name: "Deewar", pct: 34 }, { name: "Chhat" }, { name: "Rang" }] },
      pulse: { events: [5, 4, 3, 2, 1].map(function (k, i) { return { k: "ship", v: "v" + (9 + i), at: iso(-18 - k * 95), t: "Sample ship " + (i + 1) }; }) },
      you: { id: "S1", t: "Try the new garden reminder on your phone" } };
  }

  // ---------- owner data ----------
  var FILES = ["state", "live", "patrol", "pulse", "stages", "forecast"];
  function load(fresh) {
    if (!own() || !W.MGRDATA) return;
    FILES.forEach(function (f) {
      W.MGRDATA(f + ".json", fresh).then(function (j) { data[f] = j; data[f + "Err"] = ""; if (f === "stages" && !(j && j.stages)) plan(); paint(); },
        function (s) { data[f + "Err"] = String(s || "no connection"); if (f === "stages") plan(); paint(); });
    });
  }
  function plan() { if (data.plan || data.planAsk) return; data.planAsk = 1; W.MGRDATA("plan.json").then(function (p) { data.plan = p; paint(); }, function () {}); }

  // ---------- pieces ----------
  // a number with its age: <b data-ck-at data-ck-max> + <small data-ck-age>. No time = the number is not shown.
  function num(v, at, max, cls) {
    if (v == null || v === "" || !at) return '<b class="ck-n ck-none" aria-label="no data">–</b>';
    return '<b class="ck-n ' + (cls || "") + '" data-ck-at="' + at + '" data-ck-max="' + max + '">' + esc(v) + "</b>";
  }
  function ageEl(at, max, pre) { return at ? '<small class="ck-age" data-ck-age="' + at + '" data-ck-max="' + max + '" data-pre="' + esc(pre || "") + '">' + esc(pre || "") + ago(at) + " ago</small>" : '<small class="ck-age">no time</small>'; }
  function ring(p, tone) {
    var r = 26, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, +p || 0));
    return '<svg class="ck-ring ' + (tone || "") + '" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="' + r + '" class="ck-tr"/><circle cx="32" cy="32" r="' + r + '" class="ck-fg" stroke-dasharray="' + (c * v / 100).toFixed(1) + " " + c.toFixed(1) + '" transform="rotate(-90 32 32)"/></svg>';
  }
  function gauge(key, label, inner, sub, at, max, tone, title) {
    return '<button type="button" class="ck-g ck-' + tone + '" data-testid="ck-g-' + key + '" data-ck-g="' + key + '"' + (at ? ' data-ck-at="' + at + '" data-ck-max="' + max + '"' : "") + ' aria-label="' + esc(title) + '">' +
      '<span class="ck-gv">' + inner + '</span><span class="ck-gt"><span class="ck-gl">' + esc(label) + "</span>" + (sub ? '<span class="ck-gs">' + sub + "</span>" : "") + ageEl(at, max) + "</span></button>";
  }
  function src() { return demo() ? sample() : { state: data.state, live: data.live, patrol: data.patrol, pulse: data.pulse, stages: data.stages && data.stages.stages ? data.stages : null, plan: data.plan, forecast: data.forecast, you: q && q.you && q.you[0], running: q ? q.claude.filter(function (i) { return i.st === "~"; }) : [] }; }
  var fresh = function (at, max) { return at && Date.now() - at < max; };

  function hero(s) {
    var st = s.state || {}, ships = ((s.pulse || {}).events || []).filter(function (e) { return e && e.k === "ship" && e.v; }), last = ships[ships.length - 1] || st.last_ship || null;
    var shipAt = last ? t(last.at) : 0, v = last ? last.v : "", g = st.gate || {}, gAt = t(g.at || g.as_of);
    var gOk = g.green === true && v && g.version === v && fresh(gAt, FRESH.gate), gTone = g.green === false ? "bad" : gOk ? "ok" : gAt ? "old" : "none";
    var lv = s.live || {}, lAt = t(lv.at), running = !!lv.task && fresh(lAt, FRESH.live);
    var doing = running ? esc(lv.task) + (lv.step ? " · " + esc(lv.step) : "") : "Nothing running";
    var gWord = gTone === "ok" ? "Gate green" : gTone === "bad" ? "Gate red" : g.green === true ? "Gate green, not for " + esc(v || "live") : "Gate unknown";
    return '<button type="button" class="ck-hero' + (running ? " ck-run" : "") + '" data-testid="ck-hero" data-ck-open="gate" aria-label="Live version and gate: open details">' +
      '<span class="ck-orb ck-' + gTone + '" aria-hidden="true"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="ck-tr"/><circle cx="60" cy="60" r="52" class="ck-orbline"/></svg><span class="ck-orbv">' + num(String(v || "–").replace(/^mgr-/, ""), shipAt, FRESH.ship) + "</span></span>" +
      '<span class="ck-ht"><span class="ck-k">Live</span><span class="ck-hv">' + (v ? esc(v) : "No ship found") + "</span>" + ageEl(shipAt, FRESH.ship, "shipped ") +
      '<span class="ck-lamp ck-' + gTone + '" data-testid="ck-gate"' + (gAt ? ' data-ck-at="' + gAt + '" data-ck-max="' + FRESH.gate + '"' : "") + '><i aria-hidden="true"></i>' + gWord + "</span>" +
      '<span class="ck-doing" data-testid="ck-doing"><i class="ck-dot' + (running ? " on" : "") + '" aria-hidden="true"></i><span>' + doing + "</span> " + ageEl(lAt || (q && W.MGRQSTATE ? W.MGRQSTATE.at : 0), FRESH.live, "checked ") + "</span></span></button>";
  }
  function move(s) {
    var y = s.you; if (!y) return "";
    return '<div class="ck-move" data-testid="ck-move"><span class="ck-k">Your move</span><p>' + esc(y.t) + "</p>" +
      (y.link && !s.sample ? '<a class="ck-act" target="_blank" rel="noopener" href="' + esc(y.link) + '">Open</a>' : '<button type="button" class="ck-act" data-ck-go="you">Do it</button>') + "</div>";
  }
  function gauges(s) {
    var st = s.state || {}, L = st.limits || {}, lAt = t(L.as_of || L.read_at), out = [];
    // Limits: 5-hour ring + week + Fable week; forecast verdict only when forecast.json says so
    var p5 = +L.s5h, lTone = !fresh(lAt, FRESH.limits) ? "stale" : p5 >= 90 ? "bad" : p5 >= 70 ? "warn" : "run";
    var f = s.forecast || {}, fAt = t(f.as_of || f.at || f.generated), fl = f.verdict || f.line || "";
    var fc = fl && fresh(fAt, FRESH.forecast) ? '<span class="ck-fc' + (f.runs_out ? " ck-amber" : "") + '" data-testid="ck-forecast">' + esc(fl) + "</span>" : "";
    out.push(gauge("limits", "Limits", isNaN(p5) ? num(null) : ring(p5, lTone) + '<span class="ck-rv">' + num(p5 + "%", lAt, FRESH.limits) + "</span>",
      (isNaN(+L.wkall) ? "" : "Week " + num(L.wkall + "%", lAt, FRESH.limits)) + (isNaN(+L.wkfable) ? "" : " · Fable " + num(L.wkfable + "%", lAt, FRESH.limits)) + fc, lAt, FRESH.limits, lTone, "Limits: open details"));
    // Queue
    var Q = st.queue || {}, qAt = t(Q.as_of), all = (+Q.open || 0) + (+Q.done || 0), qp = all ? Math.round((+Q.done || 0) / all * 100) : 0;
    out.push(gauge("queue", "Queue", ring(Q.running ? Math.min(100, Q.running / Math.max(1, Q.open) * 100) : 0, fresh(qAt, FRESH.queue) ? "run" : "stale") + '<span class="ck-rv">' + num(Q.open, qAt, FRESH.queue) + "</span>",
      num(Q.running, qAt, FRESH.queue) + " running" + (Q.done_today != null ? " · " + num(Q.done_today, qAt, FRESH.queue) + " done today" : ""), qAt, FRESH.queue, fresh(qAt, FRESH.queue) ? "run" : "stale", "Queue: open details"));
    void qp;
    // Stage: stages.json, else plan.json phases labelled "old plan"
    var sg = s.stages, sAt, cur, n, name, pct, old = false;
    if (sg && sg.stages && sg.stages.length) { sAt = t(sg.as_of || sg.generated); n = sg.stages.length; cur = +sg.current || 1; var c = sg.stages[cur - 1] || {}; name = c.name; pct = +c.pct || 0; }
    else if (s.plan && s.plan.phases) { old = true; sAt = t(s.plan.updated); var ph = s.plan.phases; n = ph.length;
      for (cur = 1; cur <= n; cur++) { var it = ph[cur - 1].items || []; if (it.some(function (x) { return x.s !== "done"; })) break; } cur = Math.min(cur, n);
      var its = (ph[cur - 1] || {}).items || []; name = (ph[cur - 1] || {}).name; pct = its.length ? Math.round(its.filter(function (x) { return x.s === "done"; }).length / its.length * 100) : 0; }
    var sTone = old || !fresh(sAt, FRESH.stage) ? "stale" : "run";
    out.push(gauge("stage", "Stage", n ? ring(pct, sTone) + '<span class="ck-rv">' + num(pct + "%", sAt, FRESH.stage) + "</span>" : num(null),
      n ? "Stage " + num(cur, sAt, FRESH.stage) + " of " + n + " · " + esc(name || "") + (old ? ' <em class="ck-amber">old plan</em>' : "") : "No stages file yet", sAt, FRESH.stage, sTone, "Stage: open plan"));
    // Guard
    var P = s.patrol || {}, pAt = t(P.as_of), C = P.findings_by_severity || {}, cr = +C.critical || 0, hi = +C.high || 0, no = +C.normal || 0;
    var gTone = !P.as_of ? "none" : cr ? "bad" : !fresh(pAt, FRESH.guard) ? "stale" : hi ? "warn" : "ok";
    out.push(gauge("guard", "Guard", P.as_of ? '<span class="ck-sh ck-' + gTone + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/></svg></span><span class="ck-rv">' + num(cr, pAt, FRESH.guard) + "</span>" : num(null),
      P.as_of ? num(cr, pAt, FRESH.guard) + " critical · " + num(hi, pAt, FRESH.guard) + " high · " + num(no, pAt, FRESH.guard) + " normal" : "No patrol file", pAt, FRESH.guard, gTone, "Guard: open details"));
    return '<div class="ck-gauges" data-testid="ck-gauges">' + out.join("") + "</div>";
  }
  function strips(s) {
    var st = s.state || {}, chips = [];
    (st.builders || []).forEach(function (b) { var at = t(b.as_of); if (!at || !fresh(at, FRESH.on)) return; var start = at - (+b.age_min || 0) * M;
      chips.push('<span class="ck-chip" data-testid="ck-chip"><i class="ck-dot on" aria-hidden="true"></i>' + esc(b.name) + ' <small class="ck-age" data-ck-age="' + start + '" data-ck-max="' + (25 * M) + '" data-pre="">' + ago(start) + "</small></span>"); });
    (s.running || []).slice(0, 4).forEach(function (i) { chips.push('<span class="ck-chip" data-testid="ck-chip"><i class="ck-dot on" aria-hidden="true"></i>' + esc(i.id) + " " + esc(String(i.t).split(" ").slice(0, 4).join(" ")) + "</span>"); });
    var ships = ((s.pulse || {}).events || []).filter(function (e) { return e && e.k === "ship" && e.v && e.at; }).slice(-5).reverse();
    return '<div class="ck-strips"><div class="ck-on" data-testid="ck-on"><span class="ck-k">On now</span><div class="ck-chips">' + (chips.length ? chips.join("") : '<span class="ck-quiet">Nothing running</span>') + "</div></div>" +
      '<div class="ck-film" data-testid="ck-film"><span class="ck-k">Last ships</span><ol>' + (ships.length ? ships.map(function (e) { var at = t(e.at);
        return '<li class="ck-frame"><b data-ck-at="' + at + '" data-ck-max="' + FRESH.ship + '">' + esc(e.v) + "</b>" + ageEl(at, FRESH.ship) + "</li>"; }).join("") : '<li class="ck-quiet">No ships logged</li>') + "</ol></div></div>";
  }

  var sig = "";
  function paint() {
    if (!own() && !demo()) { root.hidden = true; root.innerHTML = ""; return; }
    var s = src(), html = (s.sample ? '<span class="ck-stamp" data-testid="ck-sample">Sample</span>' : "") + hero(s) + move(s) + gauges(s) + strips(s);
    root.hidden = false; root.classList.toggle("ck-sample", !!s.sample);
    if (html !== sig) { sig = html; root.innerHTML = html; } tick();
  }
  function tick() {
    var now = Date.now();
    [].forEach.call(root.querySelectorAll("[data-ck-age]"), function (e) { var w = e.getAttribute("data-pre") + ago(+e.getAttribute("data-ck-age")) + (e.tagName === "SMALL" && e.closest(".ck-chip") ? "" : " ago"); if (e.textContent !== w) e.textContent = w; });
    [].forEach.call(root.querySelectorAll("[data-ck-at]"), function (e) { var old = now - +e.getAttribute("data-ck-at") > +e.getAttribute("data-ck-max"); e.classList.toggle("ck-stale", old); if (old) e.setAttribute("data-stale", ""); else e.removeAttribute("data-stale"); });
  }
  root.addEventListener("click", function (e) {
    var x = e.target.closest("[data-ck-open],[data-ck-g],[data-ck-go]"); if (!x) return;
    var k = x.getAttribute("data-ck-open") || x.getAttribute("data-ck-g") || x.getAttribute("data-ck-go"), MS = (W.MISSION || {}).detail;
    if (k === "stage") { location.hash = "#plan"; return; }
    if (k === "you" || k === "queue") { var r = D.querySelector('[data-calm-row="you-list"],#control>.cr-bot'); if (r && r.scrollIntoView) r.scrollIntoView({ block: "start" }); if (k === "you" && W.TOAST) W.TOAST(demo() ? "Sample: in the demo this opens your list" : "Your list is below"); return; }
    if (MS) MS(k === "guard" ? "site" : k);
  });
  D.addEventListener("mgr-queue", function (e) { q = e.detail; paint(); });
  if (W.MGRQ) q = W.MGRQ;
  if (W.MGRSYNC && W.MGRSYNC.on) W.MGRSYNC.on(function () { load(true); });
  if (W.MGRFRESH && typeof W.MGRFRESH.on === "function") W.MGRFRESH.on(function () { if (!D.hidden) tick(); }); else setInterval(function () { if (!D.hidden) tick(); }, 1e3);
  W.COCKPIT = { paint: paint, tick: tick, data: data };
  load(); paint();
})();
