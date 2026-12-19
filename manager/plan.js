// Master plan component. Renders plan.json into every [data-plan] element. Read-only, stores nothing.
// Every item carries a type chip (item.type if set, else guessed from the title) and can be filtered by it.
// Owner mode: "Needs you" lists the open Shiv items from the Control Room queue (one source), not plan.json.
(function () {
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var ICON = { done: "✓", doing: "…", next: "", later: "" };
  var F = [["all", "All"], ["you", "👉 You"], ["doing", "Doing"], ["next", "Next"], ["done", "Done"]];
  var TY = { feature: "✨", fix: "🐛", upgrade: "⬆️", security: "🔒", research: "🧪", chore: "🧹", idea: "💡" };
  var RX = [["security", /secur|2-step|\block\b|\bkeys?\b|leak|protect|licen[cs]e|rights|private repo|owner mode/i], ["fix", /\bfix(es|ed)?\b|\bbug|broken|regress|repair|crash/i],
    ["research", /research|explore|compare|evaluat|investigat|study/i], ["chore", /backup|clean|triage run|daily|weekly|nightly|rule file|rename|name the|set ?up|maintain/i],
    ["upgrade", /upgrade|improve|better|faster|perfect|polish|redesign|optimi[sz]e|each app|on each card|play themselves/i]];
  function type(it) {
    var t = String(it.type || "").toLowerCase(); if (TY[t]) return t;
    for (var i = 0; i < RX.length; i++) if (RX[i][1].test(it.t)) return RX[i][0];
    return it.s === "later" ? "idea" : "feature";
  }
  function mount(root, plan) {
    var flt = "all", typ = "all", info = false, you = null; // you = queue items in owner mode
    function keep(it) { return (flt === "all" || (flt === "you" ? it.you && it.s !== "done" : it.s === flt)) && (typ === "all" || type(it) === typ); }
    function render() {
      var all = [], open = flt !== "all" || typ !== "all", n = {};
      plan.phases.forEach(function (p) { all = all.concat(p.items); });
      all.forEach(function (i) { var t = type(i); n[t] = (n[t] || 0) + 1; });
      var done = all.filter(function (i) { return i.s === "done"; }).length;
      var pct = Math.round(100 * all.reduce(function (n, i) { return n + (i.s === "done" ? 1 : i.s === "doing" ? .5 : 0); }, 0) / all.length);
      var ny = you ? you.length : all.filter(function (i) { return i.you && i.s !== "done"; }).length;
      var body = flt === "you" && you
        ? '<section class="ph open qy"><ul>' + (you.length ? you.map(function (i) { return '<li class="next"><span class="dot"></span><span class="tx">' + esc(i.t) + "</span>" + (i.link ? '<a class="go" target="_blank" rel="noopener" href="' + esc(SAFEURL(i.link)) + '">Go ↗</a>' : "") + "</li>"; }).join("") : '<li class="done"><span class="dot">✓</span><span>Nothing waiting on you 🎉</span></li>') + '</ul><a class="all" href="#control" data-tab="control">Tick them off in Control ›</a></section>'
        : plan.phases.map(function (p, n) {
          var its = p.items.filter(keep); if (!its.length) return "";
          var d = p.items.filter(function (i) { return i.s === "done"; }).length;
          var cur = p.items.some(function (i) { return i.s === "doing" || i.s === "next"; });
          var op = open || (cur && n < 2);
          return '<section class="ph' + (op ? " open" : "") + '" data-ph="' + esc(p.id) + '"><button aria-expanded="' + op + '"><h2>' + (n + 1) + ". " + esc(p.name) + "<small>" + d + "/" + p.items.length + "</small></h2><p>" + esc(p.why) + '</p><div class="bar"><i style="width:' + Math.round(100 * d / p.items.length) + '%"></i></div></button><ul>' +
            its.map(function (i) { var t = type(i); return '<li class="' + i.s + '" data-ty="' + t + '"><span class="dot">' + ICON[i.s] + "</span><span><span class=\"tx\">" + esc(i.t) + "</span>" + (i.you ? '<em class="you">You</em>' : "") + (i.w ? ' <button class="wb" aria-label="Why this exists">ⓘ</button><span class="why">Your idea: ' + esc(i.w) + "</span>" : "") + '</span><span class="ty ty-' + t + '">' + TY[t] + " " + t + "</span></li>"; }).join("") + "</ul></section>";
        }).join("");
      root.innerHTML = (root.dataset.title ? "<h1>🗺 " + esc(root.dataset.title) + ' <button class="info" data-pinfo aria-label="What this plan is for" aria-expanded="' + info + '">ⓘ</button></h1>' : "") +
        '<p class="goal"' + (info ? "" : " hidden") + ">" + esc(plan.goal) + '</p><div class="bar" aria-label="Overall progress"><i style="width:' + pct + '%"></i></div>' +
        '<p class="meta"><b>' + pct + "%</b> · " + done + "/" + all.length + " steps · updated " + esc(String(plan.updated).replace(/^\d{4}-(\d\d)-(\d\d)$/, function (m, a, b) { return +b + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][a - 1]; })) + '</p><small class="fresh" data-age-of="plan" data-age-word="checked"></small>' +
        '<div class="chips">' + F.map(function (f) { return '<button data-pf="' + f[0] + '" aria-pressed="' + (flt === f[0]) + '">' + f[1] + (f[0] === "you" ? " <small>" + ny + "</small>" : "") + "</button>"; }).join("") + "</div>" +
        '<div class="chips types" aria-label="Filter by type"><button data-pt="all" aria-pressed="' + (typ === "all") + '">All types</button>' + Object.keys(TY).filter(function (t) { return n[t]; }).map(function (t) { return '<button data-pt="' + t + '" aria-pressed="' + (typ === t) + '">' + TY[t] + " " + t + " <small>" + n[t] + "</small></button>"; }).join("") + "</div>" +
        '<div class="phs' + (flt === "you" && you ? " one" : "") + '">' + (body || '<p class="goal">Nothing matches.</p>') + "</div>" +
        (plan.built && !open ? '<section class="ph built" id="built"><button aria-expanded="false"><h2>⚙️ What went into it<small>' + plan.built.length + '</small></h2></button><ul>' + plan.built.map(function (b) { return '<li class="done"><span class="dot">✓</span><span>' + esc(b) + "</span></li>"; }).join("") + "</ul></section>" : "") + '<p class="own">© 2026 Shiv · all rights reserved</p>';
    }
    root.addEventListener("click", function (e) {
      var c = e.target.closest("[data-pf]"); if (c) { flt = c.dataset.pf; return render(); }
      var t = e.target.closest("[data-pt]"); if (t) { typ = t.dataset.pt; return render(); }
      if (e.target.closest("[data-pinfo]")) { info = !info; return render(); }
      var w = e.target.closest(".wb"); if (w) { w.parentNode.classList.toggle("showwhy"); return; }
      var b = e.target.closest(".ph>button"); if (b) { var s = b.parentNode; s.classList.toggle("open"); b.setAttribute("aria-expanded", s.classList.contains("open")); }
    });
    root._plan = { filter: function (f) { flt = f; typ = "all"; render(); }, type: function (t) { flt = "all"; typ = t; render(); }, set: function (j) { if (JSON.stringify(j) === JSON.stringify(plan)) return; plan = j; render(); } };
    // one "needs you" source: the owner's queue, when the Control Room has it
    var q = function (d) { you = d && !d.demo && document.documentElement.classList.contains("owner") ? d.you : null; render(); };
    document.addEventListener("mgr-queue", function (e) { q(e.detail); });
    if (window.MGRQ) q(window.MGRQ); else render();
  }
  var roots = document.querySelectorAll("[data-plan]"); if (!roots.length) return;
  (window.MGRDATA ? MGRDATA("plan.json") : fetch(new URL("plan.json", document.currentScript ? document.currentScript.src : location.href), { cache: "no-cache" }).then(function (r) { return r.json(); })).then(function (j) {
    roots.forEach(function (r) { mount(r, j); });
    // sync beacon saw a new commit: re-ask plan.json (ETag) and repaint in place
    if (window.MGRSYNC && MGRSYNC.on && window.MGRDATA) MGRSYNC.on(function () { MGRDATA("plan.json", true).then(function (n) { if (n && n.phases) roots.forEach(function (r) { if (r._plan) r._plan.set(n); }); }, function () {}); });
  }).catch(function () { roots.forEach(function (r) { r.innerHTML = '<p class="goal">Couldn\'t load the plan. Pull to refresh.</p>'; }); });
})();
