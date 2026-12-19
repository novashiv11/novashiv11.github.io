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
      pulse: { events: [5, 4, 3, 2, 1].map(function (k, i) { return { k: "ship", v: "v" + (10 + i), at: iso(-18 - k * 95), t: "Sample ship " + (i + 1) }; }) },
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

  // ---------- pieces (DOM nodes, no HTML strings) ----------
  var SVG = "http://www.w3.org/2000/svg";
  function h(tag, a, kids) { // h("b.ck-n", {attrs}, [kids]): text kids are text nodes, never markup
    var p = tag.split("."), sv = /^(svg|circle|path)$/.test(p[0]), e = sv ? D.createElementNS(SVG, p[0]) : D.createElement(p[0]);
    if (p.length > 1) e.setAttribute("class", p.slice(1).join(" ").trim());
    for (var k in a || {}) if (a[k] != null && a[k] !== false) e.setAttribute(k, a[k] === true ? "" : a[k]);
    [].concat(kids == null ? [] : kids).forEach(function (c) { if (c == null || c === "") return; e.append(typeof c === "object" ? c : String(c)); });
    return e;
  }
  // a number with its age: <b data-ck-at data-ck-max>. No time = no number ("–").
  function num(v, at, max) {
    if (v == null || v === "" || (typeof v === "number" && isNaN(v)) || !at) return h("b.ck-n.ck-none", { "aria-label": "no data" }, "–");
    return h("b.ck-n", { "data-ck-at": at, "data-ck-max": max }, v);
  }
  function ageEl(at, max, pre) { return at ? h("small.ck-age", { "data-ck-age": at, "data-ck-max": max, "data-pre": pre || "" }, (pre || "") + ago(at) + " ago") : h("small.ck-age", null, "no time"); }
  function ring(p, tone) {
    var r = 26, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, +p || 0));
    return h("svg.ck-ring." + (tone || ""), { viewBox: "0 0 64 64", "aria-hidden": "true" }, [h("circle.ck-tr", { cx: 32, cy: 32, r: r }),
      h("circle.ck-fg", { cx: 32, cy: 32, r: r, "stroke-dasharray": (c * v / 100).toFixed(1) + " " + c.toFixed(1), transform: "rotate(-90 32 32)" })]);
  }
  function gauge(key, label, inner, sub, at, max, tone, title) {
    return h("button.ck-g.ck-" + tone, { type: "button", "data-testid": "ck-g-" + key, "data-ck-g": key, "data-ck-at": at || null, "data-ck-max": at ? max : null, "aria-label": title },
      [h("span.ck-gv", null, inner), h("span.ck-gt", null, [h("span.ck-gl", null, label), sub && sub.length ? h("span.ck-gs", null, sub) : null, ageEl(at, max)])]);
  }
  function src() { if (demo()) { var x = sample(); if (q && q.you && q.you[0]) x.you = q.you[0]; return x; } return { state: data.state, live: data.live, patrol: data.patrol, pulse: data.pulse, stages: data.stages && data.stages.stages ? data.stages : null, plan: data.plan, forecast: data.forecast, you: q && q.you && q.you[0], running: q ? q.claude.filter(function (i) { return i.st === "~"; }) : [] }; }
  var fresh = function (at, max) { return at && Date.now() - at < max; };

  function hero(s) {
    var st = s.state || {}, ships = ((s.pulse || {}).events || []).filter(function (e) { return e && e.k === "ship" && e.v; }), last = ships[ships.length - 1] || st.last_ship || null;
    var shipAt = last ? t(last.at) : 0, v = last ? last.v : "", g = st.gate || {}, gAt = t(g.at || g.as_of);
    var gOk = g.green === true && v && g.version === v && fresh(gAt, FRESH.gate), gTone = g.green === false ? "bad" : gOk ? "ok" : gAt ? "old" : "none";
    var lv = s.live || {}, lAt = t(lv.at), running = !!lv.task && fresh(lAt, FRESH.live);
    var doing = running ? lv.task + (lv.step ? " · " + lv.step : "") : "Nothing running";
    var gWord = gTone === "ok" ? "Gate green" : gTone === "bad" ? "Gate red" : g.green === true ? "Gate green, not for " + (v || "live") : "Gate unknown";
    return h("button.ck-hero" + (running ? ".ck-run" : ""), { type: "button", "data-testid": "ck-hero", "data-ck-open": "gate", "aria-label": "Live version and gate: open details" }, [
      h("span.ck-orb.ck-" + gTone, { "aria-hidden": "true" }, [h("svg", { viewBox: "0 0 120 120" }, [h("circle.ck-tr", { cx: 60, cy: 60, r: 52 }), h("circle.ck-orbline", { cx: 60, cy: 60, r: 52 })]),
        h("span.ck-orbv", null, num(String(v || "–").replace(/^mgr-/, ""), shipAt, FRESH.ship))]),
      h("span.ck-ht", null, [h("span.ck-k", null, "Live"), h("span.ck-hv", null, v || "No ship found"), ageEl(shipAt, FRESH.ship, "shipped "),
        h("span.ck-lamp.ck-" + gTone, { "data-testid": "ck-gate", "data-ck-at": gAt || null, "data-ck-max": gAt ? FRESH.gate : null }, [h("i", { "aria-hidden": "true" }), gWord]),
        h("span.ck-doing", { "data-testid": "ck-doing" }, [h("i.ck-dot" + (running ? ".on" : ""), { "aria-hidden": "true" }), h("span", null, doing), " ", ageEl(lAt || (W.MGRQSTATE ? W.MGRQSTATE.at : 0), FRESH.live, "checked ")])])]);
  }
  function move(s) {
    var y = s.you; if (!y) return null;
    var link = y.link && !s.sample && W.SAFEURL ? W.SAFEURL(y.link) : "";
    var qa = W.MGRQSTATE && W.MGRQSTATE.at; // when the queue holding this job was read
    return h("div.ck-move", { "data-testid": "ck-move" }, [h("span.ck-k", null, ["Your move ", qa && !s.sample ? ageEl(qa, FRESH.queue, "checked ") : null]), h("p", null, y.t),
      link ? h("a.ck-act", { target: "_blank", rel: "noopener", href: link }, "Open") : h("button.ck-act", { type: "button", "data-ck-go": "you" }, "Do it")]);
  }
  function gauges(s) {
    var st = s.state || {}, L = st.limits || {}, lAt = t(L.as_of || L.read_at), out = [];
    // Limits: 5-hour ring + week + Fable week; a forecast verdict only when forecast.json says so (never made up here)
    var p5 = parseFloat(L.s5h), lTone = !fresh(lAt, FRESH.limits) ? "stale" : p5 >= 90 ? "bad" : p5 >= 70 ? "warn" : "run";
    var f = s.forecast || {}, fAt = t(f.as_of || f.at || f.generated), fl = f.verdict || f.line || "";
    var lsub = [];
    if (!isNaN(parseFloat(L.wkall))) lsub.push("Week ", num(L.wkall + "%", lAt, FRESH.limits));
    if (!isNaN(parseFloat(L.wkfable))) lsub.push(" · Fable ", num(L.wkfable + "%", lAt, FRESH.limits));
    if (fl && fresh(fAt, FRESH.forecast)) lsub.push(h("span.ck-fc" + (f.runs_out ? ".ck-amber" : ""), { "data-testid": "ck-forecast", "data-ck-at": fAt, "data-ck-max": FRESH.forecast }, fl));
    out.push(gauge("limits", "Limits", isNaN(p5) ? num(null) : [ring(p5, lTone), h("span.ck-rv", null, num(p5 + "%", lAt, FRESH.limits))], lsub, lAt, FRESH.limits, lTone, "Limits: open details"));
    // Queue: open jobs, ring = running share
    var Q = st.queue || {}, qAt = t(Q.as_of), qTone = fresh(qAt, FRESH.queue) ? "run" : "stale", qsub = [num(Q.running, qAt, FRESH.queue), " running"];
    if (Q.done_today != null) qsub.push(" · ", num(Q.done_today, qAt, FRESH.queue), " done today");
    out.push(gauge("queue", "Queue", Q.open == null ? num(null) : [ring(Q.running ? Math.min(100, Q.running / Math.max(1, Q.open) * 100) : 0, qTone), h("span.ck-rv", null, num(Q.open, qAt, FRESH.queue))], qsub, qAt, FRESH.queue, qTone, "Queue: open details"));
    // Stage: stages.json, else plan.json phases labelled "old plan"
    var sg = s.stages, sAt = 0, cur = 0, n = 0, name = "", pct = 0, old = false;
    if (sg && sg.stages && sg.stages.length) { sAt = t(sg.as_of || sg.generated); n = sg.stages.length; cur = Math.min(n, +sg.current || 1); var c = sg.stages[cur - 1] || {}; name = c.name; pct = +c.pct || 0; }
    else if (s.plan && s.plan.phases && s.plan.phases.length) { old = true; sAt = t(s.plan.updated); var ph = s.plan.phases; n = ph.length;
      for (cur = 1; cur < n; cur++) { var it = ph[cur - 1].items || []; if (it.some(function (x) { return x.s !== "done"; })) break; }
      var its = (ph[cur - 1] || {}).items || []; name = (ph[cur - 1] || {}).name; pct = its.length ? Math.round(its.filter(function (x) { return x.s === "done"; }).length / its.length * 100) : 0; }
    var sTone = old || !fresh(sAt, FRESH.stage) ? "stale" : "run";
    out.push(gauge("stage", "Stage", n ? [ring(pct, sTone), h("span.ck-rv", null, num(pct + "%", sAt, FRESH.stage))] : num(null),
      n ? ["Stage ", num(cur, sAt, FRESH.stage), " of " + n + " · " + (name || ""), old ? " " : null, old ? h("em.ck-amber", null, "old plan") : null] : ["No stages file yet"], sAt, FRESH.stage, sTone, "Stage: open plan"));
    // Guard: patrol.json severities, red when anything is critical
    var P = s.patrol || {}, pAt = t(P.as_of), C = P.findings_by_severity || {}, cr = +C.critical || 0, hi = +C.high || 0, no = +C.normal || 0;
    var gTone = !pAt ? "none" : cr ? "bad" : !fresh(pAt, FRESH.guard) ? "stale" : hi ? "warn" : "ok";
    out.push(gauge("guard", "Guard", pAt ? [h("span.ck-sh.ck-" + gTone, null, h("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d: "M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" }))), h("span.ck-rv", null, num(cr, pAt, FRESH.guard))] : num(null),
      pAt ? [num(cr, pAt, FRESH.guard), " critical · ", num(hi, pAt, FRESH.guard), " high · ", num(no, pAt, FRESH.guard), " normal"] : ["No patrol file"], pAt, FRESH.guard, gTone, "Guard: open details"));
    return h("div.ck-gauges", { "data-testid": "ck-gauges" }, out);
  }
  function strips(s) {
    var st = s.state || {}, chips = [];
    (st.builders || []).forEach(function (b) { var at = t(b.as_of); if (!at || !fresh(at, FRESH.on)) return; var start = at - (+b.age_min || 0) * M;
      chips.push(h("span.ck-chip", { "data-testid": "ck-chip" }, [h("i.ck-dot.on", { "aria-hidden": "true" }), b.name, h("small.ck-age", { "data-ck-age": start, "data-ck-max": 25 * M, "data-pre": "", "data-bare": "" }, ago(start))])); });
    (s.running || []).slice(0, 4).forEach(function (i) { chips.push(h("span.ck-chip", { "data-testid": "ck-chip" }, [h("i.ck-dot.on", { "aria-hidden": "true" }), i.id + " " + String(i.t).split(" ").slice(0, 4).join(" ")])); });
    var ships = ((s.pulse || {}).events || []).filter(function (e) { return e && e.k === "ship" && e.v && e.at; }).slice(-5).reverse();
    return h("div.ck-strips", null, [
      h("div.ck-on", { "data-testid": "ck-on" }, [h("span.ck-k", null, "On now"), h("div.ck-chips", null, chips.length ? chips : h("span.ck-quiet", null, "Nothing running"))]),
      h("div.ck-film", { "data-testid": "ck-film" }, [h("span.ck-k", null, "Last ships"), h("ol", null, ships.length ? ships.map(function (e) { var at = t(e.at);
        return h("li.ck-frame", null, [h("b", { "data-ck-at": at, "data-ck-max": FRESH.ship }, e.v), ageEl(at, FRESH.ship)]); }) : h("li.ck-quiet", null, "No ships logged"))])]);
  }

  var sig = "";
  function paint() {
    if (!own() && !demo()) { root.hidden = true; root.replaceChildren(); sig = ""; return; }
    var s = src(), kids = [s.sample ? h("span.ck-stamp", { "data-testid": "ck-sample" }, "Sample") : null, hero(s), move(s), gauges(s), strips(s)].filter(Boolean);
    var box = h("div", null, kids), now = box.textContent + "|" + [].map.call(box.querySelectorAll("[class]"), function (e) { return e.getAttribute("class"); }).join(",");
    root.hidden = false; root.classList.toggle("ck-sample", !!s.sample);
    if (now !== sig) { sig = now; root.replaceChildren.apply(root, kids); motion(); } tick();
  }
  // slice 2: a new ship slides into the film strip; gauge numbers count up once (first paint only). Reduced motion: nothing moves.
  var seenShip = "", counted = false, still = function () { return W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches; };
  function motion() {
    var f = root.querySelector(".ck-frame b"), top = f ? f.textContent : "";
    if (top && seenShip && top !== seenShip && !still()) f.parentNode.classList.add("ck-new");
    if (top) seenShip = top;
    if (counted || still() || !root.querySelector(".ck-rv .ck-n[data-ck-at]")) return; counted = true;
    [].forEach.call(root.querySelectorAll(".ck-rv .ck-n[data-ck-at]"), function (e) {
      var m = e.textContent.match(/^(\d+)(%?)$/); if (!m) return; var end = +m[1], t0 = 0, run = function (ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 700);
        e.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + m[2]; if (k < 1 && e.isConnected) requestAnimationFrame(run); };
      requestAnimationFrame(run);
    });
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
