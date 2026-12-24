// Life Engine shell (phase 1). One owner for the page frame: slots (live strip, HUD), the layer manager (sheets, toasts)
// and the 5-tab map. Features ask the shell where to go; they never position themselves against the viewport.
(function () {
  var W = window, D = document, $ = function (id) { return D.getElementById(id); };
  // bottom tab -> the screens inside it (first one a person may see is the tab's home)
  var NAV = { world: ["world"], hq: ["control", "pulse", "plan"], map: ["road", "apps", "walk"], quests: ["quests"], dak: ["ideas"], you: ["you", "soul"] };
  // every hash that ever worked, and the BIBLE's route names, land on a screen. Old screen names (#control, #apps, #walk, #pulse, #plan, #ideas, #soul) are screens themselves.
  var ALIAS = { "/hq": "hq", "/map": "map", "/map?list": "apps", "/map?stages": "road", stages: "road", "/map?road": "walk", "/hq/radio": "pulse", "/hq/blueprint": "plan", "/quests": "quests", "/dak": "dak", "/dak/drops": "ideas", "/you": "you", "/you/forge": "soul",
    path: "walk", radio: "pulse", blueprint: "plan", forge: "soul", drops: "ideas", home: "hq", today: "quests" };
  // THE list of places (C186): the World, the map sheet, the title in the header and the Nearby row all read this one, so they can never disagree.
  // id = the screen, w = its building in world.js, up = the place it is a part of, near = the places that belong with it.
  // door = one of the five doors of Home (C221: "one entry, one plan"); every other place is a room inside one of them (up). Home, the map sheet and the title draw the doors at `at`.
  var PLACES = [
    { id: "quests", w: "quests", n: "Plan", door: 1, at: [0, 0], near: ["road", "plan", "walk"] }, { id: "control", w: "hq", n: "HQ", door: 1, at: [-1, 0], near: ["pulse", "quests", "apps"] },
    { id: "ideas", w: "dak", n: "Dak", door: 1, at: [0, -1], near: ["quests", "control", "you"] }, { id: "apps", w: "apps", n: "Apps", door: 1, at: [0, 1], near: ["control", "quests", "you"] },
    { id: "you", w: "you", n: "You", door: 1, at: [1, 0], near: ["quests", "ideas", "soul"] },
    { id: "road", w: "map", n: "Stages", up: "quests", near: ["quests", "plan", "walk"] }, { id: "plan", w: "plan", n: "Steps", up: "quests", near: ["quests", "road", "walk"] },
    { id: "walk", w: "walk", n: "Path", up: "quests", near: ["quests", "road", "plan"] }, { id: "pulse", w: "pulse", n: "Pulse", up: "control", near: ["control", "quests", "apps"] },
    { id: "codex", w: "codex", n: "Codex", up: "you", near: [] }, { id: "soul", w: "soul", n: "Soulforge", up: "you", near: ["you", "ideas", "quests"] }];
  function navOf(screen) { for (var k in NAV) if (NAV[k].indexOf(screen) > -1) return k; return ""; }
  // ---- slots ----
  function slot(name) { return $("le-" + name); }
  // ---- layers: one sheet at a time, one toast at a time ----
  var host = function () { return $("le-layers") || D.body; }, cur = null, seq = 0;
  // Sheets: one at a time; the page under it keeps its scroll (restored on close, never left locked); focus goes back to the opener;
  // each open sheet owns one history entry, so Android back (or browser back) closes the top sheet instead of leaving the app.
  // One entry per sheet, never two: a sheet that opens in the place of another takes over its entry, and one that opens while a step back is
  // still on its way waits for that step. So after the sheet closes, Back is never spent on an empty entry.
  function entry() { if (!cur || cur.hist) return; var st = history.state; try { history[st && st.leSheet ? "replaceState" : "pushState"]({ leSheet: cur.id, le: st && st.le || 0 }, ""); cur.hist = true; } catch (e) {} }
  // FAST FINGERS: when a layer opens or closes, the second tap of a double tap would land on whatever is there now. So for 350 ms a tap at the SAME place
  // does nothing, and a sheet that just opened also ignores a tap outside its controls. A tap elsewhere, Escape and Back are never held.
  // settle() is called by every layer (sheets here; More, the Codex and the World on their own); settle(true) also counts when his tap was longer ago (the World walks first).
  var WAIT = 350, tap = null, down = null, now = false, hush = null, dead = false, clock = function () { return new Event("t").timeStamp; }; // the same clock as the taps, so a tap that waited behind slow work is judged by when he made it
  function settle(always, opened) { var n = clock(), own = tap && (always === true || now || n - tap.t < WAIT); if (own || opened) hush = { x: own ? tap.x : -999, y: own ? tap.y : -999, t: n, open: !!opened }; }
  function held(e) { if (!hush || e.timeStamp - hush.t > WAIT) return false; var at = e.type === "click" && down || { x: e.clientX, y: e.clientY }; /* a click is judged by where the finger went down: its own place is rounded, and one tap got two answers (24 Dec) */ if (Math.hypot(at.x - hush.x, at.y - hush.y) < 32) return true;
    return hush.open && !!cur && !(e.target.closest && e.target.closest("a,button,input,select,textarea,label,summary,[role=button]")); }
  ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach(function (k) { W.addEventListener(k, function (e) {
    if (!e.isTrusted || k === "click" && !e.detail) return; // a key or a screen reader pressed it: never held
    if (k === "pointerdown") { down = { x: e.clientX, y: e.clientY }; dead = held(e); } else if (k === "click" && !dead) dead = held(e);
    if (dead) { e.stopImmediatePropagation(); if (k === "mousedown" || k === "click") e.preventDefault(); if (k === "click") dead = false; }
    else { tap = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      if (k === "click") { now = true; setTimeout(function () { now = false; }, 0); } } }, true); }); // now: what changes while this tap is being handled is its doing, however slow the phone is
  D.addEventListener("mgr-tab", function () { settle(); });
  // closed by Escape or Back, not by his finger: nothing to hold, the next tap counts at once
  W.addEventListener("keydown", function (e) { tap = null; if (e.key === "Escape") hush = null; }, true); W.addEventListener("popstate", function () { tap = null; }, true);
  // the opener is often redrawn while its sheet is open: find it again by what it is, not by the old node
  function mark(el) { if (!el || !el.getAttribute || el === D.body) return null; var a = ["data-testid", "data-tab", "data-dk", "data-yo-open", "aria-label"].filter(function (k) { return el.hasAttribute(k); })[0], s = el.id ? "#" + CSS.escape(el.id) : a ? el.tagName + "[" + a + '="' + CSS.escape(el.getAttribute(a)) + '"]' : "";
    return { el: el, s: s, i: s ? Math.max(0, [].indexOf.call(D.querySelectorAll(s), el)) : 0 }; }
  function giveBack(m) { if (!m) return; var e = m.el.isConnected ? m.el : null, l; if (!e && m.s) { l = D.querySelectorAll(m.s); e = l[m.i] || l[0]; } if (e && e.focus) try { e.focus({ preventScroll: true }); } catch (x) {} }
  // swipe down on a bottom sheet (.le-sheet), from the top of its text
  function swipe(n, id) { var y0 = null, x0 = 0; n.addEventListener("touchstart", function (e) { y0 = n.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; }, { passive: true });
    n.addEventListener("touchend", function (e) { var t = e.changedTouches[0], dy = t.clientY - y0; if (y0 !== null && dy > 80 && dy > Math.abs(t.clientX - x0)) top(id); y0 = null; }, { passive: true });
    n.addEventListener("touchcancel", function () { y0 = null; }, { passive: true }); }
  function top(id) { if (!cur || id && cur.id !== id) return; var c = cur; if (c.evict) c.evict(); sheet.close(c.id); } // close the open sheet the way its owner wants it
  // a sheet that must stay inside its own screen (its clicks and colours live there) opens with no nodes: open([], evict), and evict removes it
  var sheet = {
    mark: mark, giveBack: giveBack,
    open: function (nodes, onEvict, opener) { if (cur) { var c = cur; if (c.evict) c.evict(); sheet.close(c.id, true); }
      var h = host(), t = $("toast"); nodes.forEach(function (n) { h.insertBefore(n, t && t.parentNode === h ? t : null); });
      cur = { id: ++seq, nodes: nodes, evict: onEvict, y: W.scrollY, opener: mark(opener || D.activeElement), hist: false };
      settle(false, true); if (!skip) entry(); nodes.forEach(function (n) { if (n.classList.contains("le-sheet")) swipe(n, cur.id); });
      D.body.classList.add("le-modal"); if (tOn) { seat(); setTimeout(seat, 60); setTimeout(seat, 340); /* once more when the sheet has risen to its place */ } return cur.id; },
    close: function (id, quiet) { if (!cur || (id && cur.id !== id)) return; var c = cur; cur = null; settle();
      c.nodes.forEach(function (n) { n.remove(); }); D.body.classList.remove("le-modal"); if (tOn) seat();
      if (Math.abs(W.scrollY - c.y) > 1) W.scrollTo({ top: c.y, behavior: "instant" });
      // give back the sheet's history entry, unless the tap that closed it also moves to another screen (then going back would undo that move)
      if (c.hist && history.state && history.state.leSheet === c.id) { var href = location.href; setTimeout(function () { if (location.href === href && history.state && history.state.leSheet === c.id) { skip = true; LE.back ? LE.back(1) : history.back(); } }, 0); }
      if (!quiet) giveBack(c.opener); },
    isOpen: function () { return !!cur; }
  };
  var skip = false;
  // Back and Escape close ONE thing, the top one. leDone / defaultPrevented tell the layers under it (More, the Codex, an Apps menu) that this one was not for them.
  W.addEventListener("popstate", function (e) { if (skip) { skip = false; e.leDone = true; setTimeout(entry, 0); return; }
    if (cur) { if (history.state && history.state.leSheet === cur.id) return; cur.hist = false; e.leDone = true; hush = null; top(); } });
  D.addEventListener("keydown", function (e) { if (e.key === "Escape" && cur && !e.defaultPrevented) { e.preventDefault(); top(); } });
  // Tab stays inside the open sheet: it goes round, and never reaches a button the sheet covers. A sheet that keeps its own round (Ask, Mission, Owner) has already said so.
  var shown = function (e) { return e.getClientRects().length && getComputedStyle(e).visibility !== "hidden"; };
  function sheetNow() { if (cur && cur.nodes.length) return cur.nodes[cur.nodes.length - 1]; return [].filter.call(D.querySelectorAll("[role=dialog][aria-modal=true]"), shown).pop() || null; }
  D.addEventListener("keydown", function (e) { if (e.key !== "Tab" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return; var s = sheetNow(); if (!s) return;
    var f = [].filter.call(s.querySelectorAll("a[href],button,input,select,textarea,summary,[tabindex]"), function (n) { return !n.disabled && n.tabIndex >= 0 && shown(n); }); if (!f.length) { e.preventDefault(); return; }
    var i = f.indexOf(D.activeElement), to = !s.contains(D.activeElement) ? e.shiftKey ? f.length - 1 : 0 : e.shiftKey && i === 0 ? f.length - 1 : !e.shiftKey && i === f.length - 1 ? 0 : -1;
    if (to >= 0) { e.preventDefault(); f[to].focus(); } });
  // Toasts: ONE queue, one at a time, under the live strip (never over the strip, dock or bar), auto-dismiss, no emoji.
  var tq = [], tOn = false, EMO = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;
  function toast(text, ms) { text = String(text == null ? "" : text).replace(EMO, "").replace(/\s+/g, " ").trim(); if (!text) return;
    if (tq.length && tq[tq.length - 1].t === text || tOn && tOn === text) return; tq.push({ t: text, ms: ms || 2400 }); if (!tOn) next(); }
  // A toast never lies on the name or the Close button of an open sheet: over a sheet that reaches up there it sits at the foot of the screen.
  function seat() { var e = $("toast"), s = e && sheetNow(); if (e) e.classList.toggle("low", !!s && s.getBoundingClientRect().top < (parseFloat(e.style.getPropertyValue("--toast-y")) || 0) + e.offsetHeight); }
  function next() { var e = $("toast"), it = tq.shift(); if (!e || !it) { tOn = false; return; } tOn = it.t; e.textContent = it.t;
    var s = $("le-strip"), y = s && s.offsetHeight ? s.getBoundingClientRect().bottom : 0; if (y > 0) e.style.setProperty("--toast-y", y + "px"); // under the strip, which is taller with bigger text
    seat(); e.classList.add("on");
    clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove("on"); setTimeout(next, 220); }, it.ms); }
  // TEXT BUDGET (every home-screen slot): a short human line from machine text. Uses `say` when the data has one; else the first clause
  // (to the first "(" ";" or sentence end, keeping one "Topic: " head), no parentheses, quotes, file names, URLs or IPs; at most `w` words
  // and `c` characters, cut at a word, never an ellipsis. The full text belongs in the sheet the slot opens.
  function short(x, w, c) { w = w || 8; c = c || 60; var t = x && typeof x === "object" ? x.say || x.t || x.task || "" : String(x == null ? "" : x);
    if (x && typeof x === "object" && x.say) return clip(String(x.say), w, c);
    t = t.replace(/\([^)]*\)?/g, " ").replace(/["“”«»]|'(?=\s|$)|(^|\s)'/g, " ").replace(/https?:\/\/\S+|www\.\S+/g, " ").replace(/\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, " ")
      .replace(/\S+\.(md|json|js|cjs|css|html|sh|py|yml|yaml|txt|png)\b/gi, " ").replace(/\b[CSIN]\d+[a-z]?\b:?/g, " ").replace(/\s+/g, " ").trim();
    var m = t.match(/^([^:;.!?]{2,40}):\s*(.*)$/), head = "", rest = t; if (m) { head = m[1].trim(); rest = m[2]; }
    rest = rest.split(/[;(]|[.!?](\s|$)/)[0].trim();
    return clip(head && rest ? head + ": " + rest : head || rest, w, c); }
  function clip(t, w, c) { var ws = String(t).replace(/\s+/g, " ").trim().split(" "), out = "";
    for (var i = 0; i < ws.length && i < w; i++) { var n = out ? out + " " + ws[i] : ws[i]; if (n.length > c) break; out = n; }
    out = out.replace(/[\s,:;\-–]+$/, ""); while (/\s(on|the|a|an|to|of|for|and|or|in|at|with|by|from|is|was)$/i.test(out)) out = out.replace(/\s\S+$/, "");
    return out; }
  // YOUR MOVE title: `say` if the data has one; else the first clause that tells HIM what to do (starts with a verb), never a report of what
  // Claude did ("Claude checked ..."); "<topic>: <do this>", or "<topic>: needs your call" when the note is only a report.
  var VERB = /^(check|approve|pick|pay|add|set|decide|review|merge|sign|reply|open|fix|choose|confirm|test|try|buy|send|read|renew|turn|enable|disable|delete|remove|update|install|run|call|book|answer|give|tell|move|write|record|accept|reject|rotate|make|look|share|upload|download|plan|schedule|clean|submit|verify|agree|start|stop|finish)\b/i;
  function move(x) { if (x && typeof x === "object" && x.say) return clip(String(x.say), 9, 60);
    var t = String(x && typeof x === "object" ? x.t || "" : x || ""), m = t.match(/^([^:;.!?]{2,40}):\s*([\s\S]*)$/), topic = m ? m[1].trim() : "", rest = m ? m[2] : t;
    var cl = rest.replace(/\([^)]*\)?/g, " ").split(/[;:]|[.!?](?:\s|$)/).map(function (c) { return c.trim(); }).filter(Boolean);
    var mine = cl.filter(function (c) { return !/^(claude|we|it|i)\b/i.test(c); }), act = mine.filter(function (c) { return VERB.test(c); })[0];
    if (act) return short((topic ? topic + ": " : "") + act, 9, 60);
    if (topic && cl.length && /^claude\b/i.test(cl[0])) return clip(topic, 6, 44) + ": needs your call";
    return short(t, 9, 60); }
  // a runner's 1-2 word name: "Tools: NOW.md gen" -> "Tools", "Dak + You tabs = game screens" -> "Dak + You"
  function name(x) { var t = String(x && typeof x === "object" ? x.say || x.name || x.t || "" : x || "").split(/[:=;(]/)[0].replace(/\b[CSIN]\d+[a-z]?\b/g, "").trim(), ws = t.split(/\s+/), out = [ws[0]];
    for (var i = 1; i < ws.length && out.length < 3; i++) { if (ws[i] === "+" || ws[i] === "&") { out.push(ws[i], ws[i + 1] || ""); i++; } else if (out.length < 2 && ws[0].length < 6) out.push(ws[i]); else break; }
    return out.join(" ").trim() || "Work"; }
  // the jobs inside one heartbeat task line: "4 builders: a; b; c" -> ["a", "b", "c"]
  function jobs(task) { var t = String(task || ""), m = t.match(/^\s*\d+\s+\w+:\s*(.*)$/); return (m ? m[1] : t).split(/\s*;\s*/).map(function (s) { return s.replace(/\s*·\s*working\s*$/, "").trim(); }).filter(Boolean); }
  // ---- ShivOps Core (v90): a full-screen layer over the app, behind a switch. Its three files are asked for only by #core or by le-core = 1 on this device.
  // Nobody else pays for it: no file, no listener but this one, no change on any screen.
  var core = null, V = (D.getElementById("first") || { getAttribute: function () { return ""; } }).getAttribute("data-v") || "";
  function openCore() {
    if (!core) core = new Promise(function (ok, no) { var css = D.createElement("link"); css.rel = "stylesheet"; css.href = "core.css" + V; css.onerror = no; D.head.append(css);
      css.onload = function () { var a = D.createElement("script"); a.src = "core_data.js" + V; a.onerror = no; a.onload = function () { var b = D.createElement("script"); b.src = "core.js" + V; b.onerror = no; b.onload = ok; D.body.append(b); }; D.body.append(a); }; });
    return core.then(function () { W.CORE.open(); }, function () { core = null; toast("The Core did not load. Check your connection."); }); }
  var wantCore = location.hash === "#core"; try { wantCore = wantCore || !location.hash && localStorage.getItem("le-core") === "1"; } catch (e) {}
  if (wantCore) W.addEventListener("load", function () { setTimeout(openCore, 0); });
  W.addEventListener("hashchange", function (e) { if (location.hash !== "#core") return; e.stopImmediatePropagation(); openCore(); }); // before tabs.js: #core is a layer, not a screen
  // ---- Doodle: its own page in a full-screen layer (#doodle), loaded only when opened. It gets one thing from the app, Claude's job: name, percent, time.
  // The crate lands only when the heartbeat itself says 100, never on a guess. Visitors and the demo get the made-up job, marked as a sample.
  var doo = null, dooIn = false, dooDone = "";
  function job() { if (!doo) return; var L = W.MGRLIVE, own = !!L, j = own ? L.data : W.MGRSAMPLE && W.MGRSAMPLE.live, f = doo.querySelector("iframe").contentWindow; if (!j) return;
    var t = clip(String(j.step || j.task || "").split(":").pop().trim() || "a job", 40), done = +j.pct >= 100, age = own && j.at ? Math.round((Date.now() - new Date(j.at)) / 6e4) : 0; if (done && dooDone === t) return;
    f.postMessage({ doodle: "job", task: t, pct: +j.pct || 0, eta: j.eta || "", old: age > 45 ? age : 0, done: done, sample: !own }, location.origin); }
  function openDoo() { if (doo) return; dooIn = true; doo = D.createElement("dialog"); doo.className = "doo"; doo.setAttribute("aria-label", "Doodle"); var f = D.createElement("iframe"); f.title = "Doodle"; f.src = "doodle/index.html" + V; f.onload = function () { job(); f.focus(); };
    doo.append(f); D.body.append(doo); doo.showModal(); doo.addEventListener("cancel", function (e) { e.preventDefault(); leaveDoo(); }); if (W.MGRLIVE && !openDoo.on) { openDoo.on = true; W.MGRLIVE.on(job); } }
  function shutDoo() { if (doo) { doo.close(); doo.remove(); doo = null; } }
  function leaveDoo() { shutDoo(); if (location.hash === "#doodle") location.hash = "#apps"; }
  W.addEventListener("message", function (e) { if (!doo || e.origin !== location.origin || e.source !== doo.querySelector("iframe").contentWindow || !e.data) return;
    if (e.data.doodle === "close") leaveDoo(); else if (e.data.doodle === "show") { var r = W.MGRLETTER ? W.MGRLETTER("Doodle for Claude" + (e.data.idea ? ": " + clip(String(e.data.idea), 60) : ""), String(e.data.img || "")) : "off"; e.source.postMessage({ doodle: "shown", say: { sent: "On its way to Claude. The answer comes to Dak", sample: "Sample: nothing is sent from here", big: "That picture is too big. Draw a smaller one" }[r] || "Open ShivOps with your key first" }, location.origin); } else if (e.data.doodle === "open") { var j = W.MGRLIVE && W.MGRLIVE.data; if (j) dooDone = clip(String(j.step || j.task || "").split(":").pop().trim() || "a job", 40); leaveDoo(); if (W.CALM) setTimeout(function () { W.CALM.open("ships"); }, 60); } });
  W.addEventListener("hashchange", function (e) { if (location.hash === "#doodle") { e.stopImmediatePropagation(); openDoo(); } else if (doo) shutDoo(); });
  if (location.hash === "#doodle") W.addEventListener("load", function () { setTimeout(openDoo, 0); });
  // ---- Thought map (thoughts.js + thoughts.css): a full-screen layer (#thoughts), its files are asked for only when it is opened
  var tho = null, thoIn = false;
  function openTho() { var hop = thoIn; thoIn = false;
    if (!tho) tho = new Promise(function (ok, no) { var css = D.createElement("link"); css.rel = "stylesheet"; css.href = "thoughts.css" + V; css.onerror = no; D.head.append(css); css.onload = function () { var s = D.createElement("script"); s.src = "thoughts.js" + V; s.onerror = no; s.onload = ok; D.body.append(s); }; });
    return tho.then(function () { if (location.hash === "#thoughts") W.THOUGHTS.open(hop); }, function () { tho = null; toast("The thought map did not load. Check your connection."); if (location.hash === "#thoughts") location.hash = "#you"; }); }
  D.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest('a[href="#thoughts"]'); if (a) thoIn = location.hash !== "#thoughts"; }, true);
  W.addEventListener("hashchange", function (e) { if (location.hash === "#thoughts") { e.stopImmediatePropagation(); openTho(); } else if (W.THOUGHTS) W.THOUGHTS.close(); });
  if (location.hash === "#thoughts") W.addEventListener("load", function () { setTimeout(openTho, 0); });
  W.LE = { core: openCore, doodle: openDoo, PLACES: PLACES, NAV: NAV, ALIAS: ALIAS, navOf: navOf, slot: slot, sheet: sheet, settle: settle, toast: toast, short: short, clip: clip, name: name, jobs: jobs, move: move };
})();
