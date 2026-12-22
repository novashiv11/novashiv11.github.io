// The engine: ShivOps is the control room of a DevOps engine for a whole life.
// A live pipeline (idea → plan → build → test → ship → live) with real counts; tap a stage to open it.
(function () {
  var head = document.querySelector("header"); if (!head) return;
  var box = document.createElement("div"); box.className = "engine"; box.setAttribute("aria-label", "Life engine pipeline");
  head.after(box);
  var ST = [["idea", "idea", "Idea", "ideas", ""], ["plan", "map", "Plan", "plan", ""], ["build", "crane", "Build", "plan", ""], ["test", "check", "Test", "pulse", "pass"], ["ship", "ship", "Ship", "pulse", "ship"], ["live", "house", "Live", "apps", ""]];
  var st = document.createElement("style"); st.textContent = ".engine .node.on{outline:2px solid #F3EFE6;outline-offset:3px;border-radius:12px}.engine-off{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:12px 0 0;font-size:.9375rem;color:#F3EFE6}.engine-off .btn{min-height:44px}"; document.head.appendChild(st);
  function draw(n) {
    box.innerHTML = '<div class="pipe">' +
      ST.map(function (s, i) { return (i ? '<i class="ln"><em></em></i>' : "") + '<button class="node" data-stage="' + s[0] + '" title="' + s[2] + '"><span class="ic"><i data-ic="' + s[1] + '"></i></span><b>' + (n[s[0]] == null ? done ? "–" : "·" : n[s[0]]) + "</b><small>" + s[2] + "</small></button>"; }).join("") + "</div>"; ISO.fill(box);
    // what did not load is a dash and is named, never a 0
    var no = [planErr && !plan ? "plan" : "", evErr ? "pulse" : ""].filter(Boolean); if (!no.length) return;
    var p = document.createElement("p"), r = document.createElement("button"); p.className = "engine-off"; p.setAttribute("role", "status"); p.append("Not loaded: " + no.join(" and ") + ". ", r); r.type = "button"; r.className = "btn"; r.setAttribute("data-retry", ""); r.textContent = "Retry";
    r.onclick = function () { r.disabled = true; r.textContent = "Trying\u2026"; Promise.all(no.map(function (k) { return MGRDATA(k + ".json", true).catch(function () {}); })).then(function () { shown = ""; read(); }); }; box.append(p);
  }
  var plan = null, ev = [], shown = "", planErr = false, evErr = false, done = false, n = {}; draw(n);
  var ideas = 0; if (document.documentElement.classList.contains("owner")) try { ideas = (JSON.parse(localStorage.getItem("mgr-ideas")) || []).length; } catch (e) {}
  var E = window.ENGINE = { renders: 0 }; // test hook: how many times the pipeline was repainted
  function paint() { var k = JSON.stringify([n, planErr, evErr]); if (k === shown) return; shown = k; E.renders++; draw(n); } // same numbers: no repaint
  function calc() {
    var items = [], KN = /^(idea|ask|pass|fail|block)$/, c = function (k) { return ev.filter(function (e) { return e && e.k && (KN.test(e.k) ? e.k : "ship") === k; }).length; }; // an unknown kind is a ship, as in Pulse
    if (plan && plan.phases) plan.phases.forEach(function (p) { items = items.concat(p.items); });
    n.idea = evErr ? null : ideas + c("idea"); n.plan = !plan ? null : items.filter(function (i) { return i.s === "next" || i.s === "later"; }).length;
    n.build = !plan ? null : items.filter(function (i) { return i.s === "doing"; }).length; // nothing being built = 0, never the "next" steps
    n.test = evErr ? null : c("pass"); n.ship = evErr ? null : c("ship");
    n.live = document.querySelectorAll(".pill.up").length || n.live || null;
    paint();
  }
  function read() { return Promise.all([MGRDATA("plan.json").catch(function () { return null; }),
    MGRDATA("pulse.json").catch(function () { return null; })]).then(function (r) {
    done = true; planErr = !(r[0] && r[0].phases); if (!planErr) plan = r[0]; if (r[1] && r[1].events) { ev = r[1].events; evErr = false; } else evErr = !ev.length; calc(); }); }
  document.addEventListener("mgr-data", function (e) { if (/^(plan|pulse)\.json$/.test(e.detail.name) && !e.detail.err) read(); }); // a failed load that recovered
  read().then(function () {
    setTimeout(function () { var l = document.querySelectorAll(".pill.up").length; if (l) { n.live = l; paint(); } }, 4000);
  });
  // C63d: live with the rest of the page. The sync beacon saw a new commit: take the reloaded plan.json (the request plan.js makes is
  // shared through MGRDATA, so this adds none) and repaint once. Pulse events arrive with the Control Room's own reload (mgr-queue).
  if (window.MGRSYNC && MGRSYNC.on) MGRSYNC.on(function () { MGRDATA("plan.json", true).then(function (p) { if (p && p.phases) { plan = p; planErr = false; calc(); } }, function () {}); });
  document.addEventListener("mgr-queue", function (e) { var q = e.detail; if (!q || q.demo || !q.ev || !q.ev.length || !document.documentElement.classList.contains("owner")) return; ev = q.ev; evErr = false; calc(); });
  box.addEventListener("click", function (e) {
    var b = e.target.closest("[data-stage]"); if (!b) return;
    var s = ST.filter(function (x) { return x[0] === b.dataset.stage; })[0];
    if (s[0] === "idea" && !document.documentElement.classList.contains("owner")) s = ["idea", "", "", "pulse", "idea"]; // visitors: the public ideas in Pulse
    if (window.TAB) TAB(s[3]);
    // every tap sets its own view, so Plan after Build (or Live after Test) visibly changes
    var p = document.querySelector("[data-pulse]"); if (s[3] === "pulse" && p && p._pulse) p._pulse.filter(s[4] || "all");
    var r = document.querySelector("[data-plan]"); if (s[3] === "plan" && r && r._plan) r._plan.filter(s[0] === "build" ? "doing" : "all");
    [].forEach.call(box.querySelectorAll("[data-stage]"), function (n) { n.classList.toggle("on", n === b); });
    var sec = document.querySelector("[data-sec=" + s[3] + "]:not([hidden])"); if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
