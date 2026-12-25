// HQSKY: HQ as a spine of lights (C248). The live version on top, its four gauges around it, what is being built now below, the last ships as a string.
// It only adds lights and threads: every number, age and tap stays as cockpit.js made it. cockpit.js calls it after each repaint.
(function () {
  "use strict";
  var W = window, stars = null, at = null, two = W.matchMedia("(min-width:700px)"); // turned the tablet: the lights hang the other way
  if (two.addEventListener) two.addEventListener("change", function () { if (at) W.HQSKY(at); });
  W.HQSKY = function (root) {
    at = root; if (stars) { stars.stop(); stars = null; } [].forEach.call(root.querySelectorAll(".hq-l"), function (i) { i.remove(); }); if (!W.STARS || W.matchMedia("(max-width:19.9em)").matches) { root.classList.remove("hq-sky"); return; } root.classList.add("hq-sky");
    var L = [], T = [], light = function (host, r, kind) { if (!host) return -1; var i = document.createElement("i"); i.className = "hq-l"; i.setAttribute("aria-hidden", "true"); host.prepend(i); L.push({ e: i, r: r, kind: kind }); return L.length - 1; }, join = function (a, b) { if (a > -1 && b > -1) T.push([a, b]); };
    var top = light(root.querySelector(".ck-hero"), 34, "hq"), g = [].map.call(root.querySelectorAll(".ck-g"), function (e) { return light(e.querySelector(".ck-pic"), 21); });
    var tk = root.querySelector(".ck-g .ck-tank .ck-fg"), tl = tk && tk.closest(".ck-pic").querySelector(".hq-l"); if (tl) { tl.classList.add("hq-full"); tl.dataset.fill = tk.dataset.fill; tl.style.setProperty("--f", tk.dataset.fill + "%"); } // how much of the limit is used: a ring round its light, filled to the number beside it
    var wide = W.matchMedia("(min-width:700px)").matches, now = light(root.querySelector(".ck-on"), 17, "app"); // side by side they hang from the top light; two by two they make a spine down to what is being built
    if (wide) g.forEach(function (n) { join(top, n); }); else { join(top, g[0]); join(top, g[1]); join(g[0], g[2]); join(g[1], g[3]); join(g[2], now); join(g[3], now); }
    [].reduce.call(root.querySelectorAll(".ck-frame"), function (was, e, n) { var s = light(e, 17 - n * 1.6); join(was, s); return s; }, -1);
    stars = W.STARS(root, L, T);
  };
})();
