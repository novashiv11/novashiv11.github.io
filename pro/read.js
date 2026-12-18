/* Reading mode + sign panels. Builds DOM with createElement/textContent only (no raw HTML strings). */
(function () {
  "use strict";
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === "text") el.textContent = attrs[k];
      else if (k === "cls") el.className = attrs[k];
      else el.setAttribute(k, attrs[k]);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) el.appendChild(typeof x === "string" ? document.createTextNode(x) : x); });
      else el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return el;
  }
  // only same-site paths or https links are ever rendered as links
  function safeUrl(u) { u = String(u || ""); return /^\/[\w\-./]*$/.test(u) || /^https:\/\/[\w.-]+(\/[\w\-./?=&%#]*)?$/.test(u) ? u : null; }
  function link(l) { var u = safeUrl(l.url); if (!u) return null; var ext = /^https:/.test(u); return h("a", { href: u, target: ext ? "_blank" : null, rel: ext ? "noopener noreferrer" : null, text: l.label }); }
  function chips(list) { return list && list.length ? h("div", { cls: "chips" }, list.map(function (s) { return h("span", { cls: "chip", text: s }); })) : null; }
  function sampleBadge() { return h("p", { cls: "sample", text: "Sample CV: Shiv will add his own" }); }

  // Sign panel in the world: { kicker, title, lines[], list[], chips[], links[], sample }
  function card(c) {
    var f = document.createDocumentFragment();
    if (c.sample) f.appendChild(sampleBadge());
    if (c.kicker) f.appendChild(h("p", { cls: "kicker", text: c.kicker }));
    f.appendChild(h("h2", { text: c.title }));
    (c.lines || []).forEach(function (t) { f.appendChild(h("p", { text: t })); });
    if (c.list && c.list.length) f.appendChild(h("ul", null, c.list.map(function (t) { return h("li", { text: t }); })));
    var ch = chips(c.chips); if (ch) f.appendChild(ch);
    if (c.links && c.links.length) f.appendChild(h("div", { cls: "links" }, c.links.map(link)));
    return f;
  }

  var STATUS = { done: "Done", next: "Next", later: "Later" };
  function build(D, root) {
    root.textContent = "";
    var cv = D.cv || {}, P = (D.projects || {}).list || [], M = D.mind || {}, plan = D.plan;
    var toc = [["cv", "CV"], ["projects", "Projects"], ["ideas", "Ideas"], ["mind", "Mind"]];
    root.appendChild(h("h1", { text: (cv.name || "Shiv") + "'s work" }));
    root.appendChild(h("p", { cls: "lede", text: "CV, projects, ideas and how I think. The same content as the Linework world, as one page." }));
    root.appendChild(h("nav", { "aria-label": "Sections" }, h("ul", null, toc.map(function (t) { return h("li", null, h("a", { href: "#r-" + t[0], text: t[1] })); }))));

    // 1 CV
    var s1 = h("section", { id: "r-cv", "aria-labelledby": "h-cv" }, h("h2", { id: "h-cv" }, h("small", { text: "Level 1 · The Yard" }), "CV"));
    if (cv.sample) s1.appendChild(sampleBadge());
    if (cv.headline) s1.appendChild(h("p", { cls: "meta", text: cv.headline }));
    if (cv.summary) s1.appendChild(h("p", { text: cv.summary }));
    s1.appendChild(h("h3", { text: "Experience" }));
    (cv.experience || []).forEach(function (x) {
      s1.appendChild(h("div", { cls: "card" }, h("h3", { text: x.role }), h("p", { cls: "meta", text: [x.org, x.when].filter(Boolean).join(" · ") }),
        h("ul", null, (x.points || []).map(function (p) { return h("li", { text: p }); }))));
    });
    var sk = cv.skills || {};
    s1.appendChild(h("h3", { text: "Skills" }));
    if (sk.note) s1.appendChild(h("p", { cls: "meta", text: sk.note }));
    s1.appendChild(chips(sk.list || []));
    s1.appendChild(h("h3", { text: "Education" }));
    s1.appendChild(h("ul", null, (cv.education || []).map(function (e) { return h("li", { text: [e.what, e.where, e.when].filter(Boolean).join(" · ") }); })));
    if (cv.links && cv.links.length) s1.appendChild(h("p", null, "Find me on ", cv.links.map(link)));
    root.appendChild(s1);

    // 2 Projects
    var s2 = h("section", { id: "r-projects", "aria-labelledby": "h-projects" }, h("h2", { id: "h-projects" }, h("small", { text: "Level 2 · The Works" }), "Projects"));
    s2.appendChild(h("p", { cls: "meta", text: "Real apps I build and run. Each opens in this browser; many have a demo with sample data." }));
    P.forEach(function (p) {
      s2.appendChild(h("div", { cls: "card" }, h("h3", { text: p.name + "  ·  " + p.status }), h("p", { text: p.what }), chips(p.stack),
        h("p", null, link({ url: p.url, label: "Open " + p.name }), p.demo ? " · " : null, p.demo ? link({ url: p.url + "?demo", label: "Try the demo" }) : null)));
    });
    root.appendChild(s2);

    // 3 Ideas (public plan)
    var s3 = h("section", { id: "r-ideas", "aria-labelledby": "h-ideas" }, h("h2", { id: "h-ideas" }, h("small", { text: "Level 3 · The Kites" }), "Ideas"));
    if (plan && plan.phases) {
      s3.appendChild(h("p", { cls: "meta", text: "From the public master plan (updated " + (plan.updated || "recently") + "). The quote under an idea is the thought it came from." }));
      plan.phases.forEach(function (ph) {
        s3.appendChild(h("h3", { text: ph.name }));
        if (ph.why) s3.appendChild(h("p", { cls: "meta", text: ph.why }));
        s3.appendChild(h("ul", null, (ph.items || []).map(function (it) {
          return h("li", null, h("span", { cls: "s " + (it.s || ""), text: STATUS[it.s] || it.s || "" }), it.t, it.w ? h("q", { text: String(it.w).replace(/^"|"$/g, "") }) : null);
        })));
      });
    } else s3.appendChild(h("p", { text: "The plan could not load (offline?). It lives at /manager/plan.html." }));
    root.appendChild(s3);

    // 4 Mind
    var s4 = h("section", { id: "r-mind", "aria-labelledby": "h-mind" }, h("h2", { id: "h-mind" }, h("small", { text: "Level 4 · The Lighthouse" }), "Mind: how I think"));
    if (M.intro) s4.appendChild(h("p", { text: M.intro }));
    if (M.loop) { s4.appendChild(h("h3", { text: "The loop" })); s4.appendChild(h("ol", { cls: "loop" }, M.loop.map(function (t) { return h("li", { text: t }); }))); }
    s4.appendChild(h("h3", { text: "Principles" }));
    (M.list || []).forEach(function (m) { s4.appendChild(h("div", { cls: "card" }, h("h3", { text: m.t }), h("p", null, h("b", { text: m.line })), h("p", { cls: "meta", text: m.how }))); });
    root.appendChild(s4);

    root.appendChild(h("footer", null, "Made by Shiv · © 2026 all rights reserved · ", link({ url: "https://github.com/novashiv11", label: "GitHub" }), " · ", link({ url: "/", label: "All apps" })));
  }
  window.PRO_READ = { h: h, card: card, build: build };
})();
