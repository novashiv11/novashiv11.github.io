// Near-live sync (C58) + freshness everywhere (C57).
// 1) MGRFRESH: one 1s timer paints every [data-age-of="name"] node with "updated 12s ago" (seconds, then minutes), read from
//    the real fetch time of that data (loaders call MGRFRESH.mark(name)). Amber after 60s without a successful check,
//    "stale" after 5 min. Fixed width + tabular numbers (ui.css), no animation. Nodes of data never fetched stay empty.
// 2) MGRSYNC: the beacon. One conditional GET (If-None-Match) of the tijori branch ref every ~2s while the tab is visible
//    and online. A 304 is free (not rate limited). Only when the sha changes, every registered loader runs once.
//    Owner only: the request lives in owner.js (MGRREF) with the key; visitors and the demo have no MGRREF, so never poll.
//    Errors, 403, 429: back off 2s -> 5s -> 15s -> 60s. X-RateLimit-Remaining under 50: stop until the limit resets.
//    403 or 404 after those steps: once in 10 minutes. A "slow down" to any other reader (MGRGATE, owner.js) holds the beacon too.
//    A 403/429 with a Retry-After header: wait at least that long (capped at 1 hour), and the chip says how long.
//    Kill switch: localStorage "mgr-nosync". Never more than one request in flight.
// 3) Data that is not in git (Dak = GitHub issues) checks itself (C63a): its loader calls mark() on every good check (200 or 304)
//    and miss() on a failed one. Its counter turns amber/stale only while checks are really failing, never just because time passed.
// 4) Truth rule (H1): the beacon only vouches for a file that was loaded at or after the last change it saw. When the sha changes
//    and a file's reload fails, that file's counter ages from the last moment it was known good (amber after 60s, stale after 5 min),
//    the chip says "reload failed · retrying", and the reload is tried again with back-off (5s, 15s, 60s) until it works.
(function () {
  var W = window, D = document, now = function () { return Date.now(); };
  var AMBER = 6e4, STALE = 3e5, GIT = /^(queue|pulse|live|plan)$/; // files in the repo: a good beacon check vouches for them too
  var got = {}, missed = {}, dat = {}, HOLD = 36e5, SELF = /^dak$/;
  var S = W.MGRSYNC = { mode: "off", why: "", lastCheck: 0, lastChange: 0, vouched: 0, failed: [], label: "", remaining: null, delay: 0, sha: "" };
  var NAMES = ["queue", "pulse", "live", "plan"];
  // loaded before the last change = not the current copy: no 304 may vouch for it
  function old(name) { return !!got[name] && got[name] < S.lastChange; }

  // ---- freshness ----
  function info(name) {
    var at = got[name]; if (!at) return null;
    var t = now(), s = Math.max(0, Math.floor((t - at) / 1e3)), seen = Math.max(at, !GIT.test(name) ? 0 : old(name) ? Math.min(S.vouched, S.lastCheck) : S.lastCheck), gap = t - seen;
    var txt = (s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m" : Math.floor(s / 3600) + "h") + " ago";
    if (SELF.test(name) && !missed[name]) return { at: at, s: s, lv: "ok", t: txt }; // no failed check since the last good one: honest as it is
    return { at: at, s: s, lv: gap >= STALE ? "stale" : gap > AMBER ? "amber" : "ok", t: txt };
  }
  // "updated" means the DATA, "checked" means the last look at it. A file that says when it was written (the queue: MGRFRESH.data) shows that age
  // wherever the word "updated" is asked for by name; a plain counter (when this page last read it) gets the age in front from one hour on: "9h old · updated 8s ago".
  function wrote(name, el) { var d = dat[name], g = d ? now() - d : 0, by = el.getAttribute("data-age-word"); if (!d || g < 0 || by && by !== "updated" || !by && g < HOLD) return null; var m = Math.floor(g / 6e4);
    return { by: !!by, old: g >= HOLD, t: m < 1 ? "just now" : (m < 60 ? m + "m" : m < 2880 ? Math.floor(m / 60) + "h" : Math.floor(m / 1440) + "d") + " ago" }; }
  function paint(box) { // box = only the ages in there (a screen that was just redrawn); without it, every age
    [].forEach.call((box && box.querySelectorAll ? box : D).querySelectorAll("[data-age-of]"), function (el) {
      var a = info(el.getAttribute("data-age-of")); if (!a) return;
      var d = wrote(el.getAttribute("data-age-of"), el); if (d) { if (d.old && a.lv === "ok") a.lv = "amber"; if (d.by) a.t = d.t; }
      var t = (el.getAttribute("data-age-pre") || "") + (d && !d.by ? d.t.replace(" ago", " old") + " \u00b7 " : "") + (a.lv === "stale" ? "stale · " + a.t : (el.getAttribute("data-age-word") || "updated") + " " + a.t);
      if (el.textContent !== t) el.textContent = t;
      if (el.getAttribute("data-age-lv") !== a.lv) el.setAttribute("data-age-lv", a.lv);
      if (!el.hasAttribute("aria-live")) el.setAttribute("aria-live", "off"); // a ticking number is never read out every second
    });
  }
  function flip(name) { D.dispatchEvent(new CustomEvent("mgr-fresh", { detail: name })); } // first good read, first failure, recovery: said once each
  W.MGRFRESH = { mark: function (name) { var f = !got[name] || missed[name]; got[name] = now(); delete missed[name]; paint(); if (f) flip(name); }, miss: function (name) { var f = !missed[name]; if (f) missed[name] = now(); paint(); if (f) flip(name); },
    missed: function (name) { return !!missed[name]; }, data: function (name, at) { dat[name] = at || 0; }, at: function (name) { return got[name] || 0; }, info: info, tick: paint, on: function (fn) { ticks.push(fn); } };
  // THE one timer: ages first, then everybody who asked (MGRFRESH.on), then "mgr-day" when the local date has changed. No request, so it works offline too.
  var ticks = [], date = function () { return new Date().toDateString(); }, day0 = date();
  function beat() { if (D.hidden) return; paint(); ticks.forEach(function (fn) { try { fn(); } catch (e) {} }); var d = date(); if (d !== day0) { day0 = d; D.dispatchEvent(new CustomEvent("mgr-day")); } }
  setInterval(beat, 1e3); D.addEventListener("visibilitychange", beat);

  // ---- M1: is this failed GitHub answer a rate limit (primary or secondary), and until when? ----
  // Signs: 403/429 with X-RateLimit-Remaining: 0, a Retry-After header, or a body that mentions the rate limit. Resolves null when it is
  // not one (then, and only then, a 403 may blame the key), else { rl: time it ends, msg: "GitHub is rate-limiting, retrying at HH:MM" }.
  var hm = function (t) { var d = new Date(t), two = function (n) { return ("0" + n).slice(-2); }; return two(d.getHours()) + ":" + two(d.getMinutes()); };
  W.MGRRL = function (r) {
    if (!r || (r.status !== 403 && r.status !== 429)) return Promise.resolve(null);
    var H = r.headers, ra = H.get("Retry-After"), rem = H.get("X-RateLimit-Remaining"), rst = +H.get("X-RateLimit-Reset") * 1e3, wait = ra === null || ra === "" ? 0 : /^\s*\d+\s*$/.test(ra) ? +ra * 1e3 : Date.parse(ra) - now();
    var out = function () { var till = wait > 0 ? now() + Math.min(wait, 36e5) : rst > now() ? Math.min(rst, now() + 36e5) : now() + 6e4; return { rl: till, status: r.status, msg: "GitHub is rate-limiting, retrying at " + hm(till) }; };
    if ((ra !== null && ra !== "") || (rem !== null && rem !== "" && +rem === 0) || r.status === 429) return Promise.resolve(out());
    return r.clone().text().then(function (t) { return /rate limit|abuse detection/i.test(t) ? out() : null; }, function () { return null; });
  };
  // throws what a failed answer really is: the rate-limit object above, or the plain status
  W.MGRFAIL = function (r) { return W.MGRRL(r).then(function (x) { throw x || r.status; }); };

  // ---- beacon ----
  var STEPS = [2e3, 5e3, 15e3, 6e4], LOW = 50, lvl = 0, timer = 0, busy = false, etag = "", resumeAt = 0, subs = [], HOUR = 36e5, waitTill = 0, waitWhy = "", ra = 0;
  var REF = W.MGRREF, killed = false; try { killed = !!localStorage.getItem("mgr-nosync"); } catch (e) {}
  // The chip always says what it is: the 2-second sync with GitHub, never the bare word "live" (that read as "Claude is live" beside an old heartbeat).
  var WORD = { live: "sync ✓", paused: "sync paused", limited: "sync off · limit low", off: "sync off" };
  function show() {
    var sec = Math.round(S.delay / 1e3), t = !REF ? "" : S.mode === "backoff" ? "sync retry " + (sec < 120 ? sec + "s" : Math.ceil(sec / 60) + "m") : WORD[S.mode] || "";
    var rf = !!REF && S.failed.length > 0 && S.mode === "live", attr = rf ? "reload" : S.mode, why = rf ? "Changed on GitHub, but reloading " + S.failed.join(", ") + " failed. Trying again by itself." : S.why;
    if (rf) t = "reload failed · retrying"; S.label = t;
    // C63f: tap the chip to see what the beacon costs. "4987 left · -0 in 5m" means the 2s checks are free (304s do not count).
    if (verbose && t && S.remaining !== null) { if (rem0 === null) { rem0 = S.remaining; t0 = now(); } t += " · " + S.remaining + " left · -" + Math.max(0, rem0 - S.remaining) + " in " + Math.max(1, Math.round((now() - t0) / 6e4)) + "m"; }
    [].forEach.call(D.querySelectorAll("[data-sync]"), function (el) { if (el.textContent !== t) el.textContent = t; el.setAttribute("data-sync", attr); el.title = why; });
  }
  // after a change: did every file really reload? If not, say so and try again (5s, 15s, 60s, then every 60s).
  var FILE = { queue: "QUEUE.md" }, shut = function (n) { return !!W.MGRGATE && !!W.MGRGATE.shut("contents/" + (FILE[n] || n + ".json")); }; // refused, missing or "slow down": nothing is asked now
  var RSTEPS = [5e3, 15e3, 6e4], rl = 0, rtimer = 0;
  function verify() {
    clearTimeout(rtimer); rtimer = 0;
    var f = NAMES.filter(old), ch = f.join() !== S.failed.join(); S.failed = f;
    if (ch) { paint(); show(); D.dispatchEvent(new CustomEvent("mgr-sync", { detail: S })); }
    if (!f.length) { rl = 0; return; }
    rtimer = setTimeout(function () {
      if (can() && !f.every(shut)) { rl = Math.min(rl + 1, RSTEPS.length - 1); subs.forEach(function (fn) { try { fn(); } catch (e) {} }); }
      rtimer = setTimeout(verify, 4e3); // give the reloads time to answer before judging them
    }, RSTEPS[rl]);
  }
  var verbose = false, rem0 = null, t0 = 0;
  D.addEventListener("click", function (e) { var el = e.target && e.target.closest && e.target.closest("[data-sync]"); if (!el || !REF) return; verbose = !verbose; if (!verbose) rem0 = null; show(); });
  function set(mode, why) { var ch = S.mode !== mode || S.why !== (why || ""); S.mode = mode; S.why = why || ""; show(); if (ch) D.dispatchEvent(new CustomEvent("mgr-sync", { detail: S })); }
  var can = function () { return !D.hidden && navigator.onLine !== false; };
  function plan(ms) { clearTimeout(timer); S.delay = ms; timer = setTimeout(tick, ms); }
  // Retry-After: seconds or an HTTP date. 0 when absent or unreadable.
  function after(v) { if (v === null || v === "") return 0; var n = /^\s*\d+\s*$/.test(v) ? +v * 1e3 : Date.parse(v) - now(); return n > 0 ? Math.min(n, HOUR) : 0; }
  // no = the key was refused (403) or the notes are not there (404): after the usual steps, one check in 10 minutes. A tap on Retry checks at once.
  var slow = false, SLOW = 6e5;
  function fail(why, wait, no) { slow = !!no && !wait && lvl === STEPS.length - 1; lvl = Math.min(lvl + 1, STEPS.length - 1); var ms = Math.max(slow ? SLOW : STEPS[lvl], wait || 0); S.retryAfter = wait || 0;
    if (slow) { waitTill = now() + ms; waitWhy = why; }
    if (wait) { waitTill = now() + ms; waitWhy = why += ": GitHub asked to wait " + Math.round(wait / 1e3) + "s (Retry-After)"; }
    if (!can()) return set("paused", why); plan(ms); set("backoff", why); }
  function tick() {
    clearTimeout(timer); timer = 0;
    if (!REF || killed || busy) return;
    if (!can()) return set("paused", D.hidden ? "Tab hidden" : "Offline");
    if (waitTill) { if (now() < waitTill) { plan(waitTill - now()); return set("backoff", waitWhy); } waitTill = 0; slow = false; } // coming back to the tab never cuts a Retry-After short
    if (resumeAt) { if (now() < resumeAt) { timer = setTimeout(tick, resumeAt - now()); return set("limited", S.why); } resumeAt = 0; }
    var hold = W.MGRGATE ? W.MGRGATE.till() : 0; if (hold) { plan(hold - now()); return set("backoff", "GitHub asked this device to slow down"); } // said to any reader: all wait
    busy = true; ra = 0;
    REF(etag).then(function (r) {
      var rem = r.headers.get("X-RateLimit-Remaining"), rst = +r.headers.get("X-RateLimit-Reset");
      if (rem !== null && rem !== "" && !isNaN(+rem)) S.remaining = +rem; if (rst) S.resetAt = rst * 1e3;
      if (r.status === 304) return null;
      if (r.status === 401 && W.MGRSIGNOUT) { W.MGRSIGNOUT(); throw 401; }
      if (r.status === 403 || r.status === 429) ra = after(r.headers.get("Retry-After"));
      if (!r.ok) throw r.status;
      var et = r.headers.get("ETag");
      return r.json().then(function (j) { var sha = j && j.object && j.object.sha; if (!sha) throw "no sha"; if (et) etag = et; return String(sha); });
    }).then(function (sha) {
      busy = false; lvl = 0; S.retryAfter = 0; var prev = S.lastCheck; S.lastCheck = now();
      if (sha && sha !== S.sha) { var first = !S.sha; S.sha = sha; if (!first) { if (W.MGRGATE) W.MGRGATE.changed(); S.lastChange = now(); S.vouched = prev; rl = 0; subs.forEach(function (fn) { try { fn(); } catch (e) {} }); clearTimeout(rtimer); rtimer = setTimeout(verify, 4e3); } }
      paint();
      if (S.remaining !== null && S.remaining < LOW) { // leave the rest of the hour's budget for real work
        resumeAt = S.resetAt > now() + 6e4 ? Math.min(S.resetAt, now() + 36e5) : now() + 36e5; S.delay = resumeAt - now(); timer = setTimeout(tick, S.delay);
        return set("limited", "GitHub rate limit low (" + S.remaining + " left): beacon stopped until it resets");
      }
      if (!can()) return set("paused", D.hidden ? "Tab hidden" : "Offline");
      plan(STEPS[0]); set("live", "Checking for changes every 2s");
    }, function (s) { busy = false; fail(s === 403 || s === 429 ? "GitHub said slow down (" + s + ")" : "Check failed (" + (typeof s === "number" ? s : "network") + ")", s === 403 || s === 429 ? ra : 0, s === 403 || s === 404); });
  }
  D.addEventListener("mgr-gate", function (e) { if (slow || e.detail === "open") { slow = false; waitTill = 0; } if (S.mode === "backoff") tick(); }); // he tapped Retry, or GitHub answers again
  S.on = function (fn) { subs.push(fn); };
  S.paint = show;
  if (REF && !killed) {
    D.addEventListener("visibilitychange", function () { if (D.hidden) { clearTimeout(timer); timer = 0; set("paused", "Tab hidden"); } else { paint(); tick(); } });
    W.addEventListener("online", tick); W.addEventListener("offline", function () { clearTimeout(timer); timer = 0; set("paused", "Offline"); });
    tick();
  } else { if (REF) S.why = "Turned off on this device (mgr-nosync)"; D.addEventListener("visibilitychange", function () { if (!D.hidden) paint(); }); }
})();
