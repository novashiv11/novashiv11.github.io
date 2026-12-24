// Control Room (owner only): one screen for "what did Claude do, what's left, when does the limit reset, what do I tap".
// Reads QUEUE.md + pulse.json from the PRIVATE repo novashiv11/tijori with the owner key (owner.js). Refreshes every time
// you come back to the page. "Done ✓" posts a tiny issue ("done S4", label idea) that Claude ticks on its next run.
(function () {
  var root = document.querySelector("[data-control]"); if (!root) return;
  var API = "https://api.github.com/repos/novashiv11/tijori", key = "";
  var DEMO = (window.DEMO || {}).on;
  try { key = DEMO ? "" : localStorage.getItem("mgr-key") || ""; } catch (e) {}
  if (!key && !DEMO) return;
  if (DEMO) document.documentElement.classList.add("cr-demo");
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  // H4: "today" is asked every time, never captured at load: a page left open past local midnight moves to the new day by itself.
  var two = function (n) { return ("0" + n).slice(-2); };
  var today = window.MGRTODAY = function () { var d = new Date(); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };
  var hhmm = function (t) { var d = new Date(t); return two(d.getHours()) + ":" + two(d.getMinutes()); };
  var sent = window.MGRSENT = {}, going = {}, note = ""; /* jobs he tapped Done on: the Your move card steps to the next one */
  // Live owner data: conditional GETs with the last ETag, so an unchanged file comes back as 304 (free, not rate limited).
  var tags = {}, vals = {};
  // H6: a QUEUE.md with nothing recognisable in it (empty, cut off, merge conflict) is a FAILED read, never an empty queue.
  function unreadable(md) {
    if (typeof md !== "string" || !md.trim()) return "empty file";
    if (/^(<{7}|={7}|>{7})( |$)/m.test(md)) return "merge conflict markers";
    if (!/^#\s*status:/im.test(md) && !/^##\s/m.test(md) && !/^\[( |x|~)\]\s*[A-Z]\d+/im.test(md)) return "no status line, no sections";
    return "";
  }
  function get(file, json) {
    var hd = { Authorization: "Bearer " + key, Accept: "application/vnd.github.raw+json" }; if (tags[file] && vals[file] !== undefined) hd["If-None-Match"] = tags[file];
    return MGRGATE.go("contents/" + file, function () { return fetch(API + "/contents/" + file, { cache: "no-store", headers: hd }); }).then(function (r) {
      var seen = function () { if (window.MGRFRESH) MGRFRESH.mark(file.replace(/\.\w+$/, "").toLowerCase()); }; // "queue", "pulse": real fetch time
      if (r.status === 304) { seen(); return vals[file]; } if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } var et = r.headers.get("ETag");
      return (json ? r.json().catch(function () { throw "unreadable file"; }) : r.text()).then(function (v) {
        if (!json) { var u = unreadable(v); if (u) throw { unreadable: u }; } else if (!v || typeof v !== "object") throw "unreadable file";
        if (et) { tags[file] = et; vals[file] = v; } seen(); return v; });
    });
  }
  // QUEUE.md lines: "[ ] S4 | Shiv | what to do -> https://link | state"; "# status: reset=2026-12-22T09:00 | ..."
  function parse(md) {
    var q = { you: [], claude: [], status: {}, dl: [], tapped: {} }, sec = "";
    md.split(/\r?\n/).forEach(function (l) {
      var st = l.match(/^#\s*status:\s*(.*)$/i); if (st) st[1].split("|").forEach(function (kv) { var p = kv.split("="); if (p[1]) q.status[p[0].trim()] = p.slice(1).join("=").trim(); });
      if (/^##\s/.test(l)) sec = l.toLowerCase();
      var dm = sec.indexOf("deadlines") > -1 && l.match(/^-\s*(\d{4}-\d{2}-\d{2})\s*\|\s*([^|]+?)\s*\|\s*next:\s*(.+?)(?:\s*->\s*(https:\/\/\S+))?\s*$/);
      if (dm) { q.dl.push({ d: dm[1], t: dm[2], next: dm[3], link: dm[4], id: "D-" + dm[1] }); return; }
      var m = l.match(/^\[( |x|~)\]\s*([A-Z]\d+[a-z]?)\s*\|\s*(?:(Shiv|Claude|idea)\s*\|\s*)?(.*)$/i); if (!m || m[1] === "x") return;
      var rest = m[4].split(" | "), link = (rest[0].match(/->\s*(https:\/\/\S+)/) || [])[1];
      var it = { st: m[1], id: m[2], t: rest[0].replace(/\s*->\s*https:\/\/\S+/, ""), link: link }; // "after S20, S21" = it opens when those are done; "due 2026-12-31" = the last day (C246)
      it.note = rest.slice(1).filter(function (x) { var a = x.match(/^\s*after ([A-Z]\d+[a-z]?(?:, ?[A-Z]\d+[a-z]?)*)\s*$/), d = x.match(/^\s*due (\d{4}-\d{2}-\d{2})\s*$/); if (a) it.after = a[1].split(/, ?/); if (d) it.by = d[1]; return !a && !d; }).join(" · ");
      var tap = /^I/i.test(m[2]) && it.t.match(/^done ((?:[A-Z]\d+[a-z]?)|(?:D-\d{4}-\d{2}-\d{2})) - Shiv tapped Done on \1 /); if (tap) { q.tapped[tap[1]] = it; it.t = "Check what you marked done"; it.note = ""; }
      ((m[3] ? m[3].toLowerCase() === "shiv" : m[2][0] === "S") ? q.you : q.claude).push(it); // idea lines (I<n>) are Claude's to answer
    });
    q.you.forEach(function (i) { if (q.tapped[i.id]) q.tapped[i.id].t = "Check: " + i.t; });
    return q;
  }
  // his Done stays done after a reload and on his other device (C225): the tap is a line of the list until Claude has checked it. Line gone, job still open = Claude found it not done: it comes back
  var told = {};
  function taps(q) { for (var a in told) if (!q.tapped[a]) delete sent[a]; told = q.tapped; for (var b in told) sent[b] = 1; return q; }
  function until(iso) {
    var ms = new Date(iso) - new Date(); if (!(ms > 0)) return "now";
    var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5); return (d ? d + "d " : "") + h + "h";
  }
  function dueCard(dl) {
    var now = new Date(today()), up = dl.filter(function (x) { return new Date(x.d) >= now; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    if (!up.length) return "";
    return '<div class="cr-today"><h3>Today</h3>' + up.map(function (x) { var n = Math.round((new Date(x.d) - now) / 864e5);
      return '<div class="cr-d"><b class="cr-n">' + (n === 0 ? "today" : n + "d") + "</b><span><b>" + esc(x.t) + "</b><small>Next: " + esc(x.next) + "</small></span><span class=\"row\">" + (x.link && !DEMO ? '<a class="btn go" target="_blank" rel="noopener" href="' + esc(x.link) + '">Open ↗</a>' : "") + '<button class="btn" data-done="' + esc(x.id) + '"' + (sent[x.id] || going[x.id] ? " disabled" : "") + ">" + (sent[x.id] ? "Sent ✓" : going[x.id] ? "Sending" : "Done ✓") + "</button></span></div>"; }).join("") + "</div>";
  }
  // Age of the limits snapshot (C62c). The numbers are written by hand on the status line ("updated=2026-12-19T02:08", local time),
  // so every surface says how old they are: "as of 02:08 · 3m ago". Claude can only write them from the desktop app, so 10 to 30 minutes old is normal:
  // from 10 minutes they are "old" (calm grey, "as of HH:MM"), and only from 60 minutes (or with no time logged) "stale" (amber).
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function age(iso) {
    var d = iso ? new Date(iso) : null, now = Date.now(); if (!d || isNaN(d)) return { t: "age unknown · stale", stale: true, old: true, hm: "", ago: "" };
    if (d - now > 12e4) return { t: "as of " + two(d.getHours()) + ":" + two(d.getMinutes()) + " · clock mismatch · stale", stale: true, old: true, hm: "", ago: "", skew: true }; // M8: stamped in the future = unreadable
    var m = Math.max(0, Math.floor((now - d) / 6e4)), stale = m >= 60, ago = m < 60 ? m + "m" : m < 2880 ? Math.floor(m / 60) + "h" : Math.floor(m / 1440) + "d";
    return { stale: stale, old: m >= 10, m: m, ago: ago, hm: two(d.getHours()) + ":" + two(d.getMinutes()), t: "as of " + (d.toDateString() === new Date(now).toDateString() ? "" : d.getDate() + " " + MON[d.getMonth()] + " ") + two(d.getHours()) + ":" + two(d.getMinutes()) +
      " · " + ago + " ago" + (stale ? " · stale" : "") };
  }
  // Repaint every element that carries a snapshot time: [data-age] gets class "asof" (10 to 60 min) or "stale" (over 60), [data-age-t] the age text,
  // [data-age-v] its own value plus " · as of HH:MM" (or " · stale · 2h"): the age goes in the VALUE, a title never changes,
  // [data-age-w] the word "stale" (or its own fresh text), [data-age-l] is the aria-label to extend.
  function ages() {
    [].forEach.call(document.querySelectorAll("[data-age]"), function (el) {
      var a = age(el.getAttribute("data-age")), each = function (sel, fn) { if (el.matches(sel)) fn(el); [].forEach.call(el.querySelectorAll(sel), fn); };
      el.classList.toggle("stale", a.stale); el.classList.toggle("asof", !!a.old && !a.stale);
      var tail = a.stale ? "stale" + (a.ago ? " · " + a.ago : "") : a.old ? "as of " + a.hm : "";
      each("[data-age-v]", function (x) { var w = x.getAttribute("data-age-v") + (tail ? " · " + tail : ""); if (x.textContent !== w) x.textContent = w; });
      each("[data-age-t]", function (x) { if (x.textContent !== a.t) x.textContent = a.t; });
      each("[data-age-w]", function (x) { var w = a.stale ? "stale" : x.getAttribute("data-age-w"); if (x.textContent !== w) x.textContent = w; });
      each("[data-age-l]", function (x) { var l = x.getAttribute("data-age-l") + (tail ? ", " + tail : ""); if (x.getAttribute("aria-label") !== l) x.setAttribute("aria-label", l); });
    });
  }
  window.MGRAGE = age; window.MGRAGES = ages;
  // Token tile: "# status: used=2 | pace=ok | reset=…" -> "2% used · on pace · resets Tue 09:00". The mark on the bar is how far the week has run.
  function tokens(s) {
    var used = parseFloat(s.used), reset = s.reset, rd = reset ? new Date(reset) : null; if (isNaN(used)) return "";
    var el = rd && !isNaN(rd) ? Math.max(0, Math.min(1, 1 - (rd - new Date()) / (7 * 864e5))) : NaN;
    var pace = String(s.pace || "").toLowerCase(); if (!/^(ok|tight|stop)$/.test(pace)) pace = used >= 95 ? "stop" : !isNaN(el) && used > el * 100 + 10 ? "tight" : "ok";
    var when = rd && !isNaN(rd) ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][rd.getDay()] + " " + ("0" + rd.getHours()).slice(-2) + ":" + ("0" + rd.getMinutes()).slice(-2) : "";
    var lasts = isNaN(el) || !el ? "" : used / el <= 100 ? "At this pace it lasts till the reset." : "At this pace it runs out before the reset.";
    var ag = age(s.updated);
    return '<div class="cr-tok ' + pace + (ag.stale ? " stale" : "") + '" data-pace="' + pace + '" data-age="' + esc(s.updated || "") + '" title="' + lasts + '"><span class="cr-tl"><b>' + used + "%</b> used · <em>" + { ok: "on pace", tight: "tight", stop: "stop" }[pace] + "</em>" + (when ? " · resets " + when : "") + '</span><span class="cr-tb"><i style="width:' + Math.min(100, used) + '%"></i>' + (isNaN(el) ? "" : '<u style="left:' + Math.round(el * 100) + '%"></u>') + '</span><small class="cr-as" data-age-t>' + esc(ag.t) + '</small><small class="cr-ck" data-age-of="queue" data-age-word="checked"></small>' + limits(s) + "</div>";
  }
  // Every limit on the status line, one row each: s5h=38@ISO (5-hour), wkall= / wk<model>= (weekly), ctx=74 (this chat), extra=on|off.
  // Old status lines without these fields just get no rows.
  function resetsIn(iso) {
    var ms = new Date(iso) - new Date(); if (isNaN(ms)) return ""; if (ms <= 0) return "reset due";
    var m = Math.round(ms / 6e4); return "resets in " + (m < 60 ? m + "m" : m < 2880 ? Math.round(m / 60) + "h" : Math.round(m / 1440) + "d");
  }
  function limits(s) {
    var rows = [], add = function (k, label, v) {
      var m = String(v || "").match(/^(\d+(?:\.\d+)?)%?(?:@(\S+))?$/); if (!m) return;
      var p = Math.max(0, Math.min(100, +m[1])); rows.push({ k: k, label: label, p: p, at: m[2] || "", r: m[2] ? resetsIn(m[2]) : k === "ctx" ? "this chat" : "" });
    };
    add("s5h", "5-hour session", s.s5h); add("wkall", "Week · all models", s.wkall);
    Object.keys(s).forEach(function (k) { var m = k.match(/^wk([a-z0-9-]{1,20})$/i); if (m && m[1].toLowerCase() !== "all") add(k, "Week · " + m[1].charAt(0).toUpperCase() + m[1].slice(1), s[k]); });
    add("ctx", "Context window", s.ctx);
    var ex = String(s.extra || "").toLowerCase(); if (!rows.length && !/^(on|off)$/.test(ex)) return "";
    return '<ul class="cr-lim" aria-label="All limits">' + rows.map(function (r) { var lv = r.p >= 90 ? "bad" : r.p >= 70 ? "warn" : "ok";
      return '<li class="lv-' + lv + '" data-lim="' + esc(r.k) + '"><span class="cr-ln">' + esc(r.label) + '</span><span class="cr-lb" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + r.p + '" aria-label="' + esc(r.label) + '"><i style="width:' + r.p + '%"></i></span><b>' + r.p + "%</b><small" + (r.at ? ' data-resets="' + esc(r.at) + '"' : "") + ">" + esc(r.r) + "</small></li>"; }).join("") +
      (/^(on|off)$/.test(ex) ? '<li class="lv-' + (ex === "on" ? "warn" : "ok") + '" data-lim="extra"><span class="cr-ln">Extra usage</span><span class="sw" data-on="' + (ex === "on") + '" role="img" aria-label="Extra usage ' + ex + '"><i></i>' + ex + "</span><b></b><small>" + (ex === "on" ? "billed past plan" : "capped at plan") + "</small></li>" : "") + "</ul>";
  }
  var how = false, act = false, allYou = false, allOn = false, allWait = false; // folds he opened stay open when the room is redrawn
  var moreWord = function (n, on) { return on ? "Show fewer" : "+" + n + " more"; };
  function rel(d) { var n = Math.round((new Date(today()) - new Date(d)) / 864e5); return n <= 0 ? "today" : n + "d"; }
  var news = function (e) { return window.MGRNEWS ? MGRNEWS(e) : e.t; };
  function draw(q, ev) {
    var day = drawn = today(), noEv = !!q.evErr && !q.evAt, left = unsent(q).length;
    var did = ev.filter(function (e) { return e.d === day; }), doing = q.claude.filter(function (i) { return i.st === "~"; });
    // Claude is on = only running lines, newest first (C high→low, then I); not-started lines go to their own Waiting part (a closed calm row)
    var rank = function (i) { var m = String(i.id).match(/^([A-Z])(\d+)/) || [, "Z", 0]; return [m[1] === "C" ? 0 : m[1] === "I" ? 1 : 2, -m[2]]; };
    var newest = function (a, b) { var x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1]; };
    var run = doing.slice().sort(newest), wait = q.claude.filter(function (i) { return i.st !== "~"; }).sort(newest);
    // a short, whole name: never a line cut with dots. A tap opens the job with all of its words
    var li = function (i) { return '<li title="' + esc(i.id) + '"><span role="button" tabindex="0" data-job="' + esc(i.id) + '">' + esc((window.MGRSAY && MGRSAY(i.t, 60)) || i.t) + "</span></li>"; }, WAITS = 8;
    var reset = q.status.reset, due = dueCard(q.dl), feed = ev.slice(-8).reverse();
    root.innerHTML = '<h2><span class="cr-hq">HQ</span>' + (DEMO ? ' <small>(demo: sample data)</small>' : '') +  (DEMO ? "" : ' <span class="cr-live"><small class="cr-up" aria-live="off" data-age-of="queue">' + ago() + '</small><button class="info" type="button" data-refresh aria-label="Refresh now">↻</button></span>') + ' <button class="info" type="button" data-how aria-label="How it works" aria-expanded="' + how + '">ⓘ</button></h2>' +
      '<div class="cr-how"' + (how ? "" : " hidden") + '><p>Every thought takes the same road.</p><ol><li>Plan: dump a thought</li><li>Build: Claude builds</li><li>Test: all green or no ship</li><li>Ship: signed as you</li><li>Monitor: pulse + deadlines</li><li>Maintain: backups, cleanup</li></ol></div>' +
      '<div class="cr-top' + (due ? "" : " solo") + '">' + due +
      '<div class="cr-k"><div><b>' + (noEv ? "?" : did.length) + '</b><small>done today' + (noEv ? " · not loaded" : "") + '</small></div><div><b>' + q.claude.length + '</b><small>Claude jobs' + (doing.length ? " · " + doing.length + " doing" : "") + '</small></div><div class="' + (left ? "cr-hot" : "") + '"><b>' + left + '</b><small>waiting on you</small></div>' +
      '<div><b' + (reset ? ' data-until="' + esc(reset) + '"' : "") + '>' + (reset ? until(reset) : "–") + '</b><small>' + (reset ? "till limit resets" : "limit: no reset logged") + "</small></div>" + tokens(q.status) + "</div></div>" +
      (q.evErr ? '<p class="inote" data-pulse-err>pulse.json could not load (' + esc(q.evErr) + ") · " + (q.evAt ? "last good " + hhmm(q.evAt) + ": done today, gate and ships below are that old" : "no saved copy: done today, gate and ships are unknown") + "</p>" : "") +
      '<div class="cr-bot"><div><h3>Only you (' + left + ")</h3>" + (note ? '<p class="inote" role="alert">' + note + "</p>" : "") + (q.you.length ? '<ol class="cr-l cr-you">' + q.you.map(function (i, n) {
        return (n === 3 ? '</ol><details class="cr-more"' + (allYou ? " open" : "") + "><summary>" + moreWord(q.you.length - 3, allYou) + '</summary><ol class="cr-l cr-you">' : "") + '<li title="' + esc(i.id) + '"><span role="button" tabindex="0" data-dec="' + esc(i.id) + '">' + esc(LE.move(i)) + (i.note && LE.short(i.note, 14, 90) ? "<small>" + esc(LE.short(i.note, 14, 90)) + "</small>" : "") + '</span><span class="row">' +
          (i.link && !DEMO ? '<a class="btn go" target="_blank" rel="noopener" href="' + esc(i.link) + '" aria-label="Open">Open ↗</a>' : "") +
          (shut(q, i) ? "<small>After: " + esc(LE.move(shut(q, i))) + "</small></span></li>" : '<button class="btn" data-done="' + esc(i.id) + '"' + (sent[i.id] || going[i.id] ? " disabled" : "") + ">" + (sent[i.id] ? "Sent ✓" : going[i.id] ? "Sending" : "Done ✓") + "</button></span></li>");
      }).join("") + "</ol>" + (q.you.length > 3 ? "</details>" : "") : '<p class="psub">Nothing waiting on you </p>') + "</div>" +
      "<div><h3>Claude is on (" + run.length + ")</h3>" + (run.length ? '<ol class="cr-l cr-on">' + run.slice(0, 6).map(li).join("") + "</ol>" + (run.length > 6 ? '<details class="cr-more cr-on-more"' + (allOn ? " open" : "") + "><summary>" + moreWord(run.length - 6, allOn) + '</summary><ol class="cr-l cr-on">' + run.slice(6).map(li).join("") + "</ol></details>" : "") :
        '<p class="psub cr-idle">Nothing running. <small data-age-of="queue" data-age-word="Checked">' + esc(ago().replace(/^updated/, "Checked")) + "</small></p>") +
      "<h3>Done today</h3>" + (did.length ? '<ol class="cr-l">' + did.slice(-8).reverse().map(function (e) { return "<li><span><b>" + esc(news(e)) + "</b><small>" + esc(LE.short(e.x || "", 12, 80)) + "</small></span></li>"; }).join("") + "</ol>" : '<p class="psub">' + (noEv ? "Unknown: pulse.json could not load." : "Nothing logged yet today.") + "</p>") +
      '<details class="cr-act"' + (act ? " open" : "") + "><summary>Activity <small>latest " + feed.length + '</small></summary><ol class="cr-ev">' + feed.map(function (e) { return "<li><span>" + window.LE_MARK(e.k).outerHTML + "</span><span>" + esc(news(e)) + "</span><small" + (e.at ? ' data-at="' + esc(e.at) + '" data-at-fb="' + esc(rel(e.d)) + '"' : "") + ">" + esc((e.at && window.MGRAGO && MGRAGO(e.at)) || rel(e.d)) + "</small></li>"; }).join("") + '</ol><a class="btn" href="#pulse" data-tab="pulse">All activity ›</a></details></div></div>' +
      (wait.length ? '<div class="cr-wait"><h3>Waiting (' + wait.length + ')</h3><ol class="cr-l">' + wait.slice(0, WAITS).map(li).join("") + "</ol>" + (wait.length > WAITS ? '<details class="cr-more cr-wait-more"' + (allWait ? " open" : "") + "><summary>" + moreWord(wait.length - WAITS, allWait) + '</summary><ol class="cr-l">' + wait.slice(WAITS).map(li).join("") + "</ol></details>" : "") + "</div>" : "");
    extras(q);
  }
  // ---- Owner-only cards, built with DOM (no HTML strings): Status & FAQ, Cost to build. Never in demo, never for visitors.
  function h(tag, cls, kids, attrs) {
    var e = document.createElement(tag); if (cls) e.className = cls;
    [].concat(kids == null ? [] : kids).forEach(function (k) { if (k != null && k !== "") e.append(k.nodeType ? k : String(k)); });
    for (var a in attrs || {}) e.setAttribute(a, attrs[a]); return e;
  }
  var OPEN = {}, FAQ = null, COST = null, costErr = "";
  function keep(d, id) { d.setAttribute("data-keep", id); if (OPEN[id]) d.open = true; return d; }
  function days(d) { return Math.round((new Date(d) - new Date(today())) / 864e5); }
  function pill(state, label) { return h("span", "sw", [h("i"), label], { "data-on": String(state === "on"), "data-state": state, role: "img", "aria-label": label }); }
  function go(href, label) { return /^https:\/\/(github\.com|claude\.ai)\//.test(href || "") ? h("a", "btn", label || "Change ↗", { href: href, target: "_blank", rel: "noopener" }) : ""; }
  // Status lines: facts from status-faq.json (public-safe), overridden by the same key on the QUEUE.md status line (e.g. "gate=red").
  function statusCard(q) {
    var d = FAQ; if (!d) return null;
    var rows = d.status.map(function (f) {
      var v = q.status[f.id] || f.v, state = /^(off|red|fail|no\b)/i.test(q.status[f.id] || "") ? "off" : f.state || "on", live = "";
      if (f.expires) { var n = days(f.expires); live = n < 0 ? "expired" : "expires in " + n + "d"; if (n < 7) state = "warn"; }
      if (f.date) { var a = -days(q.status[f.id] || f.date); live = a <= 0 ? "today" : a + "d ago"; if (a > 35) state = "warn"; }
      return h("li", "stf-row", [h("span", "stf-q", [f.q, h("small", "", [v, live ? " · " + live : ""])]), pill(state, f.pill || (state === "on" ? "On" : state === "warn" ? "Check" : "Off")), go(f.href)], { "data-status": f.id });
    });
    var faq = h("div", "stf-faq", d.faq.map(function (x, i) { return keep(h("details", "", [h("summary", "", x.q), h("p", "", x.a)]), "faq" + i); }));
    return h("section", "cr-card stf", [h("h3", "", "Status & FAQ"), h("p", "psub", "As of " + d.at), h("ul", "stf-l", rows),
      h("p", "stf-note", d.note), h("h4", "", "Questions you ask often"), faq], { "data-card": "status" });
  }
  // Cost to build: private tijori cost.json (owner key only). Unknown stays unknown: no invented numbers, no homework cards.
  // Layout (owner screenshot 19 Dec): one hero card (time · days · commits), equal cards for what is KNOWN only, one quiet row
  // "N not set" with a plain sentence + action each, one "How these are worked out" row. No emoji, no file or field names.
  var SV = "http://www.w3.org/2000/svg";
  function ic(d) { var s = document.createElementNS(SV, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "cf-ic");
    d.split(" M").forEach(function (x, i) { var e = document.createElementNS(SV, "path"); e.setAttribute("d", (i ? "M" : "") + x); s.appendChild(e); }); return s; }
  var CI = { energy: "M13 2L4 14h7l-1 8 9-12h-7z", plan: "M5 20v-4 M10 20v-8 M15 20V8 M20 20V4", money: "M12 3v18 M16 7c0-2-2-3-4-3s-4 1-4 3 2 3 4 3 4 1 4 3-2 3-4 3-4-1-4-3", opp: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2" };
  function costCard(q) {
    var c = COST;
    if (!c) return h("section", "cr-card cf", [h("h3", "", "Cost to build"), h("p", "psub", costErr ? "Cost figures are not available right now." : "Loading…"),
      costErr ? h("button", "btn", "Retry", { type: "button", "data-cost-retry": "" }) : ""], { "data-card": "cost" });
    var t = c.time || {}, fmt = function (n) { return Number(n).toLocaleString("en-IE"); }, cards = [], unset = [], methods = [];
    var hero = t.hours != null ? h("div", "cf-hero", [["h", fmt(t.hours) + " h", "build time"], ["d", fmt(t.active_days), "active days"], ["c", fmt(t.commits), "commits"]].map(function (x) { return h("span", "cf-s", [h("b", "", x[1]), h("small", "", x[2])]); })) : null;
    if (t.method) methods.push(["Build time", t.method]);
    var card = function (id, name, val, sub) { cards.push(h("div", "cf-t", [ic(CI[id]), h("span", "cf-n", name), h("b", "cf-v", val), sub ? h("small", "", sub) : ""], { "data-cost": id })); };
    var e = c.energy || {}; if (e.kwh != null) { card("energy", "Energy", "≈ " + e.kwh + " kWh", "estimate"); if (e.method) methods.push(["Energy", e.method]); }
    var L = window.MGRTRUTH && window.MGRTRUTH.limits ? window.MGRTRUTH.limits() : null, wk = L && L.wkall != null ? L.wkall : parseFloat(q.status.used), plans = c.plan_history || [];
    if (plans.length) { card("plan", "Plan", plans[plans.length - 1].plan, isNaN(wk) || wk == null ? "" : "week " + wk + "% used");
      if (!(isNaN(wk) || wk == null)) cards[cards.length - 1].appendChild(h("span", "cf-meter", h("i", "", null, { style: "width:" + Math.max(0, Math.min(100, wk)) + "%" }), { role: "img", "aria-label": "week " + wk + "% used" })); }
    if (c.tokens_note) methods.push(["Plan and limits", c.tokens_note]);
    var subs = c.subscriptions || [], known = subs.filter(function (x) { return x.amount != null; }), sum = known.reduce(function (a, x) { return a + (+x.amount || 0); }, 0);
    if (known.length && known.length === subs.length) card("money", "Money", (subs[0].currency || "€") + sum.toFixed(2), "subscriptions so far");
    else unset.push(["money", "Money: the plan prices are not added yet.", "https://claude.ai/settings/billing", "Add plan price"]);
    methods.push(["Money", "The sum of what each plan cost. Prices are never guessed."]);
    var o = c.opportunity || {};
    if (c.hourly_rate != null && t.hours != null) card("opp", "Your time", (c.currency || "€") + fmt(Math.round(t.hours * c.hourly_rate)), "at " + (c.currency || "€") + c.hourly_rate + " an hour");
    else { if (t.hours >= 8) card("opp", "Your time", "≈ " + fmt(Math.round(t.hours / 8)) + " work days", "8 hours each, not spent elsewhere");
      unset.push(["rate", "Your time: set an hourly rate to see what the hours are worth.", "https://github.com/novashiv11/tijori/edit/main/cost.json", "Set hourly rate"]); }
    methods.push(["Your time", o.method || "Hours times your hourly rate."]);
    var kids = [h("h3", "", "Cost to build"), h("p", "psub", "Updated " + (c.updated || "not yet")), hero, cards.length ? h("div", "cf-g" + (cards.length % 2 ? " cf-odd" : ""), cards) : null];
    if (unset.length) kids.push(keep(h("details", "cf-row", [h("summary", "", unset.length + " not set: " + unset.map(function (u) { return u[0] === "rate" ? "hourly rate" : u[0]; }).join(", ")),
      h("ul", "cf-ul", unset.map(function (u) { return h("li", "", [h("p", "", u[1]), go(u[2], u[3])]); }))]), "cf-unset"));
    kids.push(keep(h("details", "cf-row", [h("summary", "", "How these are worked out"), h("ul", "cf-ul", methods.map(function (m) { return h("li", "", [h("b", "", m[0] + ": "), m[1]]); }))]), "cf-how"));
    return h("section", "cr-card cf", kids.filter(Boolean), { "data-card": "cost" });
  }
  // 💡 Pro tip strip (owner + demo, public-safe tips.json): one at a time, ← → or swipe, rotates per visit, "Got it" hides it for good.
  var TIPS = null, tipAt = 0, tipEl = null, hid = []; try { hid = JSON.parse(localStorage.getItem("mgr-tips-hid")) || []; } catch (e) {}
  function tipList() { return (TIPS || []).filter(function (x) { return hid.indexOf(x.id) < 0; }); }
  function tipFill() {
    var l = tipList(); if (!tipEl) return; tipEl.hidden = !l.length; if (!l.length) { if (document.body.classList.contains("ck-item") && tipEl.getClientRects().length && window.COCKPIT) COCKPIT.back(); return; } // the last tip is gone: back to the tiles, never an empty sheet
    tipAt = (tipAt % l.length + l.length) % l.length; var t = l[tipAt];
    tipEl.querySelector(".tip-t").textContent = t.t.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, ""); var g = tipDoor(t.t); tipEl.querySelector(".tip-go").textContent = g[0]; tipEl.querySelector(".tip-go").setAttribute("data-tipdoor", g[1]); tipEl.querySelector(".tip-n").textContent = (tipAt + 1) + "/" + l.length; tipEl.setAttribute("data-tip", t.id);
  }
  // every tip has the door it talks about
  function tipDoor(t) { return /only you/i.test(t) ? ["Open Only you", "you"] : /limit|fable|\bopus\b/i.test(t) ? ["See your limits", "limits"] : ["Write to Dak", "dak"]; }
  function tipStrip() {
    if (!TIPS) return null; if (tipEl) { tipFill(); return tipEl; }
    var btn = function (a, label, txt) { return h("button", "btn tip-b", txt, { type: "button", "data-tipgo": a, "aria-label": label }); };
    tipEl = h("div", "tip", [h("span", "tip-a", window.ISO ? ISO("idea") : "", { "aria-hidden": "true" }), h("span", "tip-k", "Pro tip"), h("p", "tip-t", "", { "aria-live": "polite" }), h("span", "tip-c", [btn("-1", "Previous tip", "←"), h("small", "tip-n"), btn("1", "Next tip", "→"), btn("hide", "Got it: hide this tip", "Got it")]), h("button", "btn tip-go", "", { type: "button" })], { role: "region", "aria-label": "Pro tip" });
    tipEl.addEventListener("click", function (e) {
      var d = e.target.closest("[data-tipdoor]"), C = window.COCKPIT; d = d && d.getAttribute("data-tipdoor"); if (d) return d === "dak" ? window.TAB && TAB("ideas") : !C ? undefined : d === "limits" ? C.sheet("limits") : C.more(true, "you-list");
      var b = e.target.closest("[data-tipgo]"); if (!b) return; var a = b.getAttribute("data-tipgo");
      if (a === "hide") { hid.push(tipEl.getAttribute("data-tip")); try { localStorage.setItem("mgr-tips-hid", JSON.stringify(hid)); } catch (x) {} } else tipAt += +a;
      tipFill();
    });
    var x0 = null; tipEl.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    tipEl.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { tipAt += dx < 0 ? 1 : -1; tipFill(); } }, { passive: true });
    tipFill(); return tipEl;
  }
  function loadTips() {
    if (TIPS) return; TIPS = [];
    var n = 0; try { n = +localStorage.getItem("mgr-tip-n") || 0; localStorage.setItem("mgr-tip-n", n + 1); } catch (e) {} tipAt = n;
    fetch("tips.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) {
      TIPS = (d.tips || []).filter(function (x) { return x && x.id && x.t; }); if (last) draw(last[0], last[1]);
    }).catch(function () {});
  }
  function extras(q) {
    var ts = tipStrip(), hd = root.querySelector("h2"); if (ts && hd) hd.after(ts);
    if (DEMO || !key) return;
    var box = h("div", "cr-x", [costCard(q), statusCard(q)]); root.appendChild(box);
  }
  function loadExtras() {
    if (DEMO || !key || FAQ) return;
    fetch("status-faq.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) { FAQ = d; if (last) draw(last[0], last[1]); }).catch(function () {});
    if (window.MGRDATA) MGRDATA("cost.json").then(function (d) { COST = d; }, function (s) { costErr = String(s || "error"); }).then(function () { if (last) draw(last[0], last[1]); });
  }
  // Demo: made-up sample work, nothing fetched or sent.
  // The words and numbers are the one sample every screen reads (demo-seed.js), written as a queue so the same reader is used.
  function sampleQ() { var S = window.MGRSAMPLE, L = S.limits, wk = S.iso(L.week);
    return "# status: reset=" + wk + " | updated=" + S.iso(-6) + " | used=" + L.wkall + " | pace=ok | s5h=" + L.s5h + "@" + S.iso(L.reset) + " | wkall=" + L.wkall + "@" + wk + " | wkfable=" + L.wkfable + "@" + wk + " | ctx=35 | extra=off\n## Deadlines\n" +
      S.dates.map(function (x) { return "- " + x.d + " | " + x.t + " | next: " + x.next; }).join("\n") + "\n## Shiv\n" + MOVES.map(function (i) { return "[ ] " + i.id + " | Shiv | " + i.t + " | " + (i.note || "Sample"); }).join("\n") +
      "\n## Claude\n" + S.jobs().map(function (i) { return "[" + i.st + "] " + i.id + " | Claude | " + i.t + " | " + i.note; }).join("\n") + "\n"; }
  var MOVES = null;
  function demoRead() { if (!MOVES) MOVES = window.MGRSAMPLE.you().slice(); last = [parse(sampleQ()), window.MGRSAMPLE.events]; last[0].demo = true; }
  var last = null, first = true, sig = "", lastAt = 0, inflight = false, again = false, TICK = +window.MGR_TICK || 6e4, drawn = "", evAt = 0;
  // What the last read of the queue really was. ok=false: the screen shows the last good copy (or nothing), never "all clear".
  var QS = window.MGRQSTATE = { ok: false, why: "not loaded yet", at: 0, dataAt: 0 }, lastMd = "";
  // dataAt = when the queue was last written: its own "updated=" stamp, or the moment this page saw it change. 0 = it does not say.
  function wrote(md, st) { var u = st.updated ? +new Date(st.updated) : 0; if (!(u > 0) || u - Date.now() > 12e4) u = 0; if (lastMd && lastMd !== md) QS.seen = Date.now(); lastMd = md; QS.dataAt = u || QS.seen ? Math.max(u, QS.seen || 0) : 0; if (window.MGRFRESH && MGRFRESH.data) MGRFRESH.data("queue", QS.dataAt); }
  function state(ok, why) { QS.ok = ok; QS.why = why || ""; QS.at = lastAt; root.toggleAttribute("data-old", !ok && !!last); document.dispatchEvent(new CustomEvent("mgr-queue-state", { detail: QS })); }
  var reason = function (s) { return s && s.rl ? s.msg : typeof s === "number" && s ? String(s) : typeof s === "string" && s ? s : navigator.onLine === false ? "offline" : "no connection"; };
  function ago() { if (!lastAt) return "loading…"; var s = Math.round((Date.now() - lastAt) / 1e3); return "updated " + (s < 60 ? s + "s" : Math.round(s / 60) + "m") + " ago"; }
  function stamp() { var e = root.querySelector(".cr-up"); if (e) { e.removeAttribute("data-age-pre"); e.textContent = ago(); } if (window.MGRFRESH) MGRFRESH.tick(); }
  // Everything that shows "needs you" or deadlines (Do next, Plan, Path) listens to this, so they all agree with this room.
  // `you` there = his moves he has not tapped Done on (one count on every screen); `youAll` keeps the sent ones for the list that shows "Sent".
  // A move that waits for another one is not his move yet: it stands in `later` and opens by itself. What has a last day within ten days comes first.
  function shut(q, i) { return (i.after || []).map(function (a) { return q.you.filter(function (x) { return x.id === a && !sent[a]; })[0]; }).filter(Boolean)[0]; }
  function unsent(q) { var soon = function (i) { return i.by && new Date(i.by + "T00:00") - Date.now() < 864e6 ? i.by : "9"; }; return q.you.filter(function (i) { return !sent[i.id] && !shut(q, i); }).map(function (i, n) { return [soon(i), n, i]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]; }).map(function (r) { return r[2]; }); }
  function later(q) { return q.you.filter(function (i) { return !sent[i.id] && shut(q, i); }).map(function (i) { return Object.assign({}, i, { waits: shut(q, i) }); }); }
  // his Done opened something, or it was the last one of its road: that gets a moment
  function won(q, id) { var x = q.you.filter(function (i) { return i.id === id; })[0], next = q.you.filter(function (i) { return (i.after || []).indexOf(id) > -1; }), open = next.filter(function (i) { return !sent[i.id] && !shut(q, i); })[0]; if (!x || !window.STARWIN || !next.length && !x.after) return; if (open) STARWIN("Unlocked", LE.move(open)); else if (!next.length) STARWIN("Road finished", LE.move(x)); }
  function tell(q, ev) { if (q) { q.ev = ev || []; q = Object.assign({}, q, { you: unsent(q), later: later(q), youAll: q.you }); if (DEMO && window.MGRPROJ) MGRPROJ.SAMPLE.you = q.you; } // a move ticked off in the demo leaves the quest board too
    window.MGRQ = q; document.dispatchEvent(new CustomEvent("mgr-queue", { detail: q })); }
  var rlTill = 0, rlTimer = 0;
  function load(force) {
    loadTips();
    if (DEMO) { if (!window.MGRSAMPLE.ready()) return window.MGRSAMPLE.when(load); demoRead(); tell(last[0], last[1]); return draw(last[0], last[1]); }
    if (force) MGRGATE.tap(); else if (rlTill && Date.now() < rlTill && MGRGATE.till()) return; // M1: GitHub asked us to wait: no request until then (a tap on "Try again" may ask once)
    if (!force && !QS.ok && QS.why !== "not loaded yet" && MGRGATE.shut("contents/QUEUE.md")) return; // it already says so on screen: nothing to ask, nothing to redraw
    if (inflight) { again = true; return; } inflight = true; loadExtras(); // a change seen mid-load is loaded right after, never dropped
    var pulse = first && window.MGRDATA ? MGRDATA("pulse.json") : get("pulse.json", true); first = false;
    var pErr = "";
    Promise.all([get("QUEUE.md"), pulse.then(function (j) { if (!j || !Array.isArray(j.events)) throw "unreadable file"; return j; }).catch(function (s) { pErr = reason(s); return null; })])
      .then(function (r) {
        inflight = false; lastAt = Date.now(); if (again) { again = false; setTimeout(load, 0); }
        // B1: a failed pulse is never "no events": keep the last good list (with its time) or say it is unknown.
        if (r[1]) evAt = lastAt;
        var ev = r[1] ? r[1].events.filter(function (e) { return e && e.t; }) : last ? last[1] : [], now = r[0] + "\u0000" + JSON.stringify(ev) + "\u0000" + pErr;
        wrote(r[0], parse(r[0]).status); state(true);
        if (now === sig && last) return stamp(); // nothing changed: no re-render, no flicker
        sig = now; last = [taps(parse(r[0])), ev]; last[0].evErr = pErr; last[0].evAt = pErr ? evAt : 0; tell(last[0], ev); var y = window.scrollY; draw(last[0], last[1]); stamp(); if (window.scrollY !== y) window.scrollTo({ top: y, behavior: "instant" });
      })
      .catch(function (s) { inflight = false; again = false; if (s === 401 && window.MGRSIGNOUT) return window.MGRSIGNOUT();
        var un = s && s.unreadable, rl = s && s.rl, why = un ? "queue could not be read (" + un + ")" : rl ? s.msg : navigator.onLine === false ? "offline" : "could not load (" + reason(s) + ")";
        state(false, why);
        if (rl) { rlTill = s.rl; clearTimeout(rlTimer); rlTimer = setTimeout(function () { rlTill = 0; if (!document.hidden) load(); }, Math.max(1e3, s.rl - Date.now() + 500)); } // M1: wait it out, then ask again by itself
        if (last) { var u = root.querySelector(".cr-up"), pre = why + " · last good " + hhmm(lastAt) + " · "; if (u) { u.setAttribute("data-age-pre", pre); u.textContent = pre + ago(); } return; }
        tell(null);
        root.innerHTML = '<h2>HQ</h2><p class="inote"' + (un ? " data-queue-bad" : "") + '>' + (un ? "QUEUE.md could not be read: " + esc(un) + ". Nothing is shown, because an unreadable queue is not an empty one." : rl ? '<span data-rl>' + esc(s.msg) + ". Your key is fine: GitHub is asking this device to slow down.</span>" : s === 401 ? "Key expired: make a new one in Owner." : s === 403 || s === 404 ? 'Your key can\'t read tijori yet: add <b>Contents → Read-only</b>. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens">Fix key ↗</a>' : "Couldn't load your queue (" + esc(reason(s)) + ").") + '</p><p><button class="btn" type="button" data-retry>↻ Try again</button></p>'; });
  }
  document.addEventListener("mgr-data", function (e) { var n = e.detail.name; if (DEMO || e.detail.err) return; if (n === "cost.json") MGRDATA(n).then(function (d) { COST = d; costErr = ""; if (last) draw(last[0], last[1]); }, function () {}); else if (n === "pulse.json" && (!QS.ok || last && last[0].evErr) && QS.why !== "not loaded yet") load(); }); // GitHub answers again
  document.addEventListener("mgr-truth", function () { if (last && COST) draw(last[0], last[1]); }); // the cockpit's limits arrived: the Cost sheet shows the same number
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-cost-retry]")) { costErr = ""; COST = null; if (last) draw(last[0], last[1]); if (window.MGRDATA) MGRDATA("cost.json", true).then(function (d) { COST = d; }, function (s) { costErr = String(s || "error"); }).then(function () { if (last) draw(last[0], last[1]); }); return; }
    if (e.target.closest("[data-how]")) { how = !how; return last && draw(last[0], last[1]); }
    if (e.target.closest("[data-retry],[data-refresh]")) return load(true);
    var li = e.target.closest(".cr-l li"), dz = li && li.querySelector("[data-dec]"); if (dz && !e.target.closest("a,button") && window.COCKPIT && COCKPIT.decide) return COCKPIT.decide(dz.dataset.dec); var jb = li && li.querySelector("[data-job]"); if (jb && window.COCKPIT && COCKPIT.job) return COCKPIT.job(jb.dataset.job); if (li && !e.target.closest("a,button")) return li.classList.toggle("open"); // one of his moves opens that one decision
    var b = e.target.closest("[data-done]"); if (b) { b.disabled = true; done(b.dataset.done); }
  });
  root.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-dec],[data-job]")) { e.preventDefault(); e.target.click(); } });
  // The one Done of the app (this room, the decision sheet of Dak and HQ, Quests). Once per move, however often it is tapped. Answers "" when it went, else plain words that say why not.
  // o: another short letter than Done ({ title, body, toast }), e.g. his yes, almost or no to a thought (learn.js, C234)
  function done(id, o) {
    if (sent[id]) return Promise.resolve(""); if (going[id]) return going[id];
    if (DEMO) { sent[id] = 1; tell(last[0], last[1]); won(last[0], id); draw(last[0], last[1]); return Promise.resolve(""); }
    return going[id] = MGRGATE.go("", function () { return fetch(API + "/issues", { method: "POST", cache: "no-store", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, body: JSON.stringify({ title: o ? o.title : "done " + id, body: o ? o.body : "Shiv tapped Done on " + id + " in the Control Room. Claude: verify, then tick it in QUEUE.md.", labels: ["idea"] }) }); }, true)
      .then(function (r) { if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } sent[id] = 1; note = ""; if (last) { tell(last[0], last[1]); won(last[0], id); } if (window.TOAST) TOAST(o ? o.toast : "Sent. Claude checks it and ticks it off."); return ""; })
      .catch(function (s) { note = s && s.rl ? esc(s.msg) + ". Not sent: tap Done again after that." : s === 403 || s === 404 ? 'Your key can\'t post yet: give it Issues → Read and write. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens">Edit key ↗</a>' : "Couldn't send, try again.";
        var say = s && s.rl ? "Not sent. " + s.msg + ". Tap Done again after that." : s === 403 || s === 404 ? "Not sent. Your key can read but not post." : "Not sent. Check your connection and tap Done again."; if (o) say = say.replace("tap Done", "tap").replace("Tap Done", "Tap"); if (window.TOAST) TOAST(say); return say; })
      .then(function (no) { delete going[id]; if (last) draw(last[0], last[1]); return no; });
  }
  window.MGRDONE = done;
  root.addEventListener("toggle", function (e) { var t = e.target; if (t.classList && t.classList.contains("cr-act")) act = t.open; if (t.classList && t.classList.contains("cr-more") && t.isConnected) { if (t.classList.contains("cr-on-more")) allOn = t.open; else if (t.classList.contains("cr-wait-more")) allWait = t.open; else allYou = t.open; t.querySelector("summary").textContent = moreWord(t.querySelectorAll("li").length, t.open); } if (t.getAttribute && t.getAttribute("data-keep")) OPEN[t.getAttribute("data-keep")] = t.open; }, true);
  // Live while visible: refetch on return (visibility, focus, back/forward cache) and every TICK; paused when hidden.
  var soon = function () { if (!document.hidden && Date.now() - lastAt > 3e3) load(); };
  document.addEventListener("visibilitychange", soon); window.addEventListener("focus", soon); window.addEventListener("online", soon); // L1: back online = ask now, not at the next tick window.addEventListener("pageshow", function (e) { if (e.persisted) soon(); });
  if (!DEMO) { setInterval(function () { if (!document.hidden) load(); }, TICK); if (!window.MGRFRESH) setInterval(stamp, 5e3); }
  if (!DEMO && window.MGRSYNC && MGRSYNC.on) MGRSYNC.on(load); // beacon saw a new commit: reload QUEUE.md + pulse.json now (ETag: unchanged files are free)
  // H4: everything on this screen that depends on the clock is repainted while the page stays open, even when the files never change.
  // Countdown nodes ([data-until], [data-resets]) are rewritten in place; when the local date changes the room is redrawn and every
  // listener (mission, ask, plan) is told again, so "done today" and the deadline days belong to the new day.
  function clock() {
    ages(); if (!last) return;
    if (drawn && drawn !== today()) { var y = window.scrollY; if (DEMO) demoRead(); tell(last[0], last[1]); draw(last[0], last[1]); if (!DEMO) stamp(); if (window.scrollY !== y) window.scrollTo({ top: y, behavior: "instant" }); return; }
    [].forEach.call(root.querySelectorAll("[data-until]"), function (el) { var t = until(el.getAttribute("data-until")); if (el.textContent !== t) el.textContent = t; });
    [].forEach.call(root.querySelectorAll("[data-resets]"), function (el) { var t = resetsIn(el.getAttribute("data-resets")); if (el.textContent !== t) el.textContent = t; });
  }
  window.MGRCLOCK = clock; // test hook
  window.MGRCOST = function () { return { data: COST, err: costErr }; }; // the Core reads the cost figures already loaded here
  // The shared one-second timer when sync.js offers it, else one timer here (it also does the snapshot ages, in the demo too).
  if (window.MGRFRESH && typeof MGRFRESH.on === "function") MGRFRESH.on(clock); else setInterval(clock, 1e3);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) clock(); });
  // Pull to refresh (phone): drag down from the top of the page.
  var y0 = null; root.addEventListener("touchstart", function (e) { y0 = window.scrollY <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  root.addEventListener("touchend", function (e) { if (y0 !== null && e.changedTouches[0].clientY - y0 > 80) load(true); y0 = null; }, { passive: true });
  document.addEventListener("mgr-queue-ask", function () { load(true); }); // a Retry on another screen
  load();
})();
