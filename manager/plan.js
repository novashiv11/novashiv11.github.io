// Master plan component. Renders plan.json into every [data-plan] element. Read-only, stores nothing.
(function () {
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var ICON = { done: "✓", doing: "…", next: "", later: "" };
  var F = [["all", "All"], ["you", "Needs you"], ["doing", "Doing"], ["next", "Next"], ["done", "Done"]];
  var KEY = '<div class="key"><span><b style="background:var(--ok)"></b>Done</span><span><b style="background:var(--amb)"></b>Doing</span><span><b style="border:2px solid var(--hot)"></b>Next</span><span><b style="border:2px solid var(--line)"></b>Later</span><span><em class="you">You</em> needs your tap</span></div>';
  function mount(root, plan) {
    var flt = "all";
    function keep(it) { return flt === "all" || (flt === "you" ? it.you && it.s !== "done" : it.s === flt); }
    function render() {
      var all = [], open = flt !== "all";
      plan.phases.forEach(function (p) { all = all.concat(p.items); });
      var pct = Math.round(100 * all.reduce(function (n, i) { return n + (i.s === "done" ? 1 : i.s === "doing" ? .5 : 0); }, 0) / all.length);
      root.innerHTML = (root.dataset.title ? "<h1>" + esc(root.dataset.title) + "</h1>" : "") +
        '<p class="goal">' + esc(plan.goal) + '</p><div class="bar" aria-label="Overall progress"><i style="width:' + pct + '%"></i></div>' +
        '<p class="goal">' + pct + "% of " + all.length + " steps · updated " + esc(plan.updated) + "</p>" +
        '<div class="chips">' + F.map(function (f) { return '<button data-pf="' + f[0] + '" aria-pressed="' + (flt === f[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>" +
        plan.phases.map(function (p, n) {
          var its = p.items.filter(keep); if (!its.length) return "";
          var d = p.items.filter(function (i) { return i.s === "done"; }).length;
          var cur = p.items.some(function (i) { return i.s === "doing" || i.s === "next"; });
          var op = open || (cur && n < 2);
          return '<section class="ph' + (op ? " open" : "") + '" data-ph="' + esc(p.id) + '"><button aria-expanded="' + op + '"><h2>' + (n + 1) + ". " + esc(p.name) + "<small>" + d + "/" + p.items.length + "</small></h2><p>" + esc(p.why) + '</p><div class="bar"><i style="width:' + Math.round(100 * d / p.items.length) + '%"></i></div></button><ul>' +
            its.map(function (i) { return '<li class="' + i.s + '"><span class="dot">' + ICON[i.s] + "</span><span><span class=\"tx\">" + esc(i.t) + "</span>" + (i.you ? '<em class="you">You</em>' : "") + (i.w ? ' <button class="wb" aria-label="Why this exists">💡</button><span class="why">Your idea: ' + esc(i.w) + "</span>" : "") + "</span></li>"; }).join("") + "</ul></section>";
        }).join("") + KEY + (plan.built && flt === "all" ? '<section class="ph open built" id="built"><button aria-expanded="true"><h2>What went into it<small>' + plan.built.length + '</small></h2><p>The planning and engineering behind this screen.</p></button><ul>' + plan.built.map(function (b) { return '<li class="done"><span class="dot">✓</span><span style="text-decoration:none;color:inherit">' + esc(b) + "</span></li>"; }).join("") + "</ul></section>" : "") + '<p class="own">© 2026 Shiv · all rights reserved · every change authored by you on GitHub</p>';
    }
    root.addEventListener("click", function (e) {
      var c = e.target.closest("[data-pf]"); if (c) { flt = c.dataset.pf; return render(); }
      var w = e.target.closest(".wb"); if (w) { w.parentNode.classList.toggle("showwhy"); return; }
      var b = e.target.closest(".ph>button"); if (b) { var s = b.parentNode; s.classList.toggle("open"); b.setAttribute("aria-expanded", s.classList.contains("open")); }
    });
    root._plan = { filter: function (f) { flt = f; render(); } };
    render();
  }
  var roots = document.querySelectorAll("[data-plan]"); if (!roots.length) return;
  (window.MGRDATA ? MGRDATA("plan.json") : fetch(new URL("plan.json", document.currentScript ? document.currentScript.src : location.href), { cache: "no-cache" }).then(function (r) { return r.json(); })).then(function (j) {
    roots.forEach(function (r) { mount(r, j); });
  }).catch(function () { roots.forEach(function (r) { r.innerHTML = '<p class="goal">Couldn\'t load the plan. Pull to refresh.</p>'; }); });
})();
