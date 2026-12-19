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
  var today = new Date().toISOString().slice(0, 10);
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

  // ---------- places (the world) ----------
  var PL = [
    { id: "apps", ic: "📱", n: "App City", s: "Apps", c: 1, r: 1 },
    { id: "control", ic: "🎛", n: "HQ", s: "Control", c: 2, r: 1, priv: 1 },
    { id: "walk", ic: "🐾", n: "The Trail", s: "Path", c: 3, r: 1 },
    { id: "pulse", ic: "📡", n: "Radio Tower", s: "Pulse", c: 1, r: 2 },
    { id: "ideas", ic: "📮", n: "Post Office", s: "Dak", c: 2, r: 2, own: 1 },
    { id: "plan", ic: "🗺", n: "Archive", s: "Plan", c: 3, r: 2 }];
  var places = function () { return PL.filter(function (p) { return p.own ? own() : p.priv ? priv() : true; }); };
  var here = function () { return D.body.dataset.tab || "apps"; };
  var placeOf = function (id) { return PL.filter(function (p) { return p.id === id; })[0] || PL[0]; };

  // ---------- achievements (this device only) ----------
  var ACH = [["boots", "🥾", "Boots on", "Opened mission control"], ["map", "🗺", "Cartographer", "Opened the world map"],
    ["explorer", "🧭", "Explorer", "Visited every place"], ["quest", "⚔️", "First quest", "Finished a quest"],
    ["lv3", "⭐", "Level 3", "Reached level 3"], ["zero", "🧘", "Inbox zero", "Nothing waiting on you"], ["inspector", "🔍", "Inspector", "Opened 10 detail sheets"]];
  var got = get("mgr-ach", {});
  function unlock(id) {
    if (got[id]) return; var a = ACH.filter(function (x) { return x[0] === id; })[0]; if (!a) return;
    got[id] = today; put("mgr-ach", got); toast("🏆 Unlocked: " + a[2]); hud();
  }
  var seen = get("mgr-visited", []);
  function visit(id) {
    if (seen.indexOf(id) < 0) { seen.push(id); put("mgr-visited", seen); }
    if (places().every(function (p) { return seen.indexOf(p.id) > -1; })) unlock("explorer");
  }

  // ---------- XP: only for a Done that really went through (control.js shows "Sent ✓") ----------
  var xs = get("mgr-xp", { xp: 0, done: {} }); if (!xs.done) xs.done = {};
  var PER = 250, level = function () { return 1 + Math.floor(xs.xp / PER); };
  var worth = function (id) { return /^D-/.test(id) ? 150 : 100; };
  function claim(id) {
    if (!id || xs.done[id]) return; var lv = level();
    xs.done[id] = today; xs.xp += worth(id); put("mgr-xp", xs); toast("+" + worth(id) + " XP");
    if (level() > lv) setTimeout(function () { toast("⬆ Level " + level()); }, 900);
    unlock("quest"); if (level() >= 3) unlock("lv3"); render(); hud();
  }

  // ---------- data from the Control Room ----------
  var Q = null;
  var evs = function () { return (Q && Q.ev) || []; };
  function apps() {
    return [].map.call(D.querySelectorAll("#grid article.card"), function (c, i) {
      var p = c.querySelector(".pill"), a = c.querySelector("a.go");
      return { i: i, n: (c.querySelector("h2") || {}).textContent || "?", st: !p ? "" : p.classList.contains("up") ? "up" : p.classList.contains("down") ? "down" : p.classList.contains("soon") ? "soon" : "",
        url: a && /^https:\/\//.test(a.href) ? a.href : "" };
    });
  }
  function lims() {
    var s = (Q && Q.status) || {}, out = [];
    Object.keys(s).forEach(function (k) {
      if (!/^(used|s5h|wk[a-z0-9-]{1,20}|ctx)$/i.test(k)) return; var m = String(s[k]).match(/^(\d+(?:\.\d+)?)/); if (!m) return;
      var n = k === "used" ? "Week" : k === "s5h" ? "5-hour" : k === "ctx" ? "Context" : "Week " + k.slice(2);
      out.push({ k: k, n: n, p: Math.max(0, Math.min(100, +m[1])) });
    });
    return out;
  }
  var lvOf = function (p) { return p >= 90 ? "bad" : p >= 70 ? "warn" : "ok"; };
  function pills() {
    var a = apps().filter(function (x) { return x.st === "up" || x.st === "down" || x.st === ""; }), up = a.filter(function (x) { return x.st === "up"; }).length, dn = a.filter(function (x) { return x.st === "down"; }).length;
    var s = (Q && Q.status) || {}, g = String(s.gate || "").toLowerCase(), last = evs().filter(function (e) { return e.k === "pass" || e.k === "fail"; }).slice(-1)[0];
    var gate = /^(green|pass|ok)/.test(g) ? "ok" : /^(red|fail)/.test(g) ? "bad" : last ? (last.k === "pass" ? "ok" : "bad") : "warn";
    var run = Q ? Q.claude.filter(function (i) { return i.st === "~"; }).length : 0, jobs = Q ? Q.claude.length : 0;
    var L = lims().filter(function (x) { return x.k !== "ctx"; }), top = L.reduce(function (m, x) { return Math.max(m, x.p); }, -1);
    return [
      { id: "site", n: "SITE", v: dn ? dn + " down" : up ? up + " live" : "…", lv: dn ? "bad" : up ? "ok" : "warn" },
      { id: "gate", n: "GATE", v: gate === "ok" ? "green" : gate === "bad" ? "red" : "?", lv: gate },
      { id: "agents", n: "AGENTS", v: run + "/" + jobs, lv: run ? "ok" : jobs ? "warn" : "idle" },
      { id: "limits", n: "LIMITS", v: top < 0 ? "–" : top + "%", lv: top < 0 ? "idle" : lvOf(top) }];
  }
  function alerts() {
    var out = [], P = pills(), by = function (id) { return P.filter(function (x) { return x.id === id; })[0]; };
    if (by("site").lv === "bad") out.push({ lv: "bad", t: "🔴 " + by("site").v, go: "site" });
    if (by("gate").lv === "bad") out.push({ lv: "bad", t: "❌ Gate red", go: "gate" });
    lims().forEach(function (x) { if (x.k !== "ctx" && x.p >= 70) out.push({ lv: lvOf(x.p), t: "🔋 " + x.n + " " + x.p + "%", go: "limits" }); });
    (Q ? Q.dl : []).forEach(function (x) { var n = Math.round((new Date(x.d) - new Date(today)) / 864e5); if (n >= 0 && n <= 3) out.push({ lv: n <= 1 ? "bad" : "warn", t: "⏳ " + x.t + " " + (n ? n + "d" : "today"), go: "q:" + x.id }); });
    evs().filter(function (e) { return e.k === "fail" && e.d === today; }).forEach(function (e) { out.push({ lv: "bad", t: "❌ " + e.t, go: "gate" }); });
    return out;
  }
  function quests() {
    if (!Q) return [];
    var dl = Q.dl.filter(function (x) { return new Date(x.d) >= new Date(today); }).map(function (x) { return { id: x.id, t: x.t, note: "next: " + x.next, link: x.link, due: Math.round((new Date(x.d) - new Date(today)) / 864e5) }; });
    return Q.you.map(function (i) { return { id: i.id, t: i.t, note: i.note, link: i.link }; }).concat(dl);
  }
  var pct = function (i) { var m = String(i.note || "").match(/(\d+)\s*(?:of|\/)\s*(\d+)/); return m && +m[2] ? Math.round(100 * Math.min(+m[1], +m[2]) / +m[2]) : null; };

  // ---------- drill-in sheet ----------
  var sheet = null, back = null, prev = null, opens = get("mgr-sheets", 0);
  function close() { if (!sheet) return; sheet.remove(); back.remove(); sheet = back = null; D.body.classList.remove("ms-lock"); if (prev && prev.focus) prev.focus(); }
  function open(title, kids, kind) {
    close(); prev = D.activeElement;
    back = h("div", "ms-back", null, { "data-ms-close": "" });
    sheet = h("div", "ms-sheet", [h("div", "ms-grab", null, { "aria-hidden": "true" }), h("div", "ms-sh", [h("h3", "", title), btn("ms-x", "✕", { "aria-label": "Close", "data-ms-close": "" })]), h("div", "ms-sb", kids)],
      { role: "dialog", "aria-modal": "true", "aria-label": title, "data-kind": kind || "" });
    D.body.append(back, sheet); D.body.classList.add("ms-lock"); sheet.querySelector(".ms-x").focus();
    opens++; put("mgr-sheets", opens); if (opens >= 10) unlock("inspector");
    var y0 = null; sheet.addEventListener("touchstart", function (e) { y0 = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    sheet.addEventListener("touchend", function (e) { if (y0 !== null && e.changedTouches[0].clientY - y0 > 80) close(); y0 = null; }, { passive: true });
    return sheet;
  }
  var row = function (k, v, lv) { return h("li", "ms-r" + (lv ? " lv-" + lv : ""), [h("span", "", k), h("b", "ms-n", v)]); };
  var list = function (rows) { return h("ul", "ms-rl", rows.length ? rows : [h("li", "ms-r", h("span", "ms-dim", "none"))]); };
  var goBtn = function (place) { var p = placeOf(place); return btn("btn ms-go", [p.ic + " Go to " + p.s], { "data-travel": place }); };
  function detail(kind, arg) {
    if (kind === "site") return open("Site", [list(apps().map(function (a) { return row(a.n, a.st === "up" ? "LIVE" : a.st === "down" ? "DOWN" : a.st === "soon" ? "BUILD" : "…", a.st === "up" ? "ok" : a.st === "down" ? "bad" : "idle"); })), goBtn("apps")], "site");
    if (kind === "gate") return open("Gate", [list(evs().filter(function (e) { return e.k === "pass" || e.k === "fail"; }).slice(-6).reverse().map(function (e) { return row((e.k === "pass" ? "✅ " : "❌ ") + e.t, e.d === today ? "today" : e.d, e.k === "pass" ? "ok" : "bad"); })), goBtn("pulse")], "gate");
    if (kind === "agents") return open("Agents", [list(Q ? Q.claude.map(function (i) { var p = pct(i); return row((i.st === "~" ? "▶ " : "· ") + i.t, p != null ? p + "%" : i.st === "~" ? "RUN" : "QUEUE", i.st === "~" ? "ok" : "idle"); }) : [])], "agents");
    if (kind === "limits") return open("Limits", [list(lims().map(function (x) { return row(x.n, x.p + "%", lvOf(x.p)); })), h("p", "ms-dim", Q && Q.status.reset ? "reset " + Q.status.reset.replace("T", " ") : "")], "limits");
    if (kind === "lane") { var i = (Q ? Q.claude : []).filter(function (x) { return x.id === arg; })[0]; if (!i) return; var p = pct(i);
      return open(i.id, [h("p", "ms-big", i.t), list([row("state", i.st === "~" ? "RUNNING" : "QUEUED", i.st === "~" ? "ok" : "idle"), row("progress", p != null ? p + "%" : "–")]), i.note ? h("p", "ms-dim", i.note) : ""], "lane"); }
    if (kind === "quest") { var q = quests().filter(function (x) { return x.id === arg; })[0]; if (!q) return; var done = !!xs.done[q.id];
      return open("Quest " + q.id, [h("p", "ms-big", q.t), q.note ? h("p", "ms-dim", q.note) : "", list([row("reward", "+" + worth(q.id) + " XP", "ok"), row("status", done ? "DONE" : q.due != null ? "due " + (q.due ? q.due + "d" : "today") : "OPEN", done ? "ok" : "warn")]),
        h("div", "row", [q.link && !demo() && /^https:\/\//.test(q.link) ? h("a", "btn go", "Go ↗", { href: q.link, target: "_blank", rel: "noopener" }) : "", done ? "" : btn("btn ms-done", "Done ✓", { "data-claim": q.id })])], "quest"); }
    if (kind === "ship") { var e = evs()[arg]; if (!e) return; return open("Ship", [h("p", "ms-big", e.t), e.x ? h("p", "ms-dim", e.x) : "", list([row("when", e.d === today ? "today" : e.d)]), goBtn("pulse")], "ship"); }
    if (kind === "app") { var a = apps()[arg]; if (!a) return; var dd = district(a.n); return open(dd[1] + " " + dd[0] + " district", [h("p", "ms-dim", a.n), list([row("status", a.st === "up" ? "LIVE" : a.st === "down" ? "DOWN" : a.st === "soon" ? "BUILD" : "…", a.st === "up" ? "ok" : a.st === "down" ? "bad" : "idle")]),
      h("div", "row", [a.url ? h("a", "btn go", "Enter ↗", { href: a.url, target: "_blank", rel: "noopener" }) : "", goBtn("apps")])], "app"); }
    if (kind === "ach") return open("Achievements", [h("p", "ms-dim", Object.keys(got).length + "/" + ACH.length + " unlocked · this device"), h("ul", "ms-ach", ACH.map(function (a) { var on = !!got[a[0]];
      return h("li", on ? "on" : "", [h("span", "ms-ai", on ? a[1] : "🔒"), h("span", "", [h("b", "", a[2]), h("small", "", a[3])]), h("small", "ms-n", on ? got[a[0]] : "")], { "data-ach": a[0] }); }))], "ach");
    if (kind === "tile") return open(arg.n, [h("p", "ms-big ms-n", arg.v), arg.body || ""], "tile");
  }
  function mapSheet() {
    unlock("map");
    var at = here(), A = apps(), Qn = Q ? quests().filter(function (x) { return !xs.done[x.id]; }).length : null;
    var world = h("div", "ms-world", places().map(function (p) {
      var stat = p.id === "apps" ? A.filter(function (x) { return x.st === "up"; }).length + " live" : p.id === "control" && Qn != null ? Qn + " quests" : seen.indexOf(p.id) > -1 ? "visited" : "unexplored";
      var b = btn("ms-place" + (p.id === at ? " here" : ""), [h("span", "ms-pi", p.ic), h("b", "", p.n), h("small", "", p.s + " · " + stat), p.id === at ? h("i", "ms-pin", "📍") : ""], { "data-travel": p.id, "aria-label": "Travel to " + p.n + (p.id === at ? " (you are here)" : "") });
      b.style.gridColumn = p.c; b.style.gridRow = p.r; return b;
    }));
    // One Life Engine: every app is a district of the same city, named for the part of life it runs.
    var marks = h("div", "ms-dist", A.slice(0, 24).map(function (a) { var d = district(a.n);
      var b = btn("ms-d st-" + (a.st || "x"), [h("span", "ms-di", d[1]), h("b", "", d[0]), h("small", "", a.n)], { "data-app": a.i, "aria-label": d[0] + " district: " + a.n }); b.style.setProperty("--dc", d[2]); return b; }));
    open("World map", [btn("btn ms-trophy", "🏆 " + Object.keys(got).length + "/" + ACH.length + " achievements", { "data-ach-open": "" }), world, A.length ? h("p", "ms-dim", "Life Engine districts") : "", A.length ? marks : ""], "map");
  }
  var DIST = [[/lifeos|munshi/i, "Money", "💶", "#2fd16b"], [/nova/i, "Pack", "🐾", "#f5a524"], [/parivaar/i, "Family", "🏠", "#ff7aa8"], [/linework|oss/i, "Work", "🛠", "#5aa9ff"],
    [/road|bike/i, "Learn", "🎓", "#b48cff"], [/kissa/i, "Stories", "📖", "#ffd84d"], [/soul/i, "Mind", "🔮", "#8a7dff"]];
  function district(name) { var d = DIST.filter(function (x) { return x[0].test(name); })[0]; return d ? [d[1], d[2], d[3]] : ["Outskirts", "🧭", "#6b7380"]; }
  function travel(id) {
    close(); if (!W.TAB) return;
    var go = function () { W.TAB(id); };
    if (reduced()) { M.last = "instant"; return go(); }
    if (D.startViewTransition) { M.last = "vt"; D.startViewTransition(go); return; }
    M.last = "fallback"; go(); var w = D.querySelector(".wrap"); if (w) { w.classList.remove("ms-zoom"); void w.offsetWidth; w.classList.add("ms-zoom"); }
  }

  // ---------- HUD: minimap + level + trophies (fixed corner) ----------
  var hudEl = h("div", "ms-hud", null, { "aria-label": "HUD" }); D.body.appendChild(hudEl);
  function hud() {
    var at = here(), P = places(), cells = PL.map(function (p) { var vis = P.indexOf(p) > -1; return h("i", (p.id === at ? "on" : "") + (vis ? "" : " off"), null, { style: "grid-column:" + p.c + ";grid-row:" + p.r }); });
    var kids = [btn("ms-mini", [h("span", "ms-mg", cells), h("small", "", placeOf(at).s), priv() ? h("b", "ms-lvb ms-n", "LV" + level()) : ""], { "data-map": "", "aria-label": "Minimap: you are at " + placeOf(at).n + (priv() ? ", level " + level() : "") + ". Open world map" })];
    hudEl.replaceChildren.apply(hudEl, kids);
  }

  // ---------- the mission block (owner + demo only) ----------
  var root = null, more = false;
  function render() {
    if (!Q || !priv()) { if (root) root.hidden = true; return; }
    if (!root) { var cr = D.getElementById("control"); if (!cr) return; root = h("section", "ms", null, { id: "mission", "data-sec": "control", "aria-label": "Mission control" }); cr.before(root); unlock("boots"); }
    root.hidden = false;
    var P = pills(), A = alerts(), QS = quests(), open_ = QS.filter(function (x) { return !xs.done[x.id]; }), lanes = Q.claude.slice(0, 6), lv = level(), into = xs.xp % PER;
    var ev = evs(), ships = ev.map(function (e, i) { return [e, i]; }).filter(function (r) { return r[0].k === "ship"; }).slice(-10).reverse();
    if (!ships.length) ships = ev.map(function (e, i) { return [e, i]; }).slice(-6).reverse();
    if (!open_.length) unlock("zero");
    var bar = h("div", "ms-bar", P.map(function (p) { return btn("ms-p", [h("i"), h("small", "", p.n), h("b", "ms-n", p.v)], { "data-pill": p.id, "data-lv": p.lv, "aria-label": p.n + " " + p.v }); }), { role: "group", "aria-label": "Status" });
    var al = h("div", "ms-al", A.length ? A.map(function (a) { return btn("ms-a", a.t, { "data-alert": a.go, "data-lv": a.lv }); }) : [h("span", "ms-a ms-clear", "✓ all clear")], { role: "group", "aria-label": "Alerts" });
    var move = h("div", "ms-move", [h("div", "ms-hd", [h("h3", "", "▶ YOUR MOVE"), h("span", "ms-lv", [h("b", "ms-n", "LV " + lv), h("span", "ms-xb", h("i", "", null, { style: "width:" + Math.round(100 * into / PER) + "%" })), h("small", "ms-n", into + "/" + PER + " XP")])]),
      QS.length ? h("ol", "ms-ql", QS.filter(function (q, n) { return more || n < 4; }).map(function (q) { var d = !!xs.done[q.id];
        return h("li", "", btn("ms-q" + (d ? " done" : ""), [h("span", "ms-id ms-n", /^D-/.test(q.id) ? "⏳" : q.id), h("span", "ms-qt", q.t), h("small", "ms-n ms-xp", d ? "✓" : q.due != null ? (q.due ? q.due + "d" : "now") + " · +" + worth(q.id) : "+" + worth(q.id))], { "data-quest": q.id })); })) : h("p", "ms-dim", "🎉 0 quests"),
      QS.length > 4 ? btn("ms-more", more ? "Show less" : "+" + (QS.length - 4) + " more quests", { "data-more": "", "aria-expanded": String(more) }) : ""]);
    var ln = h("div", "ms-lanes", [h("div", "ms-hd", [h("h3", "", "⚙ AGENT LANES"), h("small", "ms-n", Q.claude.filter(function (i) { return i.st === "~"; }).length + " run · " + Q.claude.length + " total")]),
      lanes.length ? h("ol", "ms-ll", lanes.map(function (i) { var p = pct(i), run = i.st === "~";
        return h("li", "", btn("ms-l" + (run ? " run" : ""), [h("span", "ms-id ms-n", i.id), h("span", "ms-qt", i.t), h("span", "ms-pb" + (run && p == null ? " ind" : ""), h("i", "", null, { style: "width:" + (p != null ? p : run ? 100 : 0) + "%" })), h("small", "ms-n", p != null ? p + "%" : run ? "RUN" : "QUE")], { "data-lane": i.id })); })) : h("p", "ms-dim", "idle")]);
    var items = function (dup) { return ships.map(function (r) { return btn("ms-s", [h("span", "", r[0].k === "ship" ? "🚀" : "•"), r[0].t, h("small", "ms-n", r[0].d === today ? "today" : r[0].d)], dup ? { "data-ship": r[1], "aria-hidden": "true", tabindex: "-1" } : { "data-ship": r[1] }); }); };
    var tick = h("div", "ms-tick", [h("span", "ms-tl", "SHIPS"), h("div", "ms-tw", h("div", "ms-tt" + (ships.length > 2 && !reduced() ? " run" : ""), items(false).concat(ships.length > 2 && !reduced() ? items(true) : []), { style: "--n:" + ships.length }))], { "aria-label": "Ship ticker" });
    root.replaceChildren(bar, al, h("div", "ms-grid", [move, ln]), ships.length ? tick : "");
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
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("#control .cr-k > div")) { e.preventDefault(); tile(e.target); }
  });
  // Control Room number tiles are tappable too.
  function tile(el) {
    if (!Q) return; var i = [].indexOf.call(el.parentNode.children, el), n = (el.querySelector("small") || {}).textContent || "", v = (el.querySelector("b") || {}).textContent || "";
    if (el.classList.contains("cr-tok")) return detail("limits");
    var body = i === 0 ? list(evs().filter(function (e) { return e.d === today; }).map(function (e) { return row(e.t, e.k); })) : i === 1 ? list(Q.claude.map(function (c) { return row(c.t, c.st === "~" ? "RUN" : "QUE", c.st === "~" ? "ok" : "idle"); })) :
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
  if (grid) new MutationObserver(function () { if (gp || !root || root.hidden) return; gp = requestAnimationFrame(function () { gp = 0;
    var s = root.querySelector("[data-pill=site]"), p = pills()[0]; if (!s) return; s.setAttribute("data-lv", p.lv); s.setAttribute("aria-label", p.n + " " + p.v); s.querySelector("b").textContent = p.v;
  }); }).observe(grid, { childList: true, subtree: true });

  D.addEventListener("mgr-queue", function (e) { Q = e.detail; render(); });
  D.addEventListener("mgr-tab", function (e) { visit(e.detail); hud(); });
  if (RM && RM.addEventListener) RM.addEventListener("change", render);
  if (W.MGRQ !== undefined) Q = W.MGRQ;
  visit(here()); hud(); render();
})();
