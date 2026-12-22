/* Demo mode (shared core, same file in every app).
   Open the app with ?demo to explore it with rich sample data and a spotlight tour of the best features.
   Your real data is never read or changed: while demo is on, IndexedDB databases and localStorage keys are
   redirected to separate "demo:<app>:" copies. Exit (top pill) deletes the whole demo copy and goes back to your own data,
   so no sample data stays on the device.
   <app> is the first folder of the URL (/lifeos/ -> "lifeos"), so apps sharing one origin never see each other's demo.
   Load this as the FIRST script in <head> (a classic script, not a module), so it runs before the app opens storage.
   App hooks:  DEMO.on  ·  DEMO.needsSeed() / DEMO.seeded()  ·  DEMO.tour([...steps])  ·  DEMO.start()
   Autoplay: steps play by themselves (Pause, Space, or any tap in the app stops it). ?demo&step=6 starts at a step,
   ?demo&speed=1.5 plays faster, ?demo&manual starts paused. ←/→ (or a presentation clicker) move between steps.
   Step: { go: "#/route" | fn, page: "/path/" (multi-page apps: loads it and resumes the tour there),
           sel: "css" | ["css", ...], title, text, fill: [["css", "value"]], tap: "css" | ["css", ...], wait: ms } */
(function () {
  "use strict";
  var W = window, parts = location.pathname.split("/"), APP = parts.length > 2 ? parts[1] : "app";
  var P = "demo:" + APP + ":", KEY = "demo-mode:" + APP, TOURED = "demo-toured:" + APP, STEP = "demo-step:" + APP, MIN = "demo-min:" + APP, PLAY = "demo-play:" + APP;
  var ss = null; try { ss = W.sessionStorage; } catch (e) {}
  var url = new URL(location.href);
  var flag = function (v) { try { v ? ss.setItem(KEY, "1") : ss.removeItem(KEY); } catch (e) {} };
  if (url.searchParams.has("demo")) flag(true);
  if (url.searchParams.has("nodemo")) flag(false);
  var SPEED = Math.min(4, Math.max(0.25, parseFloat(url.searchParams.get("speed")) || 1)), START = parseInt(url.searchParams.get("step"), 10) || 0;
  if (url.searchParams.has("manual")) try { ss.setItem("demo-play:" + (location.pathname.split("/").length > 2 ? location.pathname.split("/")[1] : "app"), "0"); } catch (e) {}
  var on = false; try { on = ss.getItem(KEY) === "1"; } catch (e) {}
  var D = W.DEMO = { on: on, prefix: P, steps: [], label: { head: "✨ Best features", pause: "❚❚", play: "▶", resume: "▶ Resume tour" }, // an app may set DEMO.label before the tour shows
    needsSeed: function () { return false; }, seeded: function () {}, tour: function () {}, start: function () {} };
  if (!on) return;

  // ---------- storage redirect ----------
  var idb = W.indexedDB, rawDbs = null;
  if (idb) {
    var open0 = idb.open.bind(idb), del0 = idb.deleteDatabase.bind(idb);
    rawDbs = idb.databases ? idb.databases.bind(idb) : null;
    idb.open = function (n, v) { return v === undefined ? open0(P + n) : open0(P + n, v); };
    idb.deleteDatabase = function (n) { return del0(P + n); };
    if (rawDbs) idb.databases = function () {
      return rawDbs().then(function (l) { return l.filter(function (x) { return x.name.indexOf(P) === 0; }).map(function (x) { return { name: x.name.slice(P.length), version: x.version }; }); });
    };
  }
  var SP = Storage.prototype, LS = null; try { LS = W.localStorage; } catch (e) {}
  var g = SP.getItem, s = SP.setItem, r = SP.removeItem, k = SP.key, c = SP.clear;
  var lenD = Object.getOwnPropertyDescriptor(SP, "length");
  var mine = function (st) { return LS && st === LS; };
  var demoKeys = function () { var out = [], n = lenD.get.call(LS); for (var i = 0; i < n; i++) { var x = k.call(LS, i); if (x && x.indexOf(P) === 0) out.push(x); } return out; };
  SP.getItem = function (x) { return g.call(this, mine(this) ? P + x : x); };
  SP.setItem = function (x, v) { return s.call(this, mine(this) ? P + x : x, v); };
  SP.removeItem = function (x) { return r.call(this, mine(this) ? P + x : x); };
  SP.clear = function () { if (!mine(this)) return c.call(this); demoKeys().forEach(function (x) { r.call(LS, x); }); };
  SP.key = function (i) { if (!mine(this)) return k.call(this, i); var l = demoKeys(); return i < l.length ? l[i].slice(P.length) : null; };
  if (lenD && lenD.configurable) Object.defineProperty(SP, "length", { configurable: true, get: function () { return mine(this) ? demoKeys().length : lenD.get.call(this); } });

  D.needsSeed = function () { try { return g.call(LS, P + "__seeded") !== "1"; } catch (e) { return false; } };
  D.seeded = function () { try { s.call(LS, P + "__seeded", "1"); } catch (e) {} };
  // Wipe this app's whole demo copy: localStorage keys, IndexedDB databases and the tab's demo flags.
  // Exit and Reset both use it, so a demo never leaves sample data behind on the device.
  function wipe(then) {
    try { demoKeys().forEach(function (x) { r.call(LS, x); }); [TOURED, MIN, STEP, PLAY].forEach(function (x) { ss.removeItem(x); }); } catch (e) {}
    var names = (D.dbs || []).slice(), fin = false, done = function () { if (!fin) { fin = true; then(); } };
    var del = function () { var left = names.length; if (!left) return done(); names.forEach(function (n) { var q = del0(P + n); q.onsuccess = q.onerror = q.onblocked = function () { if (--left === 0) done(); }; }); };
    setTimeout(done, 1500); // never hang on a blocked delete: it finishes once this page closes its connections
    if (rawDbs) rawDbs().then(function (l) { l.forEach(function (x) { if (x.name.indexOf(P) === 0 && names.indexOf(x.name.slice(P.length)) < 0) names.push(x.name.slice(P.length)); }); del(); }, del); else del();
  }
  D.exit = function () {
    flag(false);
    wipe(function () { var u = new URL(location.href); u.searchParams.delete("demo"); if (u.href === location.href) location.reload(); else location.replace(u.href); }); // same URL with a #hash would not reload
  };
  D.reset = function () { wipe(function () { location.reload(); }); };

  // ---------- UI: pill + spotlight tour ----------
  var CSS = "#demo-pill{position:fixed;top:calc(env(safe-area-inset-top,0px) + 6px);left:50%;transform:translateX(-50%);z-index:2147483600;display:flex;align-items:center;gap:4px;padding:4px 4px 4px 12px;border-radius:99px;background:#111;color:#fff;font:600 .8125rem/1 system-ui,-apple-system,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.28);white-space:nowrap;max-width:calc(100vw - 16px)}" +
    "#demo-pill b{color:#ffd84d;margin-right:4px}#demo-pill .s{opacity:.75;margin-right:6px}#demo-pill button{font:600 .8125rem/1 system-ui,sans-serif;border:0;border-radius:99px;padding:8px 11px;min-height:32px;background:#2b2b2b;color:#fff;cursor:pointer}#demo-pill button.y{background:#ffd84d;color:#111}" +
    "#demo-pill.min{padding:4px 12px;min-height:32px;cursor:pointer}#demo-pill.min .x{display:none}#demo-pill.min b{margin:0}#demo-pill button:focus-visible,.demo-tip button:focus-visible{outline:3px solid #ffd84d;outline-offset:2px}" +
    ".demo-ring{position:fixed;z-index:2147483500;border-radius:14px;pointer-events:none;box-shadow:0 0 0 4px #ffd84d,0 0 0 9999px rgba(10,10,12,.55);transition:all .25s ease}" +
    ".demo-ring::after{content:'';position:absolute;inset:-4px;border-radius:16px;border:3px solid #ffd84d;animation:demoPulse 1.4s ease-out infinite}" +
    "@keyframes demoPulse{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.12)}}" +
    ".demo-tip{position:fixed;left:50%;transform:translateX(-50%);z-index:2147483550;width:min(380px,calc(100vw - 20px));background:#fff;color:#14161a;border-radius:18px;padding:16px 16px 12px;box-shadow:0 16px 48px rgba(0,0,0,.35);font:.9375rem/1.45 system-ui,-apple-system,sans-serif}" +
    ".demo-tip.dt-side{transform:none;transition:top .25s ease}.demo-tip.dt-top{top:calc(env(safe-area-inset-top,0px) + 52px)}.demo-tip.dt-bot{bottom:calc(env(safe-area-inset-bottom,0px) + 14px)}" +
    ".demo-tip .n{font:700 .6875rem/1 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6d00;margin-bottom:6px}.demo-tip h3{margin:0 0 6px;font:700 1.125rem/1.2 system-ui,sans-serif}.demo-tip p{margin:0 0 12px}" +
    ".demo-tip .a{display:flex;gap:8px;justify-content:flex-end}.demo-tip button{font:600 .875rem/1 system-ui,sans-serif;border:0;border-radius:10px;padding:0 14px;min-height:40px;cursor:pointer;background:#eceef1;color:#14161a}.demo-tip button.y{background:#14161a;color:#fff}.demo-tip button.q{margin-right:auto;background:none;color:#5b626c;padding:0 4px}" +
    ".demo-tip .pb{height:4px;border-radius:4px;background:#eceef1;margin:0 0 10px;overflow:hidden}.demo-tip .pb i{display:block;height:100%;width:0;background:#ffd84d}.demo-tip .pb i.run{animation:demoBar linear forwards}@keyframes demoBar{to{width:100%}}.demo-tip button.p{min-width:44px;padding:0 10px}" +
    ".demo-ring.dt-free{box-shadow:0 0 0 3px rgba(255,216,77,.85)}.demo-ring.dt-free::after{animation:none;border-style:dashed;opacity:.7}" +
    ".demo-tip.dt-mini{width:auto;padding:6px;border-radius:99px;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);top:auto}.demo-tip.dt-mini>*:not(.a),.demo-tip.dt-mini .a>*:not(.r){display:none}" +
    ".demo-tip .r{display:none}.demo-tip.dt-mini .r{display:inline-flex;align-items:center;gap:6px;background:#ffd84d;color:#14161a;border-radius:99px;padding:0 18px;min-height:46px;font-weight:800;animation:dtNudge 1.6s ease-in-out infinite}" +
    "@keyframes dtNudge{0%{box-shadow:0 0 0 0 rgba(255,216,77,.8)}100%{box-shadow:0 0 0 14px rgba(255,216,77,0)}}" +
    "@media (prefers-reduced-motion:reduce){.demo-ring,.demo-tip.dt-side{transition:none}.demo-ring::after{animation:none}.demo-tip.dt-mini .r{animation:none}}";

  var ring = null, tip = null, idx = -1, raf = 0, target = null;
  var $ = function (sel) { var l = [].concat(sel || []); for (var i = 0; i < l.length; i++) { try { var all = document.querySelectorAll(l[i]); for (var j = 0; j < all.length; j++) if (all[j].getClientRects().length && !all[j].closest("#demo-pill,.demo-tip")) return all[j]; } catch (x) {} } return null; };
  var wait = function (sel, ms) { return new Promise(function (ok) { var t0 = Date.now(); (function poll() { var e = $(sel); if (e || Date.now() - t0 > ms) return ok(e); setTimeout(poll, 120); })(); }); };
  var sleep = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  var el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); };
  var setVal = function (e, v) {
    var proto = e.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : e.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    var d = Object.getOwnPropertyDescriptor(proto, "value"); d && d.set ? d.set.call(e, v) : (e.value = v);
    e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true }));
  };
  function place() {
    if (!ring) return;
    if (target && !target.isConnected && idx >= 0 && D.steps[idx]) target = $(D.steps[idx].sel); // the app redrew: find it again
    if (target && target.isConnected) {
      var b = target.getBoundingClientRect(), pad = 6, H = innerHeight;
      var top = Math.max(b.top - pad, 4), bot = Math.min(b.bottom + pad, H - 4); // clip to the screen
      ring.style.cssText = "left:" + (b.left - pad) + "px;top:" + top + "px;width:" + (b.width + pad * 2) + "px;height:" + Math.max(0, bot - top) + "px";
      var W = innerWidth, rR = W - b.right - pad - 40, rL = b.left - pad - 40, x = -1, tw = 0;
      if (!free && W >= 1000 && Math.max(rR, rL) >= 290) { // laptop: put the tip beside the spotlight, not over the app
        tw = Math.min(380, Math.max(rR, rL)); x = rR >= rL ? b.right + pad + 20 : b.left - pad - 20 - tw;
      }
      if (x >= 0) {
        var th = tip.offsetHeight || 200, y = Math.min(Math.max(top, 56), H - th - 14);
        tip.className = "demo-tip dt-side"; tip.style.cssText = "left:" + x + "px;top:" + Math.max(y, 8) + "px;width:" + tw + "px";
      } else { tip.style.cssText = ""; tip.className = "demo-tip dt-" + (top > H - bot ? "top" : "bot") + (free ? " dt-mini" : ""); } // the tip goes where there is more room
    } else { ring.style.cssText = "left:50%;top:40%;width:0;height:0"; tip.style.cssText = ""; tip.className = "demo-tip dt-bot" + (free ? " dt-mini" : ""); }
    raf = requestAnimationFrame(place);
  }
  // ---------- autoplay: every step plays by itself; Pause, a tap in the app, or Space stops it ----------
  var timer = 0, lock = null, free = false, ty = null;
  // Explore mode: you scroll or tap outside the spotlight on purpose -> the tour pauses, the page lights up,
  // and a bouncing "Resume" pill waits. Resume = tap the pill, tap inside the outlined area, or press Space.
  function freeMode(on) { free = !!on; if (ring) ring.classList.toggle("dt-free", free); if (tip) tip.classList.toggle("dt-mini", free); }
  function explore() { if (idx < 0 || free) return; freeMode(true); try { ss.setItem(PLAY, "0"); } catch (e) {} if (idx >= 0) arm(idx); }
  var stay = false; // resuming keeps your scroll position when the spotlight is already on screen
  function resume() { freeMode(false); try { ss.setItem(PLAY, "1"); } catch (e) {} if (idx >= 0) { stay = true; show(idx); } }
  // Scrolling through a spotlight taller than the screen is reading it: pause, don't leave the step.
  function inTall(e) { return target && e.target && target.contains(e.target) && target.getBoundingClientRect().height > innerHeight * 0.6; }
  function scrolled(e) { if (inTall(e)) { if (playing() && !free) setPlaying(false); } else explore(); }
  function onWheel(e) { if (e.isTrusted && Math.abs(e.deltaY) > 30) scrolled(e); }
  function onTouch(e) { if (!e.isTrusted || e.target.closest && e.target.closest(".demo-tip,#demo-pill")) return; var y = e.touches[0].clientY; if (e.type === "touchstart") ty = y; else if (ty != null && Math.abs(y - ty) > 40) { ty = null; scrolled(e); } }
  // Space belongs to the page only while you type; a focused radio or button does not count.
  function typing(t) { t = t || {}; var n = t.tagName || ""; return /TEXTAREA|SELECT/.test(n) || t.isContentEditable || (n === "INPUT" && !/^(radio|checkbox|button|submit|reset|range|color|file)$/.test(t.type)); }
  var playing = function () { try { return ss.getItem(PLAY) !== "0"; } catch (e) { return true; } };
  var setPlaying = function (v) { if (v && free) return resume(); try { ss.setItem(PLAY, v ? "1" : "0"); } catch (e) {} if (idx >= 0) arm(idx); };
  function wake(on) { try { if (on && !lock && navigator.wakeLock) navigator.wakeLock.request("screen").then(function (l) { lock = l; }, function () {}); if (!on && lock) { lock.release(); lock = null; } } catch (e) {} }
  function arm(i) { // (re)start the countdown for step i, or stop it when paused / on the last step
    clearTimeout(timer); if (!tip) return;
    var st = D.steps[i], bar = tip.querySelector(".pb i"), pb = tip.querySelector(".p"), last = i === D.steps.length - 1, on = playing() && !last;
    if (pb) { pb.textContent = playing() ? D.label.pause : D.label.play; pb.setAttribute("aria-label", playing() ? "Pause" : "Play"); }
    if (bar) { bar.classList.remove("run"); void bar.offsetWidth; }
    wake(on); if (!on || !st) return;
    var ms = Math.round(Math.min(10000, Math.max(5000, 2500 + (st.title.length + st.text.length) * 38)) / SPEED);
    if (bar) { bar.style.animationDuration = ms + "ms"; bar.classList.add("run"); }
    timer = setTimeout(function () { if (idx === i && playing()) show(i + 1); }, ms);
  }
  // A tap is a press that ends where it began: the first touch of a scroll is not a tap.
  var pd = null;
  function onDown(e) { pd = e.isTrusted ? { x: e.clientX, y: e.clientY } : null; }
  function onUp(e) { var p = pd; pd = null; if (p && Math.abs(e.clientX - p.x) < 12 && Math.abs(e.clientY - p.y) < 12) userTap(e); }
  function userTap(e) { // inside the spotlight: pause (or resume when exploring); outside it: explore mode
    if (!e.isTrusted || idx < 0 || e.target.closest(".demo-tip,#demo-pill")) return;
    var inT = target && target.contains(e.target);
    if (free) { if (inT) resume(); return; }
    if (inT) { if (playing()) setPlaying(false); } else explore();
  }
  function end() {
    clearTimeout(timer); wake(false); document.removeEventListener("pointerdown", onDown, true); document.removeEventListener("pointerup", onUp, true);
    cancelAnimationFrame(raf); idx = -1; target = null; free = false;
    removeEventListener("wheel", onWheel); removeEventListener("touchstart", onTouch); removeEventListener("touchmove", onTouch);
    if (ring) ring.remove(); if (tip) tip.remove(); ring = tip = null;
    document.removeEventListener("keydown", onKey);
  }
  function onKey(e) {
    if (e.key === "Escape") end(); if (e.key === "ArrowRight" || e.key === "PageDown") show(idx + 1); if ((e.key === "ArrowLeft" || e.key === "PageUp") && idx > 0) show(idx - 1);
    if (e.key === " " && !typing(e.target)) { e.preventDefault(); setPlaying(!playing()); }
  }
  async function show(i) {
    var st = D.steps[i]; if (!st) return end();
    if (st.page && location.pathname !== st.page) { try { ss.setItem(STEP, String(i)); } catch (e) {} location.href = st.page; return; }
    var keep = stay && idx === i; stay = false; // resuming the same step: don't re-run its navigation
    idx = i; clearTimeout(timer); freeMode(false);
    if (!ring) { ring = el("div", "demo-ring"); tip = el("div", "demo-tip dt-bot"); tip.setAttribute("role", "dialog"); tip.setAttribute("aria-live", "polite"); document.body.append(ring, tip); document.addEventListener("keydown", onKey); document.addEventListener("pointerdown", onDown, true); document.addEventListener("pointerup", onUp, true); addEventListener("wheel", onWheel, { passive: true }); addEventListener("touchstart", onTouch, { passive: true }); addEventListener("touchmove", onTouch, { passive: true }); raf = requestAnimationFrame(place); }
    tip.innerHTML = "<p>Loading…</p>";
    if (!keep) try {
      if (typeof st.go === "function") await st.go(); else if (st.go && location.hash !== st.go) location.hash = st.go;
      var taps = [].concat(st.tap || []); // one selector, or several tapped in order
      for (var t = 0; t < taps.length; t++) { var tb = await wait(taps[t], 3000); if (tb) { tb.click(); await sleep(450); } }
      if (st.wait) await sleep(st.wait);
    } catch (e) {}
    if (idx !== i) return;
    target = st.sel ? await wait(st.sel, 3500) : null;
    if (idx !== i) return;
    var fill = function () { (st.fill || []).forEach(function (f) { var e = $(f[0]); if (e && e.value !== f[1]) setVal(e, f[1]); }); };
    fill(); [300, 900, 1800].forEach(function (ms) { setTimeout(function () { if (idx === i) fill(); }, ms); }); // the app may redraw
    var tr = target && target.getBoundingClientRect();
    if (keep && tr && tr.bottom > 80 && tr.top < innerHeight - 80) { /* already in view: don't jump */ } else {
    if (target) target.scrollIntoView({ block: target.getBoundingClientRect().height > innerHeight * 0.4 ? "start" : "center", behavior: "instant" }); // instant: a smooth jump still running would override the reader's own scroll
    if (target && target.getBoundingClientRect().top < 60) scrollBy({ top: target.getBoundingClientRect().top - 60, behavior: "instant" });
    }
    var last = i === D.steps.length - 1;
    tip.innerHTML = '<div class="n">' + esc(D.label.head) + ' · ' + (i + 1) + " of " + D.steps.length + '</div><div class="pb"><i></i></div><h3>' + esc(st.title) + "</h3><p>" + esc(st.text) + '</p><div class="a"><button class="q">' + (last ? "Replay" : "Skip tour") + "</button>" +
      (last ? "" : '<button class="p"></button>') + (i > 0 ? "<button class=\"b\">Back</button>" : "") + '<button class="y">' + (last ? "Explore" : "Next") + '</button><button class="r" aria-label="Resume the tour">' + esc(D.label.resume) + ' · ' + (i + 1) + "/" + D.steps.length + "</button></div>";
    tip.querySelector(".q").onclick = last ? function () { setPlaying(true); show(0); } : end;
    tip.querySelector(".r").onclick = resume;
    var pp = tip.querySelector(".p"); if (pp) pp.onclick = function () { setPlaying(!playing()); };
    var bb = tip.querySelector(".b"); if (bb) bb.onclick = function () { show(i - 1); };
    tip.querySelector(".y").onclick = function () { last ? end() : show(i + 1); };
    tip.querySelector(".y").focus({ preventScroll: true });
    arm(i);
  }
  D.tour = function (steps) { D.steps = steps || []; };
  D.start = function () { if (D.steps.length) show(0); };

  function mount() {
    // A constructed stylesheet works under strict CSPs (style-src 'self'); old browsers get a <style> tag.
    try { var sh = new CSSStyleSheet(); sh.replaceSync(CSS); document.adoptedStyleSheets = document.adoptedStyleSheets.concat(sh); }
    catch (e) { var st = el("style"); st.textContent = CSS; document.head.appendChild(st); }
    var pill = el("div", "", '<b>✨ Demo</b><span class="x s">sample data</span><button class="y x" data-d="tour">Tour</button><button class="x" data-d="reset">Reset</button><button class="x" data-d="exit">Exit</button>');
    pill.id = "demo-pill"; pill.setAttribute("role", "region"); pill.setAttribute("aria-label", "Demo mode: sample data, your own data is untouched");
    pill.addEventListener("click", function (e) {
      var b = e.target.closest("button"); clearTimeout(pill._t);
      if (!b) { pill.classList.toggle("min"); if (!pill.classList.contains("min")) pill._t = setTimeout(collapse, 6000); return; }
      if (b.dataset.d === "tour") show(0); if (b.dataset.d === "reset") D.reset(); if (b.dataset.d === "exit") D.exit();
    });
    document.body.appendChild(pill);
    var collapse = function () { pill.classList.add("min"); try { ss.setItem(MIN, "1"); } catch (e) {} };
    var wasMin = false; try { wasMin = ss.getItem(MIN) === "1"; } catch (e) {}
    // Apps keep sticky headers clear of the pill with top: var(--demo-pill-h, 0px).
    var padTop = function () { var r = pill.getBoundingClientRect(); document.documentElement.style.setProperty("--demo-pill-h", Math.ceil(r.bottom + 6) + "px"); };
    if (window.ResizeObserver) new ResizeObserver(padTop).observe(pill); setTimeout(padTop, 50);
    if (wasMin) pill.classList.add("min"); else pill._t = setTimeout(collapse, 5000); // once collapsed, it stays small on later pages
    var auto = false, resume = null;
    try { auto = ss.getItem(TOURED) !== "1"; ss.setItem(TOURED, "1"); resume = ss.getItem(STEP); ss.removeItem(STEP); } catch (e) {}
    if (resume !== null) setTimeout(function () { if (idx < 0) show(+resume); }, 600); // the tour opened this page
    else if (auto || START) setTimeout(function () { if (D.steps.length && idx < 0) show(Math.min(Math.max(START - 1, 0), D.steps.length - 1)); }, D.delay || 1200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
