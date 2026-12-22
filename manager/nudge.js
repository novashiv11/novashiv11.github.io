// Nudge: header chips (progress, forgiving streak) and ONE "Do next" line for the owner.
// One source for "needs you": the Control Room queue. If the queue can't load, it falls back to the plan's you-steps.
// Days visited stay on this device only ("mgr-days").
(function () {
  var nav = document.querySelector(".journey"); if (!nav) return;
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var DONE = "mgr-done"; var doneL = []; try { doneL = JSON.parse(localStorage.getItem(DONE)) || []; } catch (e) {}
  var box = document.createElement("div"); box.className = "nudge"; nav.after(box);
  var chips = document.createElement("span"); chips.className = "row hchips"; var hr = document.querySelector("header .row"); if (hr) hr.prepend(chips);
  var K = "mgr-days", days = [], streak = 1;
  try { days = JSON.parse(localStorage.getItem(K)) || []; } catch (e) {}
  function visit() { var d = new Date(), two = function (n) { return ("0" + n).slice(-2); }, today = d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  if (!days.length || days[days.length - 1] < today) { days.push(today); days = days.slice(-60); try { localStorage.setItem(K, JSON.stringify(days)); } catch (e) {} }
  streak = 1; for (var i = days.length - 1; i > 0; i--) { if ((new Date(days[i]) - new Date(days[i - 1])) / 864e5 <= 2) streak++; else break; } }
  visit(); document.addEventListener("mgr-day", function () { visit(); shown = ""; if (lastP) paint(lastP); }); // the app is open in front of him on a new day: that is a visit too
  var own = function () { return document.documentElement.classList.contains("owner"); };
  // header chips open a small sheet in place (never another tab): Streak = the days, Plan = progress per phase
  var lastP = null;
  // pics: a drawing per line (Plan: a finished phase is a house with its lights on)
  var mk = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function sheet(title, lines, pics) { if (!window.LE) return; 
    var bg = mk("div", "le-sheet-bg"), card = mk("div", "le-sheet"), ul = mk("ul", "le-note nd-l"), x = mk("button", "btn le-sheet-x", "Close"); x.type = "button";
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", title);
    lines.forEach(function (l, i) { var li = ul.appendChild(mk("li", "", l)); if (pics) li.prepend(ISO(pics[i])); }); card.append(mk("h2", "", title), ul, x);
    var id = LE.sheet.open([bg, card], null, document.activeElement); x.onclick = bg.onclick = function () { LE.sheet.close(id); }; x.focus({ preventScroll: true }); }
  chips.onclick = function (e) {
    if (e.target.closest("[data-soul]")) return sheet(streak + "-day streak", ["Days you opened ShivOps, a gap of one day is forgiven.", "Last visits: " + days.slice(-7).join(", ")]);
    if (e.target.closest("[data-go]") && lastP) return sheet("Plan", lastP.phases.map(function (ph) { var it = ph.items || [], d = it.filter(function (i) { return i.s === "done"; }).length; return ph.name + ": " + d + " of " + it.length + " done"; }), lastP.phases.map(function (ph) { return (ph.items || []).length && ph.items.every(function (i) { return i.s === "done"; }) ? "house" : "dark"; }));
  };
  var N = window.NUDGE = { renders: 0 }, next = null, shown = "", wired = false; // test hook: how many times the chips were repainted
  function paint(p) { lastP = p;
    var all = [], done = 0; p.phases.forEach(function (ph) { all = all.concat(ph.items); });
    all.forEach(function (i) { if (i.s === "done") done++; });
    var k = done + "/" + all.length + "/" + JSON.stringify(all.filter(function (i) { return i.you && i.s !== "done"; }));
    if (k === shown) return; shown = k; N.renders++; // same plan numbers and same you-steps: no repaint
    chips.innerHTML = (own() ? '<button type="button" class="chip" data-soul title="' + streak + '-day streak" aria-label="' + streak + '-day streak. Open Soulforge"><svg class=\"chip-i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 2 1 3 3 3 3s1-3 0-7z\"/></svg>Streak ' + streak + "</button>" : "") + '<button type="button" class="chip" data-go title="' + done + " of " + all.length + ' plan steps done"><svg class="chip-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg>Plan ' + done + "/" + all.length + "</button>";
    if (!own()) return;
    next = all.filter(function (i) { return i.you && i.how && i.s !== "done" && doneL.indexOf(i.t) < 0; })[0];
    function fromPlan() { // fallback only: the queue could not be read
      box.innerHTML = next ? '<details class="dn"><summary><b><i data-ic="flag"></i> Do next</b>: ' + esc(next.t) + ' <u>How?</u></summary>' + (next.why ? "<p><b>Why:</b> " + esc(next.why) + "</p>" : "") +
        (next.how ? "<ol>" + next.how.map(function (h) { return "<li>" + esc(h) + "</li>"; }).join("") + "</ol>" : "") +
        (next.links ? '<p class="lk">' + next.links.map(function (l) { return '<a class="btn" target="_blank" rel="noopener" href="' + esc(SAFEURL(l[1])) + '">' + esc(l[0]) + ' <i data-ic="out"></i></a>'; }).join("") + "</p>" : "") +
        '<p><button class="btn" data-done>Done</button></p></details>' : ""; ISO.fill(box);
    }
    function fromQueue(q) { // same list, same order as Control Room "Only you"
      var f = q.you[0]; box.replaceChildren(); if (f) { // his own words: put in as text, never as page code
        var a = document.createElement("a"), b = mk("b", "", ""), fl = document.createElement("i"); a.className = "dn"; a.href = "#control"; a.dataset.tab = "control"; a.title = "Open HQ"; fl.dataset.ic = "flag"; b.append(fl, " Do next");
        a.append(b, mk("span", "", f.t)); if (q.you.length > 1) a.append(mk("small", "", "+" + (q.you.length - 1))); a.append(mk("b", "", "›")); box.append(a); } ISO.fill(box);
    }
    function show(q) { if (q && !q.demo) fromQueue(q); else if (q === null) fromPlan(); }
    N.show = show; // the newest plan's fallback line; the listeners below are wired once
    if (!wired) { wired = true;
      box.onclick = function (e) { if (e.target.closest("[data-done]") && next) { doneL.push(next.t); try { localStorage.setItem(DONE, JSON.stringify(doneL)); } catch (x) {} location.reload(); } };
      document.addEventListener("mgr-queue", function (e) { N.show(e.detail); });
    }
    if (window.MGRQ !== undefined) show(window.MGRQ);
  }
  MGRDATA("plan.json").then(paint).catch(function () {});
  document.addEventListener("mgr-data", function (e) { if (e.detail.name === "plan.json" && !e.detail.err) MGRDATA("plan.json").then(function (p) { if (p && p.phases) paint(p); }, function () {}); }); // a failed load that recovered
  // C63d: the sync beacon saw a new commit: take the reloaded plan.json (shared with plan.js through MGRDATA, no request of its own) and repaint once.
  if (window.MGRSYNC && MGRSYNC.on) MGRSYNC.on(function () { MGRDATA("plan.json", true).then(function (p) { if (p && p.phases) paint(p); }, function () {}); });
})();
