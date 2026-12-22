// Life path: what's behind you (ships and their lessons), where you are today, and the deadlines ahead with days left.
// Past stops come from walk.json plus the latest ships in Pulse; deadlines come from the Control Room queue (owner) or its demo sample.
// Stores nothing.
(function () {
  var root = document.querySelector("[data-walk]"); if (!root) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var GAP = 60, PAD = 40, LBL = { climb: "Climb", retreat: "Turned back", detour: "Side path", ahead: "Up ahead", ship: "Shipped", due: "Deadline" };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var today = function () { var d = new Date(), two = function (n) { return ("0" + n).slice(-2); }; return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }, built = ""; // asked every time: the page stays open past midnight
  var W = null, ships = [], dl = [], demo = false, N = [], T = 0, cur = -1, info = false;
  var days = function (d) { return Math.round((new Date(d) - new Date(today())) / 864e5); };
  var dm = function (d) { var x = new Date(d); return x.getDate() + " " + MON[x.getMonth()]; };
  var left = function (n) { return n === 0 ? "today" : n + "d"; };
  function ico(t) { return /bike|motor/i.test(t) ? "🏍️" : /driv|\bcar\b/i.test(t) ? "🚗" : /tax|refund|revenue/i.test(t) ? "🧾" : /exam|test|theory/i.test(t) ? "📝" : /flight|trip|travel/i.test(t) ? "✈️" : "🎯"; }
  // the owner's path has parts that come from GitHub: one that did not load is named, or the smaller number would read as the whole path
  var evAt = false, evBad = false, dlAt = false, own = function () { return document.documentElement.classList.contains("owner") && !demo && !(window.DEMO || {}).on; };
  function noDue() { var q = window.MGRQSTATE || {}; return own() && !dlAt && !q.ok && !!q.why && q.why !== "not loaded yet"; }
  function gone() { if (!own()) return ""; var a = evBad && !evAt, b = noDue();
    return a || b ? (a && b ? "Your latest ships and your deadlines are" : a ? "Your latest ships are" : "Your deadlines are") + " not loaded. Only part of the path is here." : ""; }
  function build() {
    WK.renders++; built = today(); say = gone(); var past = W.stops.filter(function (s) { return s.k !== "ahead"; }), ahead = W.stops.filter(function (s) { return s.k === "ahead"; });
    var due = dl.filter(function (x) { return days(x.d) >= 0; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).map(function (x) { return { k: "due", d: x.d, t: x.t, next: x.next, link: x.link, n: days(x.d), i: ico(x.t) }; });
    N = past.concat(ships, [{ k: "today" }], due, ahead); T = past.length + ships.length;
    var lessons = N.filter(function (s) { return s.l; }).length;
    root.innerHTML = '<h2>🐾 Life path <button class="info" type="button" data-winfo aria-label="What this is" aria-expanded="' + info + '">ⓘ</button></h2>' +
      '<p class="wsub"' + (info ? "" : " hidden") + ">Behind you: every ship and what it taught. Ahead: your deadlines, with days left. Tap any stop.</p>" +
      '<div class="hud"><span class="chip">👣 <b>' + T + '</b> behind</span><span class="chip">📜 <b>' + lessons + "</b> lessons</span>" +
      due.map(function (x, j) { return '<button type="button" class="chip due" data-i="' + (T + 1 + j) + '">' + x.i + " <b>" + left(x.n) + "</b> " + esc(x.t) + "</button>"; }).join("") + "</div>" +
      (gone() ? '<p class="wsub wgone" role="status">' + gone() + "</p>" : "") +
      '<div class="trail"><div class="road" style="width:' + ((N.length - 1) * GAP + PAD * 2) + 'px">' +
      N.map(function (s, i) { return '<button type="button" class="st ' + s.k + '" data-i="' + i + '" style="left:' + (PAD + i * GAP) + 'px" aria-label="' + esc(s.k === "today" ? "Today" : (s.k === "due" ? left(s.n) + " left: " : (s.d || "") + ": ") + s.t) + '">' + (s.k === "retreat" ? "↩" : s.k === "ahead" ? "🔒" : s.k === "due" ? s.i + "<em>" + left(s.n) + "</em>" : "") + "</button>"; }).join("") +
      '<div class="who" aria-hidden="true"><i><span class="me">🚶</span></i><i><span class="dog">🐕</span></i></div></div></div><div class="wcard" aria-live="polite"></div>' +
      '<div class="ctl"><button class="btn" type="button" data-w="back">← Back</button><button class="btn" type="button" data-w="today">Today</button><button class="btn hot" type="button" data-w="next">Walk on →</button></div>';
    cur = -1; go(T, true);
  }
  function card(s) {
    if (s.k === "today") { var nx = N[T + 1] && N[T + 1].k === "due" ? N[T + 1] : null, d = new Date();
      return "<small>Today · " + DAY[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()] + "</small><b>You and Nova are here</b><p>" + (nx ? "Next up: " + nx.i + " " + esc(nx.t) + '<em class="dleft">' + left(nx.n) + (nx.n ? " left" : "") + "</em>" : noDue() ? "Your deadlines are not loaded." : "Nothing due. Walk on.") + "</p>"; }
    if (s.k === "due") return "<small>" + dm(s.d) + " · Deadline</small><b>" + s.i + " " + esc(s.t) + '<em class="dleft">' + left(s.n) + (s.n ? " left" : "") + "</em></b><p>👉 " + esc(s.next) + '</p><div class="row">' + (s.link && !demo ? '<a class="btn go" target="_blank" rel="noopener" href="' + esc(SAFEURL(s.link)) + '">Go ↗</a>' : "") + '<a class="btn" href="#control" data-tab="control">Tick it off in Control ›</a></div>';
    return "<small>" + esc(s.d || "") + " · " + LBL[s.k] + "</small><b>" + esc(s.t) + "</b><p>" + esc(s.s || "") + "</p>" + (s.l ? '<p class="lesson">📜 ' + esc(s.l) + "</p>" : "");
  }
  function go(i, quiet) {
    i = Math.max(0, Math.min(N.length - 1, i)); var who = root.querySelector(".who"), trail = root.querySelector(".trail"); if (!who) return;
    who.classList.toggle("back", i < cur); who.style.left = (PAD + i * GAP) + "px";
    if (!quiet) { who.classList.add("go"); setTimeout(function () { who.classList.remove("go"); }, 900); }
    cur = i; trail.scrollTo({ left: Math.max(0, PAD + i * GAP - trail.clientWidth / 2), behavior: quiet ? "instant" : "smooth" });
    root.querySelectorAll(".st").forEach(function (b, j) { b.classList.toggle("cur", j === i); });
    root.querySelector(".wcard").innerHTML = card(N[i]);
  }
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-winfo]")) { info = !info; var p = root.querySelector(".wsub"); p.hidden = !info; e.target.closest("[data-winfo]").setAttribute("aria-expanded", info); return; }
    var b = e.target.closest("[data-i]"); if (b) return go(+b.dataset.i);
    var w = e.target.closest("[data-w]"); if (w) go(w.dataset.w === "today" ? T : cur + (w.dataset.w === "next" ? 1 : -1));
  });
  var toShips = function (ev) { return (ev || []).filter(function (e) { return e && e.k === "ship" && e.t && e.d; }).slice(-5).map(function (e) { return { k: "ship", d: dm(e.d), t: window.MGRNEWS ? window.MGRNEWS(e) : e.t, s: e.x }; }); };
  var WK = window.WALK = { renders: 0 }; // test hook: how many times the path was rebuilt
  // C63d: the owner's queue event also carries the pulse events the Control Room just reloaded (timer + sync beacon), so the
  // latest ships land on the path in the same single rebuild, with no request from this file.
  function queue(q) { if (!q || !q.dl) return; var own = document.documentElement.classList.contains("owner"); if (!q.demo && !own) return; dl = q.dl; dlAt = true; demo = !!q.demo;
    if (own && !q.demo && q.ev && q.ev.length) { ships = toShips(q.ev); evAt = true; } if (W) build(); }
  document.addEventListener("mgr-queue", function (e) { queue(e.detail); });
  var say = ""; document.addEventListener("mgr-queue-state", function () { if (W && gone() !== say) build(); });
  document.addEventListener("mgr-data", function (e) { if (e.detail.name !== "pulse.json" || e.detail.err || !W || !evBad) return; MGRDATA("pulse.json").then(function (j) { evAt = true; evBad = false; ships = toShips(j.events); build(); }, function () {}); });
  document.addEventListener("mgr-day", function () { if (W && built !== today()) build(); });
  // the tab may be hidden while this draws: centre again when it is opened (tabs.js says when)
  var recentre = function () { if (cur > -1 && root.querySelector(".trail").clientWidth) go(cur, true); };
  addEventListener("resize", recentre);
  // however it comes into view (a direct link, a door, a fold that opens), the moment it has a width it is centred
  var had = 0; new ResizeObserver(function () { var w = root.clientWidth; if (w && !had) recentre(); had = w; }).observe(root);
  // the calm list takes this part into itself while the page starts, and a moved part loses its sideways scroll
  new MutationObserver(function (l) { if (l.some(function (m) { return [].indexOf.call(m.addedNodes, root) > -1; })) recentre(); }).observe(root.parentNode, { childList: true, subtree: true });
  document.addEventListener("mgr-tab", function (e) { if (e.detail === "walk") recentre(); });
  Object.defineProperty(root, "_walk", { value: { go: function (i) { go(i); }, get today() { return T; } } });
  var base = document.currentScript ? document.currentScript.src : location.href;
  Promise.all([fetch(new URL("walk.json", base), { cache: "no-cache" }).then(function (r) { return r.json(); }),
    window.MGRDATA ? MGRDATA("pulse.json").catch(function () { return null; }) : null]).then(function (r) {
    W = r[0];
    if (r[1]) evAt = true; else evBad = true; ships = toShips((r[1] || {}).events);
    if (window.MGRQ) queue(window.MGRQ); if (!N.length) build();
  });
})();
