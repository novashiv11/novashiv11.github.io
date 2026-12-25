// YOUSKY: what matters to him and what was learned, as lights on threads (C248). A light per value and per topic, its words under it; lights in one row hang on one thread.
// It only draws: every word, count and tap stays as you.js made it. you.js calls it after each repaint; it looks again when the page opens or the rows change.
(function () {
  "use strict";
  var W = window, D = document, S = [], at = null, wait = 0, seen = "";
  function rows(E) { return E.map(function (e) { return e.offsetTop; }).join(); }
  function all() { return at ? [".yo-lamps .yo-star", ".yo-books .yo-book"].map(function (q) { return [].slice.call(at.querySelectorAll(q)); }) : []; }
  function run() {
    if (!at || !at.isConnected || !at.offsetWidth || !W.STARS) return; S.forEach(function (s) { s.stop(); }); S = []; at.classList.add("yo-lit");
    var G = all(); G.forEach(function (E, g) { if (!E.length) return; E.forEach(function (e) { if (!e.querySelector(".yo-l")) { var i = D.createElement("i"); i.className = "yo-l"; i.setAttribute("aria-hidden", "true"); e.prepend(i); } });
      var T = []; E.forEach(function (e, n) { if (n && E[n - 1].offsetTop === e.offsetTop) T.push([n - 1, n]); });
      S.push(W.STARS(E[0].parentNode, E.map(function (e, n) { return { e: e.querySelector(".yo-l"), r: g ? 17 : 20, kind: g ? "room" : ["you", "hq", "quests", "apps", "dak"][n % 5] }; }), T)); });
    seen = G.map(rows).join("|"); }
  function look() { clearTimeout(wait); wait = setTimeout(function () { if (at && at.offsetWidth && all().map(rows).join("|") !== seen) run(); }, 120); }
  W.YOUSKY = function (box) { at = box; seen = ""; run(); };
  W.addEventListener("resize", look); D.addEventListener("mgr-tab", look);
})();
