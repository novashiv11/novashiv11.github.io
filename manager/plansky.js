// PLANSKY: every step of the plan on one rising thread of lights (C248). One light per stage, the first at the bottom; the ring round it is its done share; finished, being built, next and later each have their colour.
// It only draws: every word, number and tap stays as plan.js made it. plan.js calls it after each repaint. The small public page has no lights kit and keeps the drawn tower.
(function () {
  "use strict";
  var W = window, was = new WeakMap();
  W.PLANSKY = function (root) {
    var old = was.get(root); if (old) old.stop(); was.delete(root); var host = root.querySelector(".phs"), on = !!(W.STARS && host && !host.classList.contains("one")); root.classList.toggle("pl-lit", on); if (!on) return;
    var F = [].slice.call(host.querySelectorAll(".pl-fl")), L = [], T = [];
    F.forEach(function (b, n) { var p = b.closest(".ph"), m = /^(\d+) of (\d+)$/.exec(b.querySelector(".pl-ct").textContent) || [0, 0, 0], i = document.createElement("i"), kind = p.dataset.kind; if (kind === "later" && / next$/.test(b.querySelector(".pl-now").textContent)) kind = "next";
      i.className = "pl-l"; i.dataset.l = kind; i.setAttribute("aria-hidden", "true"); i.style.setProperty("--f", (+m[2] ? 100 * m[1] / m[2] : 0) + "%"); b.prepend(i);
      L.push({ e: i, r: n ? 20 : 23, kind: n ? "room" : "quests", dim: p.classList.contains("off") ? .3 : kind === "later" ? .7 : 1 }); if (n) T.push([n, n - 1]); }); // the top one is where it all goes: the way with the flag
    was.set(root, W.STARS(host, L, T));
  };
})();
