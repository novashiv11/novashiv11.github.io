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
    // an unsent Dak draft survives a hidden tab too: never reload over it
    return [].some.call(doc.querySelectorAll("#ideas textarea, #ideas input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=button]):not([type=submit]):not([type=color])"), function (e) { return e.value.trim() !== ""; }); // only fields a person types words into: a slider always has a value
  }
  function sheet() { // an OPEN sheet only: Codex and Mission keep their (hidden) dialog in the page all the time
    return [].some.call(doc.querySelectorAll("dialog[open], [aria-modal=true], .ownbox:not([hidden])"), function (e) { return !e.hidden && e.getClientRects().length > 0; });
  }
  function safe() { return !typing() && (doc.hidden || (Date.now() - last >= IDLE && !sheet())); }
  function seen(v) { // a newer SW version is in control
    var n = num(v); if (!n || n <= PAGE || n <= want) return;
    if (+get("mgr-upd") >= n) return; // already reloaded once for this version: never loop
    want = n; try_();
  }
  function try_() {
    if (!want || !safe()) return;
    try { if (localStorage.getItem("mgr-noupd")) return; } catch (e) {} // kill switch: set mgr-noupd to stop auto-reloads
    set("mgr-upd", String(want)); set("mgr-upd-toast", String(want)); want = 0;
    location.reload();
  }
  setInterval(try_, 1e3); doc.addEventListener("visibilitychange", try_);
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
    var say = function () { var t = doc.getElementById("toast"); if (!t) return; t.textContent = "✨ Updated to v" + told; t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove("on"); }, 2e3); };
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", say); else say();
  }

  // ---- 2. Claude strip ----
  var css = "html{scroll-padding-top:calc(var(--demo-pill-h,0px) + 29px)}.cl-live{position:sticky;top:var(--demo-pill-h,0px);z-index:9;display:flex;align-items:center;gap:8px;height:25px;box-sizing:border-box;padding:0 12px;font:600 12px/1.3 system-ui,sans-serif;background:var(--bg,#fff);color:var(--ink,#111);border-bottom:1px solid var(--line,#ddd);white-space:nowrap;overflow:hidden}" +
    ".cl-live .cl-t{overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}.cl-live .cl-b{flex:0 0 60px;height:4px;border-radius:2px;background:var(--line,#ddd);overflow:hidden}" +
    ".cl-live .cl-b i{display:block;height:100%;background:#2ea043;transition:width .4s}.cl-live .cl-a,.cl-live .cl-s{flex:none;font-weight:500;font-size:11px}.cl-live .cl-s{color:var(--mut,#777)}.cl-live .cl-s:empty{display:none}.cl-live .cl-s[data-sync=backoff],.cl-live .cl-s[data-sync=limited]{color:var(--ambt,#9a5b00)}.cl-live.idle{color:var(--mut,#777)}.cl-live.idle .cl-b{display:none}" +
    ".cl-live .cl-d{width:7px;height:7px;border-radius:50%;background:#2ea043;flex:0 0 7px;animation:clp 1.6s ease-in-out infinite}.cl-live.idle .cl-d{background:var(--mut,#999);animation:none}" +
    "@media (min-width:761px){.journey{top:calc(var(--demo-pill-h,0px) + 25px)}}@keyframes clp{50%{opacity:.3}}@media (prefers-reduced-motion:reduce){.cl-live .cl-d{animation:none}}";
  try { var sh = new CSSStyleSheet(); sh.replaceSync(css); doc.adoptedStyleSheets = doc.adoptedStyleSheets.concat(sh); }
  catch (e) { var st = doc.createElement("style"); st.textContent = css; doc.head.appendChild(st); }
  var bar = doc.createElement("div"); bar.className = "cl-live"; bar.setAttribute("role", "status"); bar.setAttribute("aria-live", "polite");
  var dot = doc.createElement("span"), txt = doc.createElement("span"), pb = doc.createElement("span"), fill = doc.createElement("i");
  dot.className = "cl-d"; txt.className = "cl-t"; pb.className = "cl-b"; pb.append(fill); var age = doc.createElement("span"), syn = doc.createElement("span"); age.className = "cl-a"; age.setAttribute("data-age-of", "live"); syn.className = "cl-s"; syn.setAttribute("data-sync", ""); syn.setAttribute("aria-live", "off");
  bar.append(dot, txt, syn, age, pb);
  doc.body.prepend(bar);
  var hhmm = function (d) { return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); };
  function draw(j, sample) {
    var at = j && Date.parse(j.at), idle = !j || !at || Date.now() - at > STALE;
    bar.classList.toggle("idle", idle);
    var pre = "🤖 Claude" + (sample ? " (sample)" : "") + ": ";
    if (!j) { txt.textContent = pre + "no heartbeat yet"; bar.title = ""; return; }
    if (idle) { txt.textContent = pre + "idle since " + (at ? hhmm(new Date(at)) : "?"); bar.title = j.task ? "Last: " + j.task : ""; return; }
    var pct = Math.max(0, Math.min(100, +j.pct || 0)), ag = Array.isArray(j.agents) ? j.agents : [];
    txt.textContent = pre + [j.task, j.step, pct + "%", j.eta ? "~" + String(j.eta).replace(/^~/, "") : "", ag.length ? ag.length + " agent" + (ag.length > 1 ? "s" : "") : ""].filter(Boolean).join(" · ");
    fill.style.width = pct + "%";
    bar.title = (j.session ? j.session + " · " : "") + ag.map(function (a) { return a.name + ": " + a.task + (a.pct != null ? " " + a.pct + "%" : ""); }).join(" | ");
  }
  var owner = doc.documentElement.classList.contains("owner") && !(W.DEMO && W.DEMO.on);
  if (!owner || !W.MGRDATA) { draw({ at: new Date().toISOString(), session: "PC", task: "Building the live strip", step: "writing tests", pct: 62, eta: "4m", agents: [] }, true); return; }
  var cur = null, first = true, subs = [];
  // data: the latest heartbeat (null until one arrives), at: when this page last got an answer, on(fn): called now if there is one, and on every answer
  var L = W.MGRLIVE = { data: null, at: 0, on: function (fn) { subs.push(fn); if (L.at) fn(L.data, L.at); } };
  function share(j) { L.data = j; L.at = Date.now(); subs.forEach(function (fn) { try { fn(j, L.at); } catch (e) {} }); }
  function load() {
    MGRDATA("live.json", !first).then(function (j) { cur = j; share(j); draw(cur); }, function () { draw(cur); });
    first = false;
  }
  load();
  if (W.MGRSYNC && W.MGRSYNC.on) { W.MGRSYNC.on(load); W.MGRSYNC.paint(); } // beacon saw a new commit: re-ask live.json now
  setInterval(function () { if (!doc.hidden) load(); }, TICK);
  doc.addEventListener("visibilitychange", function () { if (!doc.hidden) load(); });
})();
