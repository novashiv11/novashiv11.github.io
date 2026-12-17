// The Walk: you and Nova walk the path of what you've built. Tap stops or Walk on.
// Progress (which stops you've seen) stays on this device only, key "mgr-walk".
(function () {
  var root = document.querySelector("[data-walk]"); if (!root) return;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var K = "mgr-walk", GAP = 84, LBL = { climb: "Climb", retreat: "Turned back · rollback", detour: "Side path · parked branch", ahead: "Up ahead" }, XP = { climb: 30, retreat: 50, detour: 20, ahead: 0 };
  var seen = {}; try { seen = JSON.parse(localStorage.getItem(K)) || {}; } catch (e) {}
  fetch(new URL("walk.json", document.currentScript ? document.currentScript.src : location.href), { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (W) {
    var S = W.stops, cur = -1, last = S.filter(function (s) { return s.k !== "ahead"; }).length - 1;
    root.innerHTML = '<h2>🐾 ' + esc(W.title) + '</h2><p class="wsub">' + esc(W.sub) + '</p><div class="hud"></div><div class="trail"><div class="road" style="width:' + (S.length * GAP + 40) + 'px">' +
      S.map(function (s, i) { return '<button class="st ' + s.k + '" data-i="' + i + '" style="left:' + (30 + i * GAP) + 'px" aria-label="' + esc(s.d + ": " + s.t) + '">' + (s.k === "retreat" ? "↩" : s.k === "ahead" ? "🔒" : "") + "</button>"; }).join("") +
      '<div class="who" aria-hidden="true"><i><span class="me">🚶</span></i><i><span class="dog">🐕</span></i></div></div></div><div class="wcard" aria-live="polite"></div><div class="ctl"><button class="btn" data-w="back">← Back</button><button class="btn" data-w="next" style="background:var(--hot);color:#fff;border-color:var(--hot)">Walk on →</button></div>';
    var who = root.querySelector(".who"), trail = root.querySelector(".trail"), card = root.querySelector(".wcard"), hud = root.querySelector(".hud");
    function stats() {
      var xp = 0, ls = 0; S.forEach(function (s, i) { if (seen[i]) { xp += XP[s.k]; if (s.l) ls++; } });
      var tot = S.filter(function (s) { return s.l; }).length;
      var rt = S.filter(function (s, i) { return seen[i] && s.k === "retreat"; }).length;
      hud.innerHTML = "<span>⭐ " + xp + " XP</span><span>📜 " + ls + "/" + tot + " lessons</span><span>↩ " + rt + (rt === 1 ? " retreat" : " retreats") + " survived</span>" + (ls === tot ? "<span>🏆 Whole path walked</span>" : "");
    }
    function go(i) {
      i = Math.max(0, Math.min(S.length - 1, i)); var s = S[i], back = i < cur || s.k === "retreat";
      var gain = !seen[i] && s.k !== "ahead" ? XP[s.k] : 0;
      if (s.k !== "ahead") { seen[i] = 1; try { localStorage.setItem(K, JSON.stringify(seen)); } catch (e) {} }
      cur = i; who.classList.toggle("back", back); who.classList.add("go"); who.style.left = (30 + i * GAP) + "px";
      setTimeout(function () { who.classList.remove("go"); }, 1100);
      trail.scrollTo({ left: Math.max(0, 30 + i * GAP - trail.clientWidth / 2), behavior: "smooth" });
      root.querySelectorAll(".st").forEach(function (b, j) { b.classList.toggle("cur", j === i); b.classList.toggle("seen", !!seen[j]); });
      card.innerHTML = "<small>" + esc(s.d) + " · " + LBL[s.k] + "</small><b>" + esc(s.t) + "</b><p>" + esc(s.s) + "</p>" + (s.l ? '<p class="lesson">📜 Lesson: ' + esc(s.l) + "</p>" : '<p class="lesson">🔒 Not reached yet. Keep walking.</p>');
      if (gain) { var p = document.createElement("span"); p.className = "pop"; p.textContent = "+" + gain + " XP"; p.style.left = (30 + i * GAP) + "px"; p.style.top = "0"; root.querySelector(".road").appendChild(p); setTimeout(function () { p.remove(); }, 1000); }
      stats();
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-i]"); if (b) return go(+b.dataset.i);
      var w = e.target.closest("[data-w]"); if (w) go(cur + (w.dataset.w === "next" ? 1 : -1));
    });
    root._walk = { go: go };
    var first = 0; while (seen[first] && first < last) first++;
    go(first); stats();
  });
})();
