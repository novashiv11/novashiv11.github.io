// 🧰 Stack + who built it: per app, languages/tools and Shiv-vs-Claude split (ideas from Shiv's asks; build from commits with a Claude co-author line).
(function () {
  var grid = document.getElementById("grid"); if (!grid) return;
  var box = document.createElement("details"); box.className = "stk"; box.setAttribute("data-sec", "apps");
  grid.before(box);
  fetch("stack.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (d) {
    var all = d.repos.reduce(function (a, r) { a.c += r.claude; a.n += r.commits; return a; }, { c: 0, n: 0 }), pc = Math.round(100 * all.c / Math.max(1, all.n));
    var bar = function (p) { return '<span class="stb"><i style="width:' + p + '%"></i></span>'; };
    box.innerHTML = "<summary>🧰 Stack &amp; who built it <small>💭 Shiv · 🛠 Claude " + pc + "%</small></summary><table><tr><th>App</th><th>Stack</th><th>💭 Idea</th><th>🛠 Build (Claude)</th></tr>" +
      d.repos.map(function (r) { var p = Math.round(100 * r.claude / Math.max(1, r.commits));
        return "<tr><td>" + r.repo + "</td><td>" + r.langs.concat(r.tech).join(" · ") + "</td><td>Shiv</td><td>" + bar(p) + " " + p + "% <small>(" + r.claude + "/" + r.commits + ")</small></td></tr>"; }).join("") +
      "</table><p><small>Updated " + d.at + ". Ideas = Shiv's asks; build = commits Claude co-wrote.</small></p>";
  }).catch(function () { box.remove(); });
  // How ShivOps is built: a public showcase card at the bottom of the page. Built with DOM + inline SVG (no HTML strings).
  var NS = "http://www.w3.org/2000/svg";
  function h(tag, cls, kids, attrs) {
    var e = document.createElement(tag); if (cls) e.className = cls;
    [].concat(kids == null ? [] : kids).forEach(function (k) { if (k != null) e.append(k.nodeType ? k : String(k)); });
    for (var a in attrs || {}) e.setAttribute(a, attrs[a]); return e;
  }
  function s(tag, attrs, text) { var e = document.createElementNS(NS, tag); for (var a in attrs) e.setAttribute(a, attrs[a]); if (text != null) e.textContent = text; return e; }
  // Two lanes: how your data is read at runtime, and how every change reaches the live site.
  var LANES = [
    { name: "Runtime · reading your data", nodes: [["📱 Phone / PC", "browser"], ["ShivOps PWA", "service worker · offline"], ["GitHub REST API", "contents + issues"], ["🔒 tijori", "private repo", "priv"]] },
    { name: "Delivery · every change", nodes: [["🤖 Claude agents", "PC + cloud"], ["🔒 Test gate", "12 suites · one at a time", "gate"], ["Leak check", "every tracked file"], ["Ship", "signed commit"], ["GitHub Pages", "public site", "pub"], ["✓ Live check", "200s + SW version", "ok"]] }
  ];
  function diagram(vertical, uid) {
    var W = vertical ? 360 : 1000, nw = vertical ? 168 : 140, nh = vertical ? 50 : 58, top = 26, laneH = vertical ? 0 : 118;
    var hgt = vertical ? top + 6 * nh + 5 * 22 + 4 : top + laneH + nh + 4;
    var svg = s("svg", { viewBox: "0 0 " + W + " " + hgt, class: "dg " + (vertical ? "dg-v" : "dg-h"), role: "img", "aria-labelledby": uid + "t" });
    svg.appendChild(s("title", { id: uid + "t" }, "Architecture: phone or PC runs the ShivOps PWA, which reads the private tijori repo through the GitHub REST API. Changes go from Claude agents through the locked test gate and leak check, ship to GitHub Pages, then a live check."));
    var defs = s("defs", {}), mk = s("marker", { id: uid + "a", viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" });
    mk.appendChild(s("path", { d: "M0 0L10 5L0 10z", class: "dg-ah" })); defs.appendChild(mk); svg.appendChild(defs);
    LANES.forEach(function (lane, li) {
      var n = lane.nodes.length, x0 = vertical ? li * 192 : 0, y0 = vertical ? top : top + li * laneH;
      svg.appendChild(s("text", { x: x0, y: vertical ? 14 : y0 - 10, class: "dg-lane" }, lane.name.toUpperCase()));
      var gapX = vertical ? 0 : (W - n * nw) / (n - 1), gapY = 22;
      lane.nodes.forEach(function (nd, i) {
        var x = vertical ? x0 : i * (nw + gapX), y = vertical ? y0 + i * (nh + gapY) : y0, g = s("g", { class: "dg-n" + (nd[2] ? " dg-" + nd[2] : "") });
        g.appendChild(s("rect", { x: x + 0.5, y: y + 0.5, width: nw - 1, height: nh - 1, rx: 10 }));
        g.appendChild(s("text", { x: x + 12, y: y + (vertical ? 21 : 24), class: "dg-t" }, nd[0]));
        g.appendChild(s("text", { x: x + 12, y: y + (vertical ? 38 : 43), class: "dg-s" }, nd[1])); svg.appendChild(g);
        if (i < n - 1) svg.appendChild(vertical ? s("line", { x1: x + nw / 2, y1: y + nh + 2, x2: x + nw / 2, y2: y + nh + gapY - 2, class: "dg-l", "marker-end": "url(#" + uid + "a)" })
          : s("line", { x1: x + nw + 3, y1: y + nh / 2, x2: x + nw + gapX - 3, y2: y + nh / 2, class: "dg-l", "marker-end": "url(#" + uid + "a)" }));
      });
    });
    return svg;
  }
  var LAYERS = [
    ["Frontend", ["HTML", "CSS (light-dark, grid)", "Vanilla JS", "Inline SVG", "PWA + service worker"]],
    ["Data", ["GitHub REST API", "tijori private repo", "JSON + Markdown", "Append-only pulse log", "Offline outbox"]],
    ["Delivery", ["Git", "GitHub Pages", "ship.sh", "Versioned cache busting"]],
    ["Quality", ["Playwright", "Phone 390 + laptop 1440", "Parallel gate + lock", "Post-deploy live check"]],
    ["Security", ["Fine-grained keys", "CSP + script hashes", "No-referrer", "Python leak check", "Invariant tests S1–S11"]],
    ["AI", ["Claude Code agents", "Human-in-the-loop queue", "Prompt-injection guard"]]
  ];
  // Verified on 2026-12-18 by running tests/gate.sh (no stats file is published, so these are the gate's own counts).
  var SUITES = { control: 102, human: 48, tour: 10, ow: 25, en: 6, rl: 8, ex: 9, tr: 5, oss: 60, sec: 27, ideas: 17, lap: 6 };
  var checks = Object.keys(SUITES).reduce(function (a, k) { return a + SUITES[k]; }, 0);
  var METRICS = [[Object.keys(SUITES).length, "test suites"], [checks, "automated checks"], [0, "third-party runtime deps"], [11, "security invariants"], ["185+", "pages with a CSP"]];
  var CONCEPTS = [
    ["📜", "Interface contract", "QUEUE.md, plan.json and pulse.json are one schema that Shiv, the UI and every agent share.", "QUEUE.md"],
    ["🧾", "Event sourcing", "Pulse is an append-only log; every screen is rebuilt from it.", "pulse.json"],
    ["🔁", "Pipeline / state machine", "Every thought moves idea → plan → build → test → ship → live.", "Control Room"],
    ["🚦", "Regression gate", "Nothing ships unless every suite is green; no flag skips it.", "gate.sh"],
    ["🔑", "Least privilege", "One fine-grained key per device: one repo, read-only contents.", "owner.js"],
    ["⚡", "Caching + cache busting", "Memoized fetches, network-first SW, versioned file URLs.", "sw.js"],
    ["📮", "Offline-first outbox", "Ideas queue on the phone and retry once online.", "ideas.js"],
    ["🪞", "Public/private split", "The public site is generated from private data, then sanitized.", "publicize.py"],
    ["🧑‍✈️", "Human-in-the-loop agents", "Claude does the work; only true owner steps reach Shiv.", "QUEUE.md"],
    ["🧱", "Defense in depth", "Four walls: invariants, gate, findings-as-tests, human review.", "SECURITY.md"],
    ["🛡", "CSP with script hashes", "Pages run only scripts whose hash they list; data can only go home or to GitHub.", "RoadTheory"],
    ["🕵️", "Secret scanning before ship", "Every tracked file is scanned for keys and private emails.", "leakcheck.py"],
    ["🔐", "Gate mutex", "One gate at a time: a lock stops parallel runs failing each other.", "gate.sh"],
    ["⚖️", "Invariants as tests", "Each security law is a test that turns the gate red.", "sec.cjs"],
    ["🧯", "Prompt-injection guard", "Issue text is a suggestion, never an approval.", "HANDOFF.md"],
    ["♻️", "Idempotent build steps", "Re-running a build or inject step gives the same files.", "inject-roadtheory"],
    ["📡", "Post-deploy verification", "After ship, poll Pages until the live SW version matches.", "gate.sh --ship"]
  ];
  var how = h("details", "stk how", null, { id: "how-built" });
  how.append(
    h("summary", "", ["⚙️ How ShivOps is built", h("small", "", "architecture · stack · engineering")]),
    h("p", "hw-lede", "A personal DevOps engine on zero servers: a static PWA on GitHub Pages that reads a private repo through the GitHub API, shipped by AI agents through a test and security gate."),
    h("h4", "hw-h", "Architecture"),
    h("figure", "hw-dg", [diagram(false, "dgh"), diagram(true, "dgv")]),
    h("ul", "hw-m", METRICS.map(function (m) { return h("li", "", [h("b", "", String(m[0])), h("small", "", m[1])]); }), { "aria-label": "Key numbers" }),
    h("h4", "hw-h", "Stack by layer"),
    h("div", "hw-ly", LAYERS.map(function (l) { return h("div", "hw-lr", [h("span", "hw-ln", l[0]), h("span", "hw-cs", l[1].map(function (c) { return h("span", "chip", c); }))]); })),
    h("h4", "hw-h", "Engineering concepts"),
    h("ul", "hw-cg", CONCEPTS.map(function (c) { return h("li", "hw-c", [h("span", "hw-ci", c[0], { "aria-hidden": "true" }), h("b", "", c[1]), h("small", "", c[2]), h("code", "", c[3])]); })),
    h("p", "hw-ft", "Suite counts verified by the gate on 2026-12-18. No third-party code runs on this page.")
  );
  var ft = document.querySelector('footer'); (ft ? ft.parentNode : document.body).insertBefore(how, ft || null);
  var css = document.createElement("style");
  css.textContent = ".stk table{width:100%;border-collapse:collapse;margin:0 0 8px;font-size:13px}.stk td,.stk th{text-align:left;padding:6px 4px;border-top:1px solid var(--line);vertical-align:top}.stk>p{margin:0 0 10px}.stb{display:inline-block;width:60px;height:8px;border-radius:9px;background:var(--line);vertical-align:middle}.stb i{display:block;height:100%;border-radius:9px;background:var(--hot)}";
  document.head.appendChild(css);
})();
