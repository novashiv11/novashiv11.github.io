// Near-live sync (C58) + freshness everywhere (C57).
// 1) MGRFRESH: one 1s timer paints every [data-age-of="name"] node with "updated 12s ago" (seconds, then minutes), read from
//    the real fetch time of that data (loaders call MGRFRESH.mark(name)). Amber after 60s without a successful check,
//    "stale" after 5 min. Fixed width + tabular numbers (ui.css), no animation. Nodes of data never fetched stay empty.
// 2) MGRSYNC: the beacon. One conditional GET (If-None-Match) of the tijori branch ref every ~2s while the tab is visible
//    and online. A 304 is free (not rate limited). Only when the sha changes, every registered loader runs once.
//    Owner only: the request lives in owner.js (MGRREF) with the key; visitors and the demo have no MGRREF, so never poll.
//    Errors, 403, 429: back off 2s -> 5s -> 15s -> 60s. X-RateLimit-Remaining under 50: stop until the limit resets.
//    Kill switch: localStorage "mgr-nosync". Never more than one request in flight.
(function () {
  var W = window, D = document, now = function () { return Date.now(); };
  var AMBER = 6e4, STALE = 3e5, GIT = /^(queue|pulse|live|plan)$/; // files in the repo: a good beacon check vouches for them too
  var got = {};
  var S = W.MGRSYNC = { mode: "off", why: "", lastCheck: 0, lastChange: 0, remaining: null, delay: 0, sha: "" };

  // ---- freshness ----
  function info(name) {
    var at = got[name]; if (!at) return null;
    var t = now(), s = Math.max(0, Math.floor((t - at) / 1e3)), seen = Math.max(at, GIT.test(name) ? S.lastCheck : 0), gap = t - seen;
    var txt = (s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m" : Math.floor(s / 3600) + "h") + " ago";
    return { at: at, s: s, lv: gap >= STALE ? "stale" : gap > AMBER ? "amber" : "ok", t: txt };
  }
  function paint() {
    [].forEach.call(D.querySelectorAll("[data-age-of]"), function (el) {
      var a = info(el.getAttribute("data-age-of")); if (!a) return;
      var t = (el.getAttribute("data-age-pre") || "") + (a.lv === "stale" ? "stale · " + a.t : (el.getAttribute("data-age-word") || "updated") + " " + a.t);
      if (el.textContent !== t) el.textContent = t;
      if (el.getAttribute("data-age-lv") !== a.lv) el.setAttribute("data-age-lv", a.lv);
      if (!el.hasAttribute("aria-live")) el.setAttribute("aria-live", "off"); // a ticking number is never read out every second
    });
  }
  W.MGRFRESH = { mark: function (name) { got[name] = now(); paint(); }, at: function (name) { return got[name] || 0; }, info: info, tick: paint };
  setInterval(function () { if (!D.hidden) paint(); }, 1e3); // the one timer

  // ---- beacon ----
  var STEPS = [2e3, 5e3, 15e3, 6e4], LOW = 50, lvl = 0, timer = 0, busy = false, etag = "", resumeAt = 0, subs = [];
  var REF = W.MGRREF, killed = false; try { killed = !!localStorage.getItem("mgr-nosync"); } catch (e) {}
  var WORD = { live: "live", paused: "paused", limited: "sync off · limit low", off: "sync off" };
  function show() {
    var t = !REF ? "" : S.mode === "backoff" ? "retry " + Math.round(S.delay / 1e3) + "s" : WORD[S.mode] || "";
    [].forEach.call(D.querySelectorAll("[data-sync]"), function (el) { if (el.textContent !== t) el.textContent = t; el.setAttribute("data-sync", S.mode); el.title = S.why; });
  }
  function set(mode, why) { var ch = S.mode !== mode || S.why !== (why || ""); S.mode = mode; S.why = why || ""; show(); if (ch) D.dispatchEvent(new CustomEvent("mgr-sync", { detail: S })); }
  var can = function () { return !D.hidden && navigator.onLine !== false; };
  function plan(ms) { clearTimeout(timer); S.delay = ms; timer = setTimeout(tick, ms); }
  function fail(why) { lvl = Math.min(lvl + 1, STEPS.length - 1); if (!can()) return set("paused", why); plan(STEPS[lvl]); set("backoff", why); }
  function tick() {
    clearTimeout(timer); timer = 0;
    if (!REF || killed || busy) return;
    if (!can()) return set("paused", D.hidden ? "Tab hidden" : "Offline");
    if (resumeAt) { if (now() < resumeAt) { timer = setTimeout(tick, resumeAt - now()); return set("limited", S.why); } resumeAt = 0; }
    busy = true;
    REF(etag).then(function (r) {
      var rem = r.headers.get("X-RateLimit-Remaining"), rst = +r.headers.get("X-RateLimit-Reset");
      if (rem !== null && rem !== "" && !isNaN(+rem)) S.remaining = +rem; if (rst) S.resetAt = rst * 1e3;
      if (r.status === 304) return null;
      if (r.status === 401 && W.MGRSIGNOUT) { W.MGRSIGNOUT(); throw 401; }
      if (!r.ok) throw r.status;
      var et = r.headers.get("ETag");
      return r.json().then(function (j) { var sha = j && j.object && j.object.sha; if (!sha) throw "no sha"; if (et) etag = et; return String(sha); });
    }).then(function (sha) {
      busy = false; lvl = 0; S.lastCheck = now();
      if (sha && sha !== S.sha) { var first = !S.sha; S.sha = sha; if (!first) { S.lastChange = now(); subs.forEach(function (fn) { try { fn(); } catch (e) {} }); } }
      paint();
      if (S.remaining !== null && S.remaining < LOW) { // leave the rest of the hour's budget for real work
        resumeAt = S.resetAt > now() + 6e4 ? Math.min(S.resetAt, now() + 36e5) : now() + 36e5; S.delay = resumeAt - now(); timer = setTimeout(tick, S.delay);
        return set("limited", "GitHub rate limit low (" + S.remaining + " left): beacon stopped until it resets");
      }
      if (!can()) return set("paused", D.hidden ? "Tab hidden" : "Offline");
      plan(STEPS[0]); set("live", "Checking for changes every 2s");
    }, function (s) { busy = false; fail(s === 403 || s === 429 ? "GitHub said slow down (" + s + ")" : "Check failed (" + (typeof s === "number" ? s : "network") + ")"); });
  }
  S.on = function (fn) { subs.push(fn); };
  S.paint = show;
  if (REF && !killed) {
    D.addEventListener("visibilitychange", function () { if (D.hidden) { clearTimeout(timer); timer = 0; set("paused", "Tab hidden"); } else { paint(); tick(); } });
    W.addEventListener("online", tick); W.addEventListener("offline", function () { clearTimeout(timer); timer = 0; set("paused", "Offline"); });
    tick();
  } else { if (REF) S.why = "Turned off on this device (mgr-nosync)"; D.addEventListener("visibilitychange", function () { if (!D.hidden) paint(); }); }
})();
