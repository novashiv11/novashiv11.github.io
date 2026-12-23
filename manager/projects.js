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
  ], you: [{ id: "S1", st: " ", t: "Pick the paint colour for the shelf", note: "Garden: two tins to choose from, and the shelf waits for one" }, { id: "S2", st: " ", t: "Say yes or no to the weekend trip", note: "The seats are held until Thursday" }] };
  var sec = D.createElement("section"); sec.id = "qst"; sec.className = "qst"; sec.setAttribute("data-sec", "quests"); sec.setAttribute("aria-label", "Quest board");
  var foot = wrap.querySelector("footer"); wrap.insertBefore(sec, foot && foot.parentNode === wrap ? foot : null);
  var data = null, err = "", lane = "missions", reorder = false, sheet = null, more = {}, sentL = {}, shelfOpen = false;
  var NS = "http://www.w3.org/2000/svg";
  var mk = function (t, c, x, at) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = String(x); if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  var ic = function (d, w) { var s = D.createElementNS(NS, "svg"); s.setAttribute("width", w || 20); s.setAttribute("height", w || 20); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("aria-hidden", "true");
    d.split("|").forEach(function (x) { var p = D.createElementNS(NS, "path"); p.setAttribute("d", x); s.appendChild(p); }); return s; };
  var I = { flag: "M5 21V4M5 4h11l-2 4 2 4H5", up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6", x: "M6 6l12 12|M18 6 6 18", cup: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8", copy: "M9 9h11v11H9z|M5 15V4h11", sort: "M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3", tick: "M5 12l5 5 9-10", gate: "M6 20V9l6-5 6 5v11|M10 20v-5h4v5", leaf: "M5 19c0-8 6-14 14-14 0 8-6 14-14 14z|M5 19l7-7", dot: "M12 8a4 4 0 1 0 0.01 0", ring: "M12 4a8 8 0 1 0 0.01 0", map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z|M9 4v14|M15 6v14", list: "M8 6h12M8 12h12M8 18h12M4 6h0M4 12h0M4 18h0" };
  var store = function () { if (!OWN() && !demo()) return []; try { return JSON.parse(localStorage.getItem("qst-order") || "[]") || []; } catch (e) { return []; } };
  var save = function (a) { if (!OWN() && !demo()) return; try { localStorage.setItem("qst-order", JSON.stringify(a)); } catch (e) {} };
  function ago(t) { var s = Math.max(0, Math.round((Date.now() - (typeof t === "number" ? t : Date.parse(t))) / 1e3)); if (isNaN(s)) return "";
    return (s < 90 ? s + "s" : s < 5400 ? Math.round(s / 60) + "m" : s < 172800 ? Math.round(s / 3600) + "h" : Math.round(s / 86400) + "d") + " ago"; }
  // ---- one model from projects.json + the queue ----
  function model() {
    var own = OWN(), d = own ? data : SAMPLE, q = own ? (W.MGRQ && W.MGRQ.you ? W.MGRQ : null) : null, byId = {}, lines = [], projs = {};
    var mine = {}; if (q) { (q.youAll || q.you).forEach(function (i) { mine[i.id] = 1; }); q.claude.forEach(function (i) { byId[i.id] = i; }); }
    ((d && d.programs) || []).forEach(function (g) { (g.projects || []).forEach(function (p) { projs[p.id] = { p: p, g: g };
      (p.items || []).forEach(function (i) { var full = byId[i.id], st = i.st === "running" ? "run" : i.st === "done" ? "done" : i.st === "park" ? "park" : "open";
        // the queue is newer than projects.json: his own moves live in "Your moves" only, a line that left the queue is no longer open
        if (q && (mine[i.id] || !full && st !== "done")) return; if (full && st !== "park") st = full.st === "~" ? "run" : "open";
        lines.push({ id: String(i.id), st: st, say: i.say || (full && full.say) || "", t: full ? full.t : String(i.t || ""), note: full ? full.note : "", proof: i.proof || i.version || i.commit || "", pid: p.id, pname: p.name || p.id, at: p.as_of || (d && d.as_of) || "" }); }); }); });
    var seen = {}; lines.forEach(function (l) { seen[l.id] = 1; });
    if (q) q.claude.forEach(function (i) { if (!seen[i.id]) lines.push({ id: i.id, st: i.st === "~" ? "run" : "open", t: i.t, note: i.note, proof: "", pid: "", pname: "No project", at: "" }); });
    var you = own ? (q ? q.you : null) : SAMPLE.you, at = own ? (W.MGRQSTATE && (W.MGRQSTATE.dataAt || W.MGRQSTATE.at)) || (d && d.as_of) : ""; // the age of the queue itself, not of the last look at it
    var side = function (l) { return l.st === "park" || /^I\d/.test(l.id); };
    var run = lines.filter(function (l) { return l.st === "run" && !side(l); }), open = lines.filter(function (l) { return l.st === "open" && !side(l); });
    var ord = store(), rank = {}; ord.forEach(function (id, n) { rank[id] = n; });
    open.forEach(function (l, n) { l.n0 = n; }); open.sort(function (a, b) { var ra = a.id in rank ? rank[a.id] : 1e6 + a.n0, rb = b.id in rank ? rank[b.id] : 1e6 + b.n0; return ra - rb; });
    return { own: own, d: d, you: you, run: run, open: open, side: lines.filter(function (l) { return side(l) && l.st !== "done"; }), done: lines.filter(function (l) { return l.st === "done"; }), projs: projs, at: at, custom: ord.length > 0 };
  }
  // ---- pieces ----
  function lamp(st) { return mk("i", "qst-l", null, { "data-st": st, "aria-hidden": "true" }); }
  // a title a person can read: `say`, else his own words after the "Shiv 19 Dec 23:00 on v68:" stamp, else the project's name (never a leftover like "on v68")
  var STAMP = /^\s*(?:(?:Shiv|Claude|Director)\s+)?\d{1,2}\s+[A-Z][a-z]{2}\b[^:'"\u2018\u201c]*(?:\d{1,2}:\d{2}[^:'"\u2018\u201c]*)?:\s*(?=\S)/, FILL = /^(utc|the|and|for|with|now|this|that|from|own|not|v?\d.*)$/i;
  var DO = /^(make|build|fix|add|give|we need|do|create|move|show|remove|use|check|find|get|start|ship|keep|write|set|turn|hire|open|plan|test|clean|design|let|put|never|always)\b/i;
  function SAY(l, n, main) { n = n || 60; if (l.say) return l.say; var raw = String(l.t || ""), cut = raw.replace(STAMP, ""), chat = cut !== raw && /^['"\u2018\u201c]/.test(cut), say = function (x) { return W.MGRSAY ? W.MGRSAY(x, n) : x.slice(0, n); };
    var t = say(cut), real = t.split(/\s+/).filter(function (w) { return w.replace(/[^\p{L}]/gu, "").length > 2 && !FILL.test(w); }).length, name = l.pname && !/^(no project|inbox)/i.test(l.pname) ? l.pname : "";
    if (l.you) { var m = t.split(" ").length < 3 && W.LE && LE.move ? LE.move({ t: raw }) : ""; return m && m.length > t.length && m.length <= n && !/->|https?$/.test(m) ? m : t; }
    return name && (!real || main && chat && !DO.test(t)) ? name : t; }
  W.MGRYOU = function (x) { return SAY({ t: x.t, say: x.say, you: true }, 60); };
  var WORD = { run: "running", open: "open", done: "done", park: "parked", you: "your move" };
  var isWide = function () { return matchMedia("(min-width: 1024px)").matches; };
  var view = (function () { try { return localStorage.getItem("qst-view") === "list" ? "list" : "map"; } catch (e) { return "map"; } })();
  var sel = ""; // wide map: the quest shown in the right panel
  function youLine(i) { return { id: i.id, st: "you", t: i.t, note: i.note, link: i.link, say: i.say, pname: "", proof: "", you: true }; }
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
    if (!r) { h.append(mk("p", "qst-ht", M.own && !M.d ? "Loading your quests" : "Nothing running right now")); return h; }
    var b = mk("button", "qst-open qst-hb", null, { type: "button", "data-sheet": r.id }); b.append(mk("span", "qst-ht", SAY(r, 60, true)));
    var m = mk("span", "qst-hm"); m.append(lamp("run"), mk("span", "qst-chip", r.pname), mk("span", "", "running" + (M.at ? " · " + ago(M.at) : "") + (M.run.length > 1 ? " · +" + (M.run.length - 1) + " running" : "")));
    b.append(m); h.append(b); return h; // no progress bar: the data has no real progress for a line
  }
  // the quest list itself is missing: one plain notice with a Retry. What the queue already gave (his moves) stays below it
  function failed(M) { return M.own && !M.d && !!err; }
  function sorry(M) { var b = mk("div", "qst-sorry", null, { role: "status", "data-testid": "qst-sorry" }); if (!M.run[0]) b.id = "qst-a-main";
    b.append(mk("p", "", err === "404" ? "Your quest list is not in your private notes yet." : "Could not load your quests. Check your connection, then try again."), mk("button", "qst-retry", "Retry", { type: "button", "data-retry": "" })); return b; }
  function copyText(M) { return "Shiv's mission order (" + M.open.length + "):\n" + M.open.map(function (l, n) { return (n + 1) + ". " + l.id; }).join("\n"); }
  // open and running per project, the main quest included: the Map's districts show these same numbers
  function counts(M) { var c = {}; M = M || model(); [["run", M.run], ["open", M.open]].forEach(function (x) { x[1].forEach(function (l) { var o = c[l.pid] || (c[l.pid] = { run: 0, open: 0 }); o[x[0]]++; }); }); return c; }
  function many(M, pid) { var o = counts(M)[pid] || { run: 0, open: 0 }; return o.open || !o.run ? o.open + " open" : o.run + " running"; }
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
      var hd = mk("button", "qst-gh", null, { type: "button", "data-region": g.pid }); hd.append(lamp(g.run ? "run" : "open"), mk("span", "qst-gn", g.name), mk("span", "qst-gc", many(M, g.pid)));
      gb.append(hd); var cap = more[g.pid] ? g.ls.length : 3; g.ls.slice(0, cap).forEach(function (l) { gb.append(card(l, "group", M)); });
      if (g.ls.length > 3) gb.append(mk("button", "qst-more", more[g.pid] ? "Show fewer" : "Show all " + g.ls.length, { type: "button", "data-more": g.pid, "aria-expanded": String(!!more[g.pid]) }));
      box.append(gb); });
    if (!reorder && !M.run.length && !M.open.length) box.append(mk("p", "qst-empty", failed(M) ? "Not loaded yet" : "No missions open"));
    if (M.custom) box.append(mk("pre", "qst-txt", copyText(M), { "data-testid": "qst-copytext" }));
    return box;
  }
  function listView(M) {
    var out = failed(M) ? (M.run[0] ? [sorry(M), hero(M)] : [sorry(M)]) : [hero(M)], you = M.you || [];
    var L = [["you", "Your moves", you.length], ["missions", "Missions", Math.max(0, M.run.length - 1) + M.open.length], ["side", "Side quests", M.side.length]];
    var tabs = mk("div", "qst-tabs", null, { role: "tablist", "aria-label": "Quest lanes" });
    L.forEach(function (x) { var b = mk("button", "qst-tab", null, { type: "button", role: "tab", id: "qst-t-" + x[0], "data-lane": x[0], "aria-selected": String(lane === x[0]), "aria-controls": "qst-p-" + x[0] }); b.append(mk("span", "", x[1])); if (x[2] || !failed(M)) b.append(mk("b", "qst-k", x[2])); tabs.append(b); });
    var t = mk("button", "qst-tog", null, { type: "button", "aria-pressed": String(reorder), "aria-label": reorder ? "Done ranking" : "Reorder missions", title: "Reorder missions", "data-testid": "qst-reorder" }); t.append(ic(reorder ? I.tick : I.sort, 22)); tabs.append(t);
    out.push(tabs);
    var lanes = mk("div", "qst-lanes", null, { "data-on": lane });
    var y = mk("div", "qst-lane", null, { "data-lane": "you", role: "tabpanel", id: "qst-p-you", "aria-label": "Your moves" }); y.append(mk("h3", "qst-lh", "Your moves"));
    if (M.own && !M.you) y.append(mk("p", "qst-empty", "Loading the queue")); else if (!you.length) y.append(mk("p", "qst-empty", "Nothing waits on you"));
    you.forEach(function (i) { y.append(card(youLine(i), "you", M)); });
    var s = mk("div", "qst-lane", null, { "data-lane": "side", role: "tabpanel", id: "qst-p-side", "aria-label": "Side quests" }); s.append(mk("h3", "qst-lh", "Side quests"), mk("p", "qst-note", "Ideas and parked lines. Not in the mission order."));
    M.side.forEach(function (l) { s.append(card(l, "side", M)); }); if (!M.side.length) s.append(mk("p", "qst-empty", failed(M) ? "Not loaded yet" : "No side quests"));
    lanes.append(y, missions(M), s); out.push(lanes);
    var proven = M.done.filter(function (l) { return l.proof; }), shelf = mk("details", "qst-shelf", null, { "data-testid": "qst-shelf" });
    var sm = mk("summary"); sm.append(ic(I.cup), mk("span", "", "Trophy shelf"), mk("b", "qst-k", proven.length)); shelf.append(sm);
    shelf.append(mk("p", "qst-note", "Only lines with a proof (version or commit) count. The data has no done dates yet, so this is every done line."));
    proven.forEach(function (l) { shelf.append(card(l, "done", M)); });
    var np = M.done.filter(function (l) { return !l.proof; }); if (np.length) { shelf.append(mk("p", "qst-sub", np.length + " done without proof (not counted)")); np.forEach(function (l) { shelf.append(card(l, "done", M)); }); }
    if (shelfOpen) shelf.open = true; if (!failed(M)) out.push(shelf); // a list that did not load has no zeroes to show
    return out;
  }
  // ---- the trail (default view): an isometric night road, top = now. Every bend is a place; side quests are small paths that leave the road ----
  var LIT = "#FFD48A", WALL = { run: ["#3B6E99", "#294F70", "#1A3650"], open: ["#4A5677", "#343E5A", "#232B40"], you: ["#A8417A", "#7C3D6B", "#4F2546"], sign: ["#58648A", "#3D4867", "#293149"], far: [["#3C4866", "#28324A", "#1B2335"], ["#4B4666", "#332F4A", "#231F35"], ["#364A5E", "#243547", "#182533"]] };
  function el(p, t, at) { var e = D.createElementNS(NS, t); for (var k in at) e.setAttribute(k, at[k]); p.appendChild(e); return e; }
  function rnd(n) { var h = Math.imul(n + 11, 374761393); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  // an isometric box standing on (x, y = centre of its base): half width a, height z, colours [top, left, right], lit = windows
  function cube(p, x, y, a, z, c, lit, v) { var b = a / 2, P = function (pts, f) { el(p, "path", { d: "M" + pts.map(function (q) { return q.join(" "); }).join("L") + "Z", fill: f }); };
    P([[x - a, y], [x, y + b], [x, y + b - z], [x - a, y - z]], c[1]); P([[x + a, y], [x, y + b], [x, y + b - z], [x + a, y - z]], c[2]); P([[x, y - b - z], [x + a, y - z], [x, y + b - z], [x - a, y - z]], c[0]);
    if (!lit) return; var d = ""; for (var f = 0; f * 12 + 16 < z; f++) for (var s = 0; s < 4; s++) { if ((f * 5 + s * 3 + (v || 0) * 7) % 5 > 1) continue; var u = (s % 2 + .55) / 2.3, side = s < 2 ? -1 : 1, px = x + side * a * (1 - u), py = y + b * u - 8 - f * 12; d += "M" + px + " " + py + "l" + -side * 4 + " 2v-5l" + side * 4 + " -2z"; }
    if (d) el(p, "path", { d: d, fill: LIT, opacity: .85 }); }
  // the place at a bend, by kind; base centre at (32, 56) of a 64 x 72 box
  function place(k, st) { var big = k === "main", s = D.createElementNS(NS, "svg"); s.setAttribute("viewBox", big ? "0 0 84 112" : "0 0 64 72"); s.setAttribute("width", big ? 84 : 64); s.setAttribute("height", big ? 112 : 72); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "qst-pl");
    if (big) { cube(s, 42, 88, 30, 12, WALL.run, 1, 1); cube(s, 42, 76, 17, 50, WALL.run, 1, 2); cube(s, 42, 26, 21, 6, WALL.run); el(s, "ellipse", { cx: 42, cy: 12, rx: 15, ry: 6, fill: "none", stroke: "#5CB8FF", "stroke-width": 3 }); return s; }
    if (k === "you") { cube(s, 17, 49, 8, 34, WALL.you); cube(s, 47, 64, 8, 34, WALL.you); el(s, "path", { d: "M9 7l46 23v10L9 17z", fill: "#7C3D6B" }); el(s, "path", { d: "M9 7l46 23l-5 2.5L4 9.5z", fill: "#A8417A" }); [16, 30, 44].forEach(function (x, i) { el(s, "path", { d: "M" + x + " " + (11 + i * 7) + "v-11l8 4l-8 3", fill: "#FF4FA3", stroke: "#FF4FA3" }); }); return s; }
    if (k === "side") { el(s, "path", { d: "M12 56L32 26L40 60z", fill: "#7A5A24" }); el(s, "path", { d: "M32 26L54 50L40 60z", fill: "#4F3B1B" }); el(s, "path", { d: "M27 58l4-14l4 15z", fill: "#0A0C12" }); el(s, "path", { d: "M32 26v-10l7 3l-7 3", fill: "#F5B041", stroke: "#F5B041" }); return s; }
    if (k === "region") { cube(s, 32, 52, 20, 12, WALL.sign, 1, 1); cube(s, 32, 41, 12, 30, WALL.sign, 1, 3); return s; }
    if (k === "more") { cube(s, 32, 52, 22, 20, WALL[st === "you" ? "you" : "open"]); return s; }
    var c = st === "run" ? WALL.run : WALL.open; cube(s, 32, 54, 18, 17, c); el(s, "path", { d: "M10 36L32 47L54 36L32 14z", fill: c[1] }); el(s, "path", { d: "M10 36L32 14V47z", fill: c[0] }); el(s, "path", { d: "M36 60l8-4v-10l-8 4z", fill: st === "run" ? "#5CB8FF" : LIT, opacity: .9 }); return s; }
  function scene(W1, H, pts, side, Y0, dy) { // the ground, the city around the road, then the road itself. Nothing here is data
    var s = D.createElementNS(NS, "svg"), n = 0; [["class", "qst-trail"], ["width", W1], ["height", H], ["viewBox", "0 0 " + W1 + " " + H], ["aria-hidden", "true"]].forEach(function (a) { s.setAttribute(a[0], a[1]); });
    var df = el(s, "defs", {}), pt = el(df, "pattern", { id: "qst-tile", width: 64, height: 32, patternUnits: "userSpaceOnUse" }); el(pt, "path", { d: "M0 16L32 0L64 16L32 32Z", fill: "#131823", stroke: "#1B2230", "stroke-width": 1 });
    WALL.far.forEach(function (c, i) { [20, 38, 62, 90].forEach(function (z, j) { var b = el(df, "g", { id: "qst-b" + i + j }); cube(b, 0, 0, 25, z, c, 1, i + j); if (j > 2) el(b, "path", { d: "M-1 " + (-z - 8) + "h2v7h-2z", fill: "#FF6B5E" }); }); });
    [0, 1].forEach(function (i) { var t = el(df, "g", { id: "qst-t" + i }); el(t, "path", { d: "M-1.5 4v-9h3v9z", fill: "#3A2D28" }); el(t, "path", { d: "M0 " + (-36 - i * 6) + "L8 -18H4L12 -4H-12L-4 -18H-8z", fill: i ? "#245A3E" : "#2C6B4A" }); });
    el(s, "rect", { width: W1, height: H, fill: "#0F131C" }); el(s, "rect", { width: W1, height: H, fill: "url(#qst-tile)" });
    var segs = []; for (var i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]]); segs = segs.concat(side);
    var road = function (d, w, cls) { el(s, "path", { d: d, class: cls, "stroke-width": w }); }, line = function (a) { return "M" + a.map(function (q) { return q[0] + " " + q[1]; }).join("L"); };
    side.forEach(function (g) { road(line(g), 16, "qst-road dash"); road(line(g), 2, "qst-road-in dash"); });
    road(line(pts), 38, "qst-edge"); road(line(pts), 32, "qst-road"); road(line(pts), 2.5, "qst-road-in");
    pts.forEach(function (p) { el(s, "path", { d: "M" + (p[0] - 46) + " " + p[1] + "L" + p[0] + " " + (p[1] - 23) + "L" + (p[0] + 46) + " " + p[1] + "L" + p[0] + " " + (p[1] + 23) + "Z", class: "qst-plaza" }); });
    var hit = function (x, y, up) { for (var k = 0; k < segs.length; k++) { var a = segs[k][0], b = segs[k][1], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]); if (y + 34 < lo || y - up - 30 > hi) continue;
        for (var q = -26; q <= 26; q += 13) { var px = x + q; if (px < Math.min(a[0], b[0]) - 30 || px > Math.max(a[0], b[0]) + 30) continue; var ry = a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (px - a[0]) / (b[0] - a[0]))); if (ry > y - up - 26 && ry < y + 38) return true; } }
      return side.some(function (g) { return Math.abs(g[1][0] - x) < 56 && y > g[1][1] - 50 && y - up < g[1][1] + 26; }) || pts.some(function (p, k) { return Math.abs(p[0] - x) < 62 && y > p[1] - (k ? 62 : 100) && y - up < p[1] + 30; }); };
    for (var r = 0; r * 16 < H + 60; r++) for (var c = r % 2 ? 0 : 32; c <= W1 + 32; c += 64) { n++; var a = rnd(n), b = rnd(n + 5e4), y = r * 16;
      if (a < .3) { var j = Math.floor(b * b * 4), z = [20, 38, 62, 90][j]; while (j >= 0 && (hit(c, y, z) || y - z < 64)) { j--; z = [20, 38, 62, 90][j]; } if (j >= 0) el(s, "use", { href: "#qst-b" + Math.floor(a * 10) + j, x: c, y: y }); }
      else if (a < .46 && !hit(c, y, 30)) el(s, "use", { href: "#qst-t" + (b > .5 ? 1 : 0), x: c, y: y }); }
    return s; }
  function mapView(M) {
    var W1 = Math.max(300, sec.clientWidth || root.clientWidth || innerWidth), wide = isWide(), A = Math.min(300, Math.min(W1, 1e3) - 152), dy = A / 2, cx = wide ? (W1 - 420) / 2 : W1 / 2, Y0 = 176, slots = [], you = M.you || [], groups = groupsOf(M), left = M.side.slice(), shown = 0;
    var proven = M.done.filter(function (l) { return l.proof; });
    var branch = function (pid, max) { for (var i = 0; i < left.length && max > 0 && shown < 6;) { if (pid == null || left[i].pid === pid) { slots.push({ k: "side", l: left.splice(i, 1)[0] }); max--; shown++; } else i++; } };
    slots.push(M.run[0] ? { k: "main", l: M.run[0], anchor: "main" } : { k: "empty", anchor: "main" });
    you.slice(0, you.length > 3 ? 2 : 3).forEach(function (i, n) { slots.push({ k: "you", l: youLine(i), first: !n, anchor: n ? "" : "you" }); });
    if (you.length > 3) slots.push({ k: "more", n: you.length - 2, list: "you", st: "you", lbl: "More of your moves" });
    groups.forEach(function (g, gi) { slots.push({ k: "region", g: g, anchor: gi ? "" : "missions" });
      var cap = g.ls.length > 3 ? 2 : 3; g.ls.slice(0, cap).forEach(function (l) { slots.push({ k: "node", l: l }); });
      if (g.ls.length > 3) slots.push({ k: "more", n: g.ls.length - cap, list: "r:" + g.pid, st: "open", lbl: "More in " + g.name });
      branch(g.pid, 2); });
    branch(null, 6); if (left.length) slots.push({ k: "more", n: left.length, list: "side", st: "park", lbl: "More side quests" });
    var pts = [], side = [], map = mk("div", "qst-map", null, { "data-testid": "qst-map" });
    slots.forEach(function (s, n) { s.dir = n % 2 ? -1 : 1; s.x = cx - s.dir * A / 2; s.y = Y0 + n * dy; pts.push([s.x, s.y]);
      if (s.k === "side") { var xo = cx + s.dir * A / 2, d = -s.dir; s.cx = xo - d * 24; side.push([[xo + d * (dy - 12), s.y - dy / 2 - 6], [s.cx, s.y]]); } });
    var last = slots[slots.length - 1], H = last.y + dy / 2 + 130; pts.push([cx, last.y + dy / 2]);
    map.style.height = H + "px"; map.append(scene(W1, H, pts, side, Y0, dy));
    slots.forEach(function (s) {
      var isSide = s.k === "side", x = isSide ? s.cx : s.x, dir = isSide ? -s.dir : s.dir, big = s.k === "main", at = function (e, gap, w) { e.style.top = s.y - 14 + "px"; e.style[dir > 0 ? "left" : "right"] = (dir > 0 ? x : W1 - x) + gap + "px"; e.style.maxWidth = w + "px"; e.setAttribute("data-dir", dir > 0 ? "r" : "l"); map.append(e); };
      var room = A + (isSide ? 24 : 68) - 34;
      if (s.k === "region") { var rg = mk("button", "qst-region", null, { type: "button", "data-region": s.g.pid }), rt = mk("span", "qst-rt"), rn = mk("span", "qst-rc"); rn.append(lamp(s.g.run ? "run" : "open"), many(M, s.g.pid)); rt.append(mk("span", "qst-rn", s.g.name), rn); rg.append(place("region"), rt); if (s.anchor) rg.id = "qst-a-" + s.anchor; return at(rg, -32, room + 60); }
      if (s.k === "empty") return failed(M) ? null : at(mk("p", "qst-mempty", M.own && !M.d ? "Loading your quests" : "Nothing running right now", { id: "qst-a-main" }), 40, room);
      var st = big ? "run" : s.k === "you" ? "you" : s.k === "more" ? s.st : s.l.st, w = big ? 84 : 64, h = big ? 112 : 72, up = big ? 88 : 54;
      var nd = mk("button", "qst-node", null, { type: "button", "data-st": st, "data-k": s.k, style: "left:" + (x - w / 2) + "px;top:" + (s.y - up) + "px;width:" + w + "px;height:" + h + "px" }); nd.append(place(isSide ? "side" : s.k, st));
      if (s.k === "more") { nd.setAttribute("data-list", s.list); nd.setAttribute("aria-label", s.lbl + ": " + s.n); nd.append(mk("b", "", "+" + s.n)); }
      else { nd.setAttribute("data-sheet", s.l.id); nd.setAttribute("aria-label", SAY(s.l) + ", " + (big ? "main quest" : isSide ? "side quest" : WORD[st] || st)); }
      if (s.anchor) nd.id = "qst-a-" + s.anchor; if (big) nd.setAttribute("data-testid", "qst-main-node");
      map.append(nd);
      var lb = mk("button", "qst-lbl" + (big ? " big" : ""), null, { type: "button", "data-st": st, tabindex: "-1", "aria-hidden": "true" }); lb.setAttribute(s.k === "more" ? "data-list" : "data-sheet", s.k === "more" ? s.list : s.l.id);
      if (s.first) lb.setAttribute("data-go", ""); if (isSide) lb.setAttribute("data-side", "");
      if (big) lb.append(mk("span", "qst-mt", "MAIN QUEST")); if (s.first) lb.append(mk("span", "qst-mt", "ONLY YOU"));
      lb.append(mk("span", "qst-lt", s.k === "more" ? s.lbl : SAY(s.l, big ? 60 : isSide ? 28 : 44, big))); at(lb, big ? 44 : 34, isSide ? A - 62 : big ? room - 14 : room);
    });
    var all = mk("button", "qst-vb qst-all", null, { type: "button", "data-view": "list", "data-testid": "qst-view-list" }); all.append(ic(I.list, 18), mk("span", "", "All quests as a list")); all.style.left = cx + "px"; map.append(all);
    var head = headBar(M, "map"); if (proven.length) { var pv = mk("button", "qst-proven", null, { type: "button", "data-list": "proven", "data-testid": "qst-proven" }); pv.append(ic(I.flag, 16), mk("span", "", proven.length + " proven")); head.append(pv); }
    var wrapM = mk("div", "qst-mapwrap"); if (failed(M)) wrapM.append(sorry(M)); wrapM.append(map, head);
    if (wide) { var col = mk("div", "qst-pcol"), pane = mk("aside", "qst-pane", null, { "data-testid": "qst-pane", "aria-label": "Selected quest" }), id = sel || (M.run[0] && M.run[0].id) || (you[0] && you[0].id) || "";
      var l = find(id, M); if (l) pane.append.apply(pane, body(l, M, true)); else pane.append(mk("p", "qst-note", "Tap a quest on the trail")); col.append(pane); wrapM.append(col); wrapM.classList.add("wide"); }
    return [wrapM];
  }
  function headBar(M, v) { var head = mk("div", "qst-head"); head.append(mk("h2", "qst-h", "Quests")); if (!M.own) head.append(mk("span", "qst-stamp", "Sample", { "data-testid": "qst-sample" })); else if (W.MGRQ && W.MGRQ.you) head.append(mk("small", "qst-when", null, { "data-age-of": "queue", "data-age-word": W.MGRQSTATE && W.MGRQSTATE.dataAt ? "updated" : "checked" }));
    if (v === "list") { var b = mk("button", "qst-vb", null, { type: "button", "data-view": "map", "data-testid": "qst-view-map" }); b.append(ic(I.map, 18), mk("span", "", "Back to the trail")); head.append(b); } return head; }
  // ---- render ----
  function render() {
    var M = model(), y0 = scrollY; sec.toggleAttribute("data-sample", !M.own); sec.setAttribute("data-view", view);
    sec.replaceChildren.apply(sec, view === "map" ? mapView(M) : [headBar(M, "list")].concat(listView(M)));
    if (Math.abs(scrollY - y0) > 1) scrollTo({ top: y0, behavior: "instant" });
    if (sheet) openSheet(sheet, M); if (W.MGRFRESH) MGRFRESH.tick(sec);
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
    if (l.you) out.push(mk("p", "dz-r", W.MGRDECIDE.reason(l, SAY(l, 80)) || "No reason was written down."), W.MGRDECIDE.acts(l, { close: inPane ? null : closeSheet, done: doneBtn(l.id) })); // the same decision as in Dak and HQ
    var w = mk("ul", "qst-what"); bullets(l.t).forEach(function (b) { w.append(mk("li", "", b)); }); out.push(section("What", [w]));
    var notes = []; String(l.note || "").split(" · ").forEach(function (n) { notes = notes.concat(bullets(n)); });
    if (notes.length) { var tl = mk("ol", "qst-tl"); notes.forEach(function (n) { tl.append(mk("li", "", n)); }); out.push(section("History", [tl])); }
    var pr = M.projs[l.pid]; if (pr && pr.p.goal) out.push(section("Goal", [mk("p", "qst-p", pr.p.goal)])); if (pr && pr.p.done_means) out.push(section("Done means", [mk("p", "qst-p", pr.p.done_means)]));
    var pf = mk("p", proven ? "qst-pf ok" : "qst-pf"); pf.append(ic(proven ? I.tick : I.ring, 20), mk("span", "", proven ? l.proof : "no proof yet")); out.push(section("Proof", [pf]));
    var acts = mk("div", "qst-acts");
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
    var bar = mk("div", "qst-sbar"); bar.append(mk("i", "qst-grab"), x);
    var inn = mk("div", "qst-sin"); inn.append(bar); inn.append.apply(inn, kids); box.replaceChildren(inn);
    if (box.hidden) { box.hidden = false; root.classList.add("qst-on"); from = id; lid = W.LE.sheet.open([box], function () { lid = 0; closeSheet(); }); x.focus(); } // the shell's layer: Escape and Back close the sheet, never the screen
  }
  var lid = 0, from = "";
  function closeSheet() { sheet = null; if (box.hidden) return; box.hidden = true; root.classList.remove("qst-on"); var i = lid; lid = 0; if (i) W.LE.sheet.close(i);
    setTimeout(function () { var a = D.activeElement; if (!box.hidden || a && a !== D.body && a.isConnected) return; var k = from.replace(/^r:/, ""), n = [].filter.call(sec.querySelectorAll("[data-sheet],[data-list],[data-region]"), function (e) { return e.tabIndex >= 0 && [e.dataset.sheet, e.dataset.list, e.dataset.region].indexOf(k) > -1; })[0]; if (n) n.focus({ preventScroll: true }); }, 0); } // a repaint replaced the button that opened it
  var ty = null, tx = 0; // swipe down from the top of the sheet
  box.addEventListener("touchstart", function (e) { var n = box.querySelector(".qst-sin"); ty = n && n.contains(e.target) && n.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; tx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", function (e) { var t = e.changedTouches[0], dy = t.clientY - ty; if (ty !== null && dy > 80 && dy > Math.abs(t.clientX - tx)) closeSheet(); ty = null; }, { passive: true });
  box.addEventListener("touchcancel", function () { ty = null; }, { passive: true });
  // ---- taps (board and sheet share one handler) ----
  var ORDER = ["you", "missions", "side"];
  function setLane(k) { if (!k || k === lane) return; lane = k; render(); var t = D.getElementById("qst-t-" + k); if (t) t.focus(); }
  function copy(txt, msg) { var ok = function () { if (W.TOAST) TOAST(msg); }; try { navigator.clipboard.writeText(txt).then(ok, ok); } catch (x) { ok(); } }
  function tap(e) {
    if (e.currentTarget === box && (e.target === box || e.target.closest(".qst-x"))) return closeSheet();
    if (e.target.closest("[data-retry]")) { err = ""; again = true; render(); return load(true); }
    var vb = e.target.closest(".qst-vb"); if (vb) { view = vb.getAttribute("data-view"); try { localStorage.setItem("qst-view", view); } catch (x) {} render(); scrollTo({ top: 0, behavior: "instant" }); var f0 = sec.querySelector(".qst-vb"); if (f0) f0.focus({ preventScroll: true }); return; }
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
      W.MGRDECIDE.done(qid).then(function (no) { if (!no) sentL[qid] = 1; render(); }); return; } // the one Done of the app (control.js)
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
  var again = false; // a Retry was tapped: if it fails too, the keyboard goes back to the button
  function load(fresh) { if (!OWN() || !W.MGRDATA) return;
    MGRDATA("projects.json", fresh).then(function (j) { if (j && j.programs) { data = j; err = ""; again = false; render(); } }, function (x) { if (!data) { err = typeof x === "number" && x ? String(x) : "no connection"; render(); var r = again && sec.querySelector(".qst-retry"); again = false; if (r) r.focus({ preventScroll: true }); } }); }
  render(); load(false);
  D.addEventListener("mgr-queue", function () { render(); });
  if (W.MGRSYNC && MGRSYNC.on) MGRSYNC.on(function () { load(true); });
  D.addEventListener("mgr-tab", function (e) { if (e.detail === "quests" && view === "map" && Math.abs(sec.clientWidth - lastW) > 8) { lastW = sec.clientWidth; render(); } }); // the trail measures its width once the screen shows
  D.addEventListener("mgr-data", function (e) { if (e.detail.name === "projects.json" && !e.detail.err) load(false); }); // a failed load that recovered
  W.MGRPROJ = { render: render, SAMPLE: SAMPLE, model: model, say: SAY, state: function () { return { ok: !OWN() || !!data, err: err }; }, counts: function () { return OWN() && data && W.MGRQ && W.MGRQ.you ? counts() : null; } };
})();
