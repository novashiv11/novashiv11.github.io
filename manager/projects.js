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
  var I = { flag: "M5 21V4M5 4h11l-2 4 2 4H5", up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6", x: "M6 6l12 12|M18 6 6 18", cup: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8", copy: "M9 9h11v11H9z|M5 15V4h11", sort: "M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3", tick: "M5 12l5 5 9-10", gate: "M6 20V9l6-5 6 5v11|M10 20v-5h4v5", leaf: "M5 19c0-8 6-14 14-14 0 8-6 14-14 14z|M5 19l7-7", dot: "M12 8a4 4 0 1 0 0.01 0", ring: "M12 4a8 8 0 1 0 0.01 0", map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z|M9 4v14|M15 6v14", list: "M8 6h12M8 12h12M8 18h12M4 6h0M4 12h0M4 18h0" };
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
        lines.push({ id: String(i.id), st: st, say: i.say || (full && full.say) || "", t: full ? full.t : String(i.t || ""), note: full ? full.note : "", proof: i.proof || i.version || i.commit || "", pid: p.id, pname: p.name || p.id, at: p.as_of || (d && d.as_of) || "" }); }); }); });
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
  var SAY = function (l, n) { return l.say || (W.MGRSAY ? W.MGRSAY(l.t, n || 60) : String(l.t || "").slice(0, n || 60)); };
  var WORD = { run: "running", open: "open", done: "done", park: "parked", you: "your move" };
  var isWide = function () { return matchMedia("(min-width: 1024px)").matches; };
  var view = (function () { try { return localStorage.getItem("qst-view") === "list" ? "list" : "map"; } catch (e) { return "map"; } })();
  var sel = ""; // wide map: the quest shown in the right panel
  function youLine(i) { return { id: i.id, st: "you", t: i.t, note: i.note, say: i.say, pname: "", proof: "", you: true }; }
  // ---- cards (List view) ----
  function card(l, kind, M) {
    var k = kind === "you" ? "you" : l.st, proven = l.st === "done" && !!l.proof;
    var c = mk("article", "qst-c", null, { "data-qid": l.id, "data-st": k, "data-testid": "qst-card" }); if (proven) c.setAttribute("data-proof", "");
    var b = mk("button", "qst-open", null, { type: "button", "data-sheet": l.id, "aria-label": SAY(l) + ", " + WORD[k] });
    var top = mk("span", "qst-top"); top.append(lamp(proven ? "ok" : k), mk("span", "qst-st", WORD[k]), mk("span", "qst-id", l.id));
    if (l.pname && kind !== "group") top.append(mk("span", "qst-chip", l.pname));
    if (l.at && kind !== "you") top.append(mk("span", "qst-age", ago(l.at)));
    b.append(top, mk("span", "qst-t", SAY(l)));
    if (l.st === "done") b.append(mk("span", proven ? "qst-proof" : "qst-noproof", proven ? "proof " + l.proof : "no proof yet"));
    c.append(b);
    if (kind === "you") c.append(doneBtn(l.id));
    if (kind === "rank") c.append(rankRow(l, M));
    return c;
  }
  function sentNow(id) { return sentL[id] || /Sent/.test((D.querySelector('#control [data-done="' + CSS.escape(id) + '"]') || {}).textContent || ""); }
  function doneBtn(id) { var s = sentNow(id), a = mk("button", "qst-act", s ? "Sent" : "Done", { type: "button", "data-qdone": id }); a.prepend(ic(I.tick)); if (s) a.disabled = true; return a; }
  function rankRow(l, M) { var i = M.open.indexOf(l), r = mk("div", "qst-rank");
    var u = mk("button", "qst-up", null, { type: "button", "data-mv": "-1", "data-id": l.id, "aria-label": "Move " + l.id + " up" }), dn = mk("button", "qst-dn", null, { type: "button", "data-mv": "1", "data-id": l.id, "aria-label": "Move " + l.id + " down" });
    u.append(ic(I.up, 24)); dn.append(ic(I.down, 24)); u.disabled = i === 0; dn.disabled = i === M.open.length - 1;
    r.append(mk("b", "qst-n", "#" + (i + 1)), u, dn); return r; }
  function hero(M) {
    var h = mk("section", "qst-hero", null, { "data-testid": "qst-main" }), r = M.run[0];
    var tag = mk("p", "qst-tag"); tag.append(ic(I.flag, 16), "MAIN QUEST"); h.append(tag);
    if (!r) { h.append(mk("p", "qst-ht", M.own && !M.d ? (err ? "Could not load your quests (" + err + ")" : "Loading your quests") : "Nothing running right now")); return h; }
    var b = mk("button", "qst-open qst-hb", null, { type: "button", "data-sheet": r.id }); b.append(mk("span", "qst-ht", SAY(r)));
    var m = mk("span", "qst-hm"); m.append(lamp("run"), mk("span", "qst-chip", r.pname), mk("span", "", "running" + (M.at ? " · " + ago(M.at) : "") + (M.run.length > 1 ? " · +" + (M.run.length - 1) + " running" : "")));
    b.append(m); h.append(b); return h; // no progress bar: the data has no real progress for a line
  }
  function copyText(M) { return "Shiv's mission order (" + M.open.length + "):\n" + M.open.map(function (l, n) { return (n + 1) + ". " + l.id; }).join("\n"); }
  function groupsOf(M) { var groups = [], gi = {};
    M.run.slice(1).concat(M.open).forEach(function (l) { if (!(l.pid in gi)) { gi[l.pid] = groups.length; groups.push({ pid: l.pid, name: l.pname, ls: [], run: 0 }); } var g = groups[gi[l.pid]]; g.ls.push(l); if (l.st === "run") g.run++; });
    return groups; }
  function missions(M) {
    var box = mk("div", "qst-lane", null, { "data-lane": "missions", role: "tabpanel", id: "qst-p-missions", "aria-label": "Missions" });
    box.append(mk("h3", "qst-lh", "Missions"));
    if (M.custom) { var bar = mk("div", "qst-bar"), cp = mk("button", "qst-copy", "Copy for Claude", { type: "button", "data-testid": "qst-copy" }); cp.prepend(ic(I.copy)); bar.append(mk("span", "qst-ord", "Your order · not yet sent"), cp); box.append(bar); }
    if (M.custom || reorder) box.append(mk("p", "qst-note", "Saved on this phone only. Nothing is sent until you paste it to Claude."));
    if (reorder) { M.open.forEach(function (l) { box.append(card(l, "rank", M)); }); if (!M.open.length) box.append(mk("p", "qst-empty", "No open missions to rank")); }
    else groupsOf(M).forEach(function (g) { var gb = mk("div", "qst-grp", null, { "data-proj": g.pid });
      var hd = mk("button", "qst-gh", null, { type: "button", "data-region": g.pid }); hd.append(lamp(g.run ? "run" : "open"), mk("span", "qst-gn", g.name), mk("span", "qst-gc", g.ls.length + " open"));
      gb.append(hd); var cap = more[g.pid] ? g.ls.length : 3; g.ls.slice(0, cap).forEach(function (l) { gb.append(card(l, "group", M)); });
      if (g.ls.length > 3) gb.append(mk("button", "qst-more", more[g.pid] ? "Show fewer" : "Show all " + g.ls.length, { type: "button", "data-more": g.pid, "aria-expanded": String(!!more[g.pid]) }));
      box.append(gb); });
    if (!reorder && !M.run.length && !M.open.length) box.append(mk("p", "qst-empty", "No missions open"));
    if (M.custom) box.append(mk("pre", "qst-txt", copyText(M), { "data-testid": "qst-copytext" }));
    return box;
  }
  function listView(M) {
    var out = [hero(M)], you = M.you || [];
    var L = [["you", "Your moves", you.length], ["missions", "Missions", Math.max(0, M.run.length - 1) + M.open.length], ["side", "Side quests", M.side.length]];
    var tabs = mk("div", "qst-tabs", null, { role: "tablist", "aria-label": "Quest lanes" });
    L.forEach(function (x) { var b = mk("button", "qst-tab", null, { type: "button", role: "tab", id: "qst-t-" + x[0], "data-lane": x[0], "aria-selected": String(lane === x[0]), "aria-controls": "qst-p-" + x[0] }); b.append(mk("span", "", x[1]), mk("b", "qst-k", x[2])); tabs.append(b); });
    var t = mk("button", "qst-tog", null, { type: "button", "aria-pressed": String(reorder), "aria-label": reorder ? "Done ranking" : "Reorder missions", title: "Reorder missions", "data-testid": "qst-reorder" }); t.append(ic(reorder ? I.tick : I.sort, 22)); tabs.append(t);
    out.push(tabs);
    var lanes = mk("div", "qst-lanes", null, { "data-on": lane });
    var y = mk("div", "qst-lane", null, { "data-lane": "you", role: "tabpanel", id: "qst-p-you", "aria-label": "Your moves" }); y.append(mk("h3", "qst-lh", "Your moves"));
    if (M.own && !M.you) y.append(mk("p", "qst-empty", "Loading the queue")); else if (!you.length) y.append(mk("p", "qst-empty", "Nothing waits on you"));
    you.forEach(function (i) { y.append(card(youLine(i), "you", M)); });
    var s = mk("div", "qst-lane", null, { "data-lane": "side", role: "tabpanel", id: "qst-p-side", "aria-label": "Side quests" }); s.append(mk("h3", "qst-lh", "Side quests"), mk("p", "qst-note", "Ideas and parked lines. Not in the mission order."));
    M.side.forEach(function (l) { s.append(card(l, "side", M)); }); if (!M.side.length) s.append(mk("p", "qst-empty", "No side quests"));
    lanes.append(y, missions(M), s); out.push(lanes);
    var proven = M.done.filter(function (l) { return l.proof; }), shelf = mk("details", "qst-shelf", null, { "data-testid": "qst-shelf" });
    var sm = mk("summary"); sm.append(ic(I.cup), mk("span", "", "Trophy shelf"), mk("b", "qst-k", proven.length)); shelf.append(sm);
    shelf.append(mk("p", "qst-note", "Only lines with a proof (version or commit) count. The data has no done dates yet, so this is every done line."));
    proven.forEach(function (l) { shelf.append(card(l, "done", M)); });
    var np = M.done.filter(function (l) { return !l.proof; }); if (np.length) { shelf.append(mk("p", "qst-sub", np.length + " done without proof (not counted)")); np.forEach(function (l) { shelf.append(card(l, "done", M)); }); }
    if (shelfOpen) shelf.open = true; out.push(shelf);
    return out;
  }
  // ---- the quest map (default view): a winding trail, top = now ----
  function mapView(M) {
    var W0 = Math.max(300, Math.min(isWide() ? 520 : 900, sec.clientWidth || (innerWidth - 32))), slots = [], you = M.you || [], groups = groupsOf(M);
    var proven = M.done.filter(function (l) { return l.proof; });
    if (M.run[0]) slots.push({ k: "main", l: M.run[0], h: 128, anchor: "main" }); else slots.push({ k: "empty", h: 96, anchor: "main" });
    you.slice(0, you.length > 3 ? 2 : 3).forEach(function (i, n) { slots.push({ k: "you", l: youLine(i), h: 100, anchor: n ? "" : "you" }); });
    if (you.length > 3) slots.push({ k: "more", h: 100, n: you.length - 2, list: "you", st: "you", lbl: "More of your moves" });
    groups.forEach(function (g, gi) { slots.push({ k: "region", g: g, h: 64, anchor: gi ? "" : "missions" });
      var cap = g.ls.length > 3 ? 2 : 3; g.ls.slice(0, cap).forEach(function (l) { slots.push({ k: "node", l: l, h: 100 }); });
      if (g.ls.length > 3) slots.push({ k: "more", h: 100, n: g.ls.length - cap, list: "r:" + g.pid, st: "open", lbl: "More in " + g.name }); });
    if (M.side.length) { slots.push({ k: "fork", h: 56, anchor: "side" });
      M.side.slice(0, M.side.length > 6 ? 5 : 6).forEach(function (l) { slots.push({ k: "side", l: l, h: 92 }); });
      if (M.side.length > 6) slots.push({ k: "more", h: 92, n: M.side.length - 5, list: "side", st: "park", lbl: "More side quests", side: 1 }); }
    var y = 24, n = 0, pts = [], map = mk("div", "qst-map", null, { "data-testid": "qst-map" }), sideStart = null;
    slots.forEach(function (s) { s.y = y + s.h / 2;
      if (s.k === "region" || s.k === "fork") { s.x = W0 / 2; }
      else if (s.k === "side") { s.tx = W0 / 2; s.x = n % 2 ? W0 * 0.82 : W0 * 0.18; n++; }
      else { s.x = s.k === "main" || s.k === "empty" ? W0 * 0.24 : n % 2 ? W0 * 0.76 : W0 * 0.24; if (s.k !== "main" && s.k !== "empty") n++; else n = 1; }
      if (s.k === "fork") sideStart = pts.length;
      if (s.k !== "side" && !(s.k === "more" && s.side)) pts.push([s.x, s.y]); else pts.push([s.tx || W0 / 2, s.y]);
      y += s.h; });
    var H = y + 24, svg = D.createElementNS(NS, "svg"); svg.setAttribute("class", "qst-trail"); svg.setAttribute("width", W0); svg.setAttribute("height", H); svg.setAttribute("viewBox", "0 0 " + W0 + " " + H); svg.setAttribute("aria-hidden", "true");
    function path(a, dash) { if (a.length < 2) return; var d = "M" + a[0][0] + " " + a[0][1];
      for (var i = 1; i < a.length; i++) { var p = a[i - 1], q = a[i], my = (p[1] + q[1]) / 2; d += " C" + p[0] + " " + my + " " + q[0] + " " + my + " " + q[0] + " " + q[1]; }
      ["qst-road", "qst-road-in"].forEach(function (c) { var e = D.createElementNS(NS, "path"); e.setAttribute("d", d); e.setAttribute("class", c + (dash ? " dash" : "")); svg.appendChild(e); }); }
    var road = sideStart == null ? pts : pts.slice(0, sideStart + 1); path(road, false);
    if (sideStart != null) { path(pts.slice(sideStart), true);
      slots.forEach(function (s) { if (s.k === "side" || (s.k === "more" && s.side)) { var e = D.createElementNS(NS, "path"); e.setAttribute("d", "M" + W0 / 2 + " " + s.y + " L" + s.x + " " + s.y); e.setAttribute("class", "qst-branch"); svg.appendChild(e); } }); }
    map.style.height = H + "px"; map.style.width = W0 + "px"; map.append(svg);
    if (proven.length) { var pv = mk("button", "qst-proven", null, { type: "button", "data-list": "proven", "data-testid": "qst-proven" }); pv.append(ic(I.flag, 16), mk("span", "", proven.length + " proven")); map.append(pv); }
    slots.forEach(function (s) {
      if (s.k === "region") { var rg = mk("button", "qst-region", null, { type: "button", "data-region": s.g.pid, style: "top:" + (s.y - 22) + "px" });
        rg.append(lamp(s.g.run ? "run" : "open"), mk("span", "qst-rn", s.g.name), mk("span", "qst-rc", s.g.ls.length + " open")); if (s.anchor) rg.id = "qst-a-" + s.anchor; map.append(rg); return; }
      if (s.k === "fork") { var f = mk("p", "qst-fork", "Side quests", { style: "top:" + (s.y - 14) + "px", id: "qst-a-side" }); map.append(f); return; }
      if (s.k === "empty") { var e0 = mk("p", "qst-mempty", M.own && !M.d ? (err ? "Could not load your quests (" + err + ")" : "Loading your quests") : "Nothing running right now", { style: "top:" + (s.y - 12) + "px", id: "qst-a-main" }); map.append(e0); return; }
      var st = s.k === "main" ? "run" : s.k === "you" ? "you" : s.k === "more" ? s.st : s.l.st, big = s.k === "main", sz = big ? 64 : s.k === "side" || (s.k === "more" && s.side) ? 44 : 52;
      var nd = mk("button", "qst-node", null, { type: "button", "data-st": st, "data-k": s.k, style: "left:" + (s.x - sz / 2) + "px;top:" + (s.y - sz / 2) + "px;width:" + sz + "px;height:" + sz + "px" });
      if (s.k === "more") { nd.setAttribute("data-list", s.list); nd.setAttribute("aria-label", s.lbl + ": " + s.n); nd.append(mk("b", "", "+" + s.n)); }
      else { nd.setAttribute("data-sheet", s.l.id); nd.setAttribute("aria-label", SAY(s.l) + ", " + (big ? "main quest" : WORD[st] || st)); nd.append(ic(big ? I.flag : s.k === "you" ? I.gate : s.k === "side" ? I.leaf : I.dot, big ? 28 : 20)); }
      if (s.anchor) nd.id = "qst-a-" + s.anchor; if (big) nd.setAttribute("data-testid", "qst-main-node");
      map.append(nd);
      if (s.k === "more") return;
      var left = s.x < W0 / 2, lb = mk("button", "qst-lbl" + (big ? " big" : ""), null, { type: "button", "data-sheet": s.l.id, tabindex: "-1", "aria-hidden": "true" });
      var gap = sz / 2 + 10, lw = left ? W0 - s.x - gap - 8 : s.x - gap - 8;
      if (s.k === "side") lw = left ? W0 / 2 - s.x - gap - 10 + W0 * 0.3 : s.x - W0 / 2 - gap - 10 + W0 * 0.3;
      lw = Math.min(lw, W0 - 16 - (left ? s.x + gap : 0));
      lb.style.cssText = "top:" + (s.y - 22) + "px;width:" + Math.max(80, lw) + "px;" + (left ? "left:" + (s.x + gap) + "px" : "left:" + (s.x - gap - Math.max(80, lw)) + "px;text-align:right");
      if (big) lb.append(mk("span", "qst-mt", "MAIN QUEST"));
      lb.append(mk("span", "qst-lt", SAY(s.l, big ? 60 : 44)));
      map.append(lb);
    });
    var legend = mk("div", "qst-legend", null, { role: "navigation", "aria-label": "Jump to part of the map" });
    [["main", "Main", ""], ["you", "Yours", you.length], ["missions", "Missions", Math.max(0, M.run.length - 1) + M.open.length], ["side", "Side", M.side.length]].forEach(function (x) {
      var b = mk("button", "qst-chipb", null, { type: "button", "data-jump": x[0], "data-st": x[0] }); b.append(mk("span", "", x[1])); if (x[2] !== "") b.append(mk("b", "", x[2])); if (x[0] !== "main" && !x[2]) b.disabled = true; legend.append(b); });
    var wrapM = mk("div", "qst-mapwrap"); wrapM.append(map);
    if (isWide()) { var pane = mk("aside", "qst-pane", null, { "data-testid": "qst-pane", "aria-label": "Selected quest" }); var id = sel || (M.run[0] && M.run[0].id) || (you[0] && you[0].id) || "";
      var l = find(id, M); if (l) pane.append.apply(pane, body(l, M, true)); else pane.append(mk("p", "qst-note", "Tap a quest on the map")); wrapM.append(pane); wrapM.classList.add("wide"); }
    return [legend, wrapM];
  }
  // ---- render ----
  function render() {
    var M = model(), y0 = scrollY; sec.toggleAttribute("data-sample", !M.own); sec.setAttribute("data-view", view);
    var head = mk("div", "qst-head"); head.append(mk("h2", "qst-h", "Quests")); if (!M.own) head.append(mk("span", "qst-stamp", "Sample", { "data-testid": "qst-sample" }));
    var vt = mk("div", "qst-view", null, { role: "group", "aria-label": "Map or list" });
    [["map", "Map", I.map], ["list", "List", I.list]].forEach(function (v) { var b = mk("button", "qst-vb", null, { type: "button", "data-view": v[0], "aria-pressed": String(view === v[0]), "data-testid": "qst-view-" + v[0] }); b.append(ic(v[2], 18), mk("span", "", v[1])); vt.append(b); });
    head.append(vt);
    var kids = [head].concat(view === "map" ? mapView(M) : listView(M));
    sec.replaceChildren.apply(sec, kids);
    if (Math.abs(scrollY - y0) > 1) scrollTo({ top: y0, behavior: "instant" });
    if (sheet) openSheet(sheet, M);
  }
  sec.addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("qst-shelf")) shelfOpen = e.target.open; }, true);
  // ---- the quest sheet: short title, then What / History / Goal / Done means / Proof, then the actions that exist ----
  var box = mk("div", "qst-sheet", null, { role: "dialog", "aria-modal": "true", "aria-label": "Quest", "data-testid": "qst-sheet" }); box.hidden = true; D.body.appendChild(box);
  function find(id, M) { var l = M.run.concat(M.open, M.side, M.done).filter(function (x) { return x.id === id; })[0]; if (l) return l;
    var y = (M.you || []).filter(function (x) { return x.id === id; })[0]; return y ? youLine(y) : null; }
  function bullets(t) { return String(t || "").split(/;\s+|(?<=[.!?])\s+(?=[A-Z0-9("'“])/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function section(name, nodes) { var s = mk("section", "qst-sec"); s.append(mk("h4", "qst-cap", name)); s.append.apply(s, nodes); return s; }
  function body(l, M, inPane) {
    var proven = l.st === "done" && !!l.proof, st = l.you ? "you" : l.st, out = [];
    var top = mk("div", "qst-top"); top.append(lamp(proven ? "ok" : st), mk("span", "qst-st", WORD[st] || st), mk("span", "qst-id", l.id)); if (l.pname) top.append(mk("span", "qst-chip", l.pname));
    if (!M.own) top.append(mk("span", "qst-stamp", "Sample"));
    out.push(mk("h3", "qst-sh", SAY(l, 80)), top);
    var w = mk("ul", "qst-what"); bullets(l.t).forEach(function (b) { w.append(mk("li", "", b)); }); out.push(section("What", [w]));
    var notes = []; String(l.note || "").split(" · ").forEach(function (n) { notes = notes.concat(bullets(n)); });
    if (notes.length) { var tl = mk("ol", "qst-tl"); notes.forEach(function (n) { tl.append(mk("li", "", n)); }); out.push(section("History", [tl])); }
    var pr = M.projs[l.pid]; if (pr && pr.p.goal) out.push(section("Goal", [mk("p", "qst-p", pr.p.goal)])); if (pr && pr.p.done_means) out.push(section("Done means", [mk("p", "qst-p", pr.p.done_means)]));
    var pf = mk("p", proven ? "qst-pf ok" : "qst-pf"); pf.append(ic(proven ? I.tick : I.ring, 20), mk("span", "", proven ? l.proof : "no proof yet")); out.push(section("Proof", [pf]));
    var acts = mk("div", "qst-acts");
    if (l.you) acts.append(doneBtn(l.id));
    var oi = M.open.indexOf(M.open.filter(function (x) { return x.id === l.id; })[0]);
    if (oi > -1) { var u = mk("button", "qst-ab", "Move up", { type: "button", "data-mv": "-1", "data-id": l.id }), d2 = mk("button", "qst-ab", "Move down", { type: "button", "data-mv": "1", "data-id": l.id }); u.prepend(ic(I.up)); d2.prepend(ic(I.down)); u.disabled = oi === 0; d2.disabled = oi === M.open.length - 1; acts.append(u, d2); }
    var cp = mk("button", "qst-ab", "Copy id", { type: "button", "data-copyid": l.id }); cp.prepend(ic(I.copy)); acts.append(cp);
    out.push(acts);
    return out;
  }
  function listBody(key, M) {
    var ls, title;
    if (key === "you") { title = "Your moves"; ls = (M.you || []).map(youLine); }
    else if (key === "side") { title = "Side quests"; ls = M.side; }
    else if (key === "proven") { title = "Proven"; ls = M.done.filter(function (l) { return l.proof; }); }
    else { var g = groupsOf(M).filter(function (x) { return "r:" + x.pid === key; })[0]; if (!g) return null; title = g.name; ls = g.ls; }
    var out = [mk("h3", "qst-sh", title)], pr = key.indexOf("r:") === 0 && M.projs[key.slice(2)];
    if (!M.own) out.push(mk("span", "qst-stamp", "Sample"));
    if (pr && pr.p.goal) out.push(section("Goal", [mk("p", "qst-p", pr.p.goal)]));
    var wrapL = mk("div", "qst-slist"); ls.forEach(function (l) { wrapL.append(card(l, l.you ? "you" : key.indexOf("r:") === 0 ? "group" : "side", M)); }); out.push(section(ls.length + (ls.length === 1 ? " quest" : " quests"), [wrapL]));
    return out;
  }
  function openSheet(id, M) {
    M = M || model(); var kids = /^(you|side|proven|r:.*)$/.test(id) ? listBody(id, M) : (function () { var l = find(id, M); return l ? body(l, M) : null; })();
    if (!kids) return closeSheet(); sheet = id;
    var x = mk("button", "qst-x", null, { type: "button", "aria-label": "Close" }); x.append(ic(I.x, 24));
    var bar = mk("div", "qst-sbar"); bar.append(x);
    var inn = mk("div", "qst-sin"); inn.append(bar); inn.append.apply(inn, kids); box.replaceChildren(inn);
    if (box.hidden) { box.hidden = false; root.classList.add("qst-on"); x.focus(); }
  }
  function closeSheet() { sheet = null; if (box.hidden) return; box.hidden = true; root.classList.remove("qst-on"); }
  D.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) closeSheet(); });
  // ---- taps (board and sheet share one handler) ----
  var ORDER = ["you", "missions", "side"];
  function setLane(k) { if (!k || k === lane) return; lane = k; render(); var t = D.getElementById("qst-t-" + k); if (t) t.focus(); }
  function copy(txt, msg) { var ok = function () { if (W.TOAST) TOAST(msg); }; try { navigator.clipboard.writeText(txt).then(ok, ok); } catch (x) { ok(); } }
  function tap(e) {
    if (e.currentTarget === box && (e.target === box || e.target.closest(".qst-x"))) return closeSheet();
    var vb = e.target.closest(".qst-vb"); if (vb) { view = vb.getAttribute("data-view"); try { localStorage.setItem("qst-view", view); } catch (x) {} render(); var f0 = sec.querySelector('.qst-vb[data-view="' + view + '"]'); if (f0) f0.focus({ preventScroll: true }); return; }
    var j = e.target.closest("[data-jump]"); if (j) { var a = D.getElementById("qst-a-" + j.getAttribute("data-jump")); if (a) { var top = a.getBoundingClientRect().top + scrollY - 140; scrollTo({ top: Math.max(0, top), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } return; }
    var t = e.target.closest(".qst-tab"); if (t) return setLane(t.getAttribute("data-lane"));
    if (e.target.closest(".qst-tog")) { reorder = !reorder; lane = "missions"; render(); var g = sec.querySelector(".qst-tog"); if (g) g.focus(); return; }
    var mv = e.target.closest("[data-mv]"); if (mv) { var M = model(), ids = M.open.map(function (l) { return l.id; }), id = mv.getAttribute("data-id"), i = ids.indexOf(id), k2 = i + +mv.getAttribute("data-mv");
      if (i < 0 || k2 < 0 || k2 >= ids.length) return; ids.splice(i, 1); ids.splice(k2, 0, id); save(ids); render();
      var f = (box.hidden ? sec : box).querySelector('[data-id="' + CSS.escape(id) + '"][data-mv="' + mv.getAttribute("data-mv") + '"]'); if (f && !f.disabled) f.focus(); else if (f) { var o = f.parentNode.querySelector("button:not([disabled])"); if (o) o.focus(); } return; }
    if (e.target.closest(".qst-copy")) return copy(copyText(model()), "Copied: paste it to Claude");
    var ci = e.target.closest("[data-copyid]"); if (ci) return copy(ci.getAttribute("data-copyid"), "Copied " + ci.getAttribute("data-copyid"));
    var mo = e.target.closest("[data-more]"); if (mo) { var k = mo.getAttribute("data-more"); more[k] = !more[k]; render(); return; }
    var dn = e.target.closest("[data-qdone]"); if (dn) { var qid = dn.getAttribute("data-qdone"); dn.disabled = true;
      if (!OWN()) { sentL[qid] = 1; return render(); }
      var cb = D.querySelector('#control [data-done="' + CSS.escape(qid) + '"]'); if (cb && !cb.disabled) cb.click(); // the Control Room's own Done (it posts the issue)
      setTimeout(function () { var nb = D.querySelector('#control [data-done="' + CSS.escape(qid) + '"]'); if (nb && /Sent/.test(nb.textContent)) sentL[qid] = 1; render(); }, 1500); return; }
    var rg = e.target.closest("[data-region]"); if (rg) return openSheet("r:" + rg.getAttribute("data-region"));
    var ls = e.target.closest("[data-list]"); if (ls) return openSheet(ls.getAttribute("data-list"));
    var o2 = e.target.closest("[data-sheet]"); if (o2) { var sid = o2.getAttribute("data-sheet");
      if (view === "map" && isWide() && e.currentTarget === sec) { sel = sid; render(); var pn = sec.querySelector(".qst-pane"); if (pn) pn.scrollTop = 0; return; }
      openSheet(sid); }
  }
  sec.addEventListener("click", tap); box.addEventListener("click", tap);
  var sx = null, sy = 0; // List view: swipe between lanes (one lane at a time on a phone)
  sec.addEventListener("pointerdown", function (e) { if (view === "list" && e.target.closest(".qst-lanes") && !reorder) { sx = e.clientX; sy = e.clientY; } else sx = null; });
  sec.addEventListener("pointerup", function (e) { if (sx == null) return; var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || isWide()) return;
    var i = ORDER.indexOf(lane) + (dx < 0 ? 1 : -1); if (i >= 0 && i < ORDER.length) { lane = ORDER[i]; render(); } });
  var lastW = 0; addEventListener("resize", function () { var w = sec.clientWidth; if (view === "map" && w && Math.abs(w - lastW) > 8) { lastW = w; render(); } });
  function load(fresh) { if (!OWN() || !W.MGRDATA) return;
    MGRDATA("projects.json", fresh).then(function (j) { if (j && j.programs) { data = j; err = ""; render(); } }, function (x) { if (!data) { err = typeof x === "number" && x ? String(x) : "no connection"; render(); } }); }
  render(); load(false);
  D.addEventListener("mgr-queue", function () { render(); });
  if (W.MGRSYNC && MGRSYNC.on) MGRSYNC.on(function () { load(true); });
  D.addEventListener("click", function (e) { var a = e.target.closest('.le-nav a[data-nav=quests]'); if (a && view === "map") setTimeout(render, 30); }); // the map measures its width once the tab shows
  W.MGRPROJ = { render: render, SAMPLE: SAMPLE };
})();
