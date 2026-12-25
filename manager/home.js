// Home: the World is the screen the app opens on, and the only way around it (no tab bar).
// world.js draws it; this file ties each place to a screen and to the number that screen itself shows, so the two can never disagree:
// HQ = the runners the cockpit lists, Quests = the queue control.js read (or the quest sample), Map = the stages the road uses, Dak = calm.js's unread count.
// It asks for nothing of its own: MGRDATA hands back the copy already loaded. The World stops drawing whenever another screen or a sheet is open.
(function () {
  var W = window, D = document, root = D.documentElement, box = D.getElementById("world"), back = D.getElementById("to-world"); if (!box || !W.WORLD || !W.TAB) return;
  var own = function () { return root.classList.contains("owner") && !(W.DEMO || {}).on; };
  // every place of the one list (shell.js); Soulforge stands here for its owner only
  var PLACES = W.LE.PLACES.filter(function (p) { return p.id !== "soul" || own(); }).map(function (p) { return { id: p.w, screen: p.id, name: p.n, door: p.door, at: p.at, value: p.w === "you" ? "About you" : "", tone: { you: "amber", codex: "blue", soul: "blue" }[p.w] }; });
  // the number keys 1 to 5 open the five doors of Home; the rooms inside them (C221) have no sign out here
  var KEYS = ["quests", "hq", "dak", "apps", "you"], rank = function (p) { var i = KEYS.indexOf(p.id); return i < 0 ? 9 : i; }; PLACES.sort(function (a, b) { return rank(a) - rank(b); });
  var SILENT = /^(you|codex|plan|pulse|walk|soul|apps)$/; // signs that carry no number, or get one only once it is known
  // This file runs before the screens it takes its numbers from, so the World is there early. Until they have run (ready) the signs say Loading, never a number.
  var api = null, sig = {}, ready = D.readyState !== "loading", later = ""; if (!ready) PLACES.forEach(function (p) { if (!SILENT.test(p.id)) p.value = "Loading"; }); // these two never carry a number
  function put(id, v) { if (!ready) return; var p = PLACES.filter(function (x) { return x.id === id; })[0], k = JSON.stringify(v); if (sig[id] === k) return; sig[id] = k; Object.assign(p, v); if (api) api.set(id, v); W.dispatchEvent(new CustomEvent("mgr-world", { detail: { id: id, v: v } })); }
  function enter(id) { clearTimeout(stay); stay = setTimeout(function () { if (D.body.dataset.tab !== "world" || root.classList.contains("cx-on")) seen(id); }, 1000); if (id === "codex") { var c = D.querySelector(".cx-open"); if (c) c.click(); else if (!ready) later = id; return; } W.TAB(PLACES.filter(function (p) { return p.id === id; })[0].screen); } // a sign opens exactly the screen it names
  // the places he has been to today (he stayed a second; a place opened by mistake and left at once does not count): the way back to one of them is short (world.js). Only the day and the names of the signs are kept, on this device
  var DAY = "mgr-wd-day", stay = 0, day = function () { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  function been() { try { var j = JSON.parse(localStorage.getItem(DAY) || "{}"); return j.d === day() && Array.isArray(j.p) ? j.p : []; } catch (e) { return []; } }
  function seen(id) { var l = been(); if (l.indexOf(id) < 0) try { localStorage.setItem(DAY, JSON.stringify({ d: day(), p: l.concat(id) })); } catch (e) {} }
  function sync() { // one rule for running: on the World, nothing open above it
    var show = D.body.dataset.tab === "world" && !D.body.classList.contains("le-modal") && !root.classList.contains("cx-on") && !root.classList.contains("core-on");
    if (show) unzoom();
    if (show && !api) { D.body.dataset.wd = ""; api = W.WORLD(box, { places: PLACES.filter(function (p) { return p.door; }), onEnter: enter, known: function (id) { return been().indexOf(id) > -1; }, top: 74, bottom: 70, head: D.querySelector("header") }); }
    else if (api) api[show ? "play" : "pause"]();
  }
  // World: a page zoom made on a reading screen cannot be undone here (the World takes the pinch for itself), so it is let go on the way in.
  function unzoom() { var v = W.visualViewport, m = D.querySelector("meta[name=viewport]"); if (!v || v.scale < 1.02 || !m || m._t) return; var c = m.content; m.content = c + ", maximum-scale=1"; m._t = setTimeout(function () { m.content = c; m._t = 0; }, 400); }
  // ---- the numbers ----
  function hq() { var c = D.getElementById("cockpit"); if (!c) return; var n = c.querySelectorAll("[data-testid=ck-chip]").length, old = c.querySelector("[data-testid=ck-heard]"), gate = c.querySelector("[data-testid=ck-gate]");
    if (own() && c.querySelector("[data-ck-off=on]")) return put("hq", { value: "Not loaded", n: 0, tone: "quiet" }); var bad = gate && gate.classList.contains("ck-bad"), ok = gate && gate.classList.contains("ck-ok") && !gate.classList.contains("ck-stale");
    put("hq", old ? { value: old.textContent.trim(), n: 0, tone: "amber" } : { value: bad ? "Tests fail" : n ? n + " building" : "Quiet", n: n, tone: bad ? "red" : ok ? "green" : n ? "blue" : "quiet" }); }
  function quests() { var s = W.MGRQSTATE || {}, y = own() || W.MGRQ ? W.MGRQ && W.MGRQ.you : ((W.MGRPROJ || {}).SAMPLE || {}).you; // the demo ticks its moves off too
    if (own() && !y) return put("quests", { value: s.why && s.why !== "not loaded yet" ? "Not loaded" : "Loading", n: 0, tone: "quiet" });
    var n = (y || []).length; put("quests", { value: n ? n + (n === 1 ? " needs you" : " need you") : "All clear", n: n, tone: n ? "pink" : "quiet" }); }
  function map() { if (!own()) return stage((W.MGRMAP || {}).SAMPLE); if (W.MGRDATA) W.MGRDATA("stages.json").then(stage, function () { put("map", { value: "Not loaded", n: 0, tone: "quiet" }); }); }
  function stage(j) { var l = j && j.stages; if (!l || !l.length) return; var i = 0; l.forEach(function (x, k) { if (x.here) i = k; }); put("map", { value: "Stage " + (i + 1) + " of " + l.length, n: i, of: l.length, tone: "blue" }); }
  function dak(e) { var n = e && e.detail || 0, F = W.MGRFRESH; if (own() && !n && F && F.missed && (F.missed("dak") || !F.at("dak"))) return put("dak", { value: F.missed("dak") ? "Not loaded" : "Loading", n: 0, tone: "quiet" }); // no letters is only said after a good read
    put("dak", { value: n ? n + (n === 1 ? " letter" : " letters") : "No new letters", n: n, tone: n ? "amber" : "quiet" }); }
  D.addEventListener("mgr-fresh", function (e) { if (e.detail === "dak") dak({ detail: W.LE_LETTERS }); }); D.addEventListener("mgr-data", function (e) { if (e.detail.name === "stages.json" && !e.detail.err) map(); });
  D.addEventListener("le-letters", dak); dak({ detail: W.LE_LETTERS });
  // ---- one flow (C221): the one next thing that waits for him stands at the foot of every screen, Home too. A tap opens it, answered or done brings the one after it ----
  var bar = D.createElement("button"), bk = D.createElement("small"), bt = D.createElement("b"), bg = D.createElement("i"), first = null, job = null, free = null; bar.type = "button"; bar.id = "le-next"; bar.className = "le-next"; bar.dataset.testid = "le-next";
  var bw = D.createElement("span"); bw.append(bk, bt); bt.className = "nx-t"; bk.className = "nx-k"; bar.append(bw, bg); back.before(bar);
  function list() { return own() ? (W.MGRQ && W.MGRQ.you || null) : W.MGRQ && W.MGRQ.you || ((W.MGRPROJ || {}).SAMPLE || {}).you || null; }
  function left() { var l = list(); return l && l.filter(function (x) { return !(W.MGRSENT || {})[x.id]; }); }
  function heard(s) { var at = own() && +new Date(s.dataAt || s.at || 0), m = at ? Math.max(0, Math.floor((Date.now() - at) / 6e4)) : 0; bar.toggleAttribute("data-old", m >= 360); return at ? " · " + (m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.floor(m / 60) + "h ago" : Math.floor(m / 1440) + "d ago") : ""; } // the list it is read from has an age, and says it
  function next() { var l = left(), s = W.MGRQSTATE || {}, lost = !l && own() && s.why && s.why !== "not loaded yet"; first = l && l[0] || null; bar.dataset.st = first ? "you" : l ? "clear" : "wait";
    bk.textContent = first ? (first.by ? "By " + new Date(first.by + "T12:00").toLocaleDateString("en-IE", { weekday: "short", day: "numeric", month: "short" }).replace(",", "") : "Next for you") + (l.length > 1 ? " · 1 of " + l.length : "") + heard(s) : l ? "Nothing needs you" : lost ? "Not loaded" : "Loading"; bt.textContent = first ? W.LE.move(first) : l ? "Claude is on it" : lost ? "It tries again by itself" : "Your next step";
    bg.textContent = first ? "Do it" : "Plan"; job = W.TODAY && W.TODAY.card(l) || null; free = !job && W.TODAY && W.TODAY.rest() || null; bar.toggleAttribute("data-td", !!(job || free)); // Today (C264): one real job a day, prepared; the list behind it stays in Plan
    if (job) { bar.dataset.st = "you"; bk.textContent = "Today" + (job.min ? " \u00b7 " + W.TODAY.time(job.min) : ""); bt.textContent = job.t; bg.textContent = "Do it"; } else if (free) { bar.dataset.st = "clear"; bk.textContent = free.k; bt.textContent = free.t; bg.textContent = "Plan"; }
    bar.setAttribute("aria-label", bk.textContent + ": " + bt.textContent + ". " + (job || first && !free ? "Open it" : "Open the plan")); }
  D.addEventListener("mgr-today", next);
  bar.onclick = function () { if (job) return W.TODAY.open(job); if (free) return W.TAB("quests"); if (first && W.COCKPIT && W.COCKPIT.decide) W.COCKPIT.decide(first.id); else W.TAB("quests"); };
  W.LENEXT = { after: function (id) { var l = left(); return l && l.filter(function (x) { return x.id !== id; })[0] || null; }, open: function (id) { W.COCKPIT.decide(id); } };
  D.addEventListener("mgr-queue", next); D.addEventListener("mgr-queue-state", next); D.addEventListener("DOMContentLoaded", next); setInterval(function () { if (!D.hidden) next(); }, 3e4); next();
  D.addEventListener("mgr-queue", quests); D.addEventListener("mgr-queue-state", quests); quests();
  var ck = D.getElementById("cockpit"), late = 0; if (ck) new MutationObserver(function () { clearTimeout(late); late = setTimeout(hq, 60); }).observe(ck, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); hq();
  map(); if (W.MGRSYNC && W.MGRSYNC.on) W.MGRSYNC.on(function () { setTimeout(map, 0); });
  if (!ready) D.addEventListener("DOMContentLoaded", function () { ready = true; hq(); quests(); map(); dak({ detail: W.LE_LETTERS }); if (later) { var id = later; later = ""; if (D.body.dataset.tab === "world") enter(id); } });
  // Apps = the pages the list itself shows as live
  var grid = D.getElementById("grid"), wait = 0; function apps() { var n = grid.querySelectorAll(".pill.up").length; put("apps", { value: n ? n + " live" : "Your apps", n: n, tone: "quiet" }); }
  if (grid) { new MutationObserver(function () { clearTimeout(wait); wait = setTimeout(apps, 60); }).observe(grid, { childList: true, subtree: true }); apps(); }
  // ---- Nearby: at the end of every screen the places that belong with it, with the number they carry in the World ----
  var row = D.querySelector(".journey"), all = W.LE.PLACES;
  function nearby() { if (!row) return; var at = all.filter(function (p) { return p.id === D.body.dataset.tab; })[0], n = at ? at.near : [];
    [].forEach.call(row.querySelectorAll("a[data-tab]"), function (a) { var i = n.indexOf(a.dataset.tab), p = PLACES.filter(function (x) { return x.screen === a.dataset.tab; })[0], s = a.querySelector("small");
      a.classList.toggle("nr", i > -1 && !!p); a.style.order = i; var nm = a.querySelector("span"), pl = all.filter(function (x) { return x.id === a.dataset.tab; })[0]; if (nm && pl) nm.textContent = pl.n; // one name per place, from the one list
      if (!s) { s = D.createElement("small"); a.append(s); } s.textContent = p && p.value || ""; });
    var dm = row.querySelector('a[href="?demo"]'); if (dm && (W.DEMO || {}).on) dm.remove(); // he is in it already
    if (W.LE.segs) W.LE.segs(); }
  D.addEventListener("mgr-tab", nearby); W.addEventListener("mgr-world", nearby); nearby();
  // ---- the way back ----
  back.onclick = function () { var n = W.LE.depth(); if (n) W.LE.back(n); W.TAB("world"); }; // the World at once; the steps back only tidy the history
  // It slides away with its shelf while he scrolls down, and is back when he scrolls up, stops, reaches the end, tabs to it or opens another screen.
  var calm = W.matchMedia("(prefers-reduced-motion:reduce)"), lastY = W.scrollY, rest = 0, away = function (on) { back.classList.toggle("away", on); bar.classList.toggle("away", on); };
  W.addEventListener("scroll", function () { var y = W.scrollY, d = y - lastY, end = y + W.innerHeight >= root.scrollHeight - 8; lastY = y; clearTimeout(rest);
    if (d < 0 || y <= 0 || end || calm.matches || D.body.dataset.tab === "ideas" || D.activeElement === back || D.activeElement === bar) return away(false);
    if (d > 2) away(true); rest = setTimeout(function () { away(false); }, 250); }, { passive: true });
  [back, bar].forEach(function (b) { b.addEventListener("focus", function () { away(false); }); }); D.addEventListener("mgr-tab", function () { away(false); });
  // ---- the top of every page (C229): the same number and the same toy as the block on Home, so both always agree. A room inside a door says its own number ----
  var top = D.createElement("div"), tv = D.createElement("p"), hd = D.querySelector("header"), WORD = { plan: "Every step", walk: "How ShivOps was built", pulse: "What just happened", soul: "What it knows", you: "About you", apps: "Your apps", road: "The road" }; top.className = "pt"; top.dataset.testid = "pt"; tv.className = "bk-v"; hd.append(top);
  // the rooms inside this door stand at the top of its page, one tap away (C262: Steps was two and a half screens down)
  var rooms = D.createElement("nav"); rooms.className = "pt-r"; rooms.setAttribute("aria-label", "Inside this place");
  function inside(t) { var L = all.filter(function (x) { return x.up === t && row && row.querySelector('a[data-tab="' + x.id + '"]:not([hidden])'); }); rooms.hidden = !L.length;
    rooms.replaceChildren.apply(rooms, L.map(function (x) { var a = D.createElement("a"); a.href = "#" + x.id; a.dataset.tab = x.id; a.textContent = x.n; return a; })); }
  // Path is one big drawing itself: it needs no small one above it
  function crown() { var t = D.body.dataset.tab, pl = all.filter(function (x) { return x.id === t; })[0]; top.hidden = t === "world" || !pl; if (top.hidden) return; var me = PLACES.filter(function (p) { return p.screen === t; })[0], v = me && me.value || WORD[t] || "", up = all.filter(function (x) { return x.id === (pl.up || t); })[0], k = up.w + "|" + v; if (top.dataset.k === k) return; top.dataset.k = k; W.WORLDSAY(tv, v); inside(t); top.replaceChildren(tv, t !== "walk" && W.WORLDART(up.w) || "", rooms); }
  D.addEventListener("mgr-tab", crown); W.addEventListener("mgr-world", crown); crown();
  D.addEventListener("mgr-tab", sync); new MutationObserver(sync).observe(D.body, { attributes: true, attributeFilter: ["class"] }); new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["class"] });
  W.LEWORLD = { places: function () { return PLACES.map(function (p) { return Object.assign({}, p); }); }, // the map sheet shows the same places with the same numbers
     state: function () { return api ? api.state() : { on: false }; }, go: function (id) { if (api) api.go(id); } };
  sync();
})();
