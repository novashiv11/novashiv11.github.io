// Calm screen (C88). One shared layer over every tab, so the phone shows little at once:
//  - ONE next-step card at the top of each tab (verb first, one line of why, one button), built only from data the page already has
//  - every other part is a CLOSED ROW (plain name, a lamp only for a state, at most one number); tap opens it in place,
//    opening one closes the rest of that bottom tab, "Close all" is always reachable, open state is remembered per tab
//  - rows keep one fixed order (DOM order); nothing opens by itself; closed rows never tick (their number is data, not an age)
// Parts stay where their own module renders them (event delegation keeps working); a row button is put in front of each part and the
// part itself becomes the region. A MutationObserver re-attaches rows when a module re-renders, before the next paint.
(function () {
  var D = document, W = window, root = D.documentElement, wrap = D.querySelector(".wrap"); if (!wrap || !W.LE) return;
  var OWN = function () { return root.classList.contains("owner") && !demo(); }, demo = function () { return !!(W.DEMO || {}).on; };
  var ALL = false; try { ALL = localStorage.getItem("calm-all") === "1"; } catch (e) {} // test hook only: older suites test features with every part open
  root.classList.add("calm"); if (ALL) root.classList.add("calm-all");
  var store = function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  var save = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var openBy = store("calm-open", {}); // bottom tab -> key of its one open part
  var nav = function () { return D.body.dataset.nav || "hq"; }, scr = function () { return D.body.dataset.tab || ""; };
  var words = function (s, n) { var w = String(s || "").replace(/\s+/g, " ").trim().split(" "); return w.slice(0, n).join(" ") + (w.length > n ? "…" : ""); };
  var plain = function (s) { return String(s || "").replace(/\b[CSIND]\d+[a-z]?\b/g, "").replace(/[^\p{L}\p{N}\s'’&?,-]/gu, " ").replace(/\s+/g, " ").trim(); };
  var count = function (el, sel) { return el ? el.querySelectorAll(sel).length : 0; };
  var Q = function () { return W.MGRQ && W.MGRQ.you ? W.MGRQ : null; };
  var waiting = function () { var q = Q(); return q ? q.you.filter(function (i) { return !sent[i.id]; }) : []; };
  var sent = {}, doneT = "";
  // ---- the parts: [match, key, name, number(el), lamp(el), follows] in no particular order (order on screen = DOM order) ----
  var n = function (k, unit) { return k ? k + " " + (k === 1 ? ({ replies: "reply", dates: "date", apps: "app", alerts: "alert" })[unit] || unit : unit) : ""; };
  var PARTS = [
    [".engine", "pipeline", "Pipeline"],
    [".mode", "mode", "Who is viewing"],
    ["#ownwarn", "warn", "Something could not load", null, function (e) { return e.textContent.trim() ? "bad" : ""; }],
    ["#ask", "ask", "Ask"],
    ["#how-built", "built", "How ShivOps is built"],
    ["#mission>.ms-bar", "lights", "Status lights", null, function (e) { return e.querySelector(".bad,.down,[data-lv=bad]") ? "bad" : ""; }],
    ["#mission>.ms-fresh", "lights-age", "", null, null, "lights"],
    ["#mission>.ms-al", "alerts", "Alerts", function (e) { var k = count(e, ".ms-a:not(.ms-clear)"); return k ? n(k, "alerts") : "all clear"; }, function (e) { return !count(e, ".ms-a:not(.ms-clear)") ? "" : e.querySelector("[data-lv=red],[data-lv=bad]") ? "bad" : "wait"; }],
    ["#mission>.ms-grid", "move", "Your move", function () { return n(waiting().length, "waiting"); }, function () { return waiting().length ? "wait" : ""; }],
    ["#control>h2", "cr-head", "Refresh and info"],
    ["#control>.tip", "tip", "Tip of the day"],
    ["#control>.cr-top", "today", "Today", function (e) { var q = Q(); return q ? n(q.dl.length, "dates") : ""; }],
    ["#control>.inote", "today-note", "", null, null, "today"],
    ["#control>.cr-bot", "you-list", "Only you", function () { return n(waiting().length, "waiting"); }, function () { return waiting().length ? "wait" : ""; }],
    ["#ideas>.sf-door", "forge", "Soulforge"],
    [".ibox>h2", "dak-h", "", null, null, "dak"],
    [".ibox>.fresh", "dak-age", "", null, null, "dak"],
    [".ibox>.psub", "dak-sub", "", null, null, "dak"],
    [".ibox>.ichat", "dak", "Messages", function (e) { return n(count(e, ".ib.cl"), "replies"); }, function (e) { return count(e, ".ib.cl") > seenDak() ? "wait" : ""; }],
    [".ibox>.inote", "dak-note", "Dak problem", null, function () { return "bad"; }],
    [".ibox>.istat", "dak-send", "Sending", null, function (e) { return e.classList.contains("bad") ? "bad" : ""; }],
    [".ibox>.iatt", "dak-att", "", null, null, "dak-new"],
    [".ibox>.isend", "dak-new", "Write a note"],
    ["#you", "you", "Your mode"],
    ["#le-locked", "locked", "Why this is locked"],
    ["#pulse", "pulse", "Pulse"],
    ["#planBand", "plan", "Plan phases"],
    ["#walk", "path", "Path"],
    ["#soul", "soul", "Soulforge cards"],
    ["#apphead", "apps-sum", "Apps at a glance", function () { return n(count(D.getElementById("grid"), ".pill.up"), "live"); }],
    ["#upage", "apps-age", "", null, null, "apps-sum"],
    ["#sinfo", "apps-info", "", null, null, "apps-sum"],
    ["#tijori-card", "tijori", "Tijori"],
    [".sf.sample", "forge-sample", "Soulforge sample"],
    [".tools", "find", "Find and filter"],
    ["details.stk:not(.how)", "stack", "Stack"],
    ["#grid", "apps", "Apps list", function (e) { return n(count(e, "article.card"), "apps"); }],
    ["#appsMore", "share", "Share and new"]
  ];
  var COMPOSITE = "#mission,#control,#control>.cr-x,#ideas,#ideas>.ibox";
  function partOf(el) {
    for (var i = 0; i < PARTS.length; i++) if (el.matches(PARTS[i][0])) return PARTS[i];
    var h = el.querySelector("h2,h3,summary,b"), nm = plain(h ? h.textContent : el.textContent); // a part nobody named yet: its own heading, in plain words
    nm = words(nm, 4).replace(/…$/, "") || "More";
    return [null, "x-" + nm.toLowerCase().replace(/[^a-z0-9]+/g, "-"), nm];
  }
  function seenDak() { return +store("calm-dak-seen", 0) || 0; }
  // ---- frame: header, next-step card, one list ----
  var head = wrap.querySelector("header"), foot = wrap.querySelector("footer");
  var card = D.createElement("section"); card.className = "calm-next"; card.setAttribute("aria-label", "Your next step"); card.setAttribute("aria-live", "polite");
  var list = D.createElement("div"); list.className = "calm-list";
  var shut = D.createElement("button"); shut.type = "button"; shut.className = "calm-shut"; shut.textContent = "Close all"; shut.hidden = true;
  head.after(card); card.after(list); list.append(shut);
  var TAIL = [".engine", ".mode", "#ownwarn", "#how-built"]; // the same few rows on every tab sit last, in this order
  function hoist() { // every other child of the page goes into the list, in its own order
    [].slice.call(wrap.children).forEach(function (c) { if (c !== head && c !== foot && c !== card && c !== list && !c.classList.contains("calm-row")) list.insertBefore(c, shut); });
    if (foot && list.lastElementChild !== foot) list.append(foot); // the footer closes the list, so the page is header, card, list
    var j = list.querySelector(":scope>.journey"); if (j && list.firstElementChild !== j) list.prepend(j); // the screens of this tab stay first
    var tail = TAIL.map(function (s) { return list.querySelector(":scope>" + s); }).filter(Boolean), cur = [].slice.call(list.children).filter(function (c) { return c !== shut && c !== foot && !c.classList.contains("calm-row"); }).slice(-tail.length);
    if (tail.some(function (e, i) { return cur[i] !== e; })) tail.forEach(function (e) { var r = e.previousElementSibling; if (r && r.classList.contains("calm-row")) list.insertBefore(r, shut); list.insertBefore(e, shut); });
  }
  var uid = 0;
  function units() {
    var out = [];
    function scan(p) { [].forEach.call(p.children, function (c) {
      if (c === shut || c === foot || c.classList.contains("calm-row") || c.classList.contains("journey") || c.classList.contains("nudge") || c.tagName === "SCRIPT" || c.tagName === "STYLE") return;
      if (c.matches(COMPOSITE)) return scan(c);
      out.push(c); }); }
    scan(list); return out;
  }
  function lampEl(lv) { var i = D.createElement("i"); i.className = "calm-l"; i.setAttribute("data-lv", lv); i.setAttribute("aria-hidden", "true"); return i; }
  var WORD = { bad: "problem", wait: "waiting on you", ok: "fine" };
  function attach(el) {
    var p = partOf(el), key = p[1];
    el.setAttribute("data-calm-key", key);
    if (p[5]) { el.setAttribute("data-calm-follow", p[5]); return; }
    var row = el.previousElementSibling;
    if (!row || !row.classList.contains("calm-row") || row.getAttribute("data-for") !== key) {
      row = D.createElement("button"); row.type = "button"; row.className = "calm-row"; row.setAttribute("data-for", key);
      ["calm-n", "calm-v", "calm-c"].forEach(function (c) { var sp = D.createElement("span"); sp.className = c; if (c === "calm-c") { sp.textContent = "›"; sp.setAttribute("aria-hidden", "true"); } row.append(sp); });
      el.before(row);
    }
    if (!el.id) el.id = "calm-u-" + key;
    row.setAttribute("aria-controls", el.id); row.id = "calm-r-" + key;
    if (el.getAttribute("role") !== "dialog" && !el.getAttribute("role")) el.setAttribute("role", "region");
    if (!el.getAttribute("aria-labelledby") && !el.getAttribute("aria-label")) el.setAttribute("aria-labelledby", row.id);
    if (el.hasAttribute("data-sec")) row.setAttribute("data-sec", el.getAttribute("data-sec")); else row.removeAttribute("data-sec");
    var nm = p[2], v = p[3] ? p[3](el) : "", lv = p[4] ? p[4](el) : "";
    var nEl = row.querySelector(".calm-n"), vEl = row.querySelector(".calm-v");
    if (nEl.textContent !== nm) nEl.textContent = nm;
    if (vEl.textContent !== v) vEl.textContent = v;
    var l = row.querySelector(".calm-l");
    if ((l ? l.getAttribute("data-lv") : "") !== lv) { if (l) l.remove(); if (lv) row.insertBefore(lampEl(lv), vEl); }
    row.setAttribute("aria-label", nm + (v ? ", " + v : "") + (lv ? ", " + WORD[lv] : ""));
    // a part its own module keeps empty or hidden has no row either
    var empty = el.hidden || (!el.textContent.trim() && !el.querySelector("input,textarea,img,svg,button,a"));
    row.toggleAttribute("data-empty", empty);
    return row;
  }
  var busy = false;
  function apply() {
    if (busy) return; busy = true;
    try {
      hoist();
      var tour = !!D.querySelector(".demo-tip"), all = ALL || tour; root.classList.toggle("calm-all", all); // the demo's guided tour points at parts: while it runs, every part shows
      var on = all ? null : openBy[nav()] || "", any = false;
      units().forEach(function (el) {
        var row = attach(el), key = el.getAttribute("data-calm-key"), f = el.getAttribute("data-calm-follow");
        var open = all || (f ? f === on : key === on);
        if (el.tagName === "DETAILS" && open && !all && !el.open && !f) el.open = true; // only a part he opened; with every part showing, folds keep their own state (no tall block appears under a reader)
        if (open) el.removeAttribute("data-calm"); else if (el.getAttribute("data-calm") !== "shut") el.setAttribute("data-calm", "shut");
        if (row) { if (row.getAttribute("aria-expanded") !== String(open)) row.setAttribute("aria-expanded", String(open)); if (open && !row.hasAttribute("data-empty") && row.getClientRects().length) any = true; }
      });
      shut.hidden = all || !any;
      dakLamp(); drawCard(); tiles(); heroDraw();
    } finally { busy = false; }
  }
  function toggle(key) {
    var cur = openBy[nav()] || ""; openBy[nav()] = cur === key ? "" : key; save("calm-open", openBy);
    if (key === "dak" && openBy[nav()] === "dak") save("calm-dak-seen", count(D.querySelector(".ibox .ichat"), ".ib.cl"));
    apply();
  }
  function openPart(key) { if (ALL) return; if ((openBy[nav()] || "") !== key) toggle(key); var r = D.getElementById("calm-r-" + key); if (r) { r.focus(); r.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }
  list.addEventListener("click", function (e) { var r = e.target.closest(".calm-row"); if (r && list.contains(r)) toggle(r.getAttribute("data-for")); });
  shut.addEventListener("click", function () { var k = openBy[nav()]; openBy[nav()] = ""; save("calm-open", openBy); apply(); var r = k && D.getElementById("calm-r-" + k); if (r) r.focus(); });
  // ---- Dak: a new reply only lights a lamp on the tab and its row; nothing opens ----
  function dakLamp() {
    var a = D.querySelector('.le-nav a[data-nav="dak"]'); if (!a) return;
    var c = count(D.querySelector(".ibox .ichat"), ".ib.cl"), on = c > seenDak();
    a.toggleAttribute("data-calm-new", on);
  }
  // ---- the next-step card ----
  var SCR = { // tab guidance when nothing of his waits here: [verb-first step, why, button, what it opens]
    apps: ["Open the showcase", "Every app, live or in build", "Show apps", "apps"],
    walk: ["Walk today's path", "See what comes next", "Show path", "path"],
    pulse: ["Read today's pulse", "What changed lately", "Show pulse", "pulse"],
    plan: ["Check the master plan", "Steps done and steps next", "Show plan", "plan"],
    ideas: ["Write down one idea", "Saved at once, Claude answers", "Write", "dak-new"],
    you: ["Read the Constitution", "The rules ShivOps lives by", "Open it", "codex"],
    soul: ["Look at your Soulforge cards", "How you think and decide", "Show cards", "soul"],
    locked: ["See the demo", "Made-up data, same screens", "Open demo", "demo"],
    control: ["See your control room", "Everything Claude is doing", "Show", "you-list"],
    quests: ["See your quests", "Your list and your level", "Show", "move"]
  };
  var shown = "";
  function claudeOn() { var l = W.MGRLIVE && W.MGRLIVE.data, q = Q(); var t = l && l.task || (q && q.claude.filter(function (i) { return i.st === "~"; }).concat(q.claude)[0] || {}).t; return t ? words(plain(t), 6) : ""; }
  function drawCard() {
    var s = scr(), mine = (s === "control" || s === "quests") && Q(), w = waiting(), st, why, btn, act;
    if (mine && w.length) { st = words(w[0].t, 8); why = w[0].note ? words(w[0].note, 8) : "Waiting on you"; btn = "Show me"; act = s === "control" ? "you-list" : "move"; }
    else if (mine) { var c = claudeOn(); st = "Nothing needs you"; why = c ? "Claude is on: " + c : "Claude has it"; btn = "Show"; act = s === "control" ? "you-list" : "move"; }
    else { var g = SCR[s] || SCR.apps; st = g[0]; why = g[1]; btn = g[2]; act = g[3]; if (s === "apps" && OWN()) st = "Check your apps"; }
    var tell = s === "control", k = [s, st, why, btn, act, doneT, tell].join("|");
    if (k === shown) return; shown = k;
    card.replaceChildren();
    var mk = function (t, c, x) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    if (doneT) card.append(mk("p", "calm-done", doneT));
    var b = mk("button", "calm-go", btn); b.type = "button"; b.setAttribute("data-act", act);
    var acts = mk("div", "calm-acts"); acts.append(b);
    if (tell) { var t = mk("button", "calm-tell", "Just tell me"); t.type = "button"; t.setAttribute("aria-expanded", "false"); t.setAttribute("aria-controls", "calm-say"); acts.append(t); }
    card.append(mk("p", "calm-k", "Next step"), mk("h2", "calm-st", st), mk("p", "calm-why", why), acts);
    card.classList.toggle("calm-has-hero", tell); if (tell) card.prepend(hero);
  }
  // ---- cockpit (Control tab only): every closed row is a tile with an icon, a lamp, its one value and a small picture of it ----
  var NS = "http://www.w3.org/2000/svg";
  var svg = function (t, a) { var e = D.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); return e; };
  var ICON = { // 24x24 line icons, one stroke style
    ask: "M4 5h16v11H9l-5 4z", lights: "M12 3a6 6 0 0 1 3.5 10.9V17h-7v-3.1A6 6 0 0 1 12 3zM9.5 20h5", alerts: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
    move: "M12 3l8 9-8 9-8-9z", "cr-head": "M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5", tip: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
    today: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5", "you-list": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0", pipeline: "M6 6h.01M18 6h.01M12 18h.01M6 8v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8M12 12v4",
    mode: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", warn: "M12 3l10 18H2zM12 10v5M12 18h.01", built: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"
  };
  var LIM = /^(\d+(?:\.\d+)?)%?(?:@(\S+))?$/;
  function lim() { var q = W.MGRQ, m = q && q.status && String(q.status.s5h || "").match(LIM); if (!m) return null;
    var ms = m[2] ? new Date(m[2]) - new Date() : NaN, mi = Math.round(ms / 6e4);
    return { p: Math.round(Math.max(0, Math.min(100, +m[1]))), r: isNaN(ms) ? "" : ms <= 0 ? "reset due" : "resets in " + (mi < 60 ? mi + "m" : mi < 2880 ? Math.round(mi / 60) + "h" : Math.round(mi / 1440) + "d") }; }
  function ring(p, big) { var s = svg("svg", { viewBox: "0 0 36 36", "class": big ? "tl-ring big" : "tl-ring", "aria-hidden": "true" });
    s.append(svg("circle", { cx: 18, cy: 18, r: 15.9155, "class": "tl-track" }));
    if (p != null) s.append(svg("circle", { cx: 18, cy: 18, r: 15.9155, "class": "tl-arc", "stroke-dasharray": p + " 100", transform: "rotate(-90 18 18)", "data-lv": p >= 90 ? "bad" : p >= 70 ? "wait" : "" }));
    s.setAttribute("data-p", p == null ? "" : p); return s; }
  function setT(e, t) { if (e.textContent !== t) e.textContent = t; }
  function bump(e, sig) { var o = e.getAttribute("data-sig"); if (o === sig) return false; e.setAttribute("data-sig", sig);
    if (o != null) { e.classList.remove("tl-pulse"); void e.offsetWidth; e.classList.add("tl-pulse"); } return true; }
  function tiles() {
    if (scr() !== "control") return;
    [].forEach.call(list.querySelectorAll(".calm-row"), function (row) {
      if (!row.getClientRects().length) return;
      var key = row.getAttribute("data-for"), part = D.getElementById(row.getAttribute("aria-controls")), p = part ? partOf(part) : [];
      if (!row.querySelector(".tl-i")) { var ic = svg("svg", { viewBox: "0 0 24 24", "class": "tl-i", "aria-hidden": "true" }); ic.append(svg("path", { d: ICON[key] || "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" })); row.prepend(ic);
        var lp = D.createElement("i"); lp.className = "tl-lamp"; lp.setAttribute("aria-hidden", "true"); row.append(lp);
        var tv = D.createElement("span"); tv.className = "tl-v"; row.append(tv); var g = D.createElement("span"); g.className = "tl-g"; g.setAttribute("aria-hidden", "true"); row.append(g); }
      var lv = p[4] && part ? p[4](part) : "", L = row.querySelector(".tl-lamp");
      if (L.getAttribute("data-lv") !== lv) L.setAttribute("data-lv", lv);
      // the picture: a ring for a percent, a segmented bar for a count, a dot row for states; nothing when the row has no value
      var g = row.querySelector(".tl-g"), tv = row.querySelector(".tl-v"), v = row.querySelector(".calm-v").textContent, k = (v.match(/^\d+/) || [])[0], sig = "", t = "", draw = null;
      var dots = part && part.matches(".ms-bar") ? [].map.call(part.querySelectorAll("[data-lv]"), function (d) { return d.getAttribute("data-lv"); }) : null, l = part && part.querySelector(".cr-lim") ? lim() : null;
      if (l && k == null) { sig = "r" + l.p; t = l.p + "%"; draw = function () { g.replaceChildren(ring(l.p)); }; }
      else if (k != null) { sig = "b" + k; draw = function () { g.replaceChildren(); for (var i = 0; i < 5; i++) { var s = D.createElement("b"); if (i < Math.min(+k, 5)) s.className = "on"; g.append(s); } }; }
      else if (dots && dots.length) { sig = "d" + dots.join(); draw = function () { g.replaceChildren(); dots.slice(0, 8).forEach(function (d) { var s = D.createElement("i"); s.setAttribute("data-lv", d); g.append(s); }); }; }
      setT(tv, t); row.toggleAttribute("data-g", !!sig); if (t) row.setAttribute("aria-label", row.getAttribute("aria-label") + ", " + t);
      if (bump(row, sig)) { if (draw) draw(); else g.replaceChildren(); }
    });
  }
  // hero: the 5-hour session limit as one ring, or a quiet empty ring that says "no reading"
  var hero = D.createElement("div"); hero.className = "calm-hero"; hero.setAttribute("role", "img");
  function heroDraw() {
    if (scr() !== "control") return; var l = lim(), sig = l ? l.p + "|" + l.r : "none";
    if (!bump(hero, sig) && hero.firstChild) return;
    var w = D.createElement("div"); w.className = "calm-hero-r"; var nEl = D.createElement("span"); nEl.className = "calm-hero-n"; if (l) nEl.textContent = l.p + "%";
    w.append(ring(l ? l.p : null, true), nEl); var u = D.createElement("p"); u.className = "calm-hero-u"; u.textContent = l ? l.r || "5-hour" : "no reading";
    hero.replaceChildren(w, u); hero.setAttribute("aria-label", l ? "5-hour limit " + l.p + "% used" + (l.r ? ", " + l.r : "") : "5-hour limit: no reading");
  }
  // "Just tell me": ONE sentence from what the page already knows
  function sentence() {
    var c = claudeOn(), w = waiting(), bad = [];
    var ow = D.getElementById("ownwarn"); if (ow && ow.textContent.trim() && !ow.hidden) bad.push("some data could not load");
    var sv = W.MGRSTRIP && W.MGRSTRIP.state; if (OWN() && (sv === "late" || sv === "idle")) bad.push("Claude's heartbeat is old");
    var a = c ? "Claude is on " + c : "Claude has nothing running", b = w.length ? (w.length === 1 ? "one thing waits on you (" : w.length + " things wait on you, first (") + words(plain(w[0].t), 6) + ")" : "nothing waits on you";
    return (a + ", " + b + ", and " + (bad.length ? bad.join(" and ") : "nothing is broken")).replace(/[.!?]+/g, "") + ".";
  }
  card.addEventListener("click", function (e) {
    var g = e.target.closest(".calm-go");
    if (g) { var a = g.getAttribute("data-act");
      if (a === "demo") { location.href = "?demo"; return; }
      if (a === "codex") { var cx = D.querySelector(".cx-open"); if (cx) cx.click(); return; }
      return openPart(a); }
    var t = e.target.closest(".calm-tell");
    if (t) { var say = D.getElementById("calm-say");
      if (say) { say.remove(); t.setAttribute("aria-expanded", "false"); return; }
      say = D.createElement("p"); say.id = "calm-say"; say.className = "calm-say"; say.setAttribute("role", "status"); say.textContent = sentence();
      var x = D.createElement("button"); x.type = "button"; x.className = "calm-x"; x.textContent = "Close"; x.setAttribute("aria-label", "Close the summary");
      x.addEventListener("click", function () { say.remove(); t.setAttribute("aria-expanded", "false"); t.focus(); });
      say.append(" ", x); card.append(say); t.setAttribute("aria-expanded", "true"); }
  });
  // closure: a Done that went through says so in one line, then the card shows the next single step
  D.addEventListener("click", function (e) { var b = e.target.closest("[data-done]"); if (!b || !b.dataset.done) return;
    var id = b.dataset.done; setTimeout(function () { var nb = D.querySelector('#control [data-done="' + id + '"]') || b; if (/Sent/.test(nb.textContent)) { sent[id] = 1; var nx = waiting()[0]; doneT = "Done ✓ Claude ticks it next." + (nx ? " Now:" : " Nothing else waits."); apply(); } }, 900); }, true);
  // ---- wiring ----
  var mo = new MutationObserver(function () { apply(); });
  mo.observe(wrap, { childList: true, subtree: true }); mo.observe(D.body, { childList: true });
  ["mgr-tab", "mgr-queue", "mgr-queue-state"].forEach(function (ev) { D.addEventListener(ev, apply); });
  if (W.MGRLIVE && W.MGRLIVE.on) W.MGRLIVE.on(function () { apply(); });
  setInterval(apply, 6e4); // closed rows show data, never an age: at most one quiet refresh a minute
  W.CALM = { apply: apply, open: openPart, sentence: sentence, close: function () { shut.click(); } };
  apply();
  addEventListener("load", function () { apply(); setTimeout(apply, 300); });
})();
