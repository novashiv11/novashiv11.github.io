// RoadTheory IE phone helper: one sticky "Start practice" button on the first screen of the landing page.
// Added after hydration, outside React's tree, so it can never cause a hydration mismatch. External file: no CSP hash needed.
(function () {
  var base = "/biketheory-ie/";
  if (location.pathname !== base && location.pathname !== base.slice(0, -1) && location.pathname !== base + "index.html") return;
  function add() {
    if (document.querySelector(".rt-cta")) return;
    var a = document.createElement("a");
    a.className = "rt-cta"; a.href = base + "practice/"; a.textContent = "Start practice \u2192";
    document.body.appendChild(a);
  }
  if (document.readyState === "complete") setTimeout(add, 400); else addEventListener("load", function () { setTimeout(add, 400); });
})();
