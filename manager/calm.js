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
    [".engine", "pipeline", "Idea to live"],
    [".mode", "mode", "Who is viewing"],
    ["#ownwarn", "warn", "Not loaded", function (e) { return Object.keys({ plan: 1, pulse: 1 }).filter(function (k) { return e.querySelector('[data-warn="' + k + '.json"]'); }).join(" and "); }, function (e) { return e.textContent.trim() ? "bad" : ""; }],
    ["#ask", "ask", "Ask"],
    ["#how-built", "built", "How it’s built"],
    ["#mission>.ms-bar", "lights", "Status lights", null, function (e) { return e.querySelector(".bad,.down,[data-lv=bad]") ? "bad" : ""; }],
    ["#mission>.ms-fresh", "lights-age", "", null, null, "lights"],
    ["#mission>.ms-al", "alerts", "Alerts", function (e) { var k = count(e, ".ms-a:not(.ms-clear)"); return k ? n(k, "alerts") : "all clear"; }, function (e) { return !count(e, ".ms-a:not(.ms-clear)") ? "" : e.querySelector("[data-lv=red],[data-lv=bad]") ? "bad" : "wait"; }],
    ["#mission>.ms-grid", "move", "Your move", function () { return n(waiting().length, "waiting"); }, function () { return waiting().length ? "wait" : ""; }],
    ["#mission>.ms-tick", "ships", "Last ships"],
    ["#control>h2", "cr-head", "Refresh and info"],
    ["#control>.tip", "tip", "Tip of the day"],
    ["#control>.cr-top", "today", "Today", function (e) { var q = Q(); return q ? n(q.dl.length, "dates") : ""; }],
    ["#control>.inote", "today-note", "", null, null, "today"],
    ["#control>.cr-bot", "you-list", "Only you", function () { return n(waiting().length, "waiting"); }, function () { return waiting().length ? "wait" : ""; }],
    ["#control>.cr-wait", "claude-wait", "Waiting", function (e) { return n(count(e, "li"), "jobs"); }],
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
    [".doo-door", "doodle", "Doodle"],
    [".tools", "find", "Find and filter"],
    ["details.stk:not(.how)", "stack", "Stack"],
    ["#grid", "apps", "Apps list", function (e) { return n(count(e, "article.card"), "apps"); }],
    ["#appsMore", "share", "Share and new"]
  ];
  var COMPOSITE = "#mission,#control,#control>.cr-x";
  // game screens (Dak post office, You character sheet) are the screen itself, like the cockpit: never folded into rows, no next-step card
  var GAME = "#ideas,#you", GAMES = { ideas: 1, you: 1 };
  var SOLO = { path: 1, pulse: 1, plan: 1, soul: 1, apps: 1, doodle: 1 }; // the one thing its screen is for: always open, never a closed row on an empty page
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
  var ck = D.getElementById("cockpit"), qs = D.getElementById("qst"); // the cockpit (cockpit.js) and the quest board (projects.js) are screens themselves: always open, right under the header, never a row
  function hoist() { // every other child of the page goes into the list, in its own order
    if (ck && head.nextElementSibling !== ck) head.after(ck);
    if (qs && (ck || head).nextElementSibling !== qs) (ck || head).after(qs);
    [].slice.call(wrap.children).forEach(function (c) { if (c !== head && c !== foot && c !== card && c !== list && c !== ck && c !== qs && !c.classList.contains("journey") && !c.classList.contains("calm-row")) list.insertBefore(c, shut); });
    
    var j = wrap.querySelector(":scope>.journey"); if (j && list.nextElementSibling === j) j = null; if (j) list.after(j); var last = wrap.querySelector(":scope>.journey") || list; if (foot && last.lastElementChild !== foot) last.append(foot); // the footer is the last thing on a page, never between a screen and its doors; the doors to nearby screens close every page, Control too (its list is folded away)
    var tail = TAIL.map(function (s) { return list.querySelector(":scope>" + s); }).filter(Boolean), cur = [].slice.call(list.children).filter(function (c) { return c !== shut && c !== foot && c !== j && !c.classList.contains("calm-row"); }).slice(-tail.length);
    if (tail.some(function (e, i) { return cur[i] !== e; })) tail.forEach(function (e) { var r = e.previousElementSibling; if (r && r.classList.contains("calm-row")) list.insertBefore(r, shut); list.insertBefore(e, shut); });
  }
  var uid = 0;
  function units() {
    var out = [];
    function scan(p) { [].forEach.call(p.children, function (c) {
      if (c === shut || c === foot || c.id === "road" || c.classList.contains("calm-row") || c.classList.contains("journey") || c.classList.contains("nudge") || c.classList.contains("ck-lead") || c.tagName === "SCRIPT" || c.tagName === "STYLE") return;
      if (c.matches(GAME) || c.id === "le-soon") return; // the visitor Dak placeholder is never folded into a row (owner: hidden; visitor: the sample post office replaces it)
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
    var nm = typeof p[2] === "function" ? p[2](el) : p[2], v = p[3] ? p[3](el) : "", lv = p[4] ? p[4](el) : "";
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
        var solo = !!SOLO[key], open = all || solo || (f ? f === on : key === on); if (row) row.classList.toggle("calm-solo", solo);
        if (el.tagName === "DETAILS" && open && !all && !el.open && !f) el.open = true; // only a part he opened; with every part showing, folds keep their own state (no tall block appears under a reader)
        if (open) el.removeAttribute("data-calm"); else if (el.getAttribute("data-calm") !== "shut") el.setAttribute("data-calm", "shut");
        if (row) { if (row.getAttribute("aria-expanded") !== String(open)) row.setAttribute("aria-expanded", String(open)); if (open && !solo && !row.hasAttribute("data-empty") && row.getClientRects().length) any = true; }
      });
      shut.hidden = all || !any;
      dakLamp(); drawCard();
    } finally { busy = false; }
  }
  function toggle(key) {
    var cur = openBy[nav()] || ""; openBy[nav()] = cur === key ? "" : key; save("calm-open", openBy);
    if (key === "dak" && openBy[nav()] === "dak") save("calm-dak-seen", count(D.querySelector(".ibox .ichat"), LET));
    apply();
  }
  function openPart(key) { if (ALL) return; if ((openBy[nav()] || "") !== key) toggle(key); var r = D.getElementById("calm-r-" + key); if (r) { r.focus(); r.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }
  list.addEventListener("click", function (e) { var r = e.target.closest(".calm-row"); if (r && list.contains(r)) toggle(r.getAttribute("data-for")); });
  shut.addEventListener("click", function () { var k = openBy[nav()]; openBy[nav()] = ""; save("calm-open", openBy); apply(); var r = k && D.getElementById("calm-r-" + k); if (r) r.focus(); });
  // ---- Dak: a new reply only shows on the post office in the World and lights its row; nothing opens ----
  var LET = ".dk-hole:not([data-old]) .ib.cl"; // letters he fetched with "Older letters" are not news
  function dakLamp() {
    var c = count(D.querySelector(".ibox .ichat"), LET); if (scr() === "ideas" && c > seenDak()) save("calm-dak-seen", c); // on the Dak screen every reply is in sight: seen
    var fresh = Math.max(0, c - seenDak()); if (W.LE_LETTERS === fresh) return; // the post office in the World shows them
    W.LE_LETTERS = fresh; D.dispatchEvent(new CustomEvent("le-letters", { detail: fresh }));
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
    card.hidden = !!GAMES[s];
    var tell = s === "control", k = [s, st, why, btn, act, doneT, tell].join("|");
    if (k === shown) return; shown = k;
    card.replaceChildren();
    var mk = function (t, c, x) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    if (doneT) card.append(mk("p", "calm-done", doneT));
    var b = mk("button", "calm-go", btn); b.type = "button"; b.setAttribute("data-act", act);
    var acts = mk("div", "calm-acts"); acts.append(b);
    if (tell) { var t = mk("button", "calm-tell", "Just tell me"); t.type = "button"; t.setAttribute("aria-expanded", "false"); t.setAttribute("aria-controls", "calm-say"); acts.append(t); }
    card.append(mk("p", "calm-k", "Next step"), mk("h2", "calm-st", st), mk("p", "calm-why", why), acts);
  }
  // "Just tell me": ONE sentence from what the page already knows
  function sentence() {
    var c = claudeOn(), w = waiting(), bad = [];
    var ow = D.getElementById("ownwarn"); if (ow && ow.textContent.trim() && !ow.hidden) bad.push("some data could not load");
    var sv = W.MGRSTRIP && W.MGRSTRIP.state; if (OWN() && (sv === "late" || sv === "idle")) bad.push("Claude not seen lately");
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
