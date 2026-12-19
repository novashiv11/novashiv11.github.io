// Home tabs: one section at a time (apps, walk, pulse, plan). #walk etc. deep-link to a tab.
(function () {
  var TABS = ["control", "apps", "walk", "pulse", "plan", "ideas", "soul"], OWN = document.documentElement.classList.contains("owner");
  function tab(t) {
    if (!t && OWN) t = "control"; // owner lands in the Control Room
    if (t === "soul" && !(OWN && !(window.DEMO || {}).on)) { t = "apps"; window.SOULGO = 1; } // Soul tab is the owner's; everyone else is shown the labelled sample on Apps
    if (TABS.indexOf(t) < 0 || (t === "ideas" && !OWN || t === "control" && !OWN && !(window.DEMO || {}).on)) t = "apps"; // Ideas + Control are owner-only
    document.body.dataset.tab = t;
    document.querySelectorAll("[data-tab]").forEach(function (a) { a.setAttribute("aria-selected", a.dataset.tab === t); });
    if (location.hash !== "#" + t && t !== (OWN ? "control" : "apps")) history.replaceState(null, "", location.pathname + location.search + "#" + t);
    if (t === (OWN ? "control" : "apps") && location.hash) history.replaceState(null, "", location.pathname + location.search);
    var cur = document.querySelector(".journey a[data-tab=\"" + t + "\"]"), bar = cur && cur.parentNode; // phone bar may scroll sideways: keep the active tab in view
    if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2);
    window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent("mgr-tab", { detail: t }));
  }
  window.TAB = tab;
  document.addEventListener("click", function (e) { var a = e.target.closest("a[data-tab]"); if (a) { e.preventDefault(); tab(a.dataset.tab); } });
  addEventListener("hashchange", function () { tab(location.hash.slice(1)); });
  tab(location.hash.slice(1));
  // Demo tour steps that drive the app list should land on the Apps tab.
  var wrap = function () { if (!window.MGR) return setTimeout(wrap, 50); ["reset", "filter", "openNotes"].forEach(function (k) { var f = MGR[k]; if (f && !f._t) { MGR[k] = function () { tab("apps"); return f.apply(this, arguments); }; MGR[k]._t = 1; } }); };
  wrap();
})();
