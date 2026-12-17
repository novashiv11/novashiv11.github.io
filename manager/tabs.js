// Home tabs: one section at a time (apps, walk, pulse, plan). #walk etc. deep-link to a tab.
(function () {
  var TABS = ["control", "apps", "walk", "pulse", "plan", "ideas"], OWN = document.documentElement.classList.contains("owner");
  function tab(t) {
    if (!t && OWN) t = "control"; // owner lands in the Control Room
    if (TABS.indexOf(t) < 0 || (t === "ideas" && !OWN || t === "control" && !OWN && !(window.DEMO || {}).on)) t = "apps"; // Ideas + Control are owner-only
    document.body.dataset.tab = t;
    document.querySelectorAll("[data-tab]").forEach(function (a) { a.setAttribute("aria-selected", a.dataset.tab === t); });
    if (location.hash !== "#" + t && t !== (OWN ? "control" : "apps")) history.replaceState(null, "", location.pathname + location.search + "#" + t);
    if (t === (OWN ? "control" : "apps") && location.hash) history.replaceState(null, "", location.pathname + location.search);
    window.scrollTo(0, 0);
  }
  var HINT = { control: "🎛 Control Room: what Claude did, what is left, when the limit resets, and your one-tap jobs.", apps: "🌱 Live: every app you've built. Green = live. Tap a card to open, copy or note an idea.", walk: "🐾 Release history: your months of building as a walk with Nova. Tap Walk on: climbs, side paths and retreats, each with a lesson.", pulse: "📡 Monitoring: everything that happened: ideas, asks, ships, tests, failures. Tap a filter, tap a row for details.", ideas: "💭 Intake: jot any thought like a chat. Save + send puts it in your private inbox for Claude to review.", plan: "🗺 Roadmap: where this is going, in 5 phases. 'Needs you' shows only your part. Tap 💡 to see the idea of yours behind each step." };
  var hint = document.createElement("p"); hint.className = "hint"; var nv = document.querySelector(".journey"); if (nv) nv.after(hint);
  var _tab = tab; tab = function (t) { _tab(t); hint.textContent = HINT[document.body.dataset.tab] || ""; };
  window.TAB = tab;
  document.addEventListener("click", function (e) { var a = e.target.closest("a[data-tab]"); if (a) { e.preventDefault(); tab(a.dataset.tab); } });
  addEventListener("hashchange", function () { tab(location.hash.slice(1)); });
  tab(location.hash.slice(1));
  // Demo tour steps that drive the app list should land on the Apps tab.
  var wrap = function () { if (!window.MGR) return setTimeout(wrap, 50); ["reset", "filter", "openNotes"].forEach(function (k) { var f = MGR[k]; if (f && !f._t) { MGR[k] = function () { tab("apps"); return f.apply(this, arguments); }; MGR[k]._t = 1; } }); };
  wrap();
})();
