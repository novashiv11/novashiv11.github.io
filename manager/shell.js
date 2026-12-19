// Life Engine shell (phase 1). One owner for the page frame: slots (live strip, HUD), the layer manager (sheets, toasts)
// and the 5-tab map. Features ask the shell where to go; they never position themselves against the viewport.
(function () {
  var W = window, D = document, $ = function (id) { return D.getElementById(id); };
  // bottom tab -> the screens inside it (first one a person may see is the tab's home)
  var NAV = { hq: ["control", "pulse", "plan"], map: ["road", "apps", "walk"], quests: ["quests"], dak: ["ideas"], you: ["you", "soul"] };
  // every hash that ever worked, and the BIBLE's route names, land on a screen. Old screen names (#control, #apps, #walk, #pulse, #plan, #ideas, #soul) are screens themselves.
  var ALIAS = { "/hq": "hq", "/map": "map", "/map?list": "apps", "/map?stages": "road", stages: "road", "/map?road": "walk", "/hq/radio": "pulse", "/hq/blueprint": "plan", "/quests": "quests", "/dak": "dak", "/dak/drops": "ideas", "/you": "you", "/you/forge": "soul",
    path: "walk", radio: "pulse", blueprint: "plan", forge: "soul", drops: "ideas", home: "hq", today: "quests" };
  function navOf(screen) { for (var k in NAV) if (NAV[k].indexOf(screen) > -1) return k; return ""; }
  // ---- slots ----
  function slot(name) { return $("le-" + name); }
  // ---- layers: one sheet at a time, one toast at a time ----
  var host = function () { return $("le-layers") || D.body; }, cur = null, seq = 0;
  // Sheets: one at a time; the page under it keeps its scroll (restored on close, never left locked); focus goes back to the opener;
  // each open sheet owns one history entry, so Android back (or browser back) closes the top sheet instead of leaving the app.
  var sheet = {
    open: function (nodes, onEvict, opener) { if (cur) { var c = cur; if (c.evict) c.evict(); sheet.close(c.id, true); }
      var h = host(), t = $("toast"); nodes.forEach(function (n) { h.insertBefore(n, t && t.parentNode === h ? t : null); });
      cur = { id: ++seq, nodes: nodes, evict: onEvict, y: W.scrollY, opener: opener || D.activeElement, hist: false };
      try { history.pushState({ leSheet: cur.id }, ""); cur.hist = true; } catch (e) {}
      D.body.classList.add("le-modal"); return cur.id; },
    close: function (id, quiet) { if (!cur || (id && cur.id !== id)) return; var c = cur; cur = null;
      c.nodes.forEach(function (n) { n.remove(); }); D.body.classList.remove("le-modal");
      if (Math.abs(W.scrollY - c.y) > 1) W.scrollTo(0, c.y);
      if (c.hist && history.state && history.state.leSheet === c.id) { skip = true; history.back(); }
      if (!quiet && c.opener && c.opener.isConnected && c.opener.focus) try { c.opener.focus({ preventScroll: true }); } catch (e) {} },
    isOpen: function () { return !!cur; }
  };
  var skip = false;
  W.addEventListener("popstate", function (e) { if (skip) { skip = false; return; } if (cur) { cur.hist = false; if (cur.evict) cur.evict(); sheet.close(cur.id); } });
  D.addEventListener("keydown", function (e) { if (e.key === "Escape" && cur) { if (cur.evict) cur.evict(); sheet.close(cur.id); } });
  // Toasts: ONE queue, one at a time, under the header (never over the gauges, dock, road or bar), auto-dismiss, no emoji.
  var tq = [], tOn = false, EMO = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;
  function toast(text, ms) { text = String(text == null ? "" : text).replace(EMO, "").replace(/\s+/g, " ").trim(); if (!text) return;
    if (tq.length && tq[tq.length - 1].t === text || tOn && tOn === text) return; tq.push({ t: text, ms: ms || 2400 }); if (!tOn) next(); }
  function next() { var e = $("toast"), it = tq.shift(); if (!e || !it) { tOn = false; return; } tOn = it.t; e.textContent = it.t; e.classList.add("on");
    clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove("on"); setTimeout(next, 220); }, it.ms); }
  W.LE = { NAV: NAV, ALIAS: ALIAS, navOf: navOf, slot: slot, sheet: sheet, toast: toast };
})();
