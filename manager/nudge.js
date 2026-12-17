// Nudge: one clear next step plus a forgiving streak (a missed day doesn't reset it).
// Days visited stay on this device only ("mgr-days").
(function () {
  var nav = document.querySelector(".journey"); if (!nav) return;
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var DONE = "mgr-done"; var doneL = []; try { doneL = JSON.parse(localStorage.getItem(DONE)) || []; } catch (e) {}
  var box = document.createElement("div"); box.className = "nudge"; nav.after(box);
  var K = "mgr-days", today = new Date().toISOString().slice(0, 10), days = [];
  try { days = JSON.parse(localStorage.getItem(K)) || []; } catch (e) {}
  if (days[days.length - 1] !== today) { days.push(today); days = days.slice(-60); try { localStorage.setItem(K, JSON.stringify(days)); } catch (e) {} }
  var streak = 1; for (var i = days.length - 1; i > 0; i--) { if ((new Date(days[i]) - new Date(days[i - 1])) / 864e5 <= 2) streak++; else break; }
  MGRDATA("plan.json").then(function (p) {
    var all = [], done = 0; p.phases.forEach(function (ph) { all = all.concat(ph.items); });
    all.forEach(function (i) { if (i.s === "done") done++; });
    var next = all.filter(function (i) { return i.you && i.how && i.s !== "done" && doneL.indexOf(i.t) < 0; })[0];
    if (!document.documentElement.classList.contains("owner")) { box.innerHTML = '<span class="st">✅ ' + done + " of " + all.length + " steps done</span>"; return; }
    box.innerHTML = '<span class="st">🔥 ' + streak + "-day streak" + '</span><span class="st">✅ ' + done + " of " + all.length + " steps done</span>" +
      (next ? '<details class="dn"><summary><b>Do next</b> <small>(only you can do this)</small>: ' + esc(next.t) + ' <u>How?</u></summary>' + (next.why ? "<p><b>Why:</b> " + esc(next.why) + "</p>" : "") +
        (next.how ? "<ol>" + next.how.map(function (h) { return "<li>" + esc(h) + "</li>"; }).join("") + "</ol>" : "") +
        (next.links ? '<p class="lk">' + next.links.map(function (l) { return '<a class="btn" target="_blank" rel="noopener" href="' + esc(l[1]) + '">' + esc(l[0]) + " ↗</a>"; }).join("") + "</p>" : "") +
        '<p><button class="btn" data-done>Done ✓</button> <small>Tell Claude too, so the plan updates for everyone.</small></p></details>' : '<span class="dn">Nothing waiting on you 🎉 Claude handles the rest.</span>');
    box.onclick = function (e) { if (e.target.closest("[data-done]") && next) { doneL.push(next.t); try { localStorage.setItem(DONE, JSON.stringify(doneL)); } catch (x) {} location.reload(); } };
  }).catch(function () { box.remove(); });
})();
