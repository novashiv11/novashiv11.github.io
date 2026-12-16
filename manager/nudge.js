// Nudge: one clear next step plus a forgiving streak (a missed day doesn't reset it).
// Days visited stay on this device only ("mgr-days").
(function () {
  var nav = document.querySelector(".journey"); if (!nav) return;
  var box = document.createElement("div"); box.className = "nudge"; nav.after(box);
  var K = "mgr-days", today = new Date().toISOString().slice(0, 10), days = [];
  try { days = JSON.parse(localStorage.getItem(K)) || []; } catch (e) {}
  if (days[days.length - 1] !== today) { days.push(today); days = days.slice(-60); try { localStorage.setItem(K, JSON.stringify(days)); } catch (e) {} }
  var streak = 1; for (var i = days.length - 1; i > 0; i--) { if ((new Date(days[i]) - new Date(days[i - 1])) / 864e5 <= 2) streak++; else break; }
  fetch("plan.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (p) {
    var all = [], done = 0; p.phases.forEach(function (ph) { all = all.concat(ph.items); });
    all.forEach(function (i) { if (i.s === "done") done++; });
    var next = all.filter(function (i) { return i.you && i.s !== "done"; })[0];
    box.innerHTML = '<span class="st">🔥 ' + streak + (streak === 1 ? " day" : " days") + '</span><span class="st">✅ ' + done + "/" + all.length + "</span>" +
      (next ? '<span class="dn"><b>Do next:</b> ' + next.t.replace(/[&<>]/g, "") + "</span>" : '<span class="dn">Nothing waiting on you 🎉</span>');
  }).catch(function () { box.remove(); });
})();
