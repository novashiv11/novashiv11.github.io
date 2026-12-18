// The engine: ShivOps is the control room of a DevOps engine for a whole life.
// A live pipeline (idea → plan → build → test → ship → live) with real counts; tap a stage to open it.
(function () {
  var head = document.querySelector("header"); if (!head) return;
  var box = document.createElement("div"); box.className = "engine"; box.setAttribute("aria-label", "Life engine pipeline");
  head.after(box);
  var ST = [["idea", "💭", "Idea", "ideas", ""], ["plan", "🗺", "Plan", "plan", ""], ["build", "🔨", "Build", "plan", ""], ["test", "✅", "Test", "pulse", "pass"], ["ship", "🚀", "Ship", "pulse", "ship"], ["live", "🌱", "Live", "apps", ""]];
  var st = document.createElement("style"); st.textContent = ".engine .node.on{outline:2px solid var(--hot);outline-offset:3px;border-radius:12px}"; document.head.appendChild(st);
  function draw(n) {
    box.innerHTML = '<div class="eh"><b>⚙️ Life engine</b><span>every thought runs the same pipeline</span></div><div class="pipe">' +
      ST.map(function (s, i) { return (i ? '<i class="ln"><em></em></i>' : "") + '<button class="node" data-stage="' + s[0] + '" title="' + s[2] + '"><span class="ic">' + s[1] + "</span><b>" + (n[s[0]] == null ? "·" : n[s[0]]) + "</b><small>" + s[2] + "</small></button>"; }).join("") + "</div>";
  }
  var n = {}; draw(n);
  var ideas = 0; if (document.documentElement.classList.contains("owner")) try { ideas = (JSON.parse(localStorage.getItem("mgr-ideas")) || []).length; } catch (e) {}
  Promise.all([MGRDATA("plan.json").catch(function () { return null; }),
    MGRDATA("pulse.json").catch(function () { return null; })]).then(function (r) {
    var plan = r[0], pulse = r[1], items = [];
    if (plan) plan.phases.forEach(function (p) { items = items.concat(p.items); });
    var ev = pulse ? pulse.events : [], c = function (k) { return ev.filter(function (e) { return e.k === k; }).length; };
    n.idea = ideas + c("idea"); n.plan = items.filter(function (i) { return i.s === "next" || i.s === "later"; }).length;
    n.build = items.filter(function (i) { return i.s === "doing"; }).length || items.filter(function (i) { return i.s === "next"; }).length;
    n.test = c("pass"); n.ship = c("ship");
    n.live = document.querySelectorAll(".pill.up").length || null;
    draw(n);
    setTimeout(function () { var l = document.querySelectorAll(".pill.up").length; if (l) { n.live = l; draw(n); } }, 4000);
  });
  box.addEventListener("click", function (e) {
    var b = e.target.closest("[data-stage]"); if (!b) return;
    var s = ST.filter(function (x) { return x[0] === b.dataset.stage; })[0];
    if (s[0] === "idea" && !document.documentElement.classList.contains("owner")) s = ["idea", "", "", "pulse", "idea"]; // visitors: the public ideas in Pulse
    if (window.TAB) TAB(s[3]);
    // every tap sets its own view, so Plan after Build (or Live after Test) visibly changes
    var p = document.querySelector("[data-pulse]"); if (s[3] === "pulse" && p && p._pulse) p._pulse.filter(s[4] || "all");
    var r = document.querySelector("[data-plan]"); if (s[3] === "plan" && r && r._plan) r._plan.filter(s[0] === "build" ? "next" : "all");
    [].forEach.call(box.querySelectorAll("[data-stage]"), function (n) { n.classList.toggle("on", n === b); });
    var sec = document.querySelector("[data-sec=" + s[3] + "]:not([hidden])"); if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
