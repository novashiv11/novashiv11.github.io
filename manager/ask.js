// One-tap answers (C59): chips at the top of the Control tab that answer the questions Shiv keeps typing to Claude.
// "Kitna time?", "Atka kya?", "Kya live hua?", "Mujhe kya karna hai?" Each opens a bottom sheet built only from data the
// page already holds (queue + pulse from control.js, the Claude heartbeat, app pills). A tap makes no request and no AI call.
// Owner + demo only. Demo answers from the sample data and never fetches. Built with DOM nodes, no HTML strings.
(function () {
  var D = document, H = D.documentElement, W = window, STALE = 6e5, TICK = 6e4;
  var own = function () { return H.classList.contains("owner"); };
  var demo = function () { return !!(W.DEMO || {}).on; };
  var priv = function () { return own() || demo(); };
  function h(tag, cls, kids, attrs) {
    var e = D.createElement(tag); if (cls) e.className = cls;
    [].concat(kids == null ? [] : kids).forEach(function (k) { if (k != null && k !== "") e.append(k.nodeType ? k : String(k)); });
    for (var a in attrs || {}) e.setAttribute(a, attrs[a]); return e;
  }
  var two = function (n) { return ("0" + n).slice(-2); };
  var clock = function (d) { return two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds()); };
  var hm = function (t) { var d = new Date(t); return two(d.getHours()) + ":" + two(d.getMinutes()); };
  // The local date, asked on every answer (control.js owns the one definition), so a sheet opened after midnight is about the new day.
  var day = function () { if (W.MGRTODAY) return W.MGRTODAY(); var d = new Date(); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };
  function age(ms) { // "45s", "12m", "3h 5m", "2d"
    var s = Math.max(0, Math.round(ms / 1e3)); if (s < 60) return s + "s"; var m = Math.floor(s / 60); if (m < 60) return m + "m";
    var hr = Math.floor(m / 60); return hr < 48 ? hr + "h" + (m % 60 ? " " + (m % 60) + "m" : "") : Math.floor(hr / 24) + "d";
  }
  var A = W.ASK = { live: null, liveAt: 0, qAt: 0, src: "" }; // test hook + state (src: where the heartbeat comes from, MGRLIVE or poll)

  // ---------- data: nothing here runs on a tap ----------
  var Q = null;
  var evs = function () { return (Q && Q.ev) || []; };
  // Claude heartbeat (tijori live.json: at, task, step, pct, eta). Demo gets a labelled sample. The owner copy comes from update.js,
  // which already fetches live.json for the live strip and shares it as window.MGRLIVE: ONE request serves both. Only when MGRLIVE is
  // absent (update.js not loaded) does this file ask by itself: once a minute through MGRDATA (owner.js: key-only, ETag). No key is read here.
  var busy = false, hooked = false;
  function gotLive(j) { if (j && typeof j === "object") { A.live = j; A.liveAt = Date.now(); paint(); } }
  function hook() { if (!hooked && W.MGRLIVE && W.MGRLIVE.on) { hooked = true; A.src = "MGRLIVE"; W.MGRLIVE.on(gotLive); } return hooked; }
  function pull() { // fallback only
    if (hook() || !own() || demo() || D.hidden || busy || !W.MGRDATA) return;
    busy = true; A.src = "poll";
    W.MGRDATA("live.json", !!A.liveAt).then(function (j) { busy = false; gotLive(j); }, function () { busy = false; });
  }
  function live() {
    if (demo() || !own()) return { at: new Date(Date.now() - 4e4).toISOString(), task: "Testing every app on phone and laptop", step: "phone checks", pct: 67, eta: "6m", sample: 1 };
    return A.live;
  }
  function apps() {
    return [].map.call(D.querySelectorAll("#grid article.card"), function (c) {
      var p = c.querySelector(".pill"); return { n: (c.querySelector("h2") || {}).textContent || "?", down: !!p && p.classList.contains("down") };
    });
  }
  function lims() {
    var s = (Q && Q.status) || {}, out = [];
    Object.keys(s).forEach(function (k) {
      if (!/^(used|s5h|wk[a-z0-9-]{1,20}|ctx)$/i.test(k)) return; var m = String(s[k]).match(/^(\d+(?:\.\d+)?)/); if (!m) return;
      out.push({ n: k === "used" ? "Week" : k === "s5h" ? "5-hour" : k === "ctx" ? "Context" : "Week " + k.slice(2), p: Math.max(0, Math.min(100, +m[1])) });
    });
    return out;
  }
  // The service worker version this page runs on: its cache name (no request), else the ?v= this script was loaded with.
  var me = D.currentScript && /[?&]v=(\d+)/.exec(D.currentScript.src), ver = me ? "mgr-v" + me[1] : "", verSrc = "page";
  function readVer() {
    try { if (W.caches && navigator.serviceWorker && navigator.serviceWorker.controller) caches.keys().then(function (ks) {
      var n = ks.map(function (k) { var m = /^mgr-v(\d+)$/.exec(k); return m ? +m[1] : 0; }).sort(function (a, b) { return b - a; })[0];
      if (n) { ver = "mgr-v" + n; verSrc = "service worker"; paint(); }
    }, function () {}); } catch (e) {}
  }

  // ---------- answers ----------
  var row = function (k, v, lv) { return h("li", "ms-r" + (lv ? " lv-" + lv : ""), [h("span", "", k), h("b", "ms-n", v)]); };
  var list = function (rows) { return h("ul", "ms-rl", rows); };
  var big = function (t) { return h("p", "ms-big ask-big", t); };
  var dim = function (t) { return h("p", "ms-dim", t); };
  // B2: what "Atka kya?" really looked at, each with its own age. A source that failed, was never checked or is too old is amber and
  // named; the answer may say "nothing stuck" only when every source here was checked recently.
  var QMAX = 12e4, APPMAX = 3e5; // queue + pulse reload every minute; the app check repeats every 3 minutes (index.html)
  function sources() {
    if (demo()) return [{ id: "sample", n: "All sources", ok: true, t: "sample data (demo)" }];
    var now = Date.now(), off = navigator.onLine === false, out = [];
    var src = function (id, n, t0, max, err) {
      var a = t0 ? now - t0 : NaN, ok = !err && !off && !!t0 && a <= max;
      out.push({ id: id, n: n, ok: ok, at: t0 || 0, t: ok ? "checked " + age(a) + " ago" : (err ? err + " · " : off ? "offline · " : "") + (t0 ? "last good " + hm(t0) + " · " + age(a) + " ago" + (!err && !off ? " · too old" : "") : "not checked") });
    };
    var qs = W.MGRQSTATE || { ok: !!Q, why: "", at: A.qAt }, c = W.MGR && W.MGR.checked ? W.MGR.checked() : null;
    src("queue", "Queue (jobs, deadlines)", qs.at, QMAX, qs.ok ? "" : qs.why || "not loaded");
    src("pulse", "Pulse (gate, ships)", Q ? (Q.evErr ? Q.evAt : qs.at) : 0, QMAX, Q && Q.evErr ? "could not load (" + Q.evErr + ")" : "");
    src("apps", "Apps up/down", c ? c.at : 0, APPMAX, "");
    var j = live(), at = j && Date.parse(j.at), old = at ? now - at : NaN;
    var skew = !!at && at - now > 12e4 && !j.sample; // M8: dated in the future = unreadable, never "0s old"
    out.push({ id: "heartbeat", n: "Claude heartbeat", ok: !!at && !skew && old <= STALE, own: 1, at: at || 0, t: skew ? "clock mismatch · stamped " + hm(at) + ", in the future" : at ? "written " + age(old) + " ago" + (old > STALE ? " · too old" : "") : "none yet" });
    var up = Q && Q.status ? Q.status.updated : "", ag = Q && W.MGRAGE ? W.MGRAGE(up) : null;
    // Claude writes the limits by hand from the desktop app, so 10 to 30 minutes old is normal: checked (calm grey) up to 60 minutes, "stale" only after.
    out.push({ id: "limits", n: "Limits snapshot", ok: !!ag && !ag.stale && qs.ok, calm: !!ag && !!ag.old && !ag.stale && qs.ok, at: up ? Date.parse(up) || 0 : 0, t: ag ? ag.t : "not checked" });
    return out;
  }
  var srcList = function (S) { return h("ul", "ms-rl ask-src", S.map(function (s) { return h("li", "ms-r" + (s.calm ? " ask-calm" : " lv-" + (s.ok ? "ok" : "warn")), [h("span", "", s.n), h("b", "ms-n", s.t)], { "data-ask-src": s.id, "data-ok": String(s.ok) }); }), { "aria-label": "What was checked, and when" }); };
  var ANS = {
    time: function () {
      var j = live(), out = [], at = j && Date.parse(j.at), old = at ? Date.now() - at : NaN;
      if (!j || !at) out.push(big("No heartbeat yet"), dim("Claude has not written a heartbeat this page can read."));
      else if (at - Date.now() > 12e4 && !j.sample) out.push(big("clock mismatch"), dim("The heartbeat is stamped " + hm(at) + ", which is in the future, so its age and ETA cannot be trusted."), list([row("Last task", j.task || "–")]));
      else if (old > STALE) out.push(big("no fresh heartbeat (" + age(old) + " old)"), dim("Claude is idle or not reporting, so there is no ETA to trust."),
        list([row("Last task", j.task || "–"), row("Last step", j.step || "–")]));
      else { var pct = Math.max(0, Math.min(100, +j.pct || 0)), eta = String(j.eta || "").replace(/^~/, "");
        out.push(big(eta ? "~" + eta + " left" : pct >= 100 ? "Done" : "No ETA given"), list([row("Task", j.task || "–"), row("Step", j.step || "–"), row("Progress", pct + "%", pct >= 100 ? "ok" : ""), row("ETA", eta ? "~" + eta : "–"), row("Heartbeat", age(old) + " old", "ok")])); }
      if (j && j.sample) out.push(dim("Sample heartbeat (demo)."));
      // Both limits, the 5-hour one first (the one Shiv thinks in): "5-hour limit · 43% · resets in 2h 15m", "Week · 61% · resets in 2d".
      // A reset time that has passed says "reset due". A snapshot over 10 minutes old carries its age on each row ("as of 10:52 · 15m ago").
      var st = (Q && Q.status) || {}, sa = W.MGRAGE && (st.s5h || st.wkall || st.used) ? W.MGRAGE(st.updated) : null, lr = [];
      var lim = function (id, label, raw, fb) {
        var m = String(raw || "").match(/^(\d+(?:\.\d+)?)%?(?:@(\S+))?$/); if (!m) return;
        var ms = new Date(m[2] || fb || "") - new Date(), v = Math.max(0, Math.min(100, +m[1])) + "%" + (isNaN(ms) ? "" : " · " + (ms > 0 ? "resets in " + age(ms) : "reset due"));
        lr.push(h("li", "ms-r" + (sa && sa.stale ? " lv-warn" : ""), [h("span", "", label), h("b", "ms-n", [v, sa && sa.old ? h("small", "ask-old", sa.t) : ""])], { "data-ask-lim": id }));
      };
      lim("s5h", "5-hour limit", st.s5h); lim("week", "Week", st.wkall || st.used, st.reset);
      if (lr.length) out.push(list(lr));
      return out;
    },
    stuck: function () {
      var rows = [], t = day(), ev = evs(), s = (Q && Q.status) || {};
      // Gate runs are counted by the mission gate pill's own main-only rule (MISSION.onMain): a branch or worktree run never counts (C63b).
      var main = (W.MISSION || {}).onMain || function () { return true; };
      var gates = ev.filter(function (e) { return e.d === t && (e.k === "pass" || e.k === "fail") && main(e); }), fail = gates.filter(function (e) { return e.k === "fail"; }).slice(-1)[0];
      if (fail) { var red = gates[gates.length - 1].k === "fail"; rows.push(row("❌ Gate failed today: " + fail.t, red ? "RED" : "green since", red ? "bad" : "warn")); }
      if (/^(red|fail)/i.test(String(s.gate || ""))) rows.push(row("❌ Gate status", "RED", "bad"));
      apps().filter(function (a) { return a.down; }).forEach(function (a) { rows.push(row("🔴 " + a.n, "DOWN", "bad")); });
      var j = live(), at = j && Date.parse(j.at);
      if (!j || !at) rows.push(row("💤 Claude heartbeat", "none yet", "warn"));
      else if (at - Date.now() > 12e4 && !j.sample) rows.push(row("💤 Claude heartbeat", "clock mismatch", "warn"));
      else if (Date.now() - at > STALE) rows.push(row("💤 Claude heartbeat stale", age(Date.now() - at) + " old", "warn"));
      lims().forEach(function (x) { if (x.p >= 90) rows.push(row("🔋 " + x.n + " limit", x.p + "%", "bad")); });
      // Not checked is not the same as fine: those sources are counted and named. (The heartbeat has its own row above.)
      var S = sources(), un = S.filter(function (x) { return !x.ok && !x.own; }), names = un.map(function (x) { return x.n; }).join(", ");
      if (rows.length) return [big(rows.length + " atka hua" + (un.length ? " · " + un.length + " not checked" : "")), list(rows), un.length ? dim("Not checked or too old: " + names + ". There may be more.") : "", srcList(S)];
      if (un.length) return [h("p", "ms-big ask-big ask-unsure", un.length + " not checked ⚠", { "data-ask-unsure": String(un.length) }), dim("Nothing looks stuck in what was checked, but this was not checked or is too old: " + names + "."), srcList(S)];
      return [big("Kuch atka nahi ✓"), dim(demo() ? "From the sample data." : "Every source below was checked recently."), srcList(S)];
    },
    shipped: function () {
      var t = day(), ships = evs().filter(function (e) { return e.d === t && e.k === "ship"; }).reverse(), out = [];
      out.push(big(ships.length ? ships.length + " live today" : "Nothing shipped today yet"));
      if (ships.length) out.push(list(ships.map(function (e) { return row("🚀 " + (W.MGRNEWS ? W.MGRNEWS(e) : e.t), (W.MGRAGO && W.MGRAGO(e.at || e.ts)) || "today", "ok"); })));
      out.push(list([row("Running version", ver || "unknown"), row("Read from", ver ? verSrc : "–")]));
      return out;
    },
    todo: function () {
      if (!Q) return [big("Queue not loaded yet"), dim("It fills in by itself when the Control Room has loaded.")];
      var t = day(), you = Q.you || [], top = you.slice(0, 3), out = [];
      out.push(big(you.length ? you.length + " waiting on you" : "Nothing waiting on you 🎉"));
      if (top.length) out.push(h("ol", "ask-todo", top.map(function (i) {
        return h("li", "", [h("span", "", [h("b", "", i.t), i.note ? h("small", "", i.note) : ""]),
          i.link && !demo() && /^https:\/\//.test(i.link) ? h("a", "btn go", "Go ↗", { href: i.link, target: "_blank", rel: "noopener", "aria-label": "Open " + i.id }) : ""], { "data-ask-item": i.id }); })));
      if (you.length > 3) out.push(dim("+" + (you.length - 3) + " more in Only you below."));
      var dl = (Q.dl || []).filter(function (x) { return x.d >= t; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; })[0];
      if (dl) { var n = Math.round((new Date(dl.d) - new Date(t)) / 864e5);
        out.push(list([row("⏳ Next deadline: " + dl.t, n ? "in " + n + "d" : "today", n <= 1 ? "bad" : n <= 3 ? "warn" : ""), row("Next step", dl.next || "–")])); }
      else out.push(dim("No deadline ahead."));
      return out;
    }
  };
  var CH = [["todo", "Mujhe kya karna hai?"], ["time", "Kitna time?"], ["stuck", "Atka kya?"], ["shipped", "Kya live hua?"]]; // M4: "what needs me" first

  // ---------- bottom sheet (same look as the mission sheets), repainted every second while open ----------
  var sheet = null, back = null, body = null, prev = null, kind = "", timer = 0, lid = 0;
  function close() {
    if (!sheet) return; clearInterval(timer); var id = lid; lid = 0; sheet = back = body = null; kind = ""; W.LE.sheet.close(id); D.body.classList.remove("ms-lock");
    if (prev && prev.focus) prev.focus(); prev = null;
  }
  function paint() {
    if (!sheet || !ANS[kind]) return; var now = new Date();
    var qs = W.MGRQSTATE, qat = qs ? qs.at : A.qAt; // the last GOOD read of the queue, not the last time this sheet was told something
    var src = demo() ? "sample data" : Q && qat ? (qs && !qs.ok ? "queue NOT read, last good " : "queue read ") + age(now - qat) + " ago" : "";
    body.replaceChildren.apply(body, ANS[kind]().concat(h("p", "ask-asof ms-n", ["as of " + clock(now), src ? h("small", "", " · " + src) : ""])));
  }
  function open(k, from) {
    var c = CH.filter(function (x) { return x[0] === k; })[0]; if (!c || !priv()) return;
    close(); prev = from || D.activeElement; kind = k; body = h("div", "ms-sb ask-body");
    back = h("div", "ms-back", null, { "data-ask-close": "" });
    sheet = h("div", "ms-sheet ask-sheet", [h("div", "ms-grab", null, { "aria-hidden": "true" }), h("div", "ms-sh", [h("h3", "", c[1]), h("button", "ms-x", "✕", { type: "button", "aria-label": "Close", "data-ask-close": "" })]), body],
      { role: "dialog", "aria-modal": "true", "aria-label": c[1], "data-ask": k });
    lid = W.LE.sheet.open([back, sheet], close); D.body.classList.add("ms-lock"); paint(); sheet.querySelector(".ms-x").focus(); // mounted in the shell's layer host
    timer = setInterval(paint, 1e3);
  }
  A.open = open; A.close = close;

  // ---------- the chip row ----------
  var cr = D.getElementById("control"), bar = null;
  // M4: when the row scrolls, its cut edge fades, so the chips that are off-screen are hinted at (class "more" = more to the right, "less" = to the left)
  function more() { if (!bar) return; var x = bar.scrollLeft, max = bar.scrollWidth - bar.clientWidth; bar.classList.toggle("more", max - x > 4); bar.classList.toggle("less", x > 4); }
  function chips() {
    if (!cr) return;
    if (!priv()) { if (bar) bar.hidden = true; return; }
    if (!bar) { bar = h("nav", "ask", CH.map(function (c) { return h("button", "ask-c", c[1], { type: "button", "data-ask-chip": c[0], "aria-haspopup": "dialog" }); }), { id: "ask", "data-sec": "control", "aria-label": "One-tap answers" });
      (D.getElementById("mission") || cr).before(bar); bar.addEventListener("scroll", more, { passive: true }); addEventListener("resize", more); }
    bar.hidden = false; more();
  }
  D.addEventListener("click", function (e) {
    var t = e.target; if (!t.closest) return;
    if (sheet && t.closest("[data-ask-close]")) return close();
    var c = t.closest("[data-ask-chip]"); if (c) open(c.getAttribute("data-ask-chip"), c);
  });
  D.addEventListener("keydown", function (e) {
    if (!sheet) return;
    if (e.key === "Escape") return close();
    if (e.key === "Tab") { // keep the keyboard inside the sheet while it is open
      var f = sheet.querySelectorAll("button,a[href]"), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); } else if (!sheet.contains(D.activeElement)) { e.preventDefault(); a.focus(); }
    }
  });
  D.addEventListener("mgr-queue", function (e) { Q = e.detail; A.qAt = Date.now(); chips(); paint(); });
  if (W.MGRQ) { Q = W.MGRQ; A.qAt = Date.now(); }
  chips(); readVer();
  // update.js is deferred, so MGRLIVE appears only when the page has been read: start after that, or this file would ask first.
  var start = function () { pull(); setInterval(pull, TICK); D.addEventListener("visibilitychange", pull); };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
