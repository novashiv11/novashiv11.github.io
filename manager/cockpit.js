// Cockpit (Control): inside the HQ tower, cut open. Roof = gate beacon + live version; a pink room = YOUR MOVE; a tank = Limits;
// crates = Queue; a road = Stage; a shield = Guard; lit windows = who works now; crates on the belt = last ships; basement = Ask/Alerts/Cost/More.
// Real data only. Owner: state.json, live.json, patrol.json, pulse.json, stages.json, forecast.json (plan.json when stages.json is missing)
// through owner.js MGRDATA (key only, never a public copy) + the queue control.js already read (mgr-queue). Demo: a made-up sample, stamped "Sample";
// a visitor gets the same sample (one app, two data sets) and nothing private is asked for without the key.
// Every number carries data-ck-at (its source time); older than data-ck-max it turns amber "stale", never green.
(function () {
  var D = document, W = window, root = D.getElementById("cockpit"); if (!root) return;
  var demo = function () { return !!(W.DEMO || {}).on; }, own = function () { return D.documentElement.classList.contains("owner") && !demo(); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var M = 6e4, H = 36e5;
  var FRESH = { ship: 7 * 24 * H, gate: 6 * H, live: 5 * M, limits: 60 * M, queue: 60 * M, stage: 24 * H, guard: 6 * H, on: 30 * M, forecast: 6 * H };
  var t = function (x) { var d = x ? new Date(x) : null; return d && !isNaN(d) ? +d : 0; };
  function ago(ms) { var s = Math.max(0, Math.floor((Date.now() - ms) / 1e3)); return s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m" : s < 172800 ? Math.floor(s / 3600) + "h" : Math.floor(s / 86400) + "d"; }
  var two = function (n) { return ("0" + n).slice(-2); };
  var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var when = function (ms) { var d = new Date(ms); return DAY[d.getDay()] + " " + two(d.getHours()) + ":" + two(d.getMinutes()); };
  var data = {}, q = null;

  // ---------- sample (visitor and demo) ----------
  // every value comes from the one sample (demo-seed.js MGRSAMPLE); this only puts it in the shape of the owner's files
  function sample() {
    var S = W.MGRSAMPLE, iso = S.iso, L = S.limits, l = q && q.claude ? q.claude : S.jobs(), run = l.filter(function (i) { return i.st === "~"; }), sev = function (k) { return S.findings.filter(function (f) { return f.severity === k; }).length; };
    var ships = S.events.filter(function (e) { return e.v; }), top = ships[ships.length - 1], you = q && q.you ? yous() : S.you();
    return { sample: true, yous: you, you: you[0], running: run, jobs: l,
      state: { queue: { open: l.length - run.length, running: run.length, done_today: S.today(), as_of: iso(-3) }, gate: { green: true, version: top.v, at: top.at }, last_ship: top,
        limits: { s5h: L.s5h, wkall: L.wkall, wkfable: L.wkfable, as_of: iso(-6), reset_at: iso(L.reset), week_reset_at: iso(L.week) } },
      live: { at: iso(-0.2), task: run.length ? run[0].t : "", step: "" },
      patrol: { as_of: iso(-40), findings: S.findings, findings_by_severity: { critical: sev("critical"), high: sev("high"), normal: sev("normal") } },
      stages: S.stages(),
      forecast: { as_of: iso(-5), limits: { five_hour: { name: "5-hour", percent_used: L.s5h, verdict: "lasts", resets_at: iso(L.reset), points: [{ at: iso(-120), percent: 20 }, { at: iso(-60), percent: 31 }, { at: iso(-5), percent: L.s5h }], basis: { age_min: 5 } },
        week_all: { name: "Week (all)", percent_used: L.wkall, verdict: "lasts", resets_at: iso(L.week), safe_per_day: 14, basis: { age_min: 5 } }, week_fable: { name: "Fable week", percent_used: L.wkfable, verdict: "runs_out", runs_out_at: iso(2000), resets_at: iso(L.week), safe_per_day: 9, basis: { age_min: 5 } } },
        queue: { verdict: "shrinking", days_to_clear: 3.5, as_of: iso(-5) } },
      pulse: { events: S.events } };
  }
  // The dock tiles and "Your move" for someone without the owner's own rows: a small sheet with that tile's own sample (never the empty More page).
  function sampleAlerts(S) { return S.dates.filter(function (x) { return x.n <= 3; }).map(function (x) { return [x.t + " in " + x.n + " days", "Next: " + x.next]; }).concat(S.limits.wkfable >= 70 ? [["Fable week " + S.limits.wkfable + "% used", "Runs out before the reset"]] : []); }
  function sampleRows(k, s) { var S = W.MGRSAMPLE, c = S.cost, top = s.state.last_ship, y = s.yous;
    return k === "you" ? y.map(function (i) { return [i.t, "Your move, " + i.id]; }) : k === "alerts" ? sampleAlerts(S)
      : k === "cost" ? [[c.hours + " hours", "Build time"], [c.days + " active days", c.ships + " ships"], ["Week " + S.limits.wkall + "% used", "Plan"]]
      : [["What do I do now?", y.length ? y[0].t : "Nothing waits on you"], ["What is being built?", s.running.length ? s.running[0].t : "Nothing right now"], ["What went live?", shortV(top.v) + ": " + top.t]]; }
  // ONE decision (ideas.js MGRDECIDE: the same title, reason, Answer and Done as in Dak and Quests). list = it was opened from the list, so one tap goes back to it
  function decide(x, list) { if (typeof x === "string") x = (((q || {}).youAll || (q || {}).you) || src().yous || []).filter(function (i) { return i.id === x; })[0]; if (!x || !W.MGRDECIDE) return;
    openSheet("move", "Only you", src(), W.MGRDECIDE.body(x, { title: W.LE.move(x), close: closeSheet, back: list ? function () { sampleSheet("you"); } : null })); }
  function moveRow(i) { return h("button.ck-card.ck-row1.ck-own", { type: "button", "data-ck-dec": i.id }, [h("b", null, W.LE.move(i)), h("span.ck-go", { "aria-hidden": "true" })]); }
  function sampleSheet(k) { var s = src(); if (!s.sample || k !== "cost" && [].some.call(D.querySelectorAll(".calm-row"), function (r) { return r.getAttribute("data-for") === (k === "you" ? "you-list" : k) && onControl(r); })) return false;
    openSheet(k, { you: "Only you", ask: "Ask", alerts: "Alerts", cost: "Cost" }[k], s, [k === "alerts" ? leadEl({ art: shield(sampleAlerts(W.MGRSAMPLE).length ? "warn" : "ok"), t: sampleAlerts(W.MGRSAMPLE).length ? many(sampleAlerts(W.MGRSAMPLE).length, "alert") : "All clear", p: "Tests, limits and dates are watched here.", b: "Open Guard", go: function () { sheet("guard"); } })
      : k === "you" && s.yous.length ? leadEl({ art: W.ISO("person"), t: waits(s.yous.length), p: "Tap one to read it and answer.", b: "Open the first", own: true, go: function () { decide(s.yous[0], true); } }) : null, h("div.ck-cards", null, k === "you" ? s.yous.map(moveRow) : sampleRows(k, s).map(function (r) { return h("div.ck-card", null, [h("b", null, r[0]), h("p", null, r[1])]); }))]); return true; }

  // ---------- owner data ----------
  // Only the cockpit's own private files are fetched here (once at start, once per new notes sha via the beacon; MGRDATA shares
  // in-flight asks). pulse comes from control.js (mgr-queue: q.ev), live from update.js (MGRLIVE), plan from plan.js's MGRDATA copy:
  // never a second request for a file the app already loads.
  var FILES = ["state", "patrol", "stages", "forecast"];
  function load(fresh) {
    if (!own() || !W.MGRDATA) return;
    FILES.forEach(function (f) {
      W.MGRDATA(f + ".json", fresh).then(function (j) { data[f] = j; data[f + "Err"] = ""; if (f === "stages" && !(j && j.stages)) plan(); paint(); if (f === "state") D.dispatchEvent(new CustomEvent("mgr-truth")); },
        function (s) { data[f + "Err"] = String(s || "no connection"); if (f === "stages") plan(); paint(); });
    });
  }
  function plan() { if (data.plan || data.planAsk) return; data.planAsk = 1; W.MGRDATA("plan.json").then(function (p) { data.plan = p; paint(); }, function () {}); }

  // ---------- pieces (DOM nodes, no HTML strings) ----------
  var SVG = "http://www.w3.org/2000/svg";
  function h(tag, a, kids) { // h("b.ck-n", {attrs}, [kids]): text kids are text nodes, never markup
    var p = tag.split("."), sv = /^(svg|g|circle|ellipse|path|polyline)$/.test(p[0]), e = sv ? D.createElementNS(SVG, p[0]) : D.createElement(p[0]);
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
  function ageEl(at, max, pre) { return at ? h("small.ck-age", { "data-ck-age": at, "data-ck-max": max, "data-pre": pre || "" }, (pre || "") + ago(at) + " ago") : h("small.ck-age", null, "not loaded"); }
  function ring(p, tone) {
    var r = 26, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, +p || 0));
    return h("svg.ck-ring." + (tone || ""), { viewBox: "0 0 64 64", "aria-hidden": "true" }, [h("circle.ck-tr", { cx: 32, cy: 32, r: r }),
      h("circle.ck-fg", { cx: 32, cy: 32, r: r, "stroke-dasharray": (c * v / 100).toFixed(1) + " " + c.toFixed(1), transform: "rotate(-90 32 32)" })]);
  }
  // ---------- the scene's art (SVG paths only; every word and number is a DOM node beside it) ----------
  var P = function (c, d, a) { a = a || {}; a.d = d; return h("path" + (c ? "." + c : ""), a); };
  var art = function (c, box, kids, fit) { return h("svg.ck-art." + c, { viewBox: box, "aria-hidden": "true", preserveAspectRatio: fit || "xMidYMax meet" }, kids); };
  // one crate: x = centre, y = its lowest point, a = half width
  function crate(x, y, a, on) { var b = a / 2, z = a * 1.05, k = on ? " on" : "", m = function (l) { return "M" + l.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("L") + "z"; };
    return [P("ck-f1" + k, m([[x - a, y - b], [x, y], [x, y - z], [x - a, y - b - z]])), P("ck-f2" + k, m([[x + a, y - b], [x, y], [x, y - z], [x + a, y - b - z]])),
      P("ck-f3" + k, m([[x - a, y - b - z], [x, y - 2 * b - z], [x + a, y - b - z], [x, y - z]])), P("ck-tape" + k, m([[x - a * .55, y - b * 1.45 - z], [x + a * .45, y - b * .45 - z], [x + a * .6, y - b * .6 - z], [x - a * .4, y - b * 1.6 - z]]))]; }
  // a stack of at most 10 crates: how many stand there follows the open jobs, how many glow follows the running share
  function crates(open, run) { var n = Math.max(0, Math.min(10, +open || 0)), lit = run > 0 ? Math.max(1, Math.round(n * Math.min(1, run / Math.max(1, open)))) : 0;
    var at = [[24, 66], [50, 66], [76, 66], [37, 73], [63, 73], [37, 46], [63, 46], [50, 53], [50, 80], [50, 33]].slice(0, n), order = [0, 1, 2, 3, 4, 8, 5, 6, 7, 9].filter(function (i) { return i < n; });
    return art("ck-crates", "8 0 84 84", [P("ck-shade", "M8 68L50 47L92 68L50 89z"), P("ck-pal", "M10 63L50 43L90 63L50 83z"), order.map(function (i) { return h("g", null, crate(at[i][0], at[i][1], 13, i >= n - lit)); })].reduce(function (a, b) { return a.concat(b); }, [])); }
  // the road marker: the walked part of the road is lit up to the stage's percent
  function roadArt(p, tone) { var d = "M14 80C64 76 72 58 46 50S22 30 58 18", v = Math.max(0, Math.min(100, +p || 0));
    return art("ck-rd." + tone, "0 0 84 84", [P("ck-asph", d), P("ck-lane", d), v ? P("ck-fg", d, { pathLength: 100, "stroke-dasharray": v + " 100" }) : null, P("ck-pole", "M58 20V2"), P("ck-flag", "M58 2h20l-5 6 5 6H58z")]); }
  function shield(tone) { return art("ck-shd.ck-" + tone, "0 0 84 84", [P("ck-shade", "M12 72L42 58L72 72L42 86z"), P("ck-sh1", "M42 4l28 10v22c0 20-12 32-28 40-16-8-28-20-28-40V14z"), P("ck-sh2", "M42 4v72c-16-8-28-20-28-40V14z"), P("ck-sh3", tone === "ok" ? "M29 40l9 9 18-20" : tone === "none" ? "M30 40h24" : "M42 24v20M42 54v3")]); }
  // the tank: a glass cylinder, filled to the tightest limit
  function tank(p, tone) { var v = Math.max(0, Math.min(100, +p || 0)); return h("span.ck-tank." + tone, { "aria-hidden": "true" }, [v ? h("i.ck-fg", { style: "height:" + v + "%", "data-fill": v }) : null, h("i.ck-marks")]); }
  function gauge(key, label, pic, big, sub, at, max, tone, title) {
    return h("button.ck-g.ck-" + tone, { type: "button", "data-testid": "ck-g-" + key, "data-ck-g": key, "data-ck-at": at || null, "data-ck-max": at ? max : null, "aria-label": title },
      [h("span.ck-pic", null, pic), h("span.ck-gt", null, [h("span.ck-gh", null, [h("span.ck-rv", null, big), h("span.ck-gl", null, label)]), sub && sub.length ? h("span.ck-gs", null, sub) : null, ageEl(at, max)])]);
  }
  // the sky over the roof: a far skyline, drawn once from a fixed pattern
  function sky() { var d = "", w = "", x = 0, i = 0, H1 = [30, 52, 38, 64, 44, 26, 58, 34, 70, 40, 54, 28, 46, 60, 36, 50, 30, 62, 42, 56];
    while (x < 1200) { var a = 22 + (i * 7) % 16, z = H1[i % 20]; d += "M" + x + " 120V" + (120 - z) + "h" + a + "V120z"; for (var r = 0; r < z - 14; r += 11) for (var c = 5; c < a - 5; c += 8) if ((i * 5 + r + c * 3) % 7 < 2) w += "M" + (x + c) + " " + (126 - z + r) + "h3v4h-3z"; x += a + 3 + (i * 5) % 9; i++; }
    var st = ""; for (i = 0; i < 46; i++) st += "M" + (i * 197 % 1200) + " " + (i * 53 % 62) + "h1.4v1.4h-1.4z";
    return art("ck-sky", "0 0 1200 120", [P("ck-stars", st), P("ck-far", d), P("ck-farw", w)], "xMinYMax slice"); }
  function yous() { return ((q && q.you) || []).filter(function (i) { return !(W.MGRSENT || {})[i.id]; }); } // a job he already tapped Done on is not his move any more
  // one number = one source. The queue line he reads in Control (QUEUE.md, already loaded) is the source of the queue counts and of the limits
  // on its status line; state.json only fills what that line does not say (each value keeps its own time).
  function truth(st) {
    if (!q || !q.claude) return st; st = Object.assign({}, st); var L = st.limits || {}, S = q.status || {}, up = t(S.updated), sAt = L.as_of || L.read_at, at = {}, N = Object.assign({}, L), run = q.claude.filter(function (i) { return i.st === "~"; }).length;
    [["s5h", S.s5h], ["wkall", S.wkall || S.used], ["wkfable", S.wkfable]].forEach(function (x) { var v = parseFloat(x[1]); if (up && !isNaN(v)) { N[x[0]] = v; at[x[0]] = up; } else at[x[0]] = t(sAt); });
    N.ats = at; if (up && !sAt) N.as_of = S.updated; st.limits = N;
    if (W.MGRQSTATE && W.MGRQSTATE.at) st.queue = Object.assign({}, st.queue, { open: q.claude.length - run, running: run, as_of: W.MGRQSTATE.dataAt || W.MGRQSTATE.at, doneAt: (st.queue || {}).as_of });
    return st; }
  function src() { if (!own()) return sample(); return { state: truth(data.state), live: data.live, patrol: data.patrol, pulse: q && q.ev ? { events: q.ev } : null, stages: data.stages && data.stages.stages ? data.stages : null, plan: data.plan, forecast: data.forecast, you: yous()[0], running: q ? q.claude.filter(function (i) { return i.st === "~"; }) : [], jobs: q && q.claude || [] }; }
  // Whatever is judged by its age is judged again the moment that answer turns, load or no load: every "still fresh" and "still ahead" leaves the time it ends in `flip`.
  var flip = Infinity;
  var until = function (ms) { if (ms > Date.now()) flip = Math.min(flip, ms); return ms > Date.now(); };
  var fresh = function (at, max) { return at && until(at + max); };
  // the day a count belongs to: "6 closed today" is yesterday's number after midnight
  var dayWord = function (s, at) { var d = new Date(at), n = new Date(), y = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1); return s.sample || !at || d.toDateString() === n.toDateString() ? "today" : d.toDateString() === y.toDateString() ? "yesterday" : "on " + d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]; };
  // Not loaded is never a zero and never "nothing waits": "" = the queue is here, else "Loading" (no answer yet) or "Not loaded" (it failed).
  function qMiss() { if (!own() || q && q.you) return ""; var Z = W.MGRQSTATE; return !Z || Z.why === "not loaded yet" ? "Loading" : "Not loaded"; }
  function evMiss() { return qMiss() || (own() && q && q.evErr && !q.evAt ? "Not loaded" : ""); }
  var ask = function (e) { e.currentTarget.disabled = true; e.currentTarget.textContent = "Trying\u2026"; D.dispatchEvent(new CustomEvent("mgr-queue-ask")); }; // control.js reads the queue and the pulse again
  function retryBtn(c, id) { var b = h("button." + c, { type: "button", "data-testid": id }, "Retry"); b.addEventListener("click", ask); return b; }
  // one number = one source: other surfaces (Cost sheet, More tiles) read the cockpit's limits through this, never their own copy
  W.MGRTRUTH = W.MGRTRUTH || {};
  W.MGRTRUTH.limits = function () { var L = (src().state || {}).limits || {}, n = function (x) { var v = parseFloat(x); return isNaN(v) ? null : v; }; return { s5h: n(L.s5h), wkall: n(L.wkall), wkfable: n(L.wkfable), at: t(L.as_of || L.read_at) }; };

  var shortV = function (v) { return String(v || "").replace(/^mgr-/, ""); }; // "v63", the one way a version is written on screen
  // the lamp's words. A green run for another version is said in plain words, with both versions
  function gateWord(g, v, tone) { var gv = shortV(g.version); v = shortV(v);
    if (tone === "ok") return "Tests pass"; if (tone === "bad") return "Tests fail"; if (g.green !== true) return "Tests unknown";
    return gv && gv === v ? "Passed before" : gv && v ? "Tests passed for " + gv + ", not " + v : (v || "This version") + " not tested yet"; }
  function lastShip(s) { var l = ((s.pulse || {}).events || []).filter(function (e) { return e && e.k === "ship" && e.v; }); return l[l.length - 1] || (s.state || {}).last_ship || null; }
  // THE gate answer, read by this lamp, the More tile and the Status lights: the recorded run (state.json); without one, or when the log has a newer
  // fail, the log's own answer (mission.js). Older than 6 hours it "was" green. -> { tone, word, at, log }
  function gate(s) {
    var last = lastShip(s), v = last ? last.v : "", g = (s.state || {}).gate || {}, at = t(g.at || g.as_of), L = !s.sample && W.MISSION && W.MISSION.gateLog ? W.MISSION.gateLog() : null;
    if (L && (L.lv === "ok" || L.lv === "bad") && (typeof g.green !== "boolean" || L.lv === "bad" && L.at > at)) { var lt = L.lv === "ok" && L.at && !fresh(L.at, FRESH.gate) ? "old" : L.lv; return { tone: lt, word: { ok: "Tests pass", bad: "Tests fail", old: "Passed before" }[lt], at: L.at, log: L }; }
    var ok = g.green === true && v && shortV(g.version) === shortV(v) && fresh(at, FRESH.gate), tone = g.green === false ? "bad" : ok ? "ok" : at ? "old" : "none";
    return { tone: tone, word: gateWord(g, v, tone), at: at }; }
  W.MGRTRUTH.gate = function () { return gate(src()); };
  function hero(s) {
    var last = lastShip(s), shipAt = last ? t(last.at) : 0, v = last ? last.v : "", G = gate(s), gAt = G.at, gTone = G.tone;
    var lv = s.live || {}, lAt = t(lv.at), running = !!lv.task && fresh(lAt, FRESH.live);
    var gWord = G.word, off = v ? "" : evMiss();
    return h("button.ck-hero" + (running ? ".ck-run" : ""), { type: "button", "data-testid": "ck-hero", "data-ck-open": "gate", "aria-label": "Live version and gate: open Pulse" }, [sky(),
      h("span.ck-orb.ck-" + gTone, { "aria-hidden": "true" }, [art("ck-mast", "0 0 100 110", [P("ck-mastl", "M50 30L34 110M50 30L66 110M46 52L58 70L41 80L64 98M54 52L42 70L59 80L37 98")]),
        art("ck-lampart", "0 0 100 110", [h("circle.ck-glow", { cx: 50, cy: 28, r: 27 }), h("ellipse.ck-orbline", { cx: 50, cy: 28, rx: 38, ry: 13 }), h("circle.ck-bulb", { cx: 50, cy: 28, r: 8 })])]),
      h("span.ck-ht", null, [h("span.ck-hv", null, num(shortV(v), shipAt, FRESH.ship)), h("span.ck-lamp.ck-" + gTone, { "data-testid": "ck-gate", "data-ck-at": gAt || null, "data-ck-max": gAt ? FRESH.gate : null }, gWord),
        v ? gAt && (gTone === "old" || gTone === "bad") && !s.sample ? h("span.ck-ages", null, [ageEl(shipAt, FRESH.ship, "shipped "), ageEl(gAt, FRESH.gate, "tested ")]) : ageEl(shipAt, FRESH.ship, "shipped ") : h("small.ck-age", null, off ? off === "Loading" ? "Loading the last ship" : "Last ship not loaded" : "No ship found")]), h("span.ck-roof", { "aria-hidden": "true" })]);
  }
  // YOUR MOVE: max 3 lines: "Your move · 1 of N", a short title (text budget, max 2 lines), one quiet line (cost or queue id),
  // then a full-width button. Do it (or a tap on the words) opens that one decision, with Answer and Done; "N more" opens the Only-you list.
  function move(s) {
    var y = s.you, off = y ? "" : qMiss(); if (off === "Not loaded") return h("div.ck-move.ck-move-off", { "data-testid": "ck-move-off", role: "status" }, [
      h("div.ck-mv", null, [h("span.ck-k", null, "Your move"), h("span.ck-mt2", null, "Not loaded"), h("span.ck-mq", null, "Something may wait for you. It tries again by itself.")]), h("div.ck-mrow", null, retryBtn("ck-act", "ck-move-retry"))]);
    if (!y) return null;
    var all = s.sample ? s.yous : yous(), n = Math.max(1, all.length), title = W.LE ? W.LE.move(y) : y.t;
    var link = y.link && !s.sample && W.SAFEURL ? W.SAFEURL(y.link) : "", cost = y.cost || y.how_long || "";
    return h("div.ck-move", { "data-testid": "ck-move" }, [
      h("button.ck-mv", { type: "button", "data-ck-note": "1", "aria-label": "Your move: " + title + ". Open it" }, [
        h("span.ck-k", null, "Your move · 1 of " + n), h("span.ck-mt2", { "data-testid": "ck-move-title" }, title), h("span.ck-mq", null, [cost ? String(cost) : y.id ? "Job " + y.id : "From your list", W.MGRQSTATE && W.MGRQSTATE.at && !s.sample ? " · " : "", W.MGRQSTATE && W.MGRQSTATE.at && !s.sample ? ageEl(W.MGRQSTATE.dataAt || W.MGRQSTATE.at, FRESH.queue, W.MGRQSTATE.dataAt ? "updated " : "checked ") : null])]),
      h("div.ck-mrow", null, [link ? h("a.ck-act", { target: "_blank", rel: "noopener", href: link }, "Open") : h("button.ck-act", { type: "button", "data-ck-go": "you" }, "Do it"),
        n > 1 ? h("button.ck-mmore", { type: "button", "data-ck-go": "you" }, (n - 1) + " more") : null])]);
  }
  // a sheet with a full text, split into readable lines (on ";" and sentence ends)
  function noteSheet(title, text, extra) {
    if (!W.LE) return; var mk = function (t, c, x) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    var bg = mk("div", "le-sheet-bg"), card = mk("div", "le-sheet"); card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", title);
    var ul = mk("ul", "le-note"); String(text || "").split(/;\s+|(?<=[.!?])\s+(?=[A-Z0-9])/).filter(function (x) { return x.trim(); }).forEach(function (x) { ul.appendChild(mk("li", "", x.trim())); });
    card.append(mk("h2", "", title), ul); if (extra) card.appendChild(mk("p", "", extra));
    var x = mk("button", "btn le-sheet-x", "Close"); x.type = "button"; card.appendChild(x);
    var id = W.LE.sheet.open([bg, card], null, D.activeElement); x.onclick = bg.onclick = function () { W.LE.sheet.close(id); }; x.focus({ preventScroll: true });
  }
  function gauges(s) {
    var st = s.state || {}, L = st.limits || {}, A = L.ats || {}, lAt = t(L.as_of || L.read_at), out = [];
    // Limits: 5-hour ring + week + Fable week; a forecast verdict only when forecast.json says so (never made up here)
    var p5 = parseFloat(L.s5h), lTone = !fresh(lAt, FRESH.limits) ? "stale" : p5 >= 90 ? "bad" : p5 >= 70 ? "warn" : "run";
    var f = s.forecast || {}, fAt = t(f.as_of || f.at || f.generated), fl = f.verdict || f.line || "", FL = f.limits || {};
    var worst = ["week_fable", "week_all", "five_hour"].map(function (k) { return FL[k]; }).filter(function (x) { return x && x.verdict === "runs_out" && until(t(x.runs_out_at)); }) // a time that has passed is no forecast
      .sort(function (a, b) { return t(a.runs_out_at) - t(b.runs_out_at); })[0];
    if (!fl && worst) { fl = (worst.name === "Fable week" ? "Fable" : String(worst.name || "").replace(/ \(all\)$/, "")) + " out ~" + when(t(worst.runs_out_at)).replace(" ", "\u00a0"); f = { runs_out: true, as_of: f.as_of }; }
    var lsub = []; // the other limits and the reset times are in the sheet
    if (fl && fresh(fAt, FRESH.forecast)) lsub.push(h("span.ck-fc" + (f.runs_out ? ".ck-amber" : ""), { "data-testid": "ck-forecast", "data-ck-at": fAt, "data-ck-max": FRESH.forecast }, fl));
    var tight = [["5-hour", p5], ["Week", parseFloat(L.wkall)], ["Fable", parseFloat(L.wkfable)]].filter(function (x) { return !isNaN(x[1]); }).sort(function (a, b) { return b[1] - a[1]; })[0];
    if (tight) { lAt = A[{ "5-hour": "s5h", Week: "wkall", Fable: "wkfable" }[tight[0]]] || lAt; lTone = !fresh(lAt, FRESH.limits) ? "stale" : tight[1] >= 90 ? "bad" : tight[1] >= 70 ? "warn" : "run";
      lsub = [h("span.ck-tight", { "data-testid": "ck-limits-tight" }, "Most used: " + tight[0].toLowerCase().replace("fable", "Fable").replace("-", "\u2011"))].concat(lsub); }
    out.push(gauge("limits", "Limits", tank(tight && lAt ? tight[1] : 0, lTone), tight ? num(tight[1] + "%", lAt, FRESH.limits) : num(null), lsub, lAt, FRESH.limits, lTone, "Limits: open details"));
    // Queue: open jobs, ring = running share
    var Q = st.queue || {}, qAt = t(Q.as_of), qTone = fresh(qAt, FRESH.queue) ? "run" : "stale", qsub = ["waiting · ", num(Q.running, qAt, FRESH.queue), " running"];
    if (Q.done_today != null) qsub.push(" · ", num(Q.done_today, t(Q.doneAt) || qAt, FRESH.queue), " closed " + dayWord(s, t(Q.doneAt) || qAt));
    out.push(gauge("queue", "Queue", crates(qAt ? Q.open : 0, qTone === "run" ? +Q.running : 0), num(Q.open, qAt, FRESH.queue), qsub, qAt, FRESH.queue, qTone, "Queue: open details"));
    // Stage: stages.json, else plan.json phases labelled "old plan"
    var sg = s.stages, sAt = 0, cur = 0, n = 0, name = "", pct = 0, old = false;
    if (sg && sg.stages && sg.stages.length) { sAt = t(sg.as_of || sg.generated); n = sg.stages.length; cur = 1; sg.stages.forEach(function (x, i) { if (x.here) cur = i + 1; }); if (!sg.stages.some(function (x) { return x.here; })) cur = Math.min(n, +sg.current || 1);
      var c = sg.stages[cur - 1] || {}; name = c.name; pct = +(c.percent != null ? c.percent : c.pct) || 0; }
    else if (s.plan && s.plan.phases && s.plan.phases.length) { old = true; sAt = t(s.plan.updated); var ph = s.plan.phases; n = ph.length;
      for (cur = 1; cur < n; cur++) { var it = ph[cur - 1].items || []; if (it.some(function (x) { return x.s !== "done"; })) break; }
      var its = (ph[cur - 1] || {}).items || []; name = (ph[cur - 1] || {}).name; pct = its.length ? Math.round(its.filter(function (x) { return x.s === "done"; }).length / its.length * 100) : 0; }
    var sTone = old || !fresh(sAt, FRESH.stage) ? "stale" : "run";
    out.push(gauge("stage", "Stage", roadArt(n && sAt ? pct : 0, sTone), n ? num(pct + "%", sAt, FRESH.stage) : num(null),
      n ? ["Stage ", num(cur, sAt, FRESH.stage), " of " + n + (name ? " · " + name : ""), old ? " " : null, old ? h("em.ck-amber", null, "old plan") : null] : ["Not loaded yet"], sAt, FRESH.stage, sTone, "Stage: open plan"));
    // Guard: patrol.json severities, red when anything is critical
    var P = s.patrol || {}, pAt = t(P.as_of), C = P.findings_by_severity || {}, cr = +C.critical || 0, hi = +C.high || 0, no = +C.normal || 0;
    var gTone = !pAt ? "none" : cr ? "bad" : !fresh(pAt, FRESH.guard) ? "stale" : hi ? "warn" : "ok";
    out.push(gauge("guard", "Guard", shield(gTone), num(pAt ? cr + hi + no : null, pAt, FRESH.guard),
      pAt ? [num(cr, pAt, FRESH.guard), " critical · ", num(hi, pAt, FRESH.guard), " high · ", num(no, pAt, FRESH.guard), " normal"] : ["Not loaded yet"], pAt, FRESH.guard, gTone, "Guard: open details"));
    return h("div.ck-gauges", { "data-testid": "ck-gauges" }, out);
  }
  // a window of the working floor: someone at a desk, screen on (i < 0 = dark, nobody)
  function desk(i) { return art("ck-win" + (i < 0 ? ".off" : ""), "0 0 90 48", i < 0 ? [P("ck-dk", "M14 48V38h62v10")] : [P("ck-scr", i % 2 ? "M52 14h24v17H52z" : "M14 14h24v17H14z"), P("ck-dk", "M8 48V38h74v10M" + (i % 2 ? "64 31v7" : "26 31v7")),
    h("circle.ck-man", { cx: i % 2 ? 34 : 56, cy: 18, r: 6 }), P("ck-man", i % 2 ? "M22 38c0-9 5-12 12-12 5 0 8 2 14 7v5z" : "M68 38c0-9-5-12-12-12-5 0-8 2-14 7v5z")], "xMidYMax slice"); }
  // the words under a window: the job itself in at most 26 characters, without the queue's "who, when" stamps
  function task(x) { var s = String(x || "").replace(/^(\s*(Shiv|Claude|Director)\b[,:]?|\s*\d{1,2}\s+[A-Z][a-z]{2}\b,?|\s*\d{1,2}:\d{2}\b|\s*\([^)]*\)|\s*[:;,"'\u201c-]+)+/, "").replace(/^\s*the\s+/i, "");
    s = (W.MGRSAY ? W.MGRSAY(s, 26) : s.slice(0, 26)).trim() || "Work"; return s.charAt(0).toUpperCase() + s.slice(1); }
  // a builder's task in plain words; "" when only a machine name (a folder or branch such as "abc-n18") is known
  function human(b) { var x = String(b.say || b.title || b.task || b.d || b.name || "").trim(); return /^[\w.\/-]+$/.test(x) && /[-_\/.\d]/.test(x) ? "" : x; }
  // ON NOW: one chip per runner, a 1-2 word name (LE.name) + state dot; tap = the full title and age. A heartbeat older than 10 min shows
  // ONE amber "last heard" chip and no names (truth rule: a stale runner list is never shown as live).
  var runners = [];
  function strips(s) {
    var st = s.state || {}, chips = [], lv = s.live || {}, lAt = t(lv.at), N = task; runners = []; var quiet = {}; // machine names; a builder's site and tests folders count once
    var dAt = own() && !lAt ? (W.MGRQSTATE || {}).dataAt || 0 : 0; if (dAt && !fresh(dAt, FRESH.queue)) lAt = dAt; // no heartbeat and an old queue: nobody knows who works now
    if (lAt && !fresh(lAt, 10 * M)) chips.push(h("span.ck-chip.ck-heard", { "data-testid": "ck-heard" }, [h("span.ck-row", null, [desk(-1), desk(-1), desk(-1)]), h("span.ck-cn", { "data-ck-age": lAt, "data-pre": "last heard " }, "last heard " + ago(lAt) + " ago")]));
    else {
      // a heartbeat that lists several jobs is the whole list: the same work is never counted again from a folder or a queue line
      var listed = lv.task && fresh(lAt, 10 * M) && W.LE && W.LE.jobs(lv.task).length > 1;
      if (!listed) (st.builders || []).forEach(function (b) { var at = t(b.as_of); if (!at || !fresh(at, FRESH.on)) return; var hn = human(b); if (!hn) { quiet[String(b.name).replace(/^.*-/, "")] = 1; return; } runners.push({ full: hn, at: at - (+b.age_min || 0) * M }); });
      if (lv.task && fresh(lAt, 10 * M) && W.LE) W.LE.jobs(lv.task).forEach(function (j) { if (!runners.some(function (r) { return r.full === j; })) runners.push({ full: j + (lv.step && W.LE.jobs(lv.task).length === 1 ? " · " + lv.step : ""), at: lAt }); });
      if (!listed) (s.running || []).forEach(function (i) { (W.LE && /^\s*\d+\s+\w+:/.test(i.t) ? W.LE.jobs(i.t) : [i.t]).forEach(function (j) { if (!runners.some(function (r) { return r.full.indexOf(j) === 0; })) runners.push({ full: j, id: i.id, at: 0 }); }); });
      var extra = Object.keys(quiet).length - runners.length; // machine-named builders beyond the tasks we can name: a plain count, never a folder name
      if (extra > 0) { var some = runners.length > 0; runners = runners.slice(0, 5); runners.push({ label: (some ? "+" : "") + extra + " at work", full: extra + (extra === 1 ? " builder is" : " builders are") + " at work. No plain task name was written down for " + (extra === 1 ? "it" : "them") + " yet." }); }
      runners.forEach(function (r, i) { chips.push(h("button.ck-chip", { type: "button", "data-testid": "ck-chip", "data-ck-run": i, "aria-label": (r.label || N(r.full)) + ": open the full title" }, [desk(i), h("span.ck-cn", null, r.label || N(r.full))])); });
    }
    var ships = ((s.pulse || {}).events || []).filter(function (e) { return e && e.k === "ship" && e.v && e.at; }).slice(-5).reverse();
    return h("div.ck-strips", null, [
      h("div.ck-on", { "data-testid": "ck-on" }, [h("span.ck-k", null, ["On now", fresh(lAt, 10 * M) ? " · " : "", fresh(lAt, 10 * M) ? ageEl(lAt, FRESH.live, "heard ") : null]), h("div.ck-chips", null, chips.length ? chips : h("span.ck-chip.ck-dark", null, [h("span.ck-row", null, [desk(-1), desk(-1), desk(-1)]), h("span.ck-cn", { "data-ck-off": !lAt && qMiss() === "Not loaded" ? "on" : null }, (!lAt && qMiss()) || "Nothing running")]))]),
      h("div.ck-film", { "data-testid": "ck-film" }, [h("span.ck-k", null, "Last ships"), h("ol", null, ships.length ? ships.map(function (e) { var at = t(e.at);
        return h("li.ck-frame", null, [art("ck-box", "0 0 60 60", crate(30, 58, 27, true)), h("b", { "data-ck-at": at, "data-ck-max": FRESH.ship, "data-v": shortV(e.v) }, shortV(e.v)), ageEl(at, FRESH.ship)]); }) : h("li.ck-quiet", null, evMiss() || "No ships logged"))])]);
  }

  var sig = "";
  function paint() {
    if (!own() && !(W.MGRSAMPLE && W.MGRSAMPLE.ready())) return; // the sample's own screens load after this file: one paint, with every number in place
    var mid = new Date(); flip = +new Date(mid.getFullYear(), mid.getMonth(), mid.getDate() + 1);
    var s = src(), kids = [s.sample ? h("span.ck-stamp", { "data-testid": "ck-sample" }, "Sample") : null, hero(s), move(s), gauges(s), strips(s), dock()].filter(Boolean);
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
  // something grew old, or the day changed: paint again from what is already here, an open gauge sheet and the More tiles too
  function turn() { paint(); var k = sh && sh.getAttribute("data-testid").replace("ck-sheet-", ""); if (k && TITLES[k]) sh.querySelector(".ck-sb").replaceChildren.apply(sh.querySelector(".ck-sb"), bodyOf(k, src()).filter(Boolean)); if (lnch && !lnch.hidden && !lnch.contains(D.activeElement)) drawLauncher(); }
  function tick() {
    var now = Date.now();
    var all = function (sel) { return [].slice.call(root.querySelectorAll(sel)).concat(sh && sh !== root ? [].slice.call(sh.querySelectorAll(sel)) : []); };
    all("[data-ck-age]").forEach( function (e) { var w = e.getAttribute("data-pre") + ago(+e.getAttribute("data-ck-age")) + (e.tagName === "SMALL" && e.closest(".ck-chip") ? "" : " ago"); if (e.textContent !== w) e.textContent = w; });
    all("[data-ck-at]").forEach( function (e) { var old = now - +e.getAttribute("data-ck-at") > +e.getAttribute("data-ck-max"); e.classList.toggle("ck-stale", old); if (old) e.setAttribute("data-stale", ""); else e.removeAttribute("data-stale"); });
  }
  root.addEventListener("click", function (e) {
    var rn = e.target.closest("[data-ck-run]"); if (rn) { var r = runners[+rn.getAttribute("data-ck-run")]; if (r) noteSheet(r.label || task(r.full), r.full, r.at ? "Started " + ago(r.at) + " ago" : ""); return; }
    if (e.target.closest("[data-ck-note],.ck-act[data-ck-go=you]")) return decide(src().you);
    var x = e.target.closest("[data-ck-open],[data-ck-g],[data-ck-go],[data-ck-dock]"); if (!x) return;
    var k = x.getAttribute("data-ck-open") || x.getAttribute("data-ck-g") || x.getAttribute("data-ck-go") || x.getAttribute("data-ck-dock");
    if (k === "gate") { var sx = src(), ev = ((sx.pulse || {}).events || []).filter(function (e) { return e && e.k === "ship" && e.v && e.at; }).slice(-6).reverse(), gt = root.querySelector("[data-testid=ck-gate]");
      noteSheet("Live version", ev.length ? ev.map(function (e) { return shortV(e.v) + " shipped " + ago(t(e.at)) + " ago"; }).join("; ") : "No ships logged yet", gt ? gt.textContent : ""); return; } // the ring opens its own sheet in place (never another tab)
    if ((k === "you" || k === "ask" || k === "alerts" || k === "cost") && sampleSheet(k)) return;
    if (k === "queue") allJobs = false; if (k === "you") return more(true, "you-list", true);
    if (k === "ask") return more(true, "ask", true);
    if (k === "alerts") return more(true, "alerts", true);
    if (k === "cost") return more(true, /cost/, true);
    if (k === "more") return more(true);
    sheet(k);
  });
  D.addEventListener("mgr-queue", function (e) { q = e.detail; paint(); });
  D.addEventListener("mgr-queue-state", function (e) { if (e.detail.ok || !qMiss()) return; var had = D.activeElement && D.activeElement.getAttribute("data-testid") === "ck-move-retry" || root.querySelector("[data-testid=ck-move-retry]:disabled"); sig = ""; paint(); had = had && root.querySelector("[data-testid=ck-move-retry]"); if (had && root.getClientRects().length) had.focus({ preventScroll: true }); }); // a failed read: said now, and a tapped Retry comes back
  D.addEventListener("DOMContentLoaded", function () { paint(); }); // the log's gate answer (mission.js) loads after this file
  D.addEventListener("mgr-data", function (e) { var f = String(e.detail.name).replace(/\.json$/, ""); if (e.detail.err || !own() || FILES.concat("plan").indexOf(f) < 0) return; // a failed file that recovered by itself
    W.MGRDATA(f + ".json").then(function (j) { data[f] = j; data[f + "Err"] = ""; paint(); if (f === "state") D.dispatchEvent(new CustomEvent("mgr-truth")); if (sh && sh.querySelector("[data-ck-retry]")) { var k = sh.getAttribute("data-testid").replace("ck-sheet-", ""); if (TITLES[k]) sheet(k); } }, function () {}); });
  if (W.MGRQ) q = W.MGRQ;
  var liveOn = false; function liveSub() { if (liveOn || !W.MGRLIVE || !own()) return; liveOn = true; W.MGRLIVE.on(function (j) { data.live = j; paint(); }); }
  liveSub(); W.addEventListener("load", liveSub); D.addEventListener("DOMContentLoaded", liveSub);
  if (W.MGRSYNC && W.MGRSYNC.on) W.MGRSYNC.on(function () { load(true); });
  var beat = function () { if (D.hidden) return; if (Date.now() >= flip && root.childNodes.length) turn(); tick(); if (item) lead(); };
  if (W.MGRFRESH && typeof W.MGRFRESH.on === "function") W.MGRFRESH.on(beat); else setInterval(beat, 1e3);
  // ---------- the dock: Ask, Alerts, Cost, More (every old Control row lives in the More sheet, unchanged) ----------
  var IC = { ask: "M4 5h16v11H9l-5 4z", alerts: "M12 3l9 16H3z M12 10v4 M12 17v.5", cost: "M12 3v18 M16 7c0-2-2-3-4-3s-4 1-4 3 2 3 4 3 4 1 4 3-2 3-4 3-4-1-4-3", more: "M5 5h5v5H5z M14 5h5v5h-5z M5 14h5v5H5z M14 14h5v5h-5z" };
  var icon = function (k) { return h("svg.ck-ic", { viewBox: "0 0 24 24", "aria-hidden": "true" }, IC[k].split(" M").map(function (d, i) { return h("path", { d: (i ? "M" : "") + d }); })); };
  function dock() {
    var al = D.querySelector('.calm-row[data-for="alerts"] .calm-v'), n = al ? (al.textContent.match(/\d+/) || [""])[0] : own() ? "" : sampleAlerts(W.MGRSAMPLE).length || "";
    return h("nav.ck-dock", { "aria-label": "More in HQ", "data-testid": "ck-dock" }, [["ask", "Ask"], ["alerts", "Alerts"], ["cost", "Cost"], ["more", "More"]].map(function (d) {
      return h("button.ck-tile", { type: "button", "data-ck-dock": d[0], "data-testid": "ck-dock-" + d[0] }, [icon(d[0]), h("span", null, d[1]), d[0] === "alerts" && n ? h("b.ck-badge", { "aria-label": n + " alerts" }, n) : null]); }));
  }
  // ---------- More: a launcher of tiles (icon, label, ONE value or hint), then each item as its own full-screen sheet ----------
  // The old rows (calm.js) stay where their modules render them; the launcher only reads their name, value and lamp.
  // An item sheet shows that one part in place (a generated rule hides every other part), with a back arrow to the launcher.
  // History: the launcher and an item each own one entry, so Android back steps item -> launcher -> Control.
  var TI = { // key (calm row data-for, or a prefix for unnamed parts) -> [group, order, icon path]
    "you-list": ["Needs you", 1, "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-6 8-6s8 2 8 6"],
    alerts: ["Needs you", 2, IC.alerts],
    "claude-wait": ["Needs you", 3, "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2"],
    today: ["Needs you", 4, "M4 6h16v14H4z M4 10h16 M9 3v4 M15 3v4"],
    warn: ["Needs you", 0, "M12 3l10 17H2z M12 9v5 M12 17v.5"],
    ships: ["State", 5, "M12 3l5 6h-3v7h-4V9H7z M6 20h12"],
    lights: ["State", 6, "M5 20v-4 M10 20v-8 M15 20V8 M20 20V4"],
    "x-cost": ["State", 7, IC.cost],
    pipeline: ["State", 8, "M4 5h6v5H4z M14 14h6v5h-6z M7 10v4h10"],
    "x-status": ["About", 9, "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7 M12 17v.5"],
    mode: ["About", 10, "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    "cr-head": ["About", 11, "M20 12a8 8 0 1 1-2.3-5.7 M20 4v4h-4"],
    built: ["About", 12, "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z"]
  }, GROUPS = ["Needs you", "State", "About"], SKIP = { ask: 1, move: 1 };
  function tinfo(k) { if (TI[k]) return TI[k]; for (var p in TI) if (p.indexOf("x-") === 0 && k.indexOf(p) === 0) return TI[p]; return ["About", 50, "M5 12h14 M12 5l7 7-7 7"]; }
  var HINT = { "you-list": "Nothing waiting", today: "No dates", "claude-wait": "No jobs", alerts: "All clear" };
  function partFor(r) { return D.getElementById(r.getAttribute("aria-controls") || ""); }
  function onControl(r) { var el = partFor(r); if (!el || r.hasAttribute("data-empty")) return false; var s = el.closest("[data-sec]"); return !s || s.getAttribute("data-sec") === "control"; }
  function tiles() {
    return [].filter.call(D.querySelectorAll(".calm-row[data-for]"), function (r) { var k = r.getAttribute("data-for"); return !SKIP[k] && onControl(r); }).map(function (r) {
      var k = r.getAttribute("data-for"), info = tinfo(k), nm = (r.querySelector(".calm-n") || {}).textContent || k, lock = /\s+owner$/i.test(nm);
      nm = nm.replace(/\s+owner$/i, "").trim(); var v = ((r.querySelector(".calm-v") || {}).textContent || "").trim(), lv = (r.querySelector(".calm-l") || { getAttribute: function () { return ""; } }).getAttribute("data-lv") || "";
      if (k === "ships") { var f = root.querySelector(".ck-frame"); if (f) v = f.querySelector("b").getAttribute("data-v") || ""; } // one number on a tile: the version; its age is inside
      if (k === "lights") { var g = root.querySelector("[data-testid=ck-gate]"); if (g) { var ga = +g.getAttribute("data-ck-at"); v = g.textContent.trim() + (ga ? " · " + ago(ga) + " ago" : ""); lv = g.classList.contains("ck-ok") ? "ok" : g.classList.contains("ck-bad") ? "bad" : g.classList.contains("ck-old") ? "amb" : lv || "q"; } }
      if (v && !/^v\d/.test(v)) v = v.charAt(0).toUpperCase() + v.slice(1); if (k === "alerts" && v && !/clear/i.test(v)) lv = "amb"; if (k === "you-list" && /^\d/.test(v)) lv = "own";
      return { k: k, g: info[0], o: info[1], ic: info[2], nm: nm, v: v, lv: v ? lv : "", lock: lock || k.indexOf("x-cost") === 0 || k.indexOf("x-status") === 0 };
    }).sort(function (a, b) { return a.o - b.o; });
  }
  var lnch = null, bar = null, item = "", depth = 0, itemCss = null;
  function drawLauncher() {
    var ts = tiles(), kids = [];
    GROUPS.forEach(function (g) { var l = ts.filter(function (t) { return t.g === g; }); if (!l.length) return;
      kids.push(h("h3.ck-lg-h", null, g), h("div.ck-lgrid" + (l.length % 2 ? ".ck-odd" : ""), { "data-n": l.length }, l.map(function (t) {
        return h("button.ck-lt", { type: "button", "data-for": t.k, "data-testid": "ck-lt", "aria-label": t.nm + (t.v ? ", " + t.v : "") + (t.lock ? ", owner only" : "") }, [
          h("svg.ck-ic", { viewBox: "0 0 24 24", "aria-hidden": "true" }, t.ic.split(" M").map(function (d, i) { return h("path", { d: (i ? "M" : "") + d }); })),
          t.lock ? h("svg.ck-pad", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d: "M6 11h12v9H6z M9 11V8a3 3 0 0 1 6 0v3" })) : null,
          h("span.ck-ln", null, t.nm),
          h("span.ck-lv" + (t.v ? "" : ".ck-hint"), null, [t.lv ? h("i.ck-lamp-" + t.lv, { "aria-hidden": "true" }) : null, t.v || HINT[t.k] || "Open"])]); }))); });
    // no tab bar any more: the two screens next to Control have their doors here
    kids.push(h("h3.ck-lg-h", null, "Nearby"), h("div.ck-doors", null, [["pulse", "Pulse", "M3 12h4l3-7 4 14 3-7h4"], ["plan", "Plan", "M4 20V9l8-5 8 5v11 M9 20v-6h6v6"]].map(function (d) {
      return h("a.ck-door", { href: "#" + d[0], "data-tab": d[0], "data-testid": "ck-door-" + d[0] }, [h("svg.ck-ic", { viewBox: "0 0 24 24", "aria-hidden": "true" }, d[2].split(" M").map(function (x, i) { return h("path", { d: (i ? "M" : "") + x }); })), h("span.ck-ln", null, d[1])]); })));
    lnch.replaceChildren.apply(lnch, kids);
  }
  function setBar(title, back) { bar.querySelector(".ck-mt").textContent = title; bar.querySelector(".ck-back").hidden = !back; }
  function showItem(k) {
    W.LE.settle(); item = k; D.body.classList.add("ck-item"); D.body.setAttribute("data-ck-item", k); lnch.hidden = true;
    var X = '[data-calm-key="' + k + '"],[data-calm-follow="' + k + '"]', Y = X + ",.ck-lead"; // the lead (drawing, line, action) stands on top of the part
    itemCss.textContent = "body.ck-item .calm-list *:not(" + Y + "):not(:is(" + Y + ") *):not(:has(" + X + ")){display:none!important}body.ck-item .calm-list :is(" + X + "){display:block!important}";
    var r = D.querySelector('.calm-row[data-for="' + k + '"]'); if (r && r.getAttribute("aria-expanded") !== "true") r.click();
    var t = tinfo(k), nm = r ? (r.querySelector(".calm-n") || {}).textContent || "" : k; setBar(nm.replace(/\s+owner$/i, "").trim() || "More", true);
    var cl = D.querySelector(".calm-list"); lead(); if (cl) cl.scrollTop = 0;
  }
  // ---------- the lead of an item sheet: one small drawing, a line or two, one main action. Only from what the page already loaded ----------
  var many = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); }, waits = function (n) { return many(n, "thing") + (n === 1 ? " waits" : " wait") + " on you"; };
  function leadEl(L) { var b = h("button.ck-lb" + (L.own ? ".ck-lb-own" : ""), { type: "button", "data-testid": "ck-lead-go" }, L.b); b.addEventListener("click", L.go);
    return h("div.ck-lead", { "data-testid": "ck-lead" }, [h("span.ck-la", { "aria-hidden": "true" }, L.art), h("div.ck-lt2", null, [h("p.ck-l1", null, L.t), L.p ? h("p.ck-l2", null, L.p) : null]), b, L.more || null]); }
  var STEPS = [["idea", "Plan"], ["crane", "Build"], ["gate", "Test"], ["ship", "Ship"], ["tower", "Watch"], ["loop", "Look after"]];
  var toQueue = function () { sheet("queue"); }, toPulse = function () { if (W.TAB) W.TAB("pulse"); };
  function leadOf(k, el) {
    var n, s, o = own();
    if (k === "ships") { n = el.querySelectorAll(".ms-s:not([aria-hidden])").length; s = !!el.querySelector(".ms-s .k-ship");
      return { art: art("ck-box", "0 0 60 60", crate(30, 58, 27, true)), t: s ? n === 1 ? "The last ship" : "The last " + n + " ships" : "The last " + many(n, "step"), p: q && q.evErr ? "The log did not load. This is the last good list." : "Newest first. Tap one to see what changed.", b: "Open Pulse", go: toPulse }; }
    if (k === "alerts") { var A = [].slice.call(el.querySelectorAll("button.ms-a")), bad = el.querySelector("button.ms-a[data-lv=bad]"); n = A.length;
      return n ? { art: shield(bad ? "bad" : "warn"), t: many(n, "alert"), p: "Tap one to see why.", b: bad ? "See the red one" : "See the first", go: function () { var a = D.querySelector("#mission button.ms-a[data-lv=bad]") || D.querySelector("#mission button.ms-a"); if (a) a.click(); } }
        : { art: shield("ok"), t: "All clear", p: "Apps, tests, limits and dates were checked.", b: "Open Guard", go: function () { sheet("guard"); } }; }
    if (k === "claude-wait") { n = el.querySelectorAll("li").length; var r = q && q.claude ? q.claude.length - n : 0;
      return { art: crates(n + r, r), t: many(n, "job") + (n === 1 ? " waits" : " wait") + " for Claude", p: r > 0 ? r + " running now. Tap a job to read it." : "Nothing runs now. Tap a job to read it.", b: "See what runs", go: toQueue }; }
    if (k === "you-list") { var y = yous(); if (qMiss()) return { art: W.ISO("dark"), t: "Your list is not loaded", b: "Try again", go: function () { D.dispatchEvent(new CustomEvent("mgr-queue-ask")); } };
      return y.length ? { art: W.ISO("person"), t: waits(y.length), p: "Tap one to read it and answer.", b: "Open the first", own: true, go: function () { decide(yous()[0]); } }
        : { art: W.ISO("check"), t: "Nothing waits on you", p: "Claude has the rest.", b: "See Claude's jobs", go: toQueue }; }
    if (k === "cr-head") return { art: W.ISO("loop"), t: "How HQ works", p: o ? "Six steps, from a thought to a live app. It checks for news by itself." : "Six steps, from a thought to a live app.", b: o ? "Refresh now" : "See the latest steps",
      go: o ? function () { var b = D.querySelector("#control [data-refresh],#control [data-retry]"), z = function () { D.removeEventListener("mgr-queue-state", z); W.LE.toast((W.MGRQSTATE || {}).ok ? "Checked just now" : "Could not check. Try again later."); }; if (b) { D.addEventListener("mgr-queue-state", z); b.click(); } } : toPulse,
      more: h("ol.ck-steps", null, STEPS.map(function (x) { return h("li", null, [W.ISO(x[0]), x[1]]); })) };
    return null;
  }
  var leadSig = "";
  function lead() { // drawn again only when it says something else, so a finger or the focus never loses its button
    var cl = D.querySelector(".calm-list"), old = cl && cl.querySelector(":scope>.ck-lead"), el = item && D.querySelector('.calm-list [data-calm-key="' + item + '"]'), L = el && leadOf(item, el);
    if (!L) { if (old) old.remove(); leadSig = ""; return; }
    var e = leadEl(L), now = item + e.textContent + e.querySelectorAll(".on").length + e.querySelector("svg").getAttribute("class"); if (old && now === leadSig) return; leadSig = now;
    var had = old && old.contains(D.activeElement); if (old) old.remove(); cl.prepend(e); if (had) e.querySelector(".ck-lb").focus({ preventScroll: true });
  }
  function hideItem() { W.LE.settle(); item = ""; lead(); D.body.classList.remove("ck-item"); D.body.removeAttribute("data-ck-item"); if (itemCss) itemCss.textContent = ""; if (lnch) { lnch.hidden = false; drawLauncher(); } setBar("More in HQ", false); }
  function more(on, row, direct) {
    W.LE.settle();
    if (on && !lnch) {
      bar = h("div.ck-morebar", { "data-testid": "ck-morebar" }, [h("button.ck-back", { type: "button", "aria-label": "Back to More", "data-testid": "ck-more-back", hidden: true }, h("svg.ck-ic", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d: "M15 5l-7 7 7 7" }))),
        h("b.ck-mt", null, "More in HQ"), own() ? null : h("span.ck-stamp", null, "Sample"), h("button.ck-x", { type: "button", "aria-label": "Close", "data-testid": "ck-more-close" }, "Close")]);
      lnch = h("div.ck-launch", { "data-testid": "ck-launch", role: "dialog", "aria-label": "More in HQ" });
      itemCss = h("style", { id: "ck-item-css" });
      bar.addEventListener("click", function (e) { if (e.target.closest(".ck-x")) close(); else if (e.target.closest(".ck-back")) back(); });
      lnch.addEventListener("click", function (e) { var t = e.target.closest(".ck-lt"); if (!t) return; push("item"); ip = true; showItem(t.getAttribute("data-for")); });
      D.head.appendChild(itemCss); D.body.append(bar, lnch);
    }
    if (on) {
      if (item && typeof row === "string" && D.querySelector('.calm-row[data-for="' + row + '"]')) return showItem(row); // one item leads to another: it takes its place, Back still goes to the tiles
      if (!D.body.classList.contains("ck-more")) { moreY = W.scrollY; from = W.LE.sheet.mark(D.activeElement); push("more"); setTimeout(function () { if (!bar.hidden && !lnch.contains(D.activeElement)) bar.querySelector(".ck-x").focus({ preventScroll: true }); }, 0); }
      D.body.classList.add("ck-more"); bar.hidden = false;
      if (row) { var r = [].filter.call(D.querySelectorAll(".calm-row"), function (x) { var f = x.getAttribute("data-for") || ""; return row instanceof RegExp ? row.test(f) : f === row; })[0];
        if (r) { ip = !direct; if (!direct) push("item"); showItem(r.getAttribute("data-for")); return; } }
      hideItem(); return;
    }
    D.body.classList.remove("ck-more"); hideItem(); if (bar) bar.hidden = true; if (lnch) lnch.hidden = true;
    var r2 = D.querySelector('.calm-row[aria-expanded="true"]'); if (W.CALM && r2 && D.body.dataset.tab === "control") W.CALM.close();
    W.scrollTo({ top: moreY || 0, behavior: "instant" });
    var f = from; from = null; if (f && D.body.dataset.tab === "control") W.LE.sheet.giveBack(f);
  }
  var moreY = 0, from = null;
  function push(k) { try { history.pushState({ ckMore: k }, ""); depth++; } catch (e) {} }
  var ip = false; // the open item has its own history entry (opened from the launcher), or came straight from the dock
  function back() { W.LE.settle(); if (item && !ip) return hideItem(); if (depth > 0) history.back(); else if (item) hideItem(); else more(false); }
  function close() { if (depth > 0) { var n = depth; depth = 0; closing = true; W.LE.back(n); } more(false); }
  var closing = false;
  W.addEventListener("popstate", function (e) { if (e.leDone) return; if (!D.body.classList.contains("ck-more")) { depth = 0; closing = false; return; } if (closing) { closing = false; return; }
    depth = Math.max(0, depth - 1); var st = e.state && e.state.ckMore;
    if (st === "more") { var was = item; ip = false; hideItem(); setTimeout(function () { var tl = was && !item && lnch.querySelector('.ck-lt[data-for="' + CSS.escape(was) + '"]'); if (tl && !lnch.hidden) tl.focus({ preventScroll: true }); }, 0); } else if (!st) { depth = 0; more(false); } });
  D.addEventListener("mgr-queue", function () { if (lnch && !lnch.hidden && D.body.classList.contains("ck-more")) drawLauncher(); });
  D.addEventListener("keydown", function (e) { if (e.key !== "Escape" || !sh && W.LE.sheet.isOpen()) return; if (sh) { e.preventDefault(); closeSheet(); } else if (D.body.classList.contains("ck-more")) { e.preventDefault(); if (item && ip) back(); else close(); } }, true); // first in line: one Escape closes one thing, an item inside More goes back to More
  W.addEventListener("hashchange", function () { if (D.body.classList.contains("ck-more")) { depth = 0; more(false); } if (sh) closeSheet(); });
  D.addEventListener("mgr-tab", function (e) { if (e.detail !== "control" && D.body.classList.contains("ck-more")) { depth = 0; moreY = 0; more(false); } }); // a link inside More that opens another screen closes More

  // ---------- gauge sheets: full screen, a real picture each ----------
  var sh = null, shId = 0; // the shell owns the layer: one sheet at a time, Back closes only the sheet, focus goes back to the gauge
  function closeSheet() { if (!sh) return; var id = shId; sh = null; shId = 0; D.body.classList.remove("ck-lock"); W.LE.sheet.close(id); }
  function bigRing(p, label, tone, at, max) { return h("div.ck-br", null, [h("span.ck-gv.ck-gv-big", null, [ring(p, tone), h("span.ck-rv", null, num(isNaN(p) ? null : Math.round(p) + "%", at, max))]), h("span.ck-gl", null, label)]); }
  function spark(pts) {
    pts = (pts || []).filter(function (x) { return x && t(x.at) && !isNaN(+x.percent); }); if (pts.length < 2) return null;
    var t0 = t(pts[0].at), t1 = t(pts[pts.length - 1].at) || t0 + 1, W2 = 240, H2 = 48;
    var d = pts.map(function (x) { return ((t(x.at) - t0) / Math.max(1, t1 - t0) * W2).toFixed(1) + "," + (H2 - +x.percent / 100 * H2).toFixed(1); }).join(" ");
    return h("svg.ck-spark", { viewBox: "0 0 240 48", preserveAspectRatio: "none", role: "img", "aria-label": "Use over time, " + pts.length + " readings" }, [h("polyline", { points: d })]);
  }
  function limitsSheet(s) {
    var L = (s.state || {}).limits || {}, lAt = t(L.as_of || L.read_at), F = s.forecast || {}, FL = F.limits || {}, fAt = t(F.as_of), out = [];
    var rows = [["five_hour", "5-hour", "s5h"], ["week_all", "Week", "wkall"], ["week_fable", "Fable week", "wkfable"]];
    out.push(h("div.ck-rings", null, rows.map(function (r) { var f = FL[r[0]], p = f ? +f.percent_used : parseFloat(L[r[2]]), at = f ? fAt : lAt, mx = FRESH.limits;
      if (L[r[2]] != null) { p = parseFloat(L[r[2]]); at = (L.ats || {})[r[2]] || lAt; } // the same reading as the Limits gauge, never the forecast's older copy
      return bigRing(p, r[1], !fresh(at, mx) ? "stale" : p >= 90 ? "bad" : p >= 70 ? "warn" : "run", at, mx); })));
    rows.forEach(function (r) { var f = FL[r[0]]; if (!f || !f.verdict || f.verdict === "unknown") return;
      var past = f.verdict === "runs_out" && t(f.runs_out_at) < Date.now() || f.resets_at && t(f.resets_at) < Date.now(); // it spoke of a moment that has passed
      var line = past ? "forecast is old, a new one comes with the next reading" : f.verdict === "runs_out" ? "runs out ~" + when(t(f.runs_out_at)) + (f.resets_at ? " · resets " + when(t(f.resets_at)) : "") + (f.safe_per_day != null ? " · safe " + f.safe_per_day + "/day" : "")
        : "lasts till the reset" + (f.resets_at ? " · resets " + when(t(f.resets_at)) : "");
      out.push(h("div.ck-fl" + (!past && f.verdict === "runs_out" ? ".ck-amber" : ""), { "data-testid": "ck-fc-" + r[0] }, [h("b", null, r[1] + ": "), line, spark(f.points)])); });
    out.push(fAt ? ageEl(fAt, FRESH.forecast, "forecast ") : h("p.ck-quiet", null, "No forecast file yet: only the latest readings are shown."));
    return out;
  }
  // the queue as jobs: what runs, then the next five, each a tap to its own details; the rest behind one tap
  var allJobs = false, jobName = function (i) { return (W.MGRSAY ? W.MGRSAY(i.t, 60) : "") || W.LE.short(i, 9, 60); };
  function jobSheet(id, alone) { var i = (src().jobs || []).filter(function (x) { return x.id === id; })[0]; if (i && W.MGRDECIDE) openSheet("job", "Job", src(), W.MGRDECIDE.body(i, { job: true, title: jobName(i), close: closeSheet, back: alone ? null : function () { sheet("queue"); } })); }
  function queueSheet(s) {
    var Q = (s.state || {}).queue || {}, qAt = t(Q.as_of), op = +Q.open || 0, ru = +Q.running || 0, dn = +(Q.done != null ? Q.done : Q.done_today) || 0, dw = Q.done != null ? "Done " : "Closed " + dayWord(s, t(Q.doneAt) || qAt) + " ", all = Math.max(1, op + ru + dn), fq = (s.forecast || {}).queue;
    var seg = function (k, v, lab) { return h("span.ck-seg.ck-seg-" + k, { style: "flex:" + Math.max(v, 0) / all }, null); };
    var jobs = s.jobs || [], run = jobs.filter(function (i) { return i.st === "~"; }), wait = jobs.filter(function (i) { return i.st !== "~"; }), rest = wait.length - 5;
    var row = function (i) { return h("button.ck-card.ck-row1" + (i.st === "~" ? ".ck-runs" : ""), { type: "button", "data-ck-job": i.id }, [h("b", null, jobName(i)), h("span.ck-go", { "aria-hidden": "true" })]); };
    var lists = [run.length ? h("h3.ck-lh", null, "Running now") : null, run.length ? h("div.ck-cards", { "data-testid": "ck-jobs-run" }, run.map(row)) : null,
      wait.length ? h("h3.ck-lh", null, "Next") : null, wait.length ? h("div.ck-cards", { "data-testid": "ck-jobs-next" }, wait.slice(0, allJobs ? wait.length : 5).map(row)) : null,
      rest > 0 ? h("button.ck-act.ck-soft", { type: "button", "data-ck-jobs": "", "aria-expanded": String(allJobs) }, allJobs ? "Show fewer" : "Show " + rest + " more") : null,
      !jobs.length ? h("p.ck-quiet", null, qMiss() ? "The jobs are not loaded yet." : "No jobs are waiting.") : null];
    return [h("div.ck-stack", { role: "img", "aria-label": op + " waiting, " + ru + " running, " + dn + " " + dw.trim().toLowerCase() }, [seg("run", ru), seg("open", op), seg("done", dn)]),
      h("div.ck-legend", null, [h("span.ck-lg.ck-seg-run", null, ["Running ", num(ru, qAt, FRESH.queue)]), h("span.ck-lg.ck-seg-open", null, ["Waiting ", num(op, qAt, FRESH.queue)]), h("span.ck-lg.ck-seg-done", null, [dw, num(dn, t(Q.doneAt) || qAt, FRESH.queue)])]),
      fq && fq.verdict ? h("p.ck-fl" + (fq.verdict === "growing" ? ".ck-amber" : ""), { "data-testid": "ck-fc-queue" }, (fq.verdict === "growing" ? "Jobs are piling up" : "Jobs: " + fq.verdict) + (fq.days_to_clear != null ? " · ~" + fq.days_to_clear + " days to clear at today's pace" : "")) : null,
      ageEl(qAt, FRESH.queue, s.sample || (W.MGRQSTATE || {}).dataAt ? "updated " : "checked ")].concat(lists);
  }
  function stageSheet(s) {
    var sg = s.stages;
    if (!sg || !sg.stages) return [h("p.ck-amber", null, "Stages not loaded yet. The plan phases are below."), h("button.ck-act", { type: "button", "data-ck-plan": "" }, "Plan phases")];
    var at = t(sg.as_of);
    return [h("ol.ck-road", { "data-testid": "ck-road" }, sg.stages.map(function (x) { var p = +(x.percent != null ? x.percent : x.pct) || 0;
      return h("li.ck-stop" + (x.here ? ".ck-here" : "") + (p >= 100 ? ".ck-done" : ""), null, [h("span.ck-gv", null, [ring(p, x.here ? "run" : p >= 100 ? "ok" : ""), h("span.ck-rv", null, num(p + "%", at, FRESH.stage))]),
        h("span.ck-gt", null, [h("span.ck-gl", null, (x.id ? x.id + " · " : "") + x.name + (x.here ? " · here" : "")), h("span.ck-gs", null, (x.gloss || "") + (x.checks_total != null ? " · " + (x.checks_proven || 0) + " of " + x.checks_total + " passed" : ""))])]); })),
      ageEl(at, FRESH.stage, "stages "), h("button.ck-act", { type: "button", "data-ck-plan": "" }, "Plan phases")];
  }
  function guardSheet(s) {
    var P = s.patrol || {}, at = t(P.as_of), F = (P.findings || []).slice(), rank = { critical: 0, high: 1, normal: 2 }, of = function (f) { return f.severity in rank ? rank[f.severity] : 3; };
    F.sort(function (a, b) { return of(a) - of(b); });
    return [F.length ? h("div.ck-cards", null, F.map(function (f) { return h("div.ck-card.ck-sev-" + (f.severity || "normal"), null, [h("span.ck-k", null, (f.severity || "normal") + (f.rule ? " · " + f.rule : "")), h("p", null, f.what || "")]); }))
      : h("p.ck-quiet", null, at ? "No findings." : "The guard has not reported yet."), ageEl(at, FRESH.guard, "patrol ")];
  }
  var TITLES = { limits: "Limits", queue: "Queue", stage: "Stage", guard: "Guard" };
  function sheet(k) { if (!TITLES[k]) return; closeSheet(); var s = src(); openSheet(k, TITLES[k], s, bodyOf(k, s)); }
  function bodyOf(k, s) {
    var body = (k === "limits" ? limitsSheet : k === "queue" ? queueSheet : k === "stage" ? stageSheet : guardSheet)(s);
    var miss = !s.sample && (k === "stage" ? !(s.stages || s.plan) : k === "guard" ? !s.patrol : k === "limits" || k === "queue" ? !s.state : false);
    if (miss) body = [h("p.ck-fl", null, "Not loaded yet. It loads again on the next sync, or now:"), h("button.ck-act", { type: "button", "data-ck-retry": k }, "Retry")].concat(body || []);
    return body;
  }
  function openSheet(k, title, s, body) { closeSheet();
    sh = h("div.ck-sheet", { role: "dialog", "aria-modal": "true", "aria-label": title, "data-testid": "ck-sheet-" + k }, [h("div.ck-sh", null, [h("b", null, title), s.sample ? h("span.ck-stamp", null, "Sample") : null, h("button.ck-x", { type: "button", "aria-label": "Close" }, "Close")]), h("div.ck-sb", null, body)]);
    sh.addEventListener("click", function (e) { var j = e.target.closest("[data-ck-job]"), y = e.target.closest("[data-ck-dec]"); if (j) return jobSheet(j.getAttribute("data-ck-job")); if (y) return decide(y.getAttribute("data-ck-dec"), true);
      if (e.target.closest("[data-ck-jobs]")) { allJobs = !allJobs; var sb = sh.querySelector(".ck-sb"), n = sb.scrollTop; sb.replaceChildren.apply(sb, bodyOf("queue", src()).filter(Boolean)); sb.scrollTop = n; tickIn(sh); var f = sb.querySelector("[data-ck-jobs]"); if (f) f.focus({ preventScroll: true }); return; }
      if (e.target.closest("[data-ck-retry]")) { closeSheet(); load(true); return; } if (e.target.closest(".ck-x")) closeSheet(); else if (e.target.closest("[data-ck-plan]")) { closeSheet(); if (W.TAB) W.TAB("plan"); else location.hash = "#plan"; } });
    shId = W.LE.sheet.open([sh], closeSheet); D.body.classList.add("ck-lock"); tickIn(sh); var x = sh.querySelector(".ck-x"); if (x) x.focus();
  }
  function tickIn(el) { var keep = root; root = el; tick(); root = keep; }
  W.COCKPIT = { paint: paint, tick: tick, data: data, more: more, back: back, sheet: sheet, close: closeSheet, decide: decide, job: function (id) { jobSheet(id, true); },
    // read by the Core (core_data.js): the same sources, the same counts, the same names as this screen
    src: src, fresh: FRESH, miss: qMiss, name: jobName, version: shortV, lastShip: lastShip, now: function () { return runners; }, sampleAlerts: function () { return sampleAlerts(W.MGRSAMPLE); } };
  load(); paint(); if (!own() && W.MGRSAMPLE) W.MGRSAMPLE.when(paint);
})();
