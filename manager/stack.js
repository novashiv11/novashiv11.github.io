// 🧰 Stack + who built it: per app, languages/tools and Shiv-vs-Claude split (ideas from Shiv's asks; build from commits with a Claude co-author line).
(function () {
  var grid = document.getElementById("grid"); if (!grid) return;
  var box = document.createElement("details"); box.className = "stk"; box.setAttribute("data-sec", "apps");
  grid.before(box);
  fetch("stack.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (d) {
    var all = d.repos.reduce(function (a, r) { a.c += r.claude; a.n += r.commits; return a; }, { c: 0, n: 0 }), pc = Math.round(100 * all.c / Math.max(1, all.n));
    var bar = function (p) { return '<span class="stb"><i style="width:' + p + '%"></i></span>'; };
    box.innerHTML = "<summary>🧰 Stack &amp; who built it · 💭 ideas: Shiv · 🛠 build: Claude " + pc + "%</summary><table><tr><th>App</th><th>Stack</th><th>💭 Idea</th><th>🛠 Build (Claude)</th></tr>" +
      d.repos.map(function (r) { var p = Math.round(100 * r.claude / Math.max(1, r.commits));
        return "<tr><td>" + r.repo + "</td><td>" + r.langs.concat(r.tech).join(" · ") + "</td><td>Shiv</td><td>" + bar(p) + " " + p + "% <small>(" + r.claude + "/" + r.commits + ")</small></td></tr>"; }).join("") +
      "</table><small>Updated " + d.at + ". Ideas = Shiv's asks; build = commits Claude co-wrote.</small>";
  }).catch(function () { box.remove(); });
  // How this engine is built: stack + the computer-science ideas behind it, at the bottom of the page.
  var how = document.createElement('details'); how.className = 'stk how';
  how.innerHTML = '<summary>⚙️ How ShivOps is built</summary>' +
    '<p><b>Stack:</b> plain HTML, CSS and JavaScript · GitHub Pages · installable PWA with an offline service worker · GitHub REST API (contents + issues) · private repo <i>tijori</i> as the database (JSON + Markdown) · Playwright tests on phone and laptop · Python leak check · Git · Claude Code agents on PC and cloud.</p>' +
    '<p><b>Computer-science ideas:</b></p><ul>' +
    '<li><b>Interface contract</b>: QUEUE.md, plan.json and pulse.json are a shared schema that Shiv, this UI and every Claude read and write.</li>' +
    '<li><b>Event sourcing</b>: Pulse is an append-only log; every screen is built from it.</li>' +
    '<li><b>Pipeline / state machine</b>: idea → plan → build → test → ship → live.</li>' +
    '<li><b>Regression gate (CI)</b>: nothing ships unless the full test suite is green.</li>' +
    '<li><b>Least privilege</b>: fine-grained keys; visitor vs owner modes.</li>' +
    '<li><b>Caching + cache busting</b>: memoized fetches, 10-minute cache, versioned files.</li>' +
    '<li><b>Offline-first outbox</b>: ideas queue on the phone and retry when online.</li>' +
    '<li><b>Public/private split + sanitizing</b>: the public site is generated from private data and leak-checked.</li>' +
    '<li><b>Human-in-the-loop agents</b>: Claude does the work; only true owner steps come to Shiv as one-tap jobs.</li></ul>';
  var ft = document.querySelector('footer'); (ft ? ft.parentNode : document.body).insertBefore(how, ft || null);
  var css = document.createElement("style");
  css.textContent = ".tj-i{flex:none;font-size:22px}.tj-h small{font-size:12px}.stk{margin:0 0 14px;padding:10px 14px;border:1px solid var(--line);border-radius:16px;background:var(--soft)}.how{margin:18px 0}.how ul{margin:4px 0 0 18px;padding:0}.how li,.how p{font-size:13px;line-height:1.5;margin:4px 0}.stk summary{cursor:pointer;font-weight:600}.stk table{width:100%;border-collapse:collapse;margin:8px 0;font-size:13px}.stk td,.stk th{text-align:left;padding:6px 4px;border-top:1px solid var(--line);vertical-align:top}.stb{display:inline-block;width:60px;height:8px;border-radius:9px;background:var(--line);vertical-align:middle}.stb i{display:block;height:100%;border-radius:9px;background:var(--hot)}";
  document.head.appendChild(css);
})();
