// Life Engine programs (Quests tab). One calm row "Life Engine: programs (N)"; inside, one row per program, then its projects.
// Owner: projects.json from the private notes repo through MGRDATA (never the public site), repainted on the sync beacon.
// Visitor and demo: a small made-up sample from SAMPLE below, stamped "Demo · made up". No raw HTML: textContent only.
(function () {
  var D = document, W = window, root = D.documentElement, wrap = D.querySelector(".wrap"); if (!wrap) return;
  var demo = function () { return !!(W.DEMO || {}).on; }, OWN = function () { return root.classList.contains("owner") && !demo(); };
  var SAMPLE = { as_of: "", sample: true, unassigned: [], programs: [
    { code: "GRD", name: "Garden", meaning: "Everything that grows on the balcony", open: 4, running: 1, done: 3, projects: [
      { id: "GRD-01", name: "Tomato wall", goal: "Grow tomatoes up the railing", done_means: "first ripe tomato eaten", owner: "Shiv", state: "running", open: 2, running: 1, done: 1,
        items: [{ id: "G1", st: "running", t: "Fix the drip line on the top shelf" }, { id: "G2", st: "open", t: "Buy twine and clips" }, { id: "G3", st: "done", t: "Pick the pots" }] },
      { id: "GRD-02", name: "Herb box", goal: "Basil and mint all summer", done_means: "a pesto made from it", owner: "Claude", state: "idle", open: 2, running: 0, done: 2,
        items: [{ id: "G4", st: "open", t: "Find a sunny spot" }, { id: "G5", st: "open", t: "Sow the basil" }] }] },
    { code: "KTC", name: "Kitchen", meaning: "Cooking at home more often", open: 3, running: 1, done: 2, projects: [
      { id: "KTC-01", name: "Sunday batch", goal: "Cook for the week on Sunday", done_means: "four Sundays in a row", owner: "Shiv", state: "running", open: 3, running: 1, done: 2,
        items: [{ id: "K1", st: "running", t: "Write a shopping list template" }, { id: "K2", st: "open", t: "Get five lunch boxes" }] }] },
    { code: "TRV", name: "Travel", meaning: "One small trip each season", open: 2, running: 0, done: 4, projects: [
      { id: "TRV-01", name: "Coast walk", goal: "Walk the coast path in spring", done_means: "the whole path walked", owner: "Director", state: "idle", open: 1, running: 0, done: 2, items: [{ id: "T1", st: "open", t: "Pick a weekend" }] },
      { id: "TRV-02", name: "Rail pass", goal: "See three cities by train", done_means: "three tickets used", owner: "Claude", state: "done", open: 1, running: 0, done: 2, items: [{ id: "T2", st: "done", t: "Compare passes" }] }] }
  ] };
  var sec = D.createElement("section"); sec.id = "projects"; sec.className = "pj"; sec.setAttribute("data-sec", "quests");
  var foot = wrap.querySelector("footer"); wrap.insertBefore(sec, foot && foot.parentNode === wrap ? foot : null);
  var data = null, err = "", openProg = "", openProj = "";
  var mk = function (t, c, x) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = String(x); return e; };
  var words = function (s, n) { var w = String(s || "").replace(/\s+/g, " ").trim().split(" "); return w.slice(0, n).join(" ") + (w.length > n ? "…" : ""); };
  var num = function (v) { return +v || 0; };
  function ago(t) { var s = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 1e3)); if (isNaN(s)) return "";
    return "checked " + (s < 90 ? s + "s" : s < 5400 ? Math.round(s / 60) + "m" : s < 172800 ? Math.round(s / 3600) + "h" : Math.round(s / 86400) + "d") + " ago"; }
  function counts(o) { var c = mk("span", "pj-c"); c.append(mk("b", "pj-run", num(o.running)), " · ", mk("span", "", num(o.open)), " · ", mk("span", "", num(o.done)));
    c.setAttribute("aria-label", num(o.running) + " running, " + num(o.open) + " open, " + num(o.done) + " done"); return c; }
  function project(pr) {
    var li = mk("li", "pj-p"), id = String(pr.id || ""), on = openProj === id;
    var b = mk("button", "pj-pr"); b.type = "button"; b.setAttribute("data-proj", id); b.setAttribute("aria-expanded", String(on));
    var st = ({ running: "running", done: "done" })[pr.state] || "idle", lamp = mk("i", "pj-l"); lamp.setAttribute("data-st", st); lamp.setAttribute("aria-hidden", "true");
    var ow = String(pr.owner || ""), oc = mk("span", "pj-own", ow); if (ow === "Shiv") oc.setAttribute("data-shiv", "");
    b.append(mk("span", "pj-id", id), mk("span", "pj-nm", pr.name || id), oc, lamp, counts(pr));
    b.setAttribute("aria-label", (pr.name || id) + ", " + ow + ", " + st);
    li.append(b);
    if (on) { var x = mk("div", "pj-x");
      x.append(mk("p", "pj-g", pr.goal || ""), mk("p", "pj-dm"));
      x.lastChild.append(mk("b", "", "Done means: "), String(pr.done_means || ""));
      var it = (pr.items || []).slice().sort(function (a, c) { return (c.st === "running") - (a.st === "running"); }), ul = mk("ul", "pj-it");
      it.slice(0, 8).forEach(function (i) { var r = mk("li", i.st === "running" ? "run" : i.st === "done" ? "done" : ""); r.append(mk("span", "pj-id", i.id), mk("span", "", words(i.t, 8))); ul.append(r); });
      if (it.length > 8) ul.append(mk("li", "pj-more", "+" + (it.length - 8) + " more"));
      if (it.length) x.append(ul);
      li.append(x); }
    return li;
  }
  function render() {
    var d = OWN() ? data : SAMPLE, progs = d && d.programs || [];
    sec.setAttribute("data-n", progs.length); sec.toggleAttribute("data-sample", !OWN());
    var kids = [mk("h2", "pj-h", "Life Engine: programs")];
    if (!OWN()) kids.push(mk("p", "pj-demo", "Demo · made up"));
    if (OWN() && !d) kids.push(mk("p", "pj-age", err ? "Could not load your programs (" + err + ")" : "Loading your programs…"));
    if (d && d.as_of) kids.push(mk("p", "pj-age", ago(d.as_of)));
    var un = d && d.unassigned || [];
    if (un.length) kids.push(mk("p", "pj-un", un.length + (un.length === 1 ? " item has" : " items have") + " no project"));
    var ul = mk("ul", "pj-list");
    progs.forEach(function (g) { var code = String(g.code || g.name), on = openProg === code, li = mk("li", "pj-g-row");
      var b = mk("button", "pj-prog"); b.type = "button"; b.setAttribute("data-prog", code); b.setAttribute("aria-expanded", String(on));
      var t = mk("span", "pj-t"); t.append(mk("span", "pj-nm", g.name || code), mk("span", "pj-mean", g.meaning || ""));
      b.append(t, counts(g)); li.append(b);
      if (on) { var pl = mk("ul", "pj-projs"); (g.projects || []).forEach(function (p) { pl.append(project(p)); });
        if (!(g.projects || []).length) pl.append(mk("li", "pj-none", "No projects yet")); li.append(pl); }
      ul.append(li); });
    kids.push(ul);
    sec.replaceChildren.apply(sec, kids);
  }
  sec.addEventListener("click", function (e) {
    var g = e.target.closest("[data-prog]"), p = e.target.closest("[data-proj]");
    if (p) { var k = p.getAttribute("data-proj"); openProj = openProj === k ? "" : k; }
    else if (g) { var c = g.getAttribute("data-prog"); openProg = openProg === c ? "" : c; openProj = ""; }
    else return;
    var sel = p ? '[data-proj="' + CSS.escape(p.getAttribute("data-proj")) + '"]' : '[data-prog="' + CSS.escape(g.getAttribute("data-prog")) + '"]';
    render(); var f = sec.querySelector(sel); if (f) f.focus();
  });
  function load(fresh) { if (!OWN() || !W.MGRDATA) return;
    MGRDATA("projects.json", fresh).then(function (j) { if (j && j.programs) { data = j; err = ""; render(); } }, function (x) { if (!data) { err = typeof x === "number" && x ? String(x) : "no connection"; render(); } }); }
  render(); load(false);
  if (W.MGRSYNC && MGRSYNC.on) MGRSYNC.on(function () { load(true); });
  setInterval(function () { var a = sec.querySelector(".pj-age"), d = OWN() ? data : SAMPLE; if (a && d && d.as_of && sec.offsetParent) a.textContent = ago(d.as_of); }, 15e3);
  W.MGRPROJ = { render: render, SAMPLE: SAMPLE };
})();
