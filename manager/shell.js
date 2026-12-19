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
  var sheet = {
    // open(nodes, onEvict): mounts a sheet's nodes in the layer host. A sheet that is already open is told to close first (its own onEvict), so two never stack.
    open: function (nodes, onEvict) { if (cur) { var c = cur; if (c.evict) c.evict(); sheet.close(c.id); }
      var h = host(), t = $("toast"); nodes.forEach(function (n) { h.insertBefore(n, t && t.parentNode === h ? t : null); });
      cur = { id: ++seq, nodes: nodes, evict: onEvict }; D.body.classList.add("le-modal"); return cur.id; },
    close: function (id) { if (!cur || (id && cur.id !== id)) return; cur.nodes.forEach(function (n) { n.remove(); }); cur = null; D.body.classList.remove("le-modal"); },
    isOpen: function () { return !!cur; }
  };
  function toast(text, ms) { var e = $("toast"); if (!e) return; e.textContent = text; e.classList.add("on"); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove("on"); }, ms || 2200); }
  W.LE = { NAV: NAV, ALIAS: ALIAS, navOf: navOf, slot: slot, sheet: sheet, toast: toast };
})();
