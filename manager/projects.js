// QUESTS tab: a quest board (C114 slice: Quests). Replaces the old "Life Engine: programs" list rows.
// Owner: projects.json through MGRDATA (shared cache, repainted on the sync beacon) + the queue control.js already read (window.MGRQ, "mgr-queue").
// This file fetches nothing else. Visitor and demo: SAMPLE below, stamped "Sample"; no private request. textContent only, no HTML strings.
// Priority: "Reorder" ranks open missions; the order lives in localStorage (qst-order) and is only sent by "Copy for Claude" (no network write).
(function () {
  var D = document, W = window, root = D.documentElement, wrap = D.querySelector(".wrap"); if (!wrap) return;
  var demo = function () { return !!(W.DEMO || {}).on; }, OWN = function () { return root.classList.contains("owner") && !demo(); };
  var SAMPLE = { as_of: "", sample: true, unassigned: [], programs: [
    { code: "GRD", name: "Garden", meaning: "Everything that grows on the balcony", projects: [
      { id: "GRD-01", name: "Tomato wall", goal: "Grow tomatoes up the railing", done_means: "first ripe tomato eaten", owner: "Shiv", state: "running",
        items: [{ id: "G1", st: "running", t: "Fix the drip line on the top shelf" }, { id: "G2", st: "open", t: "Buy twine and clips" }, { id: "G3", st: "done", t: "Pick the pots", proof: "v12" }] },
      { id: "GRD-02", name: "Herb box", goal: "Basil and mint all summer", done_means: "a pesto made from it", owner: "Claude", state: "idle",
        items: [{ id: "G4", st: "open", t: "Find a sunny spot" }, { id: "G5", st: "open", t: "Sow the basil" }, { id: "I7", st: "open", t: "Maybe a small chilli plant too" }] }] },
    { code: "KTC", name: "Kitchen", meaning: "Cooking at home more often", projects: [
      { id: "KTC-01", name: "Sunday batch", goal: "Cook for the week on Sunday", done_means: "four Sundays in a row", owner: "Shiv", state: "idle",
        items: [{ id: "K2", st: "open", t: "Get five lunch boxes" }, { id: "K3", st: "done", t: "Write a shopping list template" }] }] }
  ], you: [{ id: "S1", st: " ", t: "Pick the paint colour for the shelf", note: "Sample" }, { id: "S2", st: " ", t: "Say yes or no to the weekend trip", note: "" }] };
  var sec = D.createElement("section"); sec.id = "qst"; sec.className = "qst"; sec.setAttribute("data-sec", "quests"); sec.setAttribute("aria-label", "Quest board");
  var foot = wrap.querySelector("footer"); wrap.insertBefore(sec, foot && foot.parentNode === wrap ? foot : null);
  var data = null, err = "", lane = "missions", reorder = false, sheet = null, more = {}, sentL = {}, shelfOpen = false;
  var NS = "http://www.w3.org/2000/svg";
  var mk = function (t, c, x, at) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = String(x); if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  var ic = function (d, w) { var s = D.createElementNS(NS, "svg"); s.setAttribute("width", w || 20); s.setAttribute("height", w || 20); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("aria-hidden", "true");
    d.split("|").forEach(function (x) { var p = D.createElementNS(NS, "path"); p.setAttribute("d", x); s.appendChild(p); }); return s; };
  var I = { flag: "M5 21V4M5 4h11l-2 4 2 4H5", up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6", x: "M6 6l12 12|M18 6 6 18", cup: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8", copy: "M9 9h11v11H9z|M5 15V4h11", sort: "M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3", tick: "M5 12l5 5 9-10" };
  var store = function () { try { return JSON.parse(localStorage.getItem("qst-order") || "[]") || []; } catch (e) { return []; } };
  var save = function (a) { try { localStorage.setItem("qst-order", JSON.stringify(a)); } catch (e) {} };
  function ago(t) { var s = Math.max(0, Math.round((Date.now() - (typeof t === "number" ? t : Date.parse(t))) / 1e3)); if (isNaN(s)) return "";
    return (s < 90 ? s + "s" : s < 5400 ? Math.round(s / 60) + "m" : s < 172800 ? Math.round(s / 3600) + "h" : Math.round(s / 86400) + "d") + " ago"; }
  // ---- one model from projects.json + the queue ----
  function model() {
    var own = OWN(), d = own ? data : SAMPLE, q = own ? (W.MGRQ && W.MGRQ.you ? W.MGRQ : null) : null, byId = {}, lines = [], projs = {};
    if (q) q.you.concat(q.claude).forEach(function (i) { byId[i.id] = i; });
    ((d && d.programs) || []).forEach(function (g) { (g.projects || []).forEach(function (p) { projs[p.id] = { p: p, g: g };
      (p.items || []).forEach(function (i) { var full = byId[i.id], st = i.st === "running" ? "run" : i.st === "done" ? "done" : i.st === "park" ? "park" : "open";
        if (full && full.st === "~") st = "run";
        lines.push({ id: String(i.id), st: st, t: full ? full.t : String(i.t || ""), note: full ? full.note : "", proof: i.proof || i.version || i.commit || "", pid: p.id, pname: p.name || p.id, at: p.as_of || (d && d.as_of) || "" }); }); }); });
    var seen = {}; lines.forEach(function (l) { seen[l.id] = 1; });
    if (q) q.claude.forEach(function (i) { if (!seen[i.id]) lines.push({ id: i.id, st: i.st === "~" ? "run" : "open", t: i.t, note: i.note, proof: "", pid: "", pname: "No project", at: "" }); });
    var you = own ? (q ? q.you : null) : SAMPLE.you, at = own ? (W.MGRQSTATE && W.MGRQSTATE.at) || (d && d.as_of) : "";
    var side = function (l) { return l.st === "park" || /^I\d/.test(l.id); };
    var run = lines.filter(function (l) { return l.st === "run" && !side(l); }), open = lines.filter(function (l) { return l.st === "open" && !side(l); });
    var ord = store(), rank = {}; ord.forEach(function (id, n) { rank[id] = n; });
    open.forEach(function (l, n) { l.n0 = n; }); open.sort(function (a, b) { var ra = a.id in rank ? rank[a.id] : 1e6 + a.n0, rb = b.id in rank ? rank[b.id] : 1e6 + b.n0; return ra - rb; });
    return { own: own, d: d, you: you, run: run, open: open, side: lines.filter(function (l) { return side(l) && l.st !== "done"; }), done: lines.filter(function (l) { return l.st === "done"; }), projs: projs, at: at, custom: ord.length > 0 };
  }
  // ---- pieces ----
  function lamp(st) { return mk("i", "qst-l", null, { "data-st": st, "aria-hidden": "true" }); }
  var WORD = { run: "running", open: "open", done: "done", park: "parked", you: "your move" };
  function card(l, kind, M) {
    var k = kind === "you" ? "you" : l.st, proven = l.st === "done" && !!l.proof;
    var c = mk("article", "qst-c", null, { "data-qid": l.id, "data-st": k, "data-testid": "qst-card" }); if (proven) c.setAttribute("data-proof", "");
    var b = mk("button", "qst-open", null, { type: "button", "data-sheet": l.id, "aria-label": l.t + ", " + WORD[k] });
    var top = mk("span", "qst-top"); top.append(lamp(proven ? "ok" : k), mk("span", "qst-st", WORD[k]), mk("span", "qst-id", l.id));
    if (l.pname) top.append(mk("span", "qst-chip", l.pname));
    b.append(top, mk("span", "qst-t", l.t));
    var meta = mk("span", "qst-m"); if (kind === "you" && l.note) meta.append(mk("span", "", l.note)); else if (l.at) meta.append(mk("span", "", "checked " + ago(l.at)));
    if (l.st === "done") meta.append(mk("span", proven ? "qst-proof" : "qst-noproof", proven ? "proof " + l.proof : "no proof yet"));
    if (meta.childNodes.length) b.append(meta);
    c.append(b);
    if (kind === "you") { var s = sentL[l.id] || /Sent/.test((D.querySelector('#control [data-done="' + CSS.escape(l.id) + '"]') || {}).textContent || "");
      var a = mk("button", "qst-act", s ? "Sent" : "Done", { type: "button", "data-qdone": l.id }); a.prepend(ic(I.tick)); if (s) a.disabled = true; c.append(a); }
    if (kind === "rank") { var i = M.open.indexOf(l), r = mk("div", "qst-rank");
      var u = mk("button", "qst-up", null, { type: "button", "data-mv": "-1", "data-id": l.id, "aria-label": "Move " + l.id + " up" }), dn = mk("button", "qst-dn", null, { type: "button", "data-mv": "1", "data-id": l.id, "aria-label": "Move " + l.id + " down" });
      u.append(ic(I.up, 24)); dn.append(ic(I.down, 24)); u.disabled = i === 0; dn.disabled = i === M.open.length - 1;
      r.append(mk("b", "qst-n", "#" + (i + 1)), u, dn); c.append(r); }
    return c;
  }
  function hero(M) {
    var h = mk("section", "qst-hero", null, { "data-testid": "qst-main" }), r = M.run[0];
    var tag = mk("p", "qst-tag"); tag.append(ic(I.flag, 18), "MAIN QUEST"); h.append(tag);
    if (!r) { h.append(mk("h3", "qst-ht", M.own && !M.d ? (err ? "Could not load your quests (" + err + ")" : "Loading your quests") : "Nothing running right now"), mk("p", "qst-hm", "Claude picks the next mission from your order")); return h; }
    var b = mk("button", "qst-open qst-hb", null, { type: "button", "data-sheet": r.id }); b.append(mk("span", "qst-ht", r.t));
    var m = mk("span", "qst-hm"); m.append(lamp("run"), mk("span", "qst-chip", r.pname), mk("span", "", "running" + (M.at ? " · checked " + ago(M.at) : "") + (M.run.length > 1 ? " · " + (M.run.length - 1) + " more running" : "")));
    b.append(m); h.append(b); // no progress bar: the data has no real progress for a line
    return h;
  }
  function copyText(M) { return "Shiv's mission order (" + M.open.length + "):\n" + M.open.map(function (l, n) { return (n + 1) + ". " + l.id; }).join("\n"); }
  function missions(M) {
    var box = mk("div", "qst-lane", null, { "data-lane": "missions", role: "tabpanel", id: "qst-p-missions", "aria-label": "Missions" });
    box.append(mk("h3", "qst-lh", "Missions"));
    var bar = mk("div", "qst-bar"), t = mk("button", "qst-tog", reorder ? "Done ranking" : "Reorder", { type: "button", "aria-pressed": String(reorder), "data-testid": "qst-reorder" }); t.prepend(ic(I.sort)); bar.append(t);
    if (M.custom) { var cp = mk("button", "qst-copy", "Copy for Claude", { type: "button", "data-testid": "qst-copy" }); cp.prepend(ic(I.copy)); bar.append(cp); }
    box.append(bar);
    if (M.custom) box.append(mk("p", "qst-ord", "Your order · not yet sent"));
    if (M.custom || reorder) box.append(mk("p", "qst-note", "Saved on this phone only. Nothing is sent until you paste it to Claude."));
    if (M.custom) box.append(mk("pre", "qst-txt", copyText(M), { "data-testid": "qst-copytext" }));
    if (reorder) { M.open.forEach(function (l) { box.append(card(l, "rank", M)); }); if (!M.open.length) box.append(mk("p", "qst-empty", "No open missions to rank")); return box; }
    M.run.slice(1).forEach(function (l) { box.append(card(l, "run", M)); });
    var groups = [], gi = {}; M.open.forEach(function (l) { if (!(l.pid in gi)) { gi[l.pid] = groups.length; groups.push({ pid: l.pid, name: l.pname, ls: [] }); } groups[gi[l.pid]].ls.push(l); });
    groups.forEach(function (g) { var pr = M.projs[g.pid], gb = mk("div", "qst-grp", null, { "data-proj": g.pid });
      var hd = mk("div", "qst-gh"); hd.append(lamp(pr && pr.p.state === "running" ? "run" : "open"), mk("span", "qst-gn", g.name), mk("span", "qst-gc", g.ls.length + " open"));
      gb.append(hd); if (pr && pr.p.goal) gb.append(mk("p", "qst-goal", pr.p.goal));
      var cap = more[g.pid] ? g.ls.length : 3; g.ls.slice(0, cap).forEach(function (l) { gb.append(card(l, "open", M)); });
      if (g.ls.length > 3) gb.append(mk("button", "qst-more", more[g.pid] ? "Show fewer" : "Show all " + g.ls.length, { type: "button", "data-more": g.pid, "aria-expanded": String(!!more[g.pid]) }));
      box.append(gb); });
    if (!M.run.length && !M.open.length) box.append(mk("p", "qst-empty", "No missions open"));
    return box;
  }
  function render() {
    var M = model(); sec.toggleAttribute("data-sample", !M.own);
    var kids = [], title = mk("div", "qst-title"); title.append(mk("h2", "qst-h", "Quests")); if (!M.own) title.append(mk("span", "qst-stamp", "Sample", { "data-testid": "qst-sample" }));
    kids.push(title, hero(M));
    var you = M.you || [], L = [["you", "Your moves", you.length], ["missions", "Missions", Math.max(0, M.run.length - 1) + M.open.length], ["side", "Side quests", M.side.length]];
    var tabs = mk("div", "qst-tabs", null, { role: "tablist", "aria-label": "Quest lanes" });
    L.forEach(function (x) { var b = mk("button", "qst-tab", null, { type: "button", role: "tab", id: "qst-t-" + x[0], "data-lane": x[0], "aria-selected": String(lane === x[0]), "aria-controls": "qst-p-" + x[0] }); b.append(mk("span", "", x[1]), mk("b", "qst-k", x[2])); tabs.append(b); });
    kids.push(tabs);
    var lanes = mk("div", "qst-lanes", null, { "data-on": lane });
    var y = mk("div", "qst-lane", null, { "data-lane": "you", role: "tabpanel", id: "qst-p-you", "aria-label": "Your moves" }); y.append(mk("h3", "qst-lh", "Your moves"));
    if (M.own && !M.you) y.append(mk("p", "qst-empty", "Loading the queue")); else if (!you.length) y.append(mk("p", "qst-empty", "Nothing waits on you"));
    you.forEach(function (i) { y.append(card({ id: i.id, st: "open", t: i.t, note: i.note, pname: "" }, "you", M)); });
    var s = mk("div", "qst-lane", null, { "data-lane": "side", role: "tabpanel", id: "qst-p-side", "aria-label": "Side quests" }); s.append(mk("h3", "qst-lh", "Side quests"), mk("p", "qst-note", "Ideas and parked lines. Not in the mission order."));
    M.side.forEach(function (l) { s.append(card(l, "side", M)); }); if (!M.side.length) s.append(mk("p", "qst-empty", "No side quests"));
    lanes.append(y, missions(M), s); kids.push(lanes);
    var proven = M.done.filter(function (l) { return l.proof; }), shelf = mk("details", "qst-shelf", null, { "data-testid": "qst-shelf" });
    var sm = mk("summary"); sm.append(ic(I.cup), mk("span", "", "Trophy shelf"), mk("b", "qst-k", proven.length)); shelf.append(sm);
    shelf.append(mk("p", "qst-note", "Only lines with a proof (version or commit) count. The data has no done dates yet, so this is every done line."));
    proven.forEach(function (l) { shelf.append(card(l, "done", M)); });
    var np = M.done.filter(function (l) { return !l.proof; }); if (np.length) { shelf.append(mk("p", "qst-sub", np.length + " done without proof (not counted)")); np.forEach(function (l) { shelf.append(card(l, "done", M)); }); }
    if (shelfOpen) shelf.open = true; kids.push(shelf);
    sec.replaceChildren.apply(sec, kids);
    if (sheet) openSheet(sheet, M);
  }
  sec.addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("qst-shelf")) shelfOpen = e.target.open; }, true);
  // ---- the quest sheet: full text, notes, project, proof ----
  var box = mk("div", "qst-sheet", null, { role: "dialog", "aria-modal": "true", "aria-label": "Quest", "data-testid": "qst-sheet" }); box.hidden = true; D.body.appendChild(box);
  function openSheet(id, M) {
    M = M || model(); var l = M.run.concat(M.open, M.side, M.done).filter(function (x) { return x.id === id; })[0];
    if (!l) { var y = (M.you || []).filter(function (x) { return x.id === id; })[0]; if (y) l = { id: y.id, st: "you", t: y.t, note: y.note, pname: "", proof: "" }; }
    if (!l) return closeSheet(); sheet = id;
    var x = mk("button", "qst-x", null, { type: "button", "aria-label": "Close quest" }); x.append(ic(I.x, 24));
    var top = mk("div", "qst-top"); top.append(lamp(l.st === "done" && l.proof ? "ok" : l.st), mk("span", "qst-st", WORD[l.st] || l.st), mk("span", "qst-id", l.id), x);
    var kids = [top, mk("h3", "qst-sh", l.t)];
    if (!M.own) kids.push(mk("span", "qst-stamp", "Sample"));
    var pr = M.projs[l.pid]; if (pr) { kids.push(mk("p", "qst-chip qst-chip-l", (pr.g.name ? pr.g.name + " · " : "") + (pr.p.name || pr.p.id)));
      if (pr.p.goal) kids.push(mk("p", "qst-goal", "Goal: " + pr.p.goal)); if (pr.p.done_means) kids.push(mk("p", "qst-goal", "Done means: " + pr.p.done_means)); }
    var notes = String(l.note || "").split(" · ").filter(Boolean); kids.push(mk("h4", "qst-lh", "History"));
    if (notes.length) { var ul = mk("ul", "qst-notes"); notes.forEach(function (n) { ul.append(mk("li", "", n)); }); kids.push(ul); } else kids.push(mk("p", "qst-note", "No notes on this line yet"));
    if (l.st === "done") kids.push(mk("p", l.proof ? "qst-proof qst-pbig" : "qst-noproof", l.proof ? "Proof: " + l.proof : "No proof token yet: not counted as done"));
    var inn = mk("div", "qst-sin"); inn.append.apply(inn, kids); box.replaceChildren(inn);
    if (box.hidden) { box.hidden = false; root.classList.add("qst-on"); x.focus(); }
  }
  function closeSheet() { sheet = null; if (box.hidden) return; box.hidden = true; root.classList.remove("qst-on"); }
  box.addEventListener("click", function (e) { if (e.target === box || e.target.closest(".qst-x")) closeSheet(); });
  D.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) closeSheet(); });
  // ---- taps ----
  var ORDER = ["you", "missions", "side"];
  function setLane(k) { if (!k || k === lane) return; lane = k; render(); var t = D.getElementById("qst-t-" + k); if (t) t.focus(); }
  sec.addEventListener("click", function (e) {
    var t = e.target.closest(".qst-tab"); if (t) return setLane(t.getAttribute("data-lane"));
    if (e.target.closest(".qst-tog")) { reorder = !reorder; render(); var g = sec.querySelector(".qst-tog"); if (g) g.focus(); return; }
    var mv = e.target.closest("[data-mv]"); if (mv) { var M = model(), ids = M.open.map(function (l) { return l.id; }), id = mv.getAttribute("data-id"), i = ids.indexOf(id), j = i + +mv.getAttribute("data-mv");
      if (i < 0 || j < 0 || j >= ids.length) return; ids.splice(i, 1); ids.splice(j, 0, id); save(ids); render();
      var f = sec.querySelector('[data-id="' + CSS.escape(id) + '"][data-mv="' + mv.getAttribute("data-mv") + '"]'); if (f && !f.disabled) f.focus(); else if (f) { var o = f.parentNode.querySelector("button:not([disabled])"); if (o) o.focus(); } return; }
    if (e.target.closest(".qst-copy")) { var txt = copyText(model()), ok = function () { if (W.TOAST) TOAST("Copied: paste it to Claude"); };
      try { navigator.clipboard.writeText(txt).then(ok, ok); } catch (x) { ok(); } return; }
    var mo = e.target.closest("[data-more]"); if (mo) { var k = mo.getAttribute("data-more"); more[k] = !more[k]; render(); return; }
    var dn = e.target.closest("[data-qdone]"); if (dn) { var qid = dn.getAttribute("data-qdone"); dn.disabled = true;
      if (!OWN()) { sentL[qid] = 1; return render(); }
      var cb = D.querySelector('#control [data-done="' + CSS.escape(qid) + '"]'); if (cb && !cb.disabled) cb.click(); // the Control Room's own Done (it posts the issue)
      setTimeout(function () { var nb = D.querySelector('#control [data-done="' + CSS.escape(qid) + '"]'); if (nb && /Sent/.test(nb.textContent)) sentL[qid] = 1; render(); }, 1500); return; }
    var o = e.target.closest("[data-sheet]"); if (o) openSheet(o.getAttribute("data-sheet"));
  });
  var sx = null, sy = 0; // swipe between lanes (one lane at a time on a phone)
  sec.addEventListener("pointerdown", function (e) { if (e.target.closest(".qst-lanes") && !reorder) { sx = e.clientX; sy = e.clientY; } else sx = null; });
  sec.addEventListener("pointerup", function (e) { if (sx == null) return; var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || matchMedia("(min-width: 1024px)").matches) return;
    var i = ORDER.indexOf(lane) + (dx < 0 ? 1 : -1); if (i >= 0 && i < ORDER.length) { lane = ORDER[i]; render(); } });
  function load(fresh) { if (!OWN() || !W.MGRDATA) return;
    MGRDATA("projects.json", fresh).then(function (j) { if (j && j.programs) { data = j; err = ""; render(); } }, function (x) { if (!data) { err = typeof x === "number" && x ? String(x) : "no connection"; render(); } }); }
  render(); load(false);
  D.addEventListener("mgr-queue", function () { render(); });
  if (W.MGRSYNC && MGRSYNC.on) MGRSYNC.on(function () { load(true); });
  W.MGRPROJ = { render: render, SAMPLE: SAMPLE };
})();
