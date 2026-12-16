// Home tabs: one section at a time (apps, walk, pulse, plan). #walk etc. deep-link to a tab.
(function () {
  var TABS = ["apps", "walk", "pulse", "plan"];
  function tab(t) {
    if (TABS.indexOf(t) < 0) t = "apps";
    document.body.dataset.tab = t;
    document.querySelectorAll("[data-tab]").forEach(function (a) { a.setAttribute("aria-selected", a.dataset.tab === t); });
    if (location.hash !== "#" + t && t !== "apps") history.replaceState(null, "", location.pathname + location.search + "#" + t);
    if (t === "apps" && location.hash) history.replaceState(null, "", location.pathname + location.search);
    window.scrollTo(0, 0);
  }
  window.TAB = tab;
  document.addEventListener("click", function (e) { var a = e.target.closest("a[data-tab]"); if (a) { e.preventDefault(); tab(a.dataset.tab); } });
  addEventListener("hashchange", function () { tab(location.hash.slice(1)); });
  tab(location.hash.slice(1));
  // Demo tour steps that drive the app list should land on the Apps tab.
  var wrap = function () { if (!window.MGR) return setTimeout(wrap, 50); ["reset", "filter", "openNotes"].forEach(function (k) { var f = MGR[k]; if (f && !f._t) { MGR[k] = function () { tab("apps"); return f.apply(this, arguments); }; MGR[k]._t = 1; } }); };
  wrap();
})();
