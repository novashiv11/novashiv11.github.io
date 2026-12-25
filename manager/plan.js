// Master plan as a place: a building site at night. Renders plan.json into every [data-plan] element. Read-only, stores nothing.
// One floor per phase, the first phase at the bottom. Lit windows = that floor's true done share; scaffolding = something on it is being built.
// Tap a floor: its rooms open in place (phone) or beside the building (wide). Also used by the small public page plan.html, which has no shell:
// every use of MGRDATA, MGRSYNC, MGRQ, SAFEURL is guarded and plan.css carries its own colours.
// Owner mode: "You" lists the owner's open items from the queue (one source), not plan.json.
(function () {
  var W = window, D = document;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var F = [["all", "All"], ["you", "You"], ["doing", "Doing"], ["next", "Next"], ["done", "Done"]];
  var P = { all: "M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3", you: "M16 4a4 4 0 1 0 .01 0M13 11l-8 8M5 19l3 2M8 16l3 2", doing: "M6 21V3M3 21h6M3 6h17M6 3l9 3M17 6v5M14.5 11h5v4h-5z", next: "M6 21V4h9v17M3 21h18M12 13h.01M18 9l3 3-3 3", done: "M5 12l5 5 9-10", type: "M4 4h8l8 8-8 8-8-8zM8 8h.01",
    info: "M12 11v6M12 7h.01M12 3a9 9 0 1 0 .01 0", down: "M6 9l6 6 6-6", go: "M7 17L17 7M9 7h8v8", gear: "M4 20h16M6 20v-8l4 3v-3l4 3V5h4v15" };
  var TY = { feature: "M12 4l2.4 5 5.6.8-4 4 1 5.7-5-2.7-5 2.7 1-5.7-4-4 5.6-.8z", fix: "M14 7a4 4 0 0 1 5-3l-2.5 3 2 2 3-2.5a4 4 0 0 1-5.5 4.5L8 19l-3-3 8-8", upgrade: "M12 20V5M6 11l6-6 6 6", security: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z", research: "M9 3h6M10 3v6l-5 10h14L14 9V3M8 15h8", chore: "M12 3v9M8 12h8l2 9H6zM10 17v4M14 17v4", idea: "M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0l-1 2H9z" };
  var RX = [["security", /secur|2-step|\block\b|\bkeys?\b|leak|protect|licen[cs]e|rights|private repo|owner mode/i], ["fix", /\bfix(es|ed)?\b|\bbug|broken|regress|repair|crash/i],
    ["research", /research|explore|compare|evaluat|investigat|study/i], ["chore", /backup|clean|triage run|daily|weekly|nightly|rule file|rename|name the|set ?up|maintain/i],
    ["upgrade", /upgrade|improve|better|faster|perfect|polish|redesign|optimi[sz]e|each app|on each card|play themselves/i]];
  function type(it) {
    var t = String(it.type || "").toLowerCase(); if (Object.prototype.hasOwnProperty.call(TY, t)) return t;
    for (var i = 0; i < RX.length; i++) if (RX[i][1].test(it.t)) return RX[i][0];
    return it.s === "later" ? "idea" : "feature";
  }
  var ST = { done: 1, doing: 1, next: 1, later: 1 }, WORD = { doing: "being built", next: "next", mine: "your step", later: "later", done: "done" };
  var st = function (it) { return ST[it.s] ? it.s : "later"; }, count = function (a, f) { return a.filter(f).length; };
  var ic = function (d, c) { return '<svg class="pl-ic' + (c ? " " + c : "") + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  var wide = W.matchMedia ? matchMedia("(min-width:700px)") : { matches: false };
  var FIRST = 8, MORE = 24, COLS = 6;

  // ---- art. One floor is a slice of an isometric tower, 200 x 50: left wall x 32..112, right wall 112..192, the front corner 20 lower.
  // The slices tile: a floor's bottom edge is the next floor's top edge. The left 26 units belong to the crane mast.
  function wall(right, u, v, w, h) { // a piece of a wall: u across (0..1), v down, w of the wall wide, h high
    var x = (right ? 112 : 32) + 80 * u, s = right ? -20 : 20, y = (right ? 20 : 0) + s * u + v, dy = s * w;
    return "M" + x.toFixed(1) + " " + y.toFixed(1) + "l" + (80 * w).toFixed(1) + " " + dy.toFixed(1) + "v" + h + "l" + (-80 * w).toFixed(1) + " " + (-dy).toFixed(1) + "z"; }
  function litOf(d, n) { var all = COLS * 4; return !n || !d ? 0 : d === n ? all : Math.max(1, Math.min(all - 1, Math.round(all * d / n))); }
  function floorArt(kind, lit) {
    var on = "", off = "", k = 0, c, r, w, sc = "";
    for (w = 0; w < 2; w++) for (c = 0; c < COLS; c++) for (r = 0; r < 2; r++) { var p = wall(w, .07 + c * .15, 8 + r * 17, .095, 11); if (k++ < lit) on += p; else off += p; }
    if (kind === "doing") { // scaffolding stands a step outside the walls
      var pole = function (x, y) { return "M" + x + " " + y + "v52"; };
      sc = '<path class="pl-sc" d="' + pole(118, 26) + pole(145, 19) + pole(172, 12) + pole(198, 5) + "M118 42l80-21M118 66l80-21M118 66l27-31M145 59l27-31M172 52l26-31" +
        (lit < COLS * 2 ? pole(106, 26) + pole(79, 19) + pole(52, 12) + pole(28, 5) + "M106 42l-78-21M106 66l-78-21M106 66l-27-31M79 59l-27-31" : "") + '"/>'; }
    return '<svg class="pl-art" viewBox="0 0 200 50" aria-hidden="true" data-lit="' + lit + '"><path class="pl-top" d="M32 0L112-20 192 0 112 20z"/><path class="pl-w1" d="M32 0L112 20V70L32 50z"/><path class="pl-w2" d="M192 0L112 20V70L192 50z"/>' +
      '<path class="pl-off" d="' + off + '"/><path class="pl-on" d="' + on + '"/><path class="pl-s1" d="' + wall(0, 0, 45, 1, 5) + '"/><path class="pl-s2" d="' + wall(1, 0, 45, 1, 5) + '"/>' + sc + "</svg>"; }
  function sky(busy) {
    var jib = "", x; for (x = 24; x < 290; x += 12) jib += "M" + x + " 18l6-6 6 6";
    // the trolley's place comes from the clock, so a repaint never makes it jump
    return '<div class="pl-sky"><svg viewBox="0 0 340 66" aria-hidden="true"><path class="pl-star" d="M60 34h2v2h-2zM226 44h2v2h-2zM262 34h1.5v1.5h-1.5zM318 30h2v2h-2zM190 32h1.5v1.5h-1.5zM300 50h2v2h-2z"/>' +
      (busy ? '<path class="pl-cr" d="M8 66V8h12v58M0 18h304M24 12h266l14 6M14 1L8 8M14 1l6 7M14 1l130 11M14 1L0 14' + jib + 'M8 20l12 12M20 20L8 32M8 44l12 12M20 44L8 56"/><path class="pl-cw" d="M0 14h8v12H0z"/><path class="pl-cab" d="M20 20h11v12H20z"/>' +
        '<g class="pl-tro" style="animation-delay:-' + (Date.now() / 1e3 % 56).toFixed(1) + 's"><path class="pl-cr" d="M100 20h12M106 20v12M95 38l11-6 11 6"/><path class="pl-load" d="M91 38h30v4H91z"/></g>' : "") + "</svg></div>" + (busy ? '<i class="pl-mast" aria-hidden="true"></i>' : ""); }
  var GROUND = '<svg class="pl-ground" viewBox="0 0 340 40" aria-hidden="true"><path class="pl-lot" d="M112-32L254 3 112 38-30 3z"/><path class="pl-kerb" d="M-30 3L112 38 254 3"/></svg>';
  var FRAME = '<path class="pl-fr" d="M7 5h26v30H7z"/>';
  var ROOM = { // a room seen from the street: lit and ticked, on scaffolding, an open doorway, waiting for a key, only drawn
    done: '<path class="pl-on" d="M10 8h9v11h-9zM21 8h9v11h-9zM10 21h9v11h-9zM21 21h9v11h-9z"/>' + FRAME + '<circle class="pl-okd" cx="32" cy="33" r="7"/><path class="pl-okt" d="M28.5 33l2.5 2.5 4.5-5"/>',
    doing: FRAME + '<path class="pl-sc" d="M3 2v36M20 2v36M37 2v36M3 14h34M3 27h34M3 27L20 14M20 27l17-13"/>',
    next: FRAME + '<path class="pl-dr" d="M13 35V14h14v21M23 25h.01"/>',
    mine: FRAME + '<path class="pl-key" d="M20 10a5 5 0 1 0 .01 0M20 20v11M20 27h5M20 31h4"/>',
    later: '<path class="pl-fr pl-dash" d="M7 5h26v30H7zM20 5v30M7 20h26"/>' };
  var win = function (g) { return '<svg class="pl-win" viewBox="0 0 40 40" aria-hidden="true">' + g + "</svg>"; };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function updated(u) { // "updated yesterday": whole days, because the plan carries a date
    var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(u || ""); if (!m) return "";
    var now = new Date(), n = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(+m[1], m[2] - 1, +m[3])) / 864e5);
    return "updated " + (n <= 0 ? "today" : n === 1 ? "yesterday" : n < 15 ? n + " days ago" : +m[3] + " " + MON[m[2] - 1]); }

  // the filter and the open floor come back after a reload (an update reloads by itself); a fresh visit starts plain
  var KEEP = "le-plan", kept = null; try { var nv = performance.getEntriesByType("navigation")[0]; kept = nv && nv.type === "reload" ? JSON.parse(sessionStorage.getItem(KEEP)) : null; } catch (e) {}
  // done of all, in whole percent: the sign on the site and the Core (core_data.js) read this one count
  function tally(items) { var d = count(items, function (i) { return st(i) === "done"; }); return { n: items.length, done: d, pct: items.length ? Math.floor(100 * d / items.length) : 0 }; }
  var shown = null;
  W.MGRPLAN = { now: function () { return shown; }, tally: tally, word: function (it) { var s = st(it); return WORD[it.you && s !== "doing" && s !== "done" ? "mine" : s]; } };
  function mount(root, plan) {
    var flt = "all", typ = "all", info = false, tray = false, built = false, you = null; // you = queue items in owner mode
    var open = null, shut = false, more = {}, door = {}, room = {}; // open floor, "it was closed by hand", rooms shown, done doors, rooms opened
    if (kept) { if (F.some(function (f) { return f[0] === kept.f; })) flt = kept.f; if (Object.prototype.hasOwnProperty.call(TY, kept.t)) typ = kept.t; if (typeof kept.o === "string") open = kept.o; shut = !!kept.s; }
    var mine = function (it) { return it.you && st(it) !== "done"; };
    function fits(it) { return (flt === "all" || (flt === "you" ? mine(it) : st(it) === flt)) && (typ === "all" || type(it) === typ); }
    function roomBtn(id, g, line, op) { return '<button type="button" class="pl-room" data-k="' + esc(id) + '" data-room aria-expanded="' + op + '">' + win(ROOM[g]) + '<span class="pl-rt"><span class="pl-ln">' + esc(line) + '</span><small class="pl-st">' + WORD[g] + "</small></span></button>"; }
    function roomHtml(it, g, fk, hide) {
      var id = "r:" + fk + ":" + (it.id || it.t), op = !!room[id], t = type(it);
      return '<li class="' + st(it) + (g === "mine" ? " mine" : "") + (op ? " op" : "") + '" data-ty="' + t + '"' + (hide ? " hidden" : "") + ">" + roomBtn(id, g, it.say || it.t, op) +
        '<div class="pl-full"' + (op ? "" : " hidden") + ">" + (it.say && it.say !== it.t ? '<p class="tx">' + esc(it.t) + "</p>" : "") + (it.w ? '<p class="why"><b>Why</b> ' + esc(it.w) + "</p>" : "") + '<span class="ty">' + ic(TY[t]) + t + "</span></div></li>"; }
    function moreBtn(key, n) { return '<button type="button" class="pl-more" data-k="' + esc("m:" + key) + '" data-more="' + esc(key) + '">' + n + " more" + ic(P.down) + "</button>"; }
    function rooms(fk, its) {
      var cap = more[fk] || FIRST, left = cap, out = "", total = 0;
      var of = function (it) { var s = st(it); return s === "doing" || s === "done" ? s : it.you ? "mine" : s; };
      [["doing", "Being built"], ["next", "Next"], ["mine", "Your steps"], ["later", "Later"]].forEach(function (g) {
        var a = its.filter(function (i) { return of(i) === g[0]; }); if (!a.length) return; total += a.length;
        out += '<div class="pl-g" data-g="' + g[0] + '"' + (left < 1 ? " hidden" : "") + "><h3>" + g[1] + " <small>" + a.length + "</small></h3><ul>" + a.map(function (i) { return roomHtml(i, g[0], fk, left-- < 1); }).join("") + "</ul></div>"; });
      if (total > cap) out += moreBtn(fk, total - cap);
      var d = its.filter(function (i) { return st(i) === "done"; }), dk = "d:" + fk, on = dk in door ? door[dk] : flt === "done", dc = more[dk] || FIRST;
      if (d.length) out += '<button type="button" class="pl-door" data-k="' + esc(dk) + '" data-door="' + esc(dk) + '" aria-expanded="' + on + '">' + win(on ? '<path class="pl-on" d="M9 5h22v30H9z"/><path class="pl-leaf" d="M9 5l12 5v28L9 35z"/>' : '<path class="pl-leaf" d="M9 5h22v30H9zM26 20h.01"/>') + "<span><b>" + d.length + " done</b></span>" + ic(P.down, "pl-ch") + "</button>" +
        '<div class="pl-g" data-g="done"' + (on ? "" : " hidden") + "><ul>" + d.map(function (i, n) { return roomHtml(i, "done", fk, n >= dc); }).join("") + "</ul>" + (d.length > dc ? moreBtn(dk, d.length - dc) : "") + "</div>";
      return out || '<p class="goal">No steps on this floor yet.</p>'; }
    function queue() { // the owner's own steps, from the queue
      return '<section class="ph open qy" aria-label="Your steps"><div class="pl-in"><ul>' + (you.length ? you.map(function (i) {
        var id = "q:" + (i.id || i.t), op = !!room[id], line = i.say || i.t; if (!i.say && W.MGRYOU) try { line = W.MGRYOU(i) || i.t; } catch (e) {}
        return '<li class="next mine' + (op ? " op" : "") + '">' + roomBtn(id, "mine", line, op) + (i.link ? '<a class="go" target="_blank" rel="noopener" href="' + esc(SAFEURL(i.link)) + '">Go' + ic(P.go) + "</a>" : "") +
          '<div class="pl-full"' + (op ? "" : " hidden") + '><p class="tx">' + esc(i.t) + "</p></div></li>"; }).join("") : '<li class="done"><span class="pl-room">' + win(ROOM.done) + '<span class="pl-ln">Nothing waiting on you</span></span></li>') +
        '</ul><a class="all" href="#control" data-tab="control">Tick them off in Control</a></div></section>'; }
    function html() {
      var all = [], n = {}, ph = plan.phases || [], q = flt === "you" && you, filtering = flt !== "all" || typ !== "all";
      ph.forEach(function (p) { all = all.concat(p.items || []); });
      all.forEach(function (i) { var t = type(i); n[t] = (n[t] || 0) + 1; });
      var sum = tally(all), done = sum.done, pct = sum.pct, ny = you ? you.length : count(all, mine);
      var fl = ph.map(function (p, k) { var it = p.items || [], c = {}; it.forEach(function (i) { c[st(i)] = (c[st(i)] || 0) + 1; });
        return { p: p, k: String(p.id || "p" + (k + 1)), n: it.length, c: c, d: c.done || 0, its: filtering ? it.filter(fits) : it, kind: it.length && c.done === it.length ? "done" : c.doing ? "doing" : "later" }; });
      var pick = function (t) { return fl.filter(t)[0]; }, has = function (f) { return f.its.length || !filtering; };
      var cur = q ? null : pick(function (f) { return f.k === open && has(f); });
      if (!cur && !q && (wide.matches || filtering && !shut)) cur = pick(function (f) { return f.c.doing && has(f); }) || pick(function (f) { return f.c.next && has(f); }) || pick(has);
      var word = flt !== "all" && typ !== "all" ? "match" : flt === "you" ? "yours" : flt === "all" ? typ : WORD[flt];
      var floors = fl.slice().reverse().map(function (f, z) {
        var on = cur === f, off = filtering && !q && !f.its.length;
        var sub = filtering && !q ? f.its.length + " " + word : f.kind === "done" ? "finished" : f.c.doing ? f.c.doing + " being built" : f.c.next ? f.c.next + " next" : f.n ? (f.c.later || 0) + " later" : "empty";
        return '<section class="ph' + (on ? " open" : "") + (off ? " off" : "") + '" data-ph="' + esc(f.k) + '" data-kind="' + f.kind + '" style="--z:' + (fl.length - z) + ";--row:" + (z + 2) + '"><button type="button" class="pl-fl" data-k="' + esc("f:" + f.k) + '" data-floor="' + esc(f.k) + '" aria-expanded="' + on + '"' + (off ? " disabled" : "") + ">" + floorArt(f.kind, litOf(f.d, f.n)) +
          '<span class="pl-lb"><h2>' + esc(f.p.name) + '</h2><span class="pl-ct">' + f.d + " of " + f.n + '</span><small class="pl-now">' + esc(sub) + "</small></span></button>" +
          '<div class="pl-in"' + (on ? "" : " hidden") + '><div class="pl-ih"><h2 aria-hidden="true">' + esc(f.p.name) + "</h2>" + (f.p.why ? "<p>" + esc(f.p.why) + "</p>" : "") + "</div>" + rooms(f.k, f.its) + "</div></section>"; }).join("");
      var none = filtering && !q && !fl.some(function (f) { return f.its.length; }), title = root.dataset.title;
      return '<div class="pl-head"><div class="pl-sign"><b class="pl-pct">' + pct + '<i>%</i></b><div class="pl-sg">' + (title ? "<h1>" + esc(title) + "</h1>" : "") + '<span class="pl-steps">' + done + " of " + all.length + ' steps done</span><span class="pl-when">' + esc(updated(plan.updated)) + '</span> <small class="fresh" data-age-of="plan" data-age-word="checked"></small></div>' +
        (title && plan.goal ? '<button type="button" class="info" data-k="i" data-pinfo aria-label="What this plan is for" aria-expanded="' + info + '">' + ic(P.info) + "</button>" : "") + "</div>" +
        '<div class="pl-signs" role="group" aria-label="Show on the building">' + F.map(function (f) { return '<button type="button" data-k="s:' + f[0] + '" data-pf="' + f[0] + '" aria-pressed="' + (flt === f[0] && (f[0] !== "all" || typ === "all")) + '">' + ic(P[f[0]]) + "<span>" + f[1] + (f[0] === "you" && ny ? " " + ny : "") + "</span></button>"; }).join("") +
        '<button type="button" class="pl-ty' + (typ !== "all" ? " on" : "") + '" data-k="t" data-ptypes aria-expanded="' + tray + '" aria-label="Filter by type' + (typ !== "all" ? ", now " + typ : "") + '">' + ic(typ === "all" ? P.type : TY[typ]) + "<span>Type</span></button></div></div>" +
        '<div class="pl-tray" role="group" aria-label="Filter by type"' + (tray ? "" : " hidden") + '><button type="button" data-k="t:all" data-pt="all" aria-pressed="' + (typ === "all") + '">' + ic(P.type) + "<span>All types</span></button>" + Object.keys(TY).filter(function (t) { return n[t]; }).map(function (t) { return '<button type="button" data-k="t:' + t + '" data-pt="' + t + '" aria-pressed="' + (typ === t) + '">' + ic(TY[t]) + "<span>" + t + " " + n[t] + "</span></button>"; }).join("") + "</div>" +
        '<p class="goal"' + (info ? "" : " hidden") + ">" + esc(plan.goal) + "</p>" + (none ? '<p class="goal">Nothing matches.</p>' : "") +
        '<div class="phs' + (q ? " one" : "") + '" style="--rows:repeat(' + Math.max(1, fl.length) + ",var(--h));--span:" + (fl.length + 1) + '">' + (q ? queue() : "") + '<div class="pl-site">' + sky(fl.some(function (f) { return f.kind === "doing"; })) + floors + GROUND + "</div></div>" +
        (plan.built && plan.built.length ? '<section class="ph built' + (built ? " open" : "") + '" id="built"><button type="button" class="pl-door" data-k="b" data-built aria-expanded="' + built + '">' + ic(P.gear) + "<span><b>What went into it</b> <small>" + plan.built.length + "</small></span>" + ic(P.down, "pl-ch") + "</button><ul" + (built ? "" : " hidden") + ">" + plan.built.map(function (b) { return '<li class="done">' + ic(P.done) + "<span>" + esc(b) + "</span></li>"; }).join("") + "</ul></section>" : "") + '<p class="own">© 2026 Shiv · all rights reserved</p>';
    }
    var byKey = function (k) { return [].filter.call(root.querySelectorAll("[data-k]"), function (e) { return e.getAttribute("data-k") === k; })[0]; };
    var topOf = function (e) { return e.getBoundingClientRect().top; };
    // Repaint in place. What was tapped (or, on a live repaint, the first thing on screen) stays at the same height; focus and the ticking age stay too.
    function render(at) {
      var a = at || null, y = 0, act = D.activeElement, fk = act && root.contains(act) && act.getAttribute("data-k"), age = root.querySelector(".fresh");
      if (!a && root.getClientRects().length && topOf(root) < 0) a = [].filter.call(root.querySelectorAll("[data-k]"), function (e) { var r = e.getBoundingClientRect(); return r.height && r.top >= 0 && r.top < innerHeight; })[0];
      if (a) { y = topOf(a); a = a.getAttribute("data-k"); }
      root.innerHTML = html(); if (W.PLANSKY) W.PLANSKY(root); try { sessionStorage.setItem(KEEP, JSON.stringify({ f: flt, t: typ, o: open, s: shut })); } catch (e) {}
      if (age) root.querySelector(".fresh").replaceWith(age);
      if (fk) { var f = byKey(fk); if (f) f.focus({ preventScroll: true }); }
      if (a) { var e = byKey(a), d = e && e.getClientRects().length ? topOf(e) - y : 0; if (Math.abs(d) > .5) W.scrollBy({ top: d, behavior: "instant" }); }
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]"); if (!b || !root.contains(b)) return; var s = b.dataset, k = s.k, was = b.getAttribute("aria-expanded") === "true";
      if (s.pf) { flt = s.pf; if (flt === "all") { typ = "all"; tray = false; } shut = false; }
      else if (s.pt) { typ = s.pt; tray = shut = false; }
      else if ("ptypes" in s) tray = !tray;
      else if ("pinfo" in s) info = !info;
      else if ("built" in s) built = !built;
      else if ("room" in s) room[k] = !was;
      else if (s.door) door[s.door] = !was;
      else if (s.more) more[s.more] = (more[s.more] || FIRST) + MORE;
      else if (s.floor) { if (flt === "you" && you) flt = "all"; if (was && !wide.matches) { open = null; shut = true; } else { open = s.floor; shut = false; } }
      else return;
      render(b);
      if (s.floor && open && !wide.matches) { var n = byKey(k); if (n && topOf(n) > innerHeight * .4) n.scrollIntoView({ block: "start", behavior: "instant" }); } // a low floor opens below the screen: bring it up
    });
    if (wide.addEventListener) wide.addEventListener("change", function () { render(); });
    // "updated today" is yesterday's word after midnight: sync.js says when the day turns; the small public page has no sync.js and looks by itself
    var day = function () { var e = root.querySelector(".pl-when"), w = updated(plan.updated); if (e && e.textContent !== w) e.textContent = w; }; D.addEventListener("mgr-day", day); if (!W.MGRFRESH) setInterval(day, 3e4);
    root._plan = { filter: function (f) { flt = f; typ = "all"; tray = shut = false; render(); }, type: function (t) { flt = "all"; typ = t; tray = shut = false; render(); }, set: function (j) { if (JSON.stringify(j) === JSON.stringify(plan)) return; plan = j; render(); } };
    // one "needs you" source: the owner's queue, when the Control Room has it
    var last, q = function (d) { you = d && (d.demo || D.documentElement.classList.contains("owner")) ? d.you || [] : null; if (!d && W.MGRSAMPLE && !D.documentElement.classList.contains("owner")) you = W.MGRSAMPLE.ready() ? W.MGRSAMPLE.you() : null; /* visitors: the one sample's moves */ var s = JSON.stringify(you); if (s === last) return; last = s; render(); };
    D.addEventListener("mgr-queue", function (e) { q(e.detail); });
    q(W.MGRQ); if (W.MGRSAMPLE && !W.MGRSAMPLE.ready()) W.MGRSAMPLE.when(function () { q(W.MGRQ); });
  }
  // A refresh keeps your place on a screen whose content arrives after the browser has already tried to put you back (Plan, Pulse).
  // Returns back(grow): call it once the screen is drawn; grow(h) may add content until the page is h tall. A scroll of your own always wins.
  W.MGRPLACE = function (screen) {
    var key = "le-y-" + screen, on = function () { return D.body.dataset.tab === screen; }, y = 0, moved = false, get = function () { try { var n = performance.getEntriesByType("navigation")[0]; return n && n.type === "reload" && +sessionStorage.getItem(key) || 0; } catch (e) { return 0; } };
    y = get(); addEventListener("pagehide", function () { try { if (on()) sessionStorage.setItem(key, Math.round(W.scrollY)); else sessionStorage.removeItem(key); } catch (e) {} });
    ["touchmove", "wheel", "keydown", "mgr-tab"].forEach(function (e) { (e === "mgr-tab" ? D : W).addEventListener(e, function () { if (e !== "mgr-tab" || !on()) moved = true; }, { passive: true }); });
    return function (grow) { var put = function () { if (!y || moved || !on()) return; if (grow) grow(y + innerHeight); if (Math.abs(W.scrollY - y) > 1) W.scrollTo({ top: y, behavior: "instant" }); };
      put(); if (D.readyState !== "complete") addEventListener("load", function () { put(); setTimeout(put, 350); }); else setTimeout(put, 350); }; };
  var roots = D.querySelectorAll("[data-plan]"); if (!roots.length) return; var place = D.getElementById("planBand") ? W.MGRPLACE("plan") : null;
  var file = new URL("plan.json", D.currentScript ? D.currentScript.src : location.href), up = false;
  var ask = function (fresh) { return W.MGRDATA ? MGRDATA("plan.json", fresh) : fetch(file, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }); };
  function got(j) { if (j && j.phases) shown = j; if (up) { if (j && j.phases) roots.forEach(function (r) { if (r._plan) r._plan.set(j); }); return; } roots.forEach(function (r) { r.replaceChildren(); mount(r, j); }); up = true; if (place) place(); }
  // nothing to show: say so, offer Retry; it also fills itself the moment the file arrives (owner.js asks again, the beacon, or the Retry)
  function off() { if (up) return; roots.forEach(function (r) { var p = D.createElement("p"), b = D.createElement("button"); p.className = "goal"; p.setAttribute("role", "status"); p.textContent = "Couldn't load your plan. It tries again by itself.";
    b.type = "button"; b.className = "pl-more"; b.setAttribute("data-retry", ""); b.textContent = "Retry"; b.onclick = function () { b.disabled = true; b.textContent = "Trying\u2026"; ask(true).then(got).catch(function () { off(); var n = r.querySelector("[data-retry]"); if (n) n.focus({ preventScroll: true }); }); }; r.replaceChildren(p, b); }); }
  ask().then(got).catch(off);
  // sync beacon saw a new commit: re-ask plan.json (ETag) and repaint in place. Listening from the start, so a first load that failed heals too
  if (W.MGRSYNC && MGRSYNC.on && W.MGRDATA) MGRSYNC.on(function () { ask(true).then(got).catch(off); });
  if (W.MGRDATA) D.addEventListener("mgr-data", function (e) { if (e.detail.name === "plan.json" && !e.detail.err) ask().then(got).catch(off); });
})();
