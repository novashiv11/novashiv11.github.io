// Home: the World is the screen the app opens on, and the only way around it (no tab bar).
// world.js draws it; this file ties each place to a screen and to the number that screen itself shows, so the two can never disagree:
// HQ = the runners the cockpit lists, Quests = the queue control.js read (or the quest sample), Map = the stages the road uses, Dak = calm.js's unread count.
// It asks for nothing of its own: MGRDATA hands back the copy already loaded. The World stops drawing whenever another screen or a sheet is open.
(function () {
  var W = window, D = document, root = D.documentElement, box = D.getElementById("world"), back = D.getElementById("to-world"); if (!box || !W.WORLD || !W.TAB) return;
  var own = function () { return root.classList.contains("owner") && !(W.DEMO || {}).on; };
  var PLACES = [{ id: "hq", name: "HQ", at: [-1, -1] }, { id: "map", name: "Map", at: [0, -1] }, { id: "quests", name: "Quests", at: [0, 0] },
    { id: "dak", name: "Dak", at: [-1, 0] }, { id: "you", name: "Home", at: [1, 1], tone: "amber" }, { id: "codex", name: "Codex", at: [-2, -2], tone: "blue" }];
  // This file runs before the screens it takes its numbers from, so the World is there early. Until they have run (ready) the signs say Loading, never a number.
  var api = null, sig = {}, ready = D.readyState !== "loading", later = ""; if (!ready) PLACES.forEach(function (p) { if (!/^(you|codex)$/.test(p.id)) p.value = "Loading"; }); // these two never carry a number
  function put(id, v) { if (!ready) return; var p = PLACES.filter(function (x) { return x.id === id; })[0], k = JSON.stringify(v); if (sig[id] === k) return; sig[id] = k; Object.assign(p, v); if (api) api.set(id, v); W.dispatchEvent(new CustomEvent("mgr-world", { detail: { id: id, v: v } })); }
  function enter(id) { clearTimeout(stay); stay = setTimeout(function () { if (D.body.dataset.tab !== "world" || root.classList.contains("cx-on")) seen(id); }, 1000); if (id === "codex") { var c = D.querySelector(".cx-open"); if (c) c.click(); else if (!ready) later = id; return; } W.TAB(id, true); }
  // the places he has been to today (he stayed a second; a place opened by mistake and left at once does not count): the way back to one of them is short (world.js). Only the day and the names of the signs are kept, on this device
  var DAY = "mgr-wd-day", stay = 0, day = function () { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  function been() { try { var j = JSON.parse(localStorage.getItem(DAY) || "{}"); return j.d === day() && Array.isArray(j.p) ? j.p : []; } catch (e) { return []; } }
  function seen(id) { var l = been(); if (l.indexOf(id) < 0) try { localStorage.setItem(DAY, JSON.stringify({ d: day(), p: l.concat(id) })); } catch (e) {} }
  function sync() { // one rule for running: on the World, nothing open above it
    var show = D.body.dataset.tab === "world" && !D.body.classList.contains("le-modal") && !root.classList.contains("cx-on");
    if (show) unzoom();
    if (show && !api) { D.body.dataset.wd = ""; api = W.WORLD(box, { places: PLACES, onEnter: enter, known: function (id) { return been().indexOf(id) > -1; }, top: 74, bottom: 70, head: D.querySelector("header") }); var g = D.createElement("button"); g.type = "button"; g.className = "wd-new"; g.textContent = "Reshuffle"; g.onclick = function () { api.reseed(); }; box.append(g); }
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
  D.addEventListener("mgr-queue", quests); D.addEventListener("mgr-queue-state", quests); quests();
  var ck = D.getElementById("cockpit"), late = 0; if (ck) new MutationObserver(function () { clearTimeout(late); late = setTimeout(hq, 60); }).observe(ck, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); hq();
  map(); if (W.MGRSYNC && W.MGRSYNC.on) W.MGRSYNC.on(function () { setTimeout(map, 0); });
  if (!ready) D.addEventListener("DOMContentLoaded", function () { ready = true; hq(); quests(); map(); dak({ detail: W.LE_LETTERS }); if (later) { var id = later; later = ""; if (D.body.dataset.tab === "world") enter(id); } });
  // ---- the way back ----
  back.onclick = function () { if (W.LE.fromWorld) W.LE.back(1); W.TAB("world"); }; // the World at once; the step back only tidies the history
  // It slides away with its shelf while he scrolls down, and is back when he scrolls up, stops, reaches the end, tabs to it or opens another screen.
  var calm = W.matchMedia("(prefers-reduced-motion:reduce)"), lastY = W.scrollY, rest = 0, away = function (on) { back.classList.toggle("away", on); };
  W.addEventListener("scroll", function () { var y = W.scrollY, d = y - lastY, end = y + W.innerHeight >= root.scrollHeight - 8; lastY = y; clearTimeout(rest);
    if (d < 0 || y <= 0 || end || calm.matches || D.body.dataset.tab === "ideas" || D.activeElement === back) return away(false);
    if (d > 2) away(true); rest = setTimeout(function () { away(false); }, 250); }, { passive: true });
  back.addEventListener("focus", function () { away(false); }); D.addEventListener("mgr-tab", function () { away(false); });
  D.addEventListener("mgr-tab", sync); new MutationObserver(sync).observe(D.body, { attributes: true, attributeFilter: ["class"] }); new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["class"] });
  W.LEWORLD = { places: function () { return PLACES.map(function (p) { return Object.assign({}, p); }); }, // the map sheet shows the same places with the same numbers
     state: function () { return api ? api.state() : { on: false }; }, go: function (id) { if (api) api.go(id); } };
  sync();
})();
