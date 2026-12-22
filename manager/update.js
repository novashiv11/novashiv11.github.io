// Never refresh by hand (I18) + always see what Claude is doing (I12).
// 1) Auto-update: when a newer service worker takes over, reload at a safe moment (tab hidden, or 3s idle with no focused
//    field, no open sheet and no unsent Dak text). At most one reload per version. After it, a 2s toast "✨ Updated to vNN".
// 2) Claude strip: owner reads tijori live.json via MGRDATA (key-only, ETag, every 20s while visible).
//    That one fetch is shared as window.MGRLIVE = { data, at, on(fn) }: ask.js subscribes instead of asking again.
//    Visitors and demo see a labelled sample and never fetch it.
(function () {
  var W = window, doc = document, SS = W.sessionStorage, IDLE = 3e3, TICK = 2e4, STALE = 6e5;
  var me = doc.currentScript && /[?&]v=(\d+)/.exec(doc.currentScript.src), PAGE = me ? +me[1] : 0;
  var num = function (v) { var m = /(\d+)\s*$/.exec(String(v || "")); return m ? +m[1] : 0; };
  var get = function (k) { try { return SS.getItem(k); } catch (e) { return null; } };
  var set = function (k, v) { try { SS.setItem(k, v); } catch (e) {} };

  // ---- 1. auto-update ----
  var last = Date.now(), want = 0;
  ["keydown", "pointerdown", "input", "wheel", "touchstart"].forEach(function (t) { addEventListener(t, function () { last = Date.now(); }, { capture: true, passive: true }); });
  function typing() {
    var a = doc.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return true;
    // an unsent Dak draft survives a hidden tab too: never reload over it. An attached, unsent screenshot is a draft as well (M6).
    if (doc.querySelector("#ideas .iatt")) return true;
    return [].some.call(doc.querySelectorAll("#ideas textarea, #ideas input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=button]):not([type=submit]):not([type=color])"), function (e) { return e.value.trim() !== ""; }); // only fields a person types words into: a slider always has a value
  }
  function sheet() { // an OPEN sheet only: Codex and Mission keep their (hidden) dialog in the page all the time. More on Control is a view of its own, not a dialog
    return doc.body.classList.contains("ck-more") || [].some.call(doc.querySelectorAll("dialog[open], [aria-modal=true], .ownbox:not([hidden])"), function (e) { return !e.hidden && e.getClientRects().length > 0; });
  }
  function safe() { return !typing() && !sheet() && (doc.hidden || Date.now() - last >= IDLE); } // M6: an open sheet is never reloaded away, hidden tab or not
  function seen(v) { // a newer SW version is in control
    var n = num(v); if (!n || n <= PAGE || n <= want) return;
    if (+get("mgr-upd") >= n) return; // already reloaded once for this version: never loop
    want = n; try_();
  }
  // M6: the reload is re-judged the moment a block can go away (a sheet or attachment leaves the page, a field loses focus, the idle
  // time is up), never only on the next timer tick. Watching runs only while an update is waiting.
  var tm = 0, mo = null;
  function arm() {
    clearTimeout(tm);
    if (!want) { if (mo) { mo.disconnect(); mo = null; } return; }
    if (!mo && W.MutationObserver) { mo = new MutationObserver(function () { try_(); }); mo.observe(doc.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["open", "hidden", "aria-modal"] }); }
    if (!doc.hidden) tm = setTimeout(try_, Math.max(0, last + IDLE - Date.now()) + 20);
  }
  function try_() {
    if (!want) return arm();
    if (!safe()) return arm();
    try { if (localStorage.getItem("mgr-noupd")) { want = 0; return arm(); } } catch (e) {} // kill switch: set mgr-noupd to stop auto-reloads
    set("mgr-upd", String(want)); set("mgr-upd-toast", String(want)); want = 0; arm();
    location.reload();
    setTimeout(function () { location.reload(); }, 1500); // still here: closing a sheet steps back in history, and that step cancels a reload started in the same moment
  }
  setInterval(try_, 1e3); doc.addEventListener("visibilitychange", try_); doc.addEventListener("focusout", function () { if (want) setTimeout(try_, 0); }, true); // the interval is only a backstop
  W.MGRUPDATE = seen; // tests and the SW message both land here
  var SW = navigator.serviceWorker;
  if (SW) {
    SW.addEventListener("message", function (e) { if (e.data && e.data.type === "mgr-version") seen(e.data.version); });
    var ask = function () { if (SW.controller) SW.controller.postMessage({ type: "mgr-version?" }); };
    SW.addEventListener("controllerchange", ask); ask();
    var check = function () { if (!doc.hidden && SW.getRegistration) SW.getRegistration().then(function (r) { if (r) r.update().catch(function () {}); }, function () {}); };
    setInterval(check, 3e5); doc.addEventListener("visibilitychange", check);
  }
  var told = get("mgr-upd-toast");
  if (told) { try { SS.removeItem("mgr-upd-toast"); } catch (e) {}
    var say = function () { if (W.LE) W.LE.toast("✨ Updated to v" + told, 2e3); };
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", say); else say();
  }

  // ---- 2. Claude strip ----
  // Truth rule (B3): the strip judges the HEARTBEAT's own timestamp (live.json "at"), never the time this page fetched it.
  //   fresh  (heard within 3 min)  green pulsing dot, percent + ETA, "updated 12s ago" = the heartbeat's age
  //   late   (3 to 10 min, or the fetch itself has been failing for a minute)  no green, no percent/ETA, amber "last heard 4m ago"
  //   idle   (over 10 min)  grey "idle since HH:MM", amber "last heard 15m ago"
  // A 1s timer re-judges it, so a heartbeat grows old on screen even when no new answer arrives.
  // Phone (H5): task (ellipsised) then percent + ETA pinned at the right; tap the strip for a sheet with everything.
  var LATE = 18e4, SKEW = 12e4;
  var css = "html{scroll-padding-top:calc(var(--demo-pill-h,0px) + 48px)}.cl-live{position:sticky;top:var(--demo-pill-h,0px);z-index:9;display:flex;align-items:center;gap:8px;min-height:45px;box-sizing:border-box;padding:0 12px;font:600 .75rem/1.3 system-ui,sans-serif;background:var(--bg,#fff);color:var(--ink,#111);border-bottom:1px solid var(--line,#ddd);white-space:nowrap;overflow:hidden}" +
    ".cl-live .cl-o{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;flex:1;min-width:0;min-height:44px;cursor:pointer;-webkit-tap-highlight-color:transparent}.cl-live .cl-o:focus-visible{outline:2px solid var(--hot,#ff2e7e);outline-offset:-2px}" +
    ".cl-live .cl-t{overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}.cl-live .cl-n{flex:none;font-variant-numeric:tabular-nums}.cl-live .cl-n:empty{display:none}.cl-live .cl-b{flex:0 0 60px;height:4px;border-radius:2px;background:var(--line,#ddd);overflow:hidden}" +
    ".cl-live .cl-b i{display:block;height:100%;background:#2ea043;transition:width .4s}.cl-live .cl-a,.cl-live .cl-s{flex:none;font-weight:500;font-size:.6875rem}.cl-live .cl-a{color:var(--mut,#777);font-variant-numeric:tabular-nums;min-width:15ch;text-align:right}.cl-live .cl-a:empty{display:none}.cl-live .cl-s{color:var(--mut,#777)}.cl-live .cl-s:empty{display:none}.cl-live .cl-s[data-sync=backoff],.cl-live .cl-s[data-sync=limited],.cl-live .cl-s[data-sync=reload]{color:var(--ambt,#9a5b00)}" +
    ".cl-live.idle,.cl-live.late{color:var(--mut,#777)}.cl-live.idle .cl-b,.cl-live.late .cl-b{display:none}.cl-live.late .cl-a,.cl-live.idle .cl-a{color:var(--ambt,#9a5b00);font-weight:700}" +
    ".cl-live .cl-d{width:7px;height:7px;border-radius:50%;background:#2ea043;flex:0 0 7px;animation:clp 1.6s ease-in-out infinite}.cl-live.idle .cl-d,.cl-live.sample .cl-d{background:var(--mut,#999);animation:none}.cl-live.late .cl-d{background:var(--ambt,#9a5b00);animation:none}" +
    "@media (max-width:760px){.cl-live .cl-st,.cl-live .cl-g{display:none}}@media (max-width:480px){.cl-live{gap:6px}.cl-live .cl-o{gap:6px}.cl-live .cl-b{display:none}.cl-live:not(.sample) .cl-p{display:none}}" +
    ".cl-sh{box-sizing:border-box;width:min(420px,calc(100vw - 24px));max-height:80vh;overflow:auto;margin:auto;padding:14px 16px 16px;border:1px solid var(--line,#ddd);border-radius:14px;background:var(--bg,#fff);color:var(--ink,#111);font:500 .875rem/1.4 system-ui,sans-serif}.cl-sh::backdrop{background:#05070a99}.cl-sh h2{margin:0 0 8px;font-size:1rem}.cl-sh dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:6px 12px}.cl-sh dt{color:var(--mut,#777)}.cl-sh dd{margin:0;overflow-wrap:anywhere;white-space:pre-line}.cl-sh dd[data-lv=amber]{color:var(--ambt,#9a5b00);font-weight:700}.cl-sh .cl-x{display:block;position:sticky;bottom:0;box-shadow:0 0 0 6px var(--bg,#fff);min-height:44px;min-width:44px;margin:12px 0 0 auto;padding:0 16px;border-radius:10px;border:1px solid var(--line,#ddd);background:var(--soft,#f4f4f4);color:inherit;font:inherit;cursor:pointer}" +
    "@media (min-width:761px){.journey{top:calc(var(--demo-pill-h,0px) + 45px)}}@keyframes clp{50%{opacity:.3}}@media (prefers-reduced-motion:reduce){.cl-live .cl-d{animation:none}}";
  try { var sh = new CSSStyleSheet(); sh.replaceSync(css); doc.adoptedStyleSheets = doc.adoptedStyleSheets.concat(sh); }
  catch (e) { var st = doc.createElement("style"); st.textContent = css; doc.head.appendChild(st); }
  var mk = function (tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var bar = mk("div", "cl-live"); bar.setAttribute("role", "status"); bar.setAttribute("aria-live", "polite");
  var open = mk("button", "cl-o"); open.type = "button"; open.setAttribute("aria-haspopup", "dialog");
  var dot = mk("span", "cl-d"), txt = mk("span", "cl-t"), nums = mk("span", "cl-n"), pb = mk("span", "cl-b"), fill = mk("i");
  var who = mk("span", "cl-p"), task = mk("span", "cl-k"), stp = mk("span", "cl-st"), nn = mk("span", "cl-nn"), ags = mk("span", "cl-g");
  txt.append(who, task, stp); nums.append(nn, ags); pb.append(fill); // no emoji: the dot (.cl-d) is the mark
  var age = mk("span", "cl-a"), syn = mk("span", "cl-s"); age.setAttribute("data-hb-age", ""); age.setAttribute("aria-live", "off"); syn.setAttribute("data-sync", ""); syn.setAttribute("aria-live", "off");
  open.append(dot, txt, nums, pb); bar.append(open, syn, age);
  (W.LE && W.LE.slot("strip") || doc.body).prepend(bar); // the shell pins the strip; this file only fills it
  // M3 (demo): the strip sticks below the demo pill, so its own row must start below the pill too, or at scroll 0 it slides over the
  // header. The room is the pill's tallest size and never shrinks: when the pill collapses, the page under it does not jump.
  var lift = 0, root = doc.documentElement, liftUp = function () { var h = parseFloat(getComputedStyle(root).getPropertyValue("--demo-pill-h")) || 0; if (h > lift) { lift = h; bar.style.marginTop = lift + "px"; } };
  // le1: inside the shell's strip slot the whole shell starts below the pill (--le-top); the same rule holds there: --le-top keeps the pill's tallest size.
  if (W.LE && W.LE.slot("strip")) liftUp = function () { var h = parseFloat(getComputedStyle(root).getPropertyValue("--demo-pill-h")) || 0; if (h > lift) { lift = h; root.style.setProperty("--le-top", lift + "px"); } };
  if (W.DEMO && W.DEMO.on && W.MutationObserver) { new MutationObserver(liftUp).observe(root, { attributes: true, attributeFilter: ["style"] }); liftUp(); }
  var hhmm = function (d) { return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); };
  var ago = function (ms) { var s = Math.max(0, Math.floor(ms / 1e3)); return (s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m" : s < 172800 ? Math.floor(s / 3600) + "h" : Math.floor(s / 86400) + "d") + " ago"; };
  var put = function (el, t) { if (el.textContent !== t) el.textContent = t; };
  // text budget: the strip never prints raw agent titles: several jobs = "N running", one = its short line (the full text is in the sheet)
  var brief = function (t) { t = String(t || "working"); var L = W.LE; if (!L || !L.jobs) return t; var js = L.jobs(t); return js.length > 1 ? js.length + " jobs now" : L.short(js[0] || t, 6, 40) || "working"; };
  // v: what the strip is showing right now (also what the sheet and the tests read). okAt = last answer from GitHub, bad = the last ask failed.
  var cur = null, sample = false, okAt = 0, bad = false, v = W.MGRSTRIP = { state: "none", hbAge: null };
  var nothing = function () { return okAt ? "no heartbeat yet" : bad ? "Not loaded" : "Loading"; }; // only GitHub's own answer can say there is none
  function draw() {
    var j = cur, now = Date.now(), at = j ? Date.parse(j.at) : NaN, skew = !sample && !isNaN(at) && at - now > SKEW, hb = isNaN(at) || skew ? null : Math.max(0, now - at);
    // M8: a heartbeat stamped more than 2 minutes in the future cannot be aged: "clock mismatch", amber, never live or "0s old".
    var state = !j ? "none" : sample ? "fresh" : skew ? "skew" : hb === null || hb > STALE ? "idle" : hb > LATE || (bad && now - okAt > 6e4) ? "late" : "fresh";
    v.state = state; v.hbAge = hb; v.at = isNaN(at) ? 0 : at; v.bad = bad; v.skew = skew;
    bar.classList.toggle("idle", state === "idle" || state === "none"); bar.classList.toggle("late", state === "late" || skew); bar.classList.toggle("sample", sample); bar.setAttribute("data-hb", state);
    put(who, "Claude" + (sample ? " (sample)" : "") + ": ");
    var pct = j ? Math.max(0, Math.min(100, +j.pct || 0)) : 0, ag = j && Array.isArray(j.agents) ? j.agents : [], live = state === "fresh";
    put(task, !j ? nothing() : skew ? "clock mismatch (heartbeat is dated " + hhmm(new Date(at)) + ", in the future)" : state === "idle" ? "idle since " + (hb === null ? "?" : hhmm(new Date(at))) : brief(j.task));
    put(stp, live && j.step ? " · " + j.step : "");
    put(nn, live ? [pct ? pct + "%" : "", j.eta ? "~" + String(j.eta).replace(/^~/, "") : ""].filter(Boolean).join(" · ") : ""); // an old heartbeat's percent and ETA are not shown: they are no longer true
    put(ags, live && ag.length ? " · " + ag.length + " agent" + (ag.length > 1 ? "s" : "") : "");
    if (live) fill.style.width = pct + "%";
    put(age, skew ? "clock mismatch" : !j || sample || hb === null ? "" : live ? "updated " + ago(hb) : "last heard " + ago(hb));
    age.setAttribute("data-age-lv", live ? "ok" : "amber");
    bar.title = !j ? "" : !live ? (j.task ? "Last: " + j.task : "") : String(j.task || "") + " · " + (j.session ? j.session + " · " : "") + ag.map(function (a) { return a.name + ": " + a.task + (a.pct != null ? " " + a.pct + "%" : ""); }).join(" | ");
    open.setAttribute("aria-label", "Claude status: " + task.textContent + (nn.textContent ? ", " + nn.textContent : "") + (live || !age.textContent ? "" : ", " + age.textContent.replace(/\d+s ago/, "under a minute ago")) + ". Open details"); // no ticking seconds in the name
    if (dlg && dlg.open) fillSheet();
  }
  // ---- the sheet (H5): everything the one-line strip cannot fit ----
  var dlg = null, dl = null;
  function fillSheet() {
    var j = cur || {}, S = W.MGRSYNC || {}, live = v.state === "fresh", ag = Array.isArray(j.agents) ? j.agents : [], rows = [];
    rows.push(["Task", j.task ? (live ? "" : "Last: ") + j.task : nothing()]);
    if (j.step) rows.push(["Step", (live ? "" : "was: ") + j.step]);
    rows.push(["Progress", live ? Math.max(0, Math.min(100, +j.pct || 0)) + "%" : cur ? "not known (heartbeat is old)" : "not known", live ? "" : "amber"]);
    rows.push(["ETA", live ? (j.eta ? "~" + String(j.eta).replace(/^~/, "") : "not given") : cur ? "not known (heartbeat is old)" : "not known", live ? "" : "amber"]);
    if (live && ag.length) rows.push(["Agents", ag.map(function (a) { return a.name + ": " + a.task + (a.pct != null ? " " + a.pct + "%" : ""); }).join("\n")]);
    rows.push(["Heartbeat", sample ? "sample, not live data" : v.skew ? "clock mismatch: stamped " + hhmm(new Date(v.at)) + ", which is in the future, so its age cannot be told" : v.hbAge === null ? (okAt ? "none yet" : nothing()) : (live ? "" : v.state === "idle" ? "idle · last heard " : "late · last heard ") + ago(v.hbAge) + " (" + hhmm(new Date(v.at)) + ")" + (bad ? " · last check failed" : ""), live && !bad ? "" : "amber"]);
    if (j.session) rows.push(["Session", j.session]);
    rows.push(["Sync", sample ? "off (sample)" : (S.label || S.mode || "off") + (S.why ? " · " + S.why : ""), !sample && S.mode && S.mode !== "live" ? "amber" : ""]);
    var kids = []; rows.forEach(function (r) { var dd = mk("dd", "", r[1]); dd.setAttribute("data-k", r[0].toLowerCase()); if (r[2]) dd.setAttribute("data-lv", r[2]); kids.push(mk("dt", "", r[0]), dd); });
    if (dl.textContent !== kids.map(function (k) { return k.textContent; }).join("")) dl.replaceChildren.apply(dl, kids);
  }
  function openSheet() {
    if (!dlg) {
      dlg = mk("dialog", "cl-sh"); dlg.setAttribute("aria-label", "What Claude is doing"); dl = mk("dl");
      var x = mk("button", "cl-x", "Close"); x.type = "button"; x.addEventListener("click", shut);
      dlg.append(mk("h2", "", "Claude right now"), dl, x);
      dlg.addEventListener("click", function (e) { if (e.target === dlg) shut(); }); // tap outside
      dlg.addEventListener("close", function () { if (!dlg.open) shut(); }); // open again already = a late word from the last time; the phone's own Back can close it first
    }
    if (lid) return; fillSheet();
    lid = W.LE.sheet.open([dlg], shut, open); // the shell's layer: Back and Escape close this sheet, never the screen under it
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    dlg.querySelector(".cl-x").focus({ preventScroll: true }); dlg.scrollTop = 0; // Close stays in view at the bottom edge while he reads from the top
  }
  var lid = 0;
  function shut() { if (!lid) return; var i = lid; lid = 0; if (dlg.open) dlg.close(); W.LE.sheet.close(i); doc.body.appendChild(dlg); }
  open.addEventListener("click", openSheet);
  var owner = doc.documentElement.classList.contains("owner") && !(W.DEMO && W.DEMO.on);
  if (!owner || !W.MGRDATA) { sample = true; cur = Object.assign({ at: new Date().toISOString(), session: "PC", agents: [] }, W.MGRSAMPLE.live); draw(); return; }
  var first = true, subs = [];
  // data: the latest heartbeat (null until one arrives), at: when this page last got an answer, on(fn): called at once if there is one, and on every answer
  var L = W.MGRLIVE = { data: null, at: 0, on: function (fn) { subs.push(fn); if (L.at) Promise.resolve().then(function () { fn(L.data, L.at); }); } }; // a moment later: the file that asks has run to its end first
  function share(j) { L.data = j; L.at = Date.now(); subs.forEach(function (fn) { try { fn(j, L.at); } catch (e) {} }); }
  function load() {
    MGRDATA("live.json", !first).then(function (j) { cur = j; okAt = Date.now(); bad = false; share(j); draw(); }, function () { bad = true; draw(); });
    first = false;
  }
  draw(); load();
  if (W.MGRSYNC && W.MGRSYNC.on) { W.MGRSYNC.on(load); W.MGRSYNC.paint(); } // beacon saw a new commit: re-ask live.json now
  setInterval(function () { if (!doc.hidden) load(); }, TICK);
  setInterval(function () { if (!doc.hidden) draw(); }, 1e3); // the heartbeat ages on screen every second, fetch or no fetch
  doc.addEventListener("visibilitychange", function () { if (!doc.hidden) { draw(); load(); } });
})();
