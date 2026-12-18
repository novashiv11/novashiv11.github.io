/* Linework world: turns the data (cv, projects, plan, mind) into 4 levels of objects. Pure data, no drawing.
   Units: the view is 360 units tall, the ground is at y = GROUND. x grows to the right. */
(function () {
  "use strict";
  var GROUND = 290, GAP = 270;
  function cut(s, n) { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
  function strip(s) { return String(s || "").replace(/^SAMPLE:\s*/, ""); }

  function level1(cv) {
    var o = [], x = 130, sample = !!cv.sample;
    o.push({ k: "sign", x: x, label: "THE YARD", card: { kicker: "Level 1 of 4 · CV", title: "The Yard", sample: sample,
      lines: [cv.headline || "", "Walk right to read each sign. Pull the lever by the gate to go on."].filter(Boolean),
      links: cv.links || [] } });
    (cv.experience || []).forEach(function (e, i) {
      x += GAP; o.push({ k: "crane", x: x + 70, h: 170 + (i % 2) * 30 });
      o.push({ k: "sign", x: x, label: cut(strip(e.role), 16), card: { kicker: "Experience", title: e.role, sample: sample, lines: [[e.org, e.when].filter(Boolean).join(" · ")], list: e.points || [] } });
      if (i === 0) o.push({ k: "ledge", x: x + 120, y: GROUND - 70, w: 90 });
    });
    x += GAP; var sk = (cv.skills || {}).list || [];
    o.push({ k: "crates", x: x + 60, labels: sk.slice(0, 9) });
    o.push({ k: "sign", x: x, label: "SKILLS", card: { kicker: "Skills", title: "What I work with", lines: [(cv.skills || {}).note || ""].filter(Boolean), chips: sk } });
    x += GAP + 60; o.push({ k: "school", x: x + 70 });
    o.push({ k: "sign", x: x, label: "EDUCATION", card: { kicker: "Education", title: "Education", sample: sample,
      list: (cv.education || []).map(function (e) { return [e.what, e.where, e.when].filter(Boolean).join(" · "); }) } });
    x += GAP + 60;
    o.push({ k: "lever", x: x, on: false });
    return { id: "cv", name: "The Yard", section: "CV", scene: "yard", gate: x + 40, objs: o,
      lock: "The gate is shut. Pull the lever (E or ✋) to open it." };
  }

  function level2(P) {
    var o = [], x = 130, kinds = ["chimney", "gearhouse", "tower", "dome"];
    o.push({ k: "sign", x: x, label: "THE WORKS", card: { kicker: "Level 2 of 4 · Projects", title: "The Works", lines: ["Every building here is an app I made and run. Walk up to a sign to see what it does.", "To leave, push the crate onto the plate by the gate."] } });
    P.forEach(function (p, i) {
      x += GAP; o.push({ k: kinds[i % kinds.length], x: x + 80, h: 150 + ((i * 37) % 60) });
      var links = [{ label: "Open " + p.name, url: p.url }]; if (p.demo) links.push({ label: "Try the demo", url: p.url + "?demo" });
      o.push({ k: "sign", x: x, label: cut(p.name, 15).toUpperCase(), card: { kicker: "Project · " + p.status, title: p.name, lines: [p.what], chips: p.stack, links: links } });
      if (i === 2) o.push({ k: "ledge", x: x + 150, y: GROUND - 64, w: 80 });
    });
    x += GAP + 80;
    o.push({ k: "crate", x: x, w: 40, h: 40, y: GROUND - 40, vx: 0 });
    var gate = x + 220;
    o.push({ k: "plate", x: gate - 62, w: 56, on: false });
    return { id: "projects", name: "The Works", section: "Projects", scene: "works", gate: gate, objs: o,
      lock: "The gate is heavy. Push the crate onto the plate in front of it." };
  }

  var STATUS = { done: "✓ ", next: "→ ", later: "· " };
  function level3(plan) {
    var o = [], x = 130, ph = (plan && plan.phases) || [];
    o.push({ k: "sign", x: x, label: "THE KITES", card: { kicker: "Level 3 of 4 · Ideas", title: "The Kites", lines: [ph.length ? "Each kite is a phase of my public plan. Its tail carries the ideas. ✓ done, → next, · later." : "The plan could not load (offline?). It lives in ShivOps → Plan.", "The gate at the end has a switch hidden somewhere in the dark."] } });
    ph.forEach(function (p, i) {
      x += GAP; o.push({ k: "kite", x: x + 60, y: 70 + (i % 3) * 22, tail: Math.min(6, (p.items || []).length) });
      o.push({ k: "sign", x: x, label: cut(p.name, 15).toUpperCase(), card: { kicker: "Idea phase " + (i + 1) + " of " + ph.length, title: p.name, lines: [p.why || ""].filter(Boolean),
        list: (p.items || []).map(function (it) { return (STATUS[it.s] || "") + it.t; }) } });
      if (i === 1) o.push({ k: "ledge", x: x + 140, y: GROUND - 72, w: 90 });
    });
    x += GAP + 40;
    o.push({ k: "rock", x: x + 40 });
    o.push({ k: "switch", x: x + 70, on: false, hidden: true });
    return { id: "ideas", name: "The Kites", section: "Ideas", scene: "kites", gate: x + 230, objs: o,
      lock: "Locked. There's a switch hidden near here, in the dark under the rock. Stand by it and press E or ✋." };
  }

  function level4(M) {
    var o = [], x = 130;
    o.push({ k: "sign", x: x, label: "THE LIGHTHOUSE", card: { kicker: "Level 4 of 4 · Mind", title: "The Lighthouse", lines: [M.intro || "How I think.", "Each stone is a principle. At the end, light the lamp."] } });
    if (M.loop) { x += GAP; o.push({ k: "sign", x: x, label: "THE LOOP", card: { kicker: "Decision style", title: "The loop", lines: [M.loop.join(" → ")] } }); }
    (M.list || []).forEach(function (m, i) {
      x += GAP - 30; o.push({ k: "stone", x: x + 60, h: 56 + ((i * 29) % 40) });
      o.push({ k: "sign", x: x, label: cut(m.t, 15).toUpperCase(), card: { kicker: "Principle " + (i + 1), title: m.t, lines: [m.line, m.how] } });
    });
    x += GAP + 40;
    o.push({ k: "lighthouse", x: x + 60 });
    o.push({ k: "lamp", x: x + 60, on: false });
    return { id: "mind", name: "The Lighthouse", section: "Mind", scene: "sea", gate: 0, end: x + 200, objs: o,
      lock: "", done: { kicker: "The end", title: "That's all of it", lines: ["Thanks for walking through. Everything you saw is also on one page: tap Reading mode."], links: [{ label: "GitHub", url: "https://github.com/novashiv11" }, { label: "All apps", url: "/" }] } };
  }

  function build(D) {
    var L = [level1(D.cv || {}), level2((D.projects || {}).list || []), level3(D.plan), level4(D.mind || {})];
    L.forEach(function (l) { l.len = (l.end || l.gate) + 260; l.objs.sort(function (a, b) { return a.x - b.x; }); });
    return L;
  }
  window.PRO_WORLD = { build: build, GROUND: GROUND };
})();
