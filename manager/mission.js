// Mission control (C50): the Control Room as a game HUD. Status pills, alerts, "Your move" quests with XP, agent lanes,
// ship ticker, drill-in sheets for every tile, a world map of places with a minimap, and achievements on this device.
// Reads only what control.js already loaded (window.MGRQ + "mgr-queue"); fetches nothing. Built with DOM nodes, no HTML strings.
// Visitors get the map, minimap and achievements only: public places, no queue, no pills, no quests.
(function () {
  var D = document, H = D.documentElement, W = window;
  var RM = W.matchMedia ? W.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reduced = function () { return !!(RM && RM.matches); };
  var own = function () { return H.classList.contains("owner"); };
  var demo = function () { return !!(W.DEMO || {}).on; };
  var priv = function () { return own() || demo(); };
  // "today" is asked every time (control.js owns the one definition: the local date), so a page left open past midnight moves on.
  var two = function (n) { return ("0" + n).slice(-2); };
  var today = function () { if (W.MGRTODAY) return W.MGRTODAY(); var d = new Date(); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };
  var hhmm = function (t) { var d = new Date(t); return two(d.getHours()) + ":" + two(d.getMinutes()); };
  var span = function (ms) { var m = Math.max(0, Math.floor(ms / 6e4)); return m < 1 ? "<1m" : m < 60 ? m + "m" : m < 2880 ? Math.floor(m / 60) + "h" : Math.floor(m / 1440) + "d"; };
  var get = function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var toast = function (t) { if (W.TOAST) W.TOAST(t); };
  function h(tag, cls, kids, attrs) {
    var e = D.createElement(tag); if (cls) e.className = cls;
    [].concat(kids == null ? [] : kids).forEach(function (k) { if (k != null && k !== "") e.append(k.nodeType ? k : String(k)); });
    for (var a in attrs || {}) e.setAttribute(a, attrs[a]); return e;
  }
  var btn = function (cls, kids, attrs) { attrs = attrs || {}; attrs.type = "button"; return h("button", cls, kids, attrs); };
  var M = W.MISSION = { last: "" }; // test hook: how the last travel animated (vt | fallback | instant)

  // ---------- places: every screen is a building of the World. Same names, same spots and same shapes as there (world.js); the five screens inside a place get their own spot around them ----------
  var PL = W.LE.PLACES; // Soulforge is there exactly when its screen is (owner, never visitors or the demo)
  var forge = function () { var a = D.querySelector('.journey a[data-tab="soul"]'); return own() && !demo() && !!a && !a.hidden; };
  var places = function () { return PL.filter(function (p) { return p.id !== "soul" || forge(); }); };
  var here = function () { return D.body.dataset.tab || "world"; };
  var NEWP = { world: { id: "world", n: "Home" }, locked: { id: "locked", n: "Owner only" } }; // screens that are not a building
  var placeOf = function (id) { return PL.filter(function (p) { return p.id === id; })[0] || NEWP[id] || NEWP.world; };

  // ---------- achievements (this device only) ----------
  var ACH = [["boots", "Boots on", "Opened HQ"], ["map", "Cartographer", "Opened the world map"],
    ["explorer", "Explorer", "Visited every place"], ["quest", "First quest", "Finished a quest"],
    ["lv3", "Level 3", "Reached level 3"], ["zero", "Inbox zero", "Nothing waiting on you"], ["inspector", "Inspector", "Opened 10 detail sheets"]];
  // small drawings, built as nodes: a medal (won or not) and a little house
  function draw(cls, box, parts) { var N = "http://www.w3.org/2000/svg", g = D.createElementNS(N, "svg"); g.setAttribute("viewBox", box); g.setAttribute("class", cls); g.setAttribute("aria-hidden", "true"); parts.forEach(function (q) { var e = D.createElementNS(N, "path"); e.setAttribute("d", q[0]); e.setAttribute("class", q[1]); g.append(e); }); return g; }
  var dayOf = function (d) { var m = String(d).split("-"); return +m[2] + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m[1] - 1]; };
  var medal = function (on) { return draw("ms-md" + (on ? " on" : ""), "0 0 32 38", [["M9 2h14l-3 12h-8z", "r"], ["M16 12l10 6v11l-10 6-10-6V18z", "m"], [on ? "M11 24l4 4 7-8" : "M12 23.5h8", "t"]]); };
  var house = function () { return draw("ms-hs", "0 0 48 44", [["M4 20l20 10v13L4 33z", "l"], ["M44 20L24 30v13l20-10z", "d"], ["M24 3L1 20l23 11z", "a"], ["M24 3l23 17-23 11z", "b"], ["M10 28l5 2.5v5L10 33z", "w"], ["M31 32.500l5-2.500v5l-5 2.500z", "w"]]); };
  var got = get("mgr-ach", {});
  function unlock(id) {
    if (got[id]) return; var a = ACH.filter(function (x) { return x[0] === id; })[0]; if (!a) return;
    got[id] = today(); put("mgr-ach", got); toast("Unlocked: " + a[1]); hud();
  }
  var seen = get("mgr-visited", []);
  function visit(id) {
    if (seen.indexOf(id) < 0) { seen.push(id); put("mgr-visited", seen); }
    if (places().every(function (p) { return p.id === "codex" || seen.indexOf(p.id) > -1; })) unlock("explorer");
  }

  // ---------- XP: only for a Done that really went through (control.js shows "Sent ✓") ----------
  var xs = get("mgr-xp", { xp: 0, done: {} }); if (!xs.done) xs.done = {};
  var PER = 250, level = function () { return 1 + Math.floor(xs.xp / PER); };
  var worth = function (id) { return /^D-/.test(id) ? 150 : 100; };
  function claim(id) {
    if (!id || xs.done[id]) return; var lv = level();
    xs.done[id] = today(); xs.xp += worth(id); put("mgr-xp", xs); toast("+" + worth(id) + " XP");
    if (level() > lv) setTimeout(function () { toast("Level " + level()); }, 900);
    unlock("quest"); if (level() >= 3) unlock("lv3"); render(); hud();
  }

  // ---------- data from the Control Room ----------
  var Q = null;
  var evs = function () { return (Q && Q.ev) || []; };
  function apps() {
    return [].map.call(D.querySelectorAll("#grid article.card"), function (c, i) {
      var p = c.querySelector(".pill"), a = c.querySelector("a.go");
      return { i: i, n: (c.querySelector("h2") || {}).textContent || "?", st: !p ? "" : p.classList.contains("up") ? "up" : p.classList.contains("down") ? "down" : p.classList.contains("private") ? "private" : p.classList.contains("soon") ? "soon" : "",
        url: a && /^https:\/\//.test(a.href) && !(p && p.classList.contains("private")) ? a.href : "" };
    });
  }
  function lims() {
    var s = (Q && Q.status) || {}, out = [];
    Object.keys(s).forEach(function (k) {
      if (!/^(used|s5h|wk[a-z0-9-]{1,20}|ctx)$/i.test(k)) return; var m = String(s[k]).match(/^(\d+(?:\.\d+)?)/); if (!m) return;
      if (k === "used" && /^\d/.test(String(s.wkall || ""))) return; // "used" and "wkall" are the same number: one row, not two (C62c)
      var n = k === "used" || /^wkall$/i.test(k) ? "Week · all models" : k === "s5h" ? "5-hour" : k === "ctx" ? "Context" : "Week · " + k.slice(2);
      out.push({ k: k, n: n, p: Math.max(0, Math.min(100, +m[1])) });
    });
    return out;
  }
  var lvOf = function (p) { return p >= 90 ? "bad" : p >= 70 ? "warn" : "ok"; };
  // Honest HUD (C62): every pill can say why it has its colour. Private apps (🔒, repo is private so the page is off on purpose) are never "down".
  var upd = function () { return String((Q && Q.status && Q.status.updated) || ""); }; // when the limits snapshot was written
  var ageOf = function () { return W.MGRAGE ? W.MGRAGE(upd()) : { t: "", stale: false }; };
  var paintAges = function () { if (W.MGRAGES) W.MGRAGES(); };
  var when = function (d) { if (d === today()) return "today"; // a person reads "3 days ago" or "16 Dec", not 2026-12-16
    var n = Math.round((Date.parse(today()) - Date.parse(d)) / 864e5), m = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[+String(d).slice(5, 7) - 1];
    return !(n > 0) || !m ? d : n === 1 ? "yesterday" : n < 7 ? n + " days ago" : +d.slice(8, 10) + " " + m; };
  // An event's age: "12m ago" / "3h ago" from its `at` (ticks: pulse.js repaints every [data-at]); "today" / the date when `at` is missing.
  var whenEl = function (e) { var t = e.at && W.MGRAGO ? W.MGRAGO(e.at) : ""; return e.at ? h("span", "", t || when(e.d), { "data-at": e.at, "data-at-fb": when(e.d) }) : when(e.d); };
  function siteInfo() {
    var A = apps(), of = function (st) { return A.filter(function (x) { return x.st === st; }); }, up = of("up").length, dn = of("down"), pv = of("private").length, chk = of("").length;
    // B2: the app states come from the page's last check. When that check is old, or the device is offline, the pill is grey and says
    // its age: a state nobody checked recently is never shown green.
    var c = !demo() && W.MGR && W.MGR.checked ? W.MGR.checked() : null, old = !!c && (c.stale || c.offline) && up + dn.length > 0;
    if (old) return { up: up, dn: dn.length, pv: pv, lv: "idle", old: true, at: c.at, age: c.at ? span(Date.now() - c.at) + " old" : "age unknown",
      why: (c.offline ? "Offline. " : "") + (c.at ? "Not checked recently: the last app check was at " + hhmm(c.at) + ", " + span(Date.now() - c.at) + " ago." : "No finished app check on this device yet.") + " The states below are that old." };
    return { up: up, dn: dn.length, pv: pv, lv: dn.length ? "bad" : up ? "ok" : "warn", at: c ? c.at : 0,
      why: dn.length ? "Down: " + dn.map(function (x) { return x.n; }).join(", ") + ". The page did not answer the last check." : up ? "" : chk ? "Still checking " + chk + " app" + (chk > 1 ? "s" : "") + ": no answer yet." : "No public app to check." };
  }
  // GATE = the last gate on MAIN only. In order: gate= on the status line, else the newest event that settles it: a pass or fail that is
  // not a branch run, or a ship (the train ships only after a green gate on main). So a fail is red only while no pass or ship came after it.
  var BRANCH = /\b(branch|worktree|feat\/|fix\/|tests\/|wt-)/i;
  var onMain = function (e) { return /\bon main\b/i.test(e.t) || !BRANCH.test(e.t); };
  M.onMain = onMain; // the one main-only rule: ask.js ("What is stuck?") counts gate fails with this same function (C63b)
  var settles = function (e) { return e.k === "ship" || ((e.k === "pass" || e.k === "fail") && onMain(e)); };
  var evName = function (e) { return W.MGRNEWS ? W.MGRNEWS(e) : e.t; };
  // One gate, one answer: cockpit.js decides (the recorded gate run, else this log) and the lamp on Control, the More tile and this pill all say it.
  function gateInfo() {
    var G = !demo() && W.MGRTRUTH && W.MGRTRUTH.gate ? W.MGRTRUTH.gate() : null; if (!G || G.tone === "none") return gateLog(); if (G.log && G.tone !== "old") return G.log;
    return { lv: { ok: "ok", bad: "bad" }[G.tone] || "idle", v: { ok: "green", bad: "red", old: "was green" }[G.tone] || "?", why: G.word + ".", at: G.at, one: true, old: G.tone === "old" };
  }
  // an event of today without a time: its age is not known (0), only the day
  M.gateLog = function () { if (W.MGRQ !== undefined) Q = W.MGRQ; var g = gateLog(), s = String(((Q && Q.status) || {}).gate || ""), qs = W.MGRQSTATE || {}; g.at = /^(green|pass|ok|red|fail)/i.test(s) ? qs.dataAt || qs.at || 0 : !g.ev || !g.ev.at && g.ev.d === today() ? 0 : Date.parse(g.ev.at || g.ev.d) || 0; return g; };
  function gateLog() { // ev: the event the sheet names, with its age
    var s = (Q && Q.status) || {}, g = String(s.gate || "").toLowerCase(), last = evs().filter(settles).slice(-1)[0];
    // B1: pulse.json failed and there is no good copy: the gate is unknown (grey), never read from anything else.
    if (Q && Q.evErr && !Q.evAt && !/^(green|pass|ok|red|fail)/.test(g)) return { lv: "idle", why: "Unknown: pulse.json could not load (" + Q.evErr + "), so there is no gate result to show." };
    if (/^(green|pass|ok)/.test(g)) return { lv: "ok", why: "Green because the status line says gate=" + s.gate + "." + (last ? " Last on main:" : ""), ev: last };
    if (/^(red|fail)/.test(g)) return { lv: "bad", why: "Red because the status line says gate=" + s.gate + "." + (last ? " Last on main:" : ""), ev: last };
    if (!last) return { lv: "warn", why: "Unknown: no pass, fail or ship event on main logged yet, and no gate= on the status line." };
    return last.k === "fail" ? { lv: "bad", why: "Red because the last gate on main failed:", ev: last } :
      { lv: "ok", why: last.k === "pass" ? "Green: the last gate on main passed:" : "Green: a ship went live after the last gate on main:", ev: last };
  }
  function gateLine() { // always says why, names the event and its age
    var gi = gateInfo(), e = gi.ev, kids = [gi.why].concat(e ? [" " + evName(e) + " · ", whenEl(e), "."] : [], Q && Q.evErr && Q.evAt ? [" pulse.json could not load (" + Q.evErr + "): this is the last good copy, from " + hhmm(Q.evAt) + "."] : []);
    if (gi.one && gi.at) kids.push(" Last run " + span(Date.now() - gi.at) + " ago.");
    if (gi.lv === "idle") return h("p", "ms-cause lv-idle", kids, { "data-gate-ev": "idle", "data-cause": "idle" });
    return h("p", gi.lv === "ok" ? "ms-dim" : "ms-cause lv-" + gi.lv, kids, gi.lv === "ok" ? { "data-gate-ev": gi.lv } : { "data-gate-ev": gi.lv, "data-cause": gi.lv });
  }
  // today's fails that still stand: on main, with no pass or ship after them
  function openFails() { var E = evs(), cut = -1; E.forEach(function (e, i) { if (e.k === "ship" || (e.k === "pass" && onMain(e))) cut = i; });
    var t = today(); return E.filter(function (e, i) { return i > cut && e.k === "fail" && e.d === t && onMain(e); }); }
  // M2: GATE, AGENTS and LIMITS are read from the queue + pulse. When that source is stale (no good check for 5 minutes: sync.js) or its
  // last read failed, they lose their colour: grey dot, the last value with its age. Never green over data nobody could refresh.
  function qOld() {
    if (demo()) return null; var f = W.MGRFRESH && W.MGRFRESH.info ? W.MGRFRESH.info("queue") : null, qs = W.MGRQSTATE;
    if (f && f.lv === "stale") return { at: f.at, age: span(Date.now() - f.at) + " old" };
    return qs && !qs.ok && qs.at ? { at: qs.at, age: span(Date.now() - qs.at) + " old" } : null;
  }
  // the queue itself was last written an hour or more ago: "1 of 3 running" is history, so it is grey and says its age
  function qAged() { var at = demo() ? 0 : (W.MGRQSTATE || {}).dataAt || 0; return at && Date.now() - at >= 36e5 ? { at: at, age: span(Date.now() - at) + " old" } : null; }
  function pills() { var P = pills0(), o = qOld(), g = qAged(); if (g) P.forEach(function (p) { if (p.id !== "agents") return; p.lv = "idle"; p.old = true; p.at = g.at; if (!o) p.v = p.v.replace(" of ", "/") + " · " + g.age; }); if (o) P.forEach(function (p) { if (p.id === "site" || p.v === "–" || p.v === "?") return; p.lv = "idle"; p.old = true; p.at = p.at || o.at; p.v = (p.id === "agents" ? p.v.replace(" of ", "/") : p.v) + " · " + o.age; p.age = false; }); return P; }
  function pills0() {
    var si = siteInfo(), up = si.up, dn = si.dn;
    var gi = gateInfo(), gate = gi.lv, gErr = !!(Q && Q.evErr) && !gi.one;
    var run = Q ? Q.claude.filter(function (i) { return i.st === "~"; }).length : 0, jobs = Q ? Q.claude.length : 0;
    var L = lims().filter(function (x) { return x.k !== "ctx"; }), top = L.reduce(function (m, x) { return Math.max(m, x.p); }, -1);
    return [
      { id: "site", n: "SITE", v: (dn ? dn + " down" : up ? up + " live" : "…") + (si.old ? " · " + si.age : si.pv ? " · " + si.pv + " private" : ""), lv: si.lv, old: si.old, at: si.at },
      { id: "gate", n: "TESTS", v: gi.old ? gi.v + " · " + span(Date.now() - gi.at) + " ago" : gate === "ok" ? "green" : gate === "bad" ? "red" : "?", lv: gate, old: gErr || !!gi.old, at: gErr ? Q.evAt : gi.old ? gi.at : 0 },
      { id: "agents", n: "JOBS", v: run + " of " + jobs + " running", lv: run ? "ok" : jobs ? "warn" : "idle", old: !!(W.MGRQSTATE && !W.MGRQSTATE.ok && !demo()), at: W.MGRQSTATE ? W.MGRQSTATE.at : 0 },
      { id: "limits", n: "LIMITS", v: top < 0 ? "–" : top + "%", lv: top < 0 ? "idle" : lvOf(top), age: top >= 0 }];
  }
  function alerts() {
    var out = [], P = pills(), by = function (id) { return P.filter(function (x) { return x.id === id; })[0]; };
    if (by("site").lv === "bad") out.push({ lv: "bad", t: "" + by("site").v, go: "site" });
    // Sources that failed or are too old are alerts: the row never says "all clear" over something nobody checked.
    var qs = W.MGRQSTATE; if (qs && !qs.ok && !demo()) out.push({ lv: "warn", t: "" + qs.why + (qs.at ? " · last good " + hhmm(qs.at) : ""), go: "agents", src: "queue" });
    else if (qAged()) out.push({ lv: "warn", t: "Queue last written " + span(Date.now() - qAged().at) + " ago", go: "agents", src: "queue" });
    if (Q && Q.evErr) out.push({ lv: "warn", t: "pulse could not load (" + Q.evErr + ")" + (Q.evAt ? " · last good " + hhmm(Q.evAt) : ""), go: "gate", src: "pulse" });
    if (by("site").old) out.push({ lv: "warn", t: "apps not checked · " + by("site").v.replace(/^.* · /, ""), go: "site", src: "apps" });
    if (by("gate").lv === "bad") out.push({ lv: "bad", t: "Gate red", go: "gate" });
    lims().forEach(function (x) { if (x.k !== "ctx" && x.p >= 70) out.push({ lv: lvOf(x.p), t: "" + x.n + " " + x.p + "% ", go: "limits", age: 1 }); });
    (Q ? Q.dl : []).forEach(function (x) { var n = Math.round((new Date(x.d) - new Date(today())) / 864e5); if (n >= 0 && n <= 3) out.push({ lv: n <= 1 ? "bad" : "warn", t: "" + x.t + " " + (n ? n + "d" : "today"), go: "q:" + x.id }); });
    openFails().forEach(function (e) { out.push({ lv: "bad", t: "" + e.t, go: "gate" }); });
    return out;
  }
  function quests() {
    if (!Q) return [];
    var t = today(), dl = Q.dl.filter(function (x) { return new Date(x.d) >= new Date(t); }).map(function (x) { return { id: x.id, t: x.t, note: "next: " + x.next, link: x.link, due: Math.round((new Date(x.d) - new Date(t)) / 864e5) }; });
    return (Q.youAll || Q.you).map(function (i) { return { id: i.id, t: i.t, note: i.note, link: i.link }; }).concat(dl);
  }
  var pct = function (i) { var m = String(i.note || "").match(/(\d+)\s*(?:of|\/)\s*(\d+)/); return m && +m[2] ? Math.round(100 * Math.min(+m[1], +m[2]) / +m[2]) : null; };

  // ---------- drill-in sheet ----------
  var sheet = null, back = null, prev = null, lid = 0, opens = get("mgr-sheets", 0);
  // M9: focus goes back to the control that opened the sheet. That control is often redrawn while the sheet is open (pills, minimap,
  // tiles), so it is found again by what it is (prevSel + index), not by the old node.
  var prevSel = "", prevIdx = 0, KEYS = ["data-pill", "data-quest", "data-lane", "data-alert", "data-ship", "data-map", "data-ach-open", "data-ask-chip", "data-tab"];
  function mark(el) {
    prevSel = ""; prevIdx = 0; if (!el || !el.getAttribute || el === D.body) return;
    var k = KEYS.filter(function (a) { return el.hasAttribute(a); })[0];
    if (k) prevSel = "[" + k + '="' + String(el.getAttribute(k)).replace(/["\\]/g, "\\$&") + '"]'; else if (el.matches("#control .cr-k > div")) prevSel = "#control .cr-k > div"; else if (el.id) prevSel = "#" + el.id; else return;
    prevIdx = Math.max(0, [].filter.call(D.querySelectorAll(prevSel), function (x) { return !sheet || !sheet.contains(x); }).indexOf(el));
  }
  function refocus() {
    var t = prev && prev.isConnected ? prev : null, c;
    if (!t && prevSel) { try { c = D.querySelectorAll(prevSel); t = c[prevIdx] || c[0] || null; } catch (e) {} }
    if (t && t.focus) t.focus({ preventScroll: true });
    if (!t || D.activeElement !== t) { c = D.querySelector(".ms-hud .ms-mini"); if (c) c.focus({ preventScroll: true }); } // opener gone or hidden: the minimap, never <body>
  }
  function close() { if (!sheet) return; var id = lid; sheet = back = null; lid = 0; W.LE.sheet.close(id); D.body.classList.remove("ms-lock"); refocus(); } // the shell's layer host removes the nodes
  function open(title, kids, kind) {
    var a = D.activeElement; if (sheet && sheet.contains(a)) close(); else { close(); prev = a; mark(a); } // a sheet opened from a sheet returns to the first opener
    back = h("div", "ms-back", null, { "data-ms-close": "" });
    sheet = h("div", "ms-sheet", [h("div", "ms-grab", null, { "aria-hidden": "true" }), h("div", "ms-sh", [h("h3", "", title), btn("ms-x", "✕", { "aria-label": "Close", "data-ms-close": "" })]), h("div", "ms-sb", kids)],
      { role: "dialog", "aria-modal": "true", "aria-label": title, "data-kind": kind || "" });
    lid = W.LE.sheet.open([back, sheet], close); D.body.classList.add("ms-lock"); sheet.querySelector(".ms-x").focus(); // the shell's layer host: one sheet at a time, z-order from tokens
    opens++; put("mgr-sheets", opens); if (opens >= 10) unlock("inspector");
    var y0 = null; sheet.addEventListener("touchstart", function (e) { y0 = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    sheet.addEventListener("touchend", function (e) { if (y0 !== null && e.changedTouches[0].clientY - y0 > 80) close(); y0 = null; }, { passive: true });
    return sheet;
  }
  var cause = function (t, lv) { return t ? h("p", "ms-cause lv-" + lv, t, { "data-cause": lv }) : ""; }; // why a pill is red or amber, in words
  var stName = function (st) { return st === "up" ? "LIVE" : st === "down" ? "DOWN" : st === "soon" ? "BUILD" : st === "private" ? "PRIVATE" : "…"; };
  var stLv = function (st) { return st === "up" ? "ok" : st === "down" ? "bad" : "idle"; };
  var row = function (k, v, lv) { return h("li", "ms-r" + (lv ? " lv-" + lv : ""), [h("span", "", k), h("b", "ms-n", v)]); };
  var list = function (rows) { return h("ul", "ms-rl", rows.length ? rows : [h("li", "ms-r", h("span", "ms-dim", "none"))]); };
  var goBtn = function (place) { var p = placeOf(place); return btn("btn ms-go", ["Go to " + p.n], { "data-travel": place }); };
  M.alerts = alerts; // the Core lists the same alerts
  M.detail = function (k, a) { return detail(k, a); }; // cockpit.js opens the same sheets
  function detail(kind, arg) {
    if (kind === "site") { var si = siteInfo(); return open("Site", [cause(si.why, si.lv), list(apps().map(function (a) { var live = a.st === "up" || a.st === "down"; return row(a.n, stName(a.st) + (si.old && live ? " · " + si.age : ""), si.old && live ? "idle" : stLv(a.st)); })),
      si.pv ? h("p", "ms-dim", "Private: the repo is private, so its page is off on purpose. Not checked, not counted as down.") : "", goBtn("apps")], "site"); }
    if (kind === "gate") return open("Tests", [gateLine(), list(evs().filter(function (e) { return e.k === "pass" || e.k === "fail" || e.k === "ship"; }).slice(-6).reverse().map(function (e) { return row(evName(e) + (e.k !== "ship" && !onMain(e) ? " (branch run, not counted)" : ""), whenEl(e), e.k === "fail" ? (onMain(e) ? "bad" : "idle") : "ok"); })), goBtn("pulse")], "gate");
    if (kind === "agents") return open("Claude's jobs", [h("p", "ms-dim ms-what", (Q ? Q.claude.filter(function (i) { return i.st === "~"; }).length + " of " + Q.claude.length : "0 of 0") + " jobs in Claude's queue are running now. The rest are waiting their turn."), Q && Q.claude.length && !Q.claude.some(function (i) { return i.st === "~"; }) ? cause(Q.claude.length + " queued, none running right now.", "warn") : "", list(Q ? Q.claude.map(function (i) { var p = pct(i); return row((i.st === "~" ? "▶ " : "· ") + i.t, p != null ? p + "%" : i.st === "~" ? "RUN" : "QUEUE", i.st === "~" ? "ok" : "idle"); }) : [])], "agents");
    if (kind === "limits") { var L = lims(), worst = L.filter(function (x) { return x.k !== "ctx"; }).sort(function (a, b) { return b.p - a.p; })[0], ag = ageOf();
      open("Limits", [h("div", "ms-lim" + (ag.stale ? " stale" : ""), [worst && worst.p >= 70 ? cause((worst.p >= 90 ? "Red" : "Amber") + " because " + worst.n + " is at " + worst.p + "%.", lvOf(worst.p)) : "",
        h("p", "ms-dim ms-age", ag.t, { "data-age-t": "" }), list(L.map(function (x) { return row(x.n, x.p + "%", lvOf(x.p)); }))], { "data-age": upd() }),
        h("p", "ms-dim", "A snapshot written by Claude, not a live meter." + (Q && Q.status.reset ? " Week resets " + Q.status.reset.replace("T", " ") + "." : ""))], "limits"); return paintAges(); }
    if (kind === "lane") { var i = (Q ? Q.claude : []).filter(function (x) { return x.id === arg; })[0]; if (!i) return; var p = pct(i);
      return open(i.id, [h("p", "ms-big", i.t), list([row("state", i.st === "~" ? "RUNNING" : "QUEUED", i.st === "~" ? "ok" : "idle"), row("progress", p != null ? p + "%" : "–")]), i.note ? h("p", "ms-dim", i.note) : ""], "lane"); }
    if (kind === "quest") { var q = quests().filter(function (x) { return x.id === arg; })[0]; if (!q) return; var done = !!xs.done[q.id];
      return open("Quest " + q.id, [h("p", "ms-big", q.t), q.note ? h("p", "ms-dim", q.note) : "", list([row("reward", "+" + worth(q.id) + " XP", "ok"), row("status", done ? "DONE" : q.due != null ? "due " + (q.due ? q.due + "d" : "today") : "OPEN", done ? "ok" : "warn")]),
        h("div", "row", [q.link && !demo() && /^https:\/\//.test(q.link) ? h("a", "btn go", "Open ↗", { href: q.link, target: "_blank", rel: "noopener" }) : "", done ? "" : btn("btn ms-done", "Done ✓", { "data-claim": q.id })])], "quest"); }
    if (kind === "ship") { var e = evs()[arg]; if (!e) return; return open("Ship", [h("p", "ms-big", W.MGRNEWS ? W.MGRNEWS(e) : e.t), e.x ? h("p", "ms-dim", e.x) : "", list([row("when", whenEl(e))]), goBtn("pulse")], "ship"); }
    if (kind === "app") { var a = apps()[arg]; if (!a) return; var dd = district(a.n); return open(dd[1] + " " + dd[0] + " district", [h("p", "ms-dim", a.n), list([row("status", stName(a.st), stLv(a.st))]), a.st === "private" ? h("p", "ms-dim", "The repo is private, so its page is off. Nothing to open, and it is not counted as down.") : a.st === "down" ? cause("Down: the page did not answer the last check.", "bad") : "",
      h("div", "row", [a.st === "private" ? h("span", "ms-pv", "Private repo", { "data-pv": "" }) : a.url ? h("a", "btn go", "Enter ↗", { href: a.url, target: "_blank", rel: "noopener" }) : "", goBtn("apps")])], "app"); }
    if (kind === "ach") return open("Achievements", [h("p", "ms-dim", Object.keys(got).length + "/" + ACH.length + " unlocked · this device"), h("ul", "ms-ach", ACH.map(function (a) { var on = !!got[a[0]];
      return h("li", on ? "on" : "", [medal(on), h("span", "", [h("b", "", a[1]), h("small", "", a[2])]), h("small", "ms-n", on ? dayOf(got[a[0]]) : "")], { "data-ach": a[0] }); }))], "ach");
    if (kind === "tile") return open(arg.n, [h("p", "ms-big ms-n", arg.v), arg.body || ""], "tile");
  }
  // The map: the World itself in one still picture (world.js draws it), the same buildings on the same spots, and the signs carry the numbers the World shows.
  function mapSheet() {
    unlock("map");
    var at = here(), A = apps(), W0 = {}, live = A.filter(function (x) { return x.st === "up"; }).length, box = h("div", "ms-city wd", null, { "data-testid": "ms-city" });
    ((W.LEWORLD && W.LEWORLD.places) ? W.LEWORLD.places() : []).forEach(function (p) { W0[p.id] = p; });
    var P = places(), now = placeOf(at), n = Object.keys(got).length;
    var marks = h("div", "ms-dist", A.slice(0, 24).map(function (a) { var d = district(a.n), st = stWord(a.st);
      var b = btn("ms-d st-" + (a.st || "x"), [house(), h("span", "", [h("b", "", a.n), h("small", "", d[0] + (st ? " · " + st : ""))])], { "data-app": a.i, "aria-label": a.n + ", " + d[0] + (st ? ", " + st : "") }); b.style.setProperty("--dc", d[1]); return b; }));
    open("Map", [box, btn("ms-badge", [medal(n > 0), h("span", "", [h("b", "", priv() ? "Level " + level() : "Badges"), h("small", "", n + " of " + ACH.length + " badges")])], { "data-ach-open": "" }), A.length ? h("h4", "ms-dh", "Life Engine districts") : "", A.length ? marks : ""], "map");
    if (!W.WORLD) return;
    var w = P.filter(function (p) { return p.id === at; })[0], wd = w && w.up ? placeOf(w.up) : w, S = W.LEWORLD && W.LEWORLD.state ? W.LEWORLD.state() : {};
    var map = W.WORLD(box, { still: true, seed: S.seed || 0, here: wd ? wd.w : "", top: 8, bottom: 8, onEnter: function () {}, // a tap on a sign is [data-travel]: one way to go for the whole app
      places: P.filter(function (p) { return p.door; }).map(function (p) { var q = W0[p.w] || {}; return { id: p.w, name: p.n, at: p.at, value: q.value || "", n: q.n || 0, of: q.of || 0, tone: q.tone || (p.id === "soul" ? "blue" : "quiet") }; }) });
    // the rooms inside a door: under the picture, by the door they belong to, with the same numbers
    var rooms = h("div", "ms-rooms"); box.after(rooms);
    P.filter(function (d) { return d.door; }).forEach(function (d) { var l = P.filter(function (p) { return p.up === d.id; }); if (!l.length) return;
      rooms.append(h("div", "ms-rg", [h("h4", "ms-dh", "Inside " + d.n), h("div", "ms-rr", l.map(function (p) { var v = (W0[p.w] || {}).value || ""; return btn("ms-room", [h("b", "", p.n), h("span", "", v)], { "data-place": p.w }); }))])); });
    P.forEach(function (p) { var b = (p.door ? box : rooms).querySelector('[data-place="' + p.w + '"]'), me = p === w; if (!b) return; b.classList.add("ms-place"); b.setAttribute("data-travel", p.id); if (me) { b.classList.add("here"); b.setAttribute("aria-current", "true"); } });
    var names = function () { [].forEach.call(box.parentNode.querySelectorAll(".ms-place"), function (b) { var v = (b.querySelector(".bk-v") || b.lastChild).textContent; b.setAttribute("aria-label", "Go to " + b.firstChild.textContent + (v ? ", " + v : "") + (b.classList.contains("here") ? " (you are here)" : "")); }); }; names();
    // a number that changes in the World changes on the open map too; the ear goes with the sheet
    var live1 = function (e) { if (!box.isConnected) return W.removeEventListener("mgr-world", live1); map.set(e.detail.id, e.detail.v); var r = rooms.querySelector('[data-place="' + e.detail.id + '"]'); if (r) r.lastChild.textContent = e.detail.v.value || ""; names(); }; W.addEventListener("mgr-world", live1);
    sheet.setAttribute("aria-label", "World map" + (w ? ", you are at " + now.n : ""));
  }
  var DIST = [[/lifeos|munshi/i, "Money", "#4F8F72"], [/nova/i, "Pack", "#A9743F"], [/parivaar/i, "Family", "#A8627A"], [/linework|oss/i, "Work", "#4E7CAB"],
    [/road|bike/i, "Learn", "#7A68AE"], [/kissa/i, "Stories", "#A08C4A"], [/soul/i, "Mind", "#6C62B8"]];
  function district(name) { var d = DIST.filter(function (x) { return x[0].test(name); })[0]; return d ? [d[1], d[2]] : ["Outskirts", "#66708A"]; }
  function stWord(st) { return { up: "live", down: "down", soon: "being built", private: "private" }[st] || ""; }
  function travel(id) {
    if (!W.TAB) return close();
    if (id === "codex") { close(); var cx = D.querySelector(".cx-open"); if (cx) setTimeout(function () { cx.click(); }, 60); return; }
    var go = function () { W.TAB(id); close(); W.scrollTo({ top: 0, behavior: "instant" }); }; // move first: closing the map first steps back in history and undid the move
    if (reduced()) { M.last = "instant"; return go(); }
    if (D.startViewTransition) { M.last = "vt"; D.startViewTransition(go); return; }
    M.last = "fallback"; go(); var w = D.querySelector(".wrap"); if (w) { w.classList.remove("ms-zoom"); void w.offsetWidth; w.classList.add("ms-zoom"); }
  }

  // ---------- HUD: minimap + level + trophies (fixed corner) ----------
  var hudEl = h("div", "ms-hud", null, { "aria-label": "HUD" }); (W.LE && W.LE.slot("hud") || D.body).appendChild(hudEl); // the shell decides where the HUD sits (header slot; M7: in the page, never floating over a control)
  function hud() {
    var at = here(), P = places().filter(function (p) { return p.door; }), door = placeOf(at).up || at, cells = P.map(function (p) { var c = p.at[0] - p.at[1] + 2, r = 2 * (p.at[0] + p.at[1]) + 3; return h("i", p.id === door ? "on" : "", null, { style: "grid-column:" + c + ";grid-row:" + r + "/span 2" }); }); // the same pattern as the map
    // the title of every screen: always this spot, this size, and the way to every other place
    var p = placeOf(at), up = p.up ? placeOf(p.up).n : "ShivOps";
    var kids = [btn("ms-mini", [h("span", "ms-mg", cells), h("span", "ms-at", [h("small", "", up), h("b", "", p.n)]), h("i", "ms-chev", null, { "aria-hidden": "true" })], { "data-map": "", "aria-label": "You are at " + p.n + (p.up ? ", in " + up : "") + ". Open the map" })];
    var had = hudEl.contains(D.activeElement); hudEl.replaceChildren.apply(hudEl, kids);
    if (had) kids[0].focus({ preventScroll: true }); // M9: a redraw never drops keyboard focus to <body>
  }

  // ---------- the mission block (owner + demo only) ----------
  var root = null, more = false;
  function render() {
    if (!Q || !priv()) { if (root) root.hidden = true; return; }
    if (!root) { var cr = D.getElementById("control"); if (!cr) return; root = h("section", "ms", null, { id: "mission", "data-sec": "control", "aria-label": "HQ" }); cr.before(root); unlock("boots"); }
    root.hidden = false;
    var P = pills(), A = alerts(), QS = quests(); siteKey = P[0].lv + "|" + !!P[0].old;
    var open_ = QS.filter(function (x) { return !xs.done[x.id]; }), lanes = Q.claude.slice(0, 6), lv = level(), into = xs.xp % PER;
    var ev = evs(), ships = ev.map(function (e, i) { return [e, i]; }).filter(function (r) { return r[0].k === "ship"; }).slice(-10).reverse();
    if (!ships.length) ships = ev.map(function (e, i) { return [e, i]; }).slice(-6).reverse();
    if (!open_.length) unlock("zero");
    var bar = h("div", "ms-bar", P.map(function (p) { var at = { "data-pill": p.id, "data-lv": p.lv, "aria-label": p.n + " " + p.v };
      if (p.age) { at["data-age"] = upd(); at["data-age-l"] = at["aria-label"]; } // limits: the title stays LIMITS; the value gets " · as of HH:MM" (grey) from 10 minutes, "stale" (amber) from 60
      if (p.old) { at["data-old"] = p.at ? new Date(p.at).toISOString() : "unknown"; at["aria-label"] += ", not checked recently" + (p.at ? ", last good " + hhmm(p.at) : ""); }
      return btn("ms-p" + (p.old ? " stale" : ""), [h("i"), h("small", "", p.n), h("b", "ms-n", p.v, p.age ? { "data-age-v": p.v } : null)], at); }), { role: "group", "aria-label": "Status" });
    var al = h("div", "ms-al", A.length ? A.map(function (a) { return a.age ? btn("ms-a", [a.t, h("span", "", null, { "data-age-w": "" })], { "data-alert": a.go, "data-lv": a.lv, "data-age": upd() }) : btn("ms-a", a.t, a.src ? { "data-alert": a.go, "data-lv": a.lv, "data-src": a.src } : { "data-alert": a.go, "data-lv": a.lv }); }) : [h("span", "ms-a ms-clear", "✓ all clear")], { role: "group", "aria-label": "Alerts" });
    var move = h("div", "ms-move", [h("div", "ms-hd", [h("h3", "", "▶ YOUR MOVE"), h("span", "ms-lv", [h("b", "ms-n", "LV " + lv), h("span", "ms-xb", h("i", "", null, { style: "width:" + Math.round(100 * into / PER) + "%" })), h("small", "ms-n", into + "/" + PER + " XP")])]), h("small", "ms-fresh", null, { "data-age-of": "queue", "data-age-word": "checked" }), // LE1: "what needs me" carries its own age
      QS.length ? h("ol", "ms-ql", QS.filter(function (q, n) { return more || n < 4; }).map(function (q) { var d = !!xs.done[q.id];
        return h("li", "", btn("ms-q" + (d ? " done" : ""), [h("span", "ms-id ms-n", /^D-/.test(q.id) ? "" : q.id), h("span", "ms-qt", q.t), h("small", "ms-n ms-xp", d ? "✓" : q.due != null ? (q.due ? q.due + "d" : "now") + " · +" + worth(q.id) : "+" + worth(q.id))], { "data-quest": q.id })); })) : h("p", "ms-dim", "0 quests"),
      QS.length > 4 ? btn("ms-more", more ? "Show less" : "+" + (QS.length - 4) + " more quests", { "data-more": "", "aria-expanded": String(more) }) : ""]);
    var ln = h("div", "ms-lanes", [h("div", "ms-hd", [h("h3", "", "AGENT LANES"), h("small", "ms-n", Q.claude.filter(function (i) { return i.st === "~"; }).length + " run · " + Q.claude.length + " total")]),
      lanes.length ? h("ol", "ms-ll", lanes.map(function (i) { var p = pct(i), run = i.st === "~";
        return h("li", "", btn("ms-l" + (run ? " run" : ""), [h("span", "ms-id ms-n", i.id), h("span", "ms-qt", i.t), h("span", "ms-pb" + (run && p == null ? " ind" : ""), h("i", "", null, { style: "width:" + (p != null ? p : run ? 100 : 0) + "%" })), h("small", "ms-n", p != null ? p + "%" : run ? "RUN" : "QUE")], { "data-lane": i.id })); })) : h("p", "ms-dim", "idle")]);
    var items = function (dup) { return ships.map(function (r) { return btn("ms-s", [W.LE_MARK(r[0].k), W.MGRNEWS ? W.MGRNEWS(r[0]) : r[0].t, h("small", "ms-n", whenEl(r[0]))], dup ? { "data-ship": r[1], "aria-hidden": "true", tabindex: "-1" } : { "data-ship": r[1] }); }); };
    var tick = h("div", "ms-tick", [h("span", "ms-tl", Q.evErr && Q.evAt ? "SHIPS " + hhmm(Q.evAt) : "SHIPS"), h("div", "ms-tw", h("div", "ms-tt" + (ships.length > 2 && !reduced() ? " run" : ""), items(false).concat(ships.length > 2 && !reduced() ? items(true) : []), { style: "--n:" + ships.length }))], { "aria-label": "Ship ticker" });
    root.replaceChildren(bar, h("small", "ms-fresh", null, { "data-age-of": "queue" }), al, h("div", "ms-grid", [move, ln]), ships.length ? tick : ""); paintAges(); if (W.MGRFRESH) W.MGRFRESH.tick();
  }

  // ---------- one click handler for everything ----------
  D.addEventListener("click", function (e) {
    var t = e.target; if (!t.closest) return;
    if (t.closest("[data-ms-close]")) return close();
    var x;
    if ((x = t.closest("[data-travel]"))) return travel(x.getAttribute("data-travel"));
    if (t.closest("[data-map]")) return mapSheet();
    if (t.closest(".ms [data-more]")) { more = !more; return render(); }
    if (t.closest("[data-ach-open]")) return detail("ach");
    if ((x = t.closest(".ms [data-pill]"))) return detail(x.getAttribute("data-pill"));
    if ((x = t.closest(".ms [data-alert]"))) { var g = x.getAttribute("data-alert"); return /^q:/.test(g) ? detail("quest", g.slice(2)) : detail(g); }
    if ((x = t.closest(".ms [data-quest]"))) return detail("quest", x.getAttribute("data-quest"));
    if ((x = t.closest(".ms [data-lane]"))) return detail("lane", x.getAttribute("data-lane"));
    if ((x = t.closest(".ms [data-ship]"))) return detail("ship", +x.getAttribute("data-ship"));
    if ((x = t.closest(".ms-sheet [data-app]"))) return detail("app", +x.getAttribute("data-app"));
    if ((x = t.closest(".ms-sheet [data-claim]"))) { // same Done as the Control Room list: control.js posts it, XP lands when it shows Sent ✓
      var id = x.getAttribute("data-claim"), b = [].filter.call(D.querySelectorAll("#control [data-done]"), function (n) { return n.dataset.done === id; })[0];
      if (b && !b.disabled) b.click(); close(); return;
    }
    if ((x = t.closest("#control .cr-k > div"))) return tile(x);
  });
  // Touch: holding the ticker pauses it, so a moving ship is easy to tap.
  D.addEventListener("touchstart", function (e) { var w = e.target.closest && e.target.closest(".ms-tw"); if (!w) return; w.classList.add("hold"); clearTimeout(w._h); w._h = setTimeout(function () { w.classList.remove("hold"); }, 4000); }, { passive: true });
  D.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sheet) return close();
    if (e.key === "Tab" && sheet) { // M9: Tab and Shift+Tab stay inside the open sheet
      var f = [].filter.call(sheet.querySelectorAll("button,a[href],input,select,textarea,summary,[tabindex]:not([tabindex='-1'])"), function (x) { return !x.disabled && x.getClientRects().length > 0; }), a = f[0], z = f[f.length - 1], cur = D.activeElement;
      if (!a) { e.preventDefault(); return; }
      if (e.shiftKey && cur === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && cur === z) { e.preventDefault(); a.focus(); } else if (!sheet.contains(cur)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); }
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("#control .cr-k > div")) { e.preventDefault(); tile(e.target); }
  });
  // Control Room number tiles are tappable too.
  function tile(el) {
    if (!Q) return; var i = [].indexOf.call(el.parentNode.children, el), n = (el.querySelector("small") || {}).textContent || "", v = (el.querySelector("b") || {}).textContent || "";
    if (el.classList.contains("cr-tok")) return detail("limits");
    var t = today(), body = i === 0 ? list(evs().filter(function (e) { return e.d === t; }).map(function (e) { return row(W.MGRNEWS ? W.MGRNEWS(e) : e.t, e.k); })) : i === 1 ? list(Q.claude.map(function (c) { return row(c.t, c.st === "~" ? "RUN" : "QUE", c.st === "~" ? "ok" : "idle"); })) :
      i === 2 ? list(quests().map(function (q) { return row(q.t, xs.done[q.id] ? "✓" : "+" + worth(q.id), xs.done[q.id] ? "ok" : "warn"); })) : list(lims().map(function (x) { return row(x.n, x.p + "%", lvOf(x.p)); }));
    detail("tile", { n: n.replace(/^\W+\s*/, ""), v: v, body: body });
  }
  // Watch the Control Room: tiles get keyboard focus, and a Done that went through ("Sent ✓") earns its XP once.
  var cr = D.getElementById("control"), pend = 0;
  if (cr) new MutationObserver(function () { if (pend) return; pend = requestAnimationFrame(function () { pend = 0;
    [].forEach.call(cr.querySelectorAll(".cr-k > div"), function (d) { if (!d.hasAttribute("tabindex")) { d.setAttribute("tabindex", "0"); d.setAttribute("role", "button"); } });
    [].forEach.call(cr.querySelectorAll("[data-done][disabled]"), function (b) { if (/Sent/.test(b.textContent)) claim(b.dataset.done); });
  }); }).observe(cr, { childList: true, subtree: true });
  // App status changes repaint just the SITE pill.
  var grid = D.getElementById("grid"), gp = 0;
  var siteKey = "";
  function sitePaint() { gp = 0; if (!root || root.hidden) return;
    var s = root.querySelector("[data-pill=site]"), p = pills()[0]; if (!s) return; var k = p.lv + "|" + !!p.old;
    if (siteKey && k !== siteKey) { siteKey = k; return render(); } siteKey = k; // colour or old/fresh flipped: the alert row changes too
    s.setAttribute("data-lv", p.lv); s.setAttribute("aria-label", p.n + " " + p.v + (p.old ? ", not checked recently" : "")); if (s.querySelector("b").textContent !== p.v) s.querySelector("b").textContent = p.v;
    var a = root.querySelector("[data-src=apps]"); if (a && p.old) { var t = "apps not checked · " + p.v.replace(/^.* · /, ""); if (a.textContent !== t) a.textContent = t; }
  }
  if (grid) new MutationObserver(function () { if (gp || !root || root.hidden) return; gp = requestAnimationFrame(sitePaint); }).observe(grid, { childList: true, subtree: true });
  D.addEventListener("mgr-apps", sitePaint); // index.html: an app check finished, went old, or the device went offline/online
  var oKey = ""; setInterval(function () { if (!root || root.hidden || D.hidden) return; var o = qOld() || qAged(), k = (o ? o.age : "") + gateInfo().lv; if (k !== oKey) { oKey = k; render(); } }, 1e3); // M2: the pills go grey (and their age moves) by the clock
  var qKey = ""; D.addEventListener("mgr-queue-state", function (e) { var k = e.detail.ok + "|" + e.detail.why; if (k !== qKey) { qKey = k; render(); } });

  D.addEventListener("mgr-queue", function (e) { Q = e.detail; render(); });
  D.addEventListener("mgr-truth", function () { render(); }); // the recorded gate run arrived: the pill says the same as the lamp
  D.addEventListener("mgr-tab", function (e) { visit(e.detail); hud(); });
  if (RM && RM.addEventListener) RM.addEventListener("change", render);
  if (W.MGRQ !== undefined) Q = W.MGRQ;
  visit(here()); hud(); render();
})();
