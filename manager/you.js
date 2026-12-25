// YOU: his room. A portrait, his values as lanterns, what Soulforge has learned as books on a shelf, and the lock, phone, radio and arcade
// on the cabinet. The room shows objects; every word about them is one tap deeper, in a sheet that names its source and age.
// Owner (not demo): soul/SOUL.md, decisions.jsonl, timeline.md through owner.js MGRSOUL, the same allow-listed, memoised reads Soulforge
// already makes (one request each per page, shared). Nothing else private is read. Visitor + demo: a made-up sample, stamped "Sample", no request.
// No invented traits, no numbers without a source: every block names its source file and its age. Built with DOM nodes, no HTML strings.
(function () {
  var D = document, W = window, root = D.getElementById("you"); if (!root) return;
  var demo = function () { return !!(W.DEMO || {}).on; }, own = function () { return D.documentElement.classList.contains("owner") && !demo(); };
  function h(tag, cls, kids, at) { var e = D.createElement(tag); if (cls) e.className = cls;
    [].concat(kids == null ? [] : kids).forEach(function (k) { if (k != null && k !== "") e.append(k.nodeType ? k : String(k)); });
    for (var a in at || {}) e.setAttribute(a, at[a]); return e; }
  var NS = "http://www.w3.org/2000/svg";
  function svg(vb, parts, cls) { var s = D.createElementNS(NS, "svg"); s.setAttribute("viewBox", vb); s.setAttribute("aria-hidden", "true"); if (cls) s.setAttribute("class", cls);
    parts.forEach(function (p) { var e = D.createElementNS(NS, p[0]); for (var k in p[1]) e.setAttribute(k, p[1][k]); s.appendChild(e); }); return s; }
  function ago(t) { var ms = Date.now() - new Date(t); if (!(ms >= 0)) return ""; var m = Math.round(ms / 6e4); return m < 60 ? m + "m" : m < 2880 ? Math.round(m / 60) + "h" : Math.round(m / 1440) + "d"; }
  var stamp = function (sample, at) { return h("small", "yo-age", [sample ? "made-up sample" : "learned from your words", at ? " · " + ago(at) + " ago" : ""], { "data-yo-age": at || "" }); };

  // ---------- sample (visitor / demo): obviously made up ----------
  var SAMPLE = { sample: true, name: "Sample person", digested: new Date(Date.now() - 2 * 864e5).toISOString(),
    nodes: [["Values", "Sample: water the plants first", "high"], ["Values", "Sample: always carry an umbrella", "high"], ["Values", "Sample: soup on Sundays", "med"], ["Values", "Sample: write letters by hand", "med"], ["Values", "Sample: taste before adding salt", "low"],
      ["Garden hours", "Sample: best focus in the morning", "med"], ["Small joys", "Sample: the first ripe tomato", "high"], ["Things that creak", "Sample: a squeaky gate", "high"], ["Someday list", "Sample: learn ten birds by sound", "low"]]
      .map(function (n) { return { sec: n[0], text: n[1], conf: n[2], ev: "made-up sample, not a real person", date: "" }; }),
    decisions: [{ at: "", choice: "sample" }, { at: "", choice: "sample" }],
    decoder: [["Is the kettle on?", "Sample: asks for tea, not for a status"], ["Nice hat", "Sample: it is raining, bring one too"], ["The gate again", "Sample: please oil the hinge"]] };

  var data = null, err = "", was = "", asked = false, open = "", sheet = null, layer = 0;
  function load() {
    if (!own()) { data = SAMPLE; return paint(); }
    if (!W.MGRSOUL || (asked && !data)) return; var more = asked, get = more && W.MGRSOUL.again || W.MGRSOUL; asked = true; // opened again, or new notes arrived: read again, the old copy stays until the new one is here (C227)
    Promise.all([get("soul/SOUL.md"), get("soul/decisions.jsonl").catch(function (s) { if (more) throw s; return ""; })]).then(function (r) {
      var k = r[0] + "\n" + r[1]; if (more && k === was) return; was = k;
      var SF = W.SOULFORGE || {}, md = String(r[0] || ""), nodes = SF.parseSoul ? SF.parseSoul(md) : [], ds = SF.parseDecisions ? SF.parseDecisions(r[1]) : [];
      var nm = (md.match(/^#\s*SOUL:\s*([^(\n]+)/m) || [])[1], dg = (md.match(/Digested:\s*(\d{4}-\d{2}-\d{2})/) || [])[1], nu = (md.match(/newest utterance:\s*(\S+)/) || [])[1];
      data = { name: (nm || "").trim() || "You", digested: dg ? dg + "T12:00:00Z" : "", newest: nu || "", nodes: nodes, sections: (md.match(/^#+ +.*$/gm) || []).map(function (l) { return l.replace(/^#+ +/, "").trim(); }), decisions: ds, decoder: null }; err = ""; paint();
    }, function (s) { if (more) return; err = s === 404 ? "What you have taught it is not in your private notes yet." : "Could not read what you have taught it. Check your connection, then try again."; paint(); });
  }

  // ---------- paint ----------
  var box = h("div", "yo"); root.replaceChildren(box);
  var mode = function () { return demo() ? "Demo: made-up data, nothing here is real" : own() ? "This phone is unlocked" : "Visitor: you see the public parts"; };
  // short words for an object in the room; the whole sentence is in the sheet
  var bare = function (t) { return String(t || "").replace(/^Sample:\s*/, ""); };
  var word = function (t, w, c) { var full = t = bare(t).split(/[.:;(]|, /)[0].trim(); t = (W.LE && LE.clip ? LE.clip(t, w, c) : "") || t.slice(0, c); while (t !== full && /\s(not|no|that|his|he|him|as|when|than|if|but|must|over)$/i.test(t)) t = t.replace(/\s\S+$/, ""); return t.charAt(0).toUpperCase() + t.slice(1); };
  var values = function (d) { var o = { high: 0, med: 1, low: 2 }; return d.nodes.filter(function (n) { return n.sec === "Values"; }).map(function (n, i) { return [n, i]; }).sort(function (a, b) { return (o[a[0].conf] - o[b[0].conf]) || a[1] - b[1]; }).map(function (x) { return x[0]; }); };
  var toYou = function (s) { return s.replace(/\bhe (\w+?)s\b/g, "you $1").replace(/\bhim\b/g, "you").replace(/\bhis\b/g, "your"); }; // his own room speaks to him
  var books = function (d) { var m = {}, l = []; d.nodes.forEach(function (n) { if (n.sec === "Values") return; if (!m[n.sec]) l.push(m[n.sec] = { sec: toYou(n.sec), ns: [] }); m[n.sec].ns.push(n); }); return l.sort(function (a, b) { return b.ns.length - a.ns.length; }); };
  function hero(d) {
    var cnt = d ? [[d.nodes.length, "beliefs"], [d.decisions.length, "decisions"]].filter(function (c) { return c[0] > 0; }) : [], known = [];
    cnt.forEach(function (c, i) { if (i) known.push(" and "); known.push(h("b", "", String(c[0])), " " + c[1]); }); if (cnt.length) known.push(" on record"); else if (!d && !err) known.push("Reading what you have taught it…");
    return h("section", "yo-hero", [
      h("button", "yo-frame", svg("0 0 96 112", [["rect", { x: 3, y: 3, width: 90, height: 106, rx: 5, class: "yo-wood" }], ["rect", { x: 12, y: 12, width: 72, height: 88, rx: 2, class: "yo-pic" }], ["circle", { cx: 66, cy: 32, r: 9, class: "yo-moon" }], ["circle", { cx: 46, cy: 50, r: 14, class: "yo-skin" }], ["path", { d: "M32 50a14 14 0 0 1 28 0c-6-6-20-8-28 0z", class: "yo-hair" }], ["path", { d: "M20 100c2-22 14-30 26-30s24 8 26 30z", class: "yo-shirt" }]]), { type: "button", "data-yo-open": "me", "aria-label": "Portrait: what it knows about " + (d ? d.name : "you") }),
      h("div", "yo-hw", [h("h2", "", d ? d.name : "You"), h("p", "yo-role", mode()), known.length ? h("p", "yo-known", known) : "", d ? stamp(d.sample, d.digested) : ""])]);
  }
  function view() { // the window: the same night city he walks in. Decoration only
    var p = [["rect", { x: 0, y: 0, width: 160, height: 116, rx: 5, class: "yo-wood" }], ["rect", { x: 8, y: 8, width: 144, height: 100, class: "yo-sky" }], ["circle", { cx: 122, cy: 32, r: 11, class: "yo-moon" }]], i, x, z;
    for (i = 0; i < 9; i++) { x = 10 + i * 16; z = 22 + (i * 37) % 46; p.push(["path", { d: "M" + x + " 108v-" + z + "l7-4l7 4v" + z + "z", class: "yo-bl" + i % 3 }]); for (var k = 0; k < z - 12; k += 10) if ((i + k) % 3) p.push(["rect", { x: x + 3 + (k % 20 ? 5 : 0), y: 108 - z + 6 + k, width: 3, height: 4, class: "yo-lit" }]); }
    p.push(["path", { d: "M80 8v100M8 56h144", class: "yo-bar" }]); return svg("0 0 160 120", p, "yo-win"); }
  function lamps(d) { // each value is a lantern; brighter = more sure
    var vs = values(d); if (!vs.length) return null;
    return h("section", "yo-rail", [h("div", "yo-cap", [h("h3", "", "Values"), vs.length > 3 ? h("button", "yo-all", "All " + vs.length, { type: "button", "data-yo-open": "values", "data-yo-more": "" }) : ""]),
      h("div", "yo-lamps", vs.slice(0, 6).map(function (n, i) { return h("button", "yo-star yo-" + n.conf, [svg("0 0 48 74", [["path", { d: "M24 0v16", class: "yo-cord" }], ["path", { d: "M16 20l8-6l8 6z", class: "yo-top" }], ["path", { d: "M12 22h24l4 30H8z", class: "yo-glass" }], ["path", { d: "M10 52h28l-4 8H14z", class: "yo-top" }], ["path", { d: "M24 28c5 6 7 9 7 13a7 7 0 0 1-14 0c0-4 2-7 7-13z", class: "yo-flame" }]]), h("span", "yo-sl", word(n.text, 5, 26))], { type: "button", "data-star": String(i), "data-yo-open": "star:" + i, "aria-label": bare(n.text) }); }))]);
  }
  function shelf(d) { // each part of what it knows is a book lying flat, so its name reads straight; the number is what is inside
    var bs = books(d), B = bs.slice(0, 8).map(function (b, i) { return h("button", "yo-book yo-bk" + i % 5, [h("span", "", word(b.sec, 8, 44)), h("b", "", String(b.ns.length))], { type: "button", "data-yo-open": "book:" + i, "data-yo-book": String(i), "aria-label": b.sec + ": " + b.ns.length + (b.ns.length === 1 ? " belief" : " beliefs") }); });
    if (d.decoder && d.decoder.length) B.splice(1, 0, h("button", "yo-book yo-bk4", h("span", "", "Say → want"), { type: "button", "data-yo-open": "decoder", "data-yo-book": "decoder", "aria-label": "Say to want: a phrase book" })); // the real say-want decoder is not loaded by the app today: no book, never made up
    if (!B.length) return null; if (bs.length > 6) B.push(h("button", "yo-book yo-idx", h("span", "", "All " + bs.length), { type: "button", "data-yo-open": "books", "data-yo-book": "all", "aria-label": "All " + bs.length + " books" }));
    return h("section", "yo-shelf", [h("div", "yo-cap", h("h3", "", "What it has learned")), h("div", "yo-books", B.concat(plant()))]);
  }
  function plant() { return svg("0 0 70 96", [["path", { d: "M35 66C30 40 14 34 8 14c18 4 26 20 27 40c0-24 4-38 20-50c6 24-8 40-18 62z", fill: "#2C6B4A" }], ["path", { d: "M35 66c2-20 14-26 28-28c-4 16-14 22-26 28z", fill: "#245A3E" }], ["path", { d: "M18 64h34l-5 32H23z", class: "yo-wood" }]], "yo-plant"); }
  // ---------- the sheets ----------
  function card(n) { return h("article", "yo-det", [h("p", "", bare(n.text)), h("small", "yo-" + n.conf, n.conf + " confidence · " + (n.ev || "no source noted"))]); }
  var NEED = [4, 6, 7, 8]; // places in his private file: the section names themselves stay out of this public code
  function needs(d) { var secs = d.sections || [], pick = NEED.map(function (i) { return secs[i]; }).filter(Boolean); if (pick.length < NEED.length) { pick = []; d.nodes.forEach(function (n) { if (n.sec !== "Values" && pick.indexOf(n.sec) < 0) pick.push(n.sec); }); pick = pick.slice(0, 4); } return pick.map(function (s) { var ns = d.nodes.filter(function (n) { return n.sec === s; }); if (!ns.length) return null;
      var n = ns.filter(function (x) { return x.conf === "high"; })[0] || ns[0]; return h("div", "yo-need", [h("span", "yo-k", n.sec), h("p", "", word(n.text, 9, 60)), h("small", "yo-conf yo-" + n.conf, n.conf + " confidence")]); }).filter(Boolean); }
  function syncWord() { var sy = W.MGRSYNC || {}; return sy.mode === "backoff" || /fail/.test(sy.label || "") ? "Sync is having trouble" : sy.lastCheck ? "Last synced " + lastSync() : sy.mode === "off" ? "Sync is off" : sy.mode === "paused" ? "Not synced yet" : "Syncing"; }
  function lastSync() { var at = (W.MGRSYNC || {}).lastCheck, a = at ? ago(at) : ""; return !at ? "" : a === "0m" ? "just now" : a + " ago"; }
  // the radio on the cabinet and its sheet say the same words, always: both are read again every second from the one place that knows
  var tileWord = function () { return heard() && builtLate() ? "numbers " + ago(built.at) + " old" : syncWord().replace(/^Last synced |^Sync is /, ""); }, syncNote = function () { return (/trouble/.test(syncWord()) && lastSync() ? "Last synced " + lastSync() + ". " : "") + "It listens by itself. Nothing to press."; };
  // how old the numbers themselves are (C194): the PC rebuilds them every few minutes and writes down when. Read at most once a minute, only while this page is open
  var built = null, builtBad = false, builtAsk = 0, LATE = 20 * 6e4;
  function askBuilt() { if (own() && W.MGRDATA && Date.now() - builtAsk > 6e4) { var first = !builtAsk; builtAsk = Date.now(); W.MGRDATA("sync.json", !first).then(function (j) { if (j && j.at) { built = j; builtBad = false; says(); if (first && open === "sync") show1(open); } }, function () { builtBad = true; says(); }); } }
  function heard() { var at = (W.MGRSYNC || {}).lastCheck; return !!at && Date.now() - new Date(at) < 10 * 6e4 && !/trouble/.test(syncWord()); } // only then can we say the PC is late: without a connection newer numbers may exist
  function builtLate() { return !!built && Date.now() - new Date(built.at) > LATE; }
  function builtWord() { if (!built) return builtBad ? "Could not check how old the numbers are" : "Checking how old the numbers are"; var a = ago(built.at); return builtLate() ? (heard() ? "The numbers are " : "The newest numbers here are ") + a + " old" : "Every number rebuilt " + (a === "0m" ? "just now" : a + " ago"); }
  function builtNote() { var bad = built && built.ok === false ? (built.files || []).filter(function (f) { return f.ok === false; }).length : 0; return builtLate() && !heard() ? "No connection right now, so newer ones may be waiting." : builtLate() ? "Your PC rebuilds them while Claude is open there. Open Claude on the PC to start it again." : bad ? bad + (bad === 1 ? " part" : " parts") + " did not rebuild. It tries again by itself." : "Your PC does this every few minutes while Claude is open there."; }
  function says() { if (D.body.dataset.tab !== "you") return; askBuilt(); [["[data-yo-tile=sync] small", tileWord], [".yo-sync p", syncWord], [".yo-sync small", syncNote], [".yo-built p", builtWord], [".yo-built small", builtNote]].forEach(function (x) { var e = root.querySelector(x[0]), w = e && x[1](); if (e && e.textContent !== w) e.textContent = w; });
    [].forEach.call(root.querySelectorAll("[data-yo-age]"), function (e) { var at = e.getAttribute("data-yo-age"), w = at && e.textContent.replace(/ · .*$/, "") + " · " + ago(at) + " ago"; if (w && e.textContent !== w) e.textContent = w; }); }
  function inside(key, d) { var k = key.split(":")[0], i = +key.split(":")[1], x;
    if (k === "sync") return ["Radio", [h("article", "yo-det yo-sync", [h("p", "", syncWord()), h("small", "", syncNote())]), h("article", "yo-det yo-built", [h("p", "", builtWord()), h("small", "", builtNote())])], 1];
    if (!d) return null;
    if (k === "me") return [d.name, [h("p", "yo-role", mode()), h("p", "yo-hint", "What it is most sure about, one line each.")].concat(needs(d))];
    if (k === "star") return (x = values(d)[i]) && ["Value", [card(x)]];
    if (k === "values") return ["Values", values(d).map(card)];
    if (k === "book") return (x = books(d)[i]) && [x.sec, x.ns.map(card)];
    if (k === "books") return ["All books", books(d).map(function (b, n) { return h("button", "yo-row", [h("b", "", b.sec), h("small", "", b.ns.length + (b.ns.length === 1 ? " belief" : " beliefs"))], { type: "button", "data-yo-open": "book:" + n }); })];
    if (k === "decoder" && d.decoder) return ["Say → want", [h("p", "yo-hint", "Tap a card to flip it."), h("div", "yo-flips", d.decoder.map(function (x, i) {
      return h("button", "yo-flip", [h("span", "yo-front", [h("small", "", "He says"), h("b", "", x[0])]), h("span", "yo-back", [h("small", "", "He wants"), h("b", "", x[1])])], { type: "button", "aria-pressed": "false", "data-flip": String(i), "aria-label": "Says " + x[0] + ". Tap to see what he wants." }); }))]];
    return null; }
  function show1(key) { var d = data, r = inside(key, d); if (!r) return shut(); open = key;
    if (!sheet) { var from = box.querySelector('[data-yo-open="' + key + '"]'); sheet = h("div", "dk-sheet yo-sheet", null, { role: "dialog", "aria-modal": "true", "data-testid": "yo-sheet" }); root.append(sheet); D.documentElement.classList.add("dk-on"); layer = LE.sheet.open([], gone, from); }
    sheet.setAttribute("aria-label", r[0]); var x = h("button", "dk-x", svg("0 0 24 24", [["path", { d: "M6 6l12 12M18 6L6 18" }]]), { type: "button", "data-yo-shut": "", "aria-label": "Close" });
    sheet.replaceChildren(h("div", "dk-sh", [x, h("h3", "", r[0]), d && d.sample && !r[2] ? h("span", "yo-smp", "Sample") : ""]), h("div", "dk-sb yo-in", (r[2] || !d ? [] : [stamp(d.sample, d.digested)]).concat(r[1]))); x.focus(); }
  // on the shared layer (LE.sheet): the X, Escape and Back each close only this sheet, and the focus goes back to the object he tapped
  function gone() { open = ""; layer = 0; if (sheet) { sheet.remove(); sheet = null; } D.documentElement.classList.remove("dk-on"); }
  function shut() { var id = layer; gone(); if (id) LE.sheet.close(id); }
  // ---------- the cabinet: his controls ----------
  function cabinet() {
    var T = [], obj = function (id, name, val, art, at, href) { at = Object.assign({ "data-yo-tile": id }, at || {}, href ? { href: href } : { type: "button" }); T.push(h(href ? "a" : "button", "yo-tile", [svg("0 0 64 64", art), h("b", "", name), h("small", "", val)], at)); };
    var DOOR = [["path", { d: "M14 62V6h36v56z", class: "yo-wood" }], ["path", { d: "M20 12h24v18H20zM20 36h24v20H20z", class: "yo-dk" }], ["path", { d: "M24 38v-6a8 8 0 0 1 16 0v6", class: "yo-ring" }], ["rect", { x: 20, y: 37, width: 24, height: 18, rx: 3, class: "yo-gold" }], ["circle", { cx: 32, cy: 46, r: 3, class: "yo-dk" }]];
    var PHONE = [["path", { d: "M12 58h40l4 4H8z", class: "yo-wood" }], ["rect", { x: 20, y: 6, width: 24, height: 50, rx: 5, class: "yo-body" }], ["rect", { x: 23, y: 11, width: 18, height: 36, class: "yo-scr" }], ["path", { d: "M27 30l4 4l7-9", class: "yo-tick" }]];
    if (own()) { obj("lock", "Lock", locking ? "Tap again to lock" : "Takes the key off", DOOR, { "aria-pressed": String(!!locking) }); obj("device", "Device", "Manage", PHONE);
      obj("sync", "Sync", tileWord(), [["path", { d: "M40 20L52 4", class: "yo-ring" }], ["rect", { x: 6, y: 20, width: 52, height: 38, rx: 6, class: "yo-body" }], ["circle", { cx: 22, cy: 39, r: 11, class: "yo-dk" }], ["circle", { cx: 22, cy: 39, r: 5, class: "yo-wood" }], ["path", { d: "M38 30h14M38 38h14M38 46h9", class: "yo-ring" }]], { "data-yo-open": "sync" }); // sync.js has no public retry: it only says how it is
    } else obj("device", "Owner sign-in", "Only Shiv", DOOR);
    obj("demo", demo() ? "Leave demo" : "Demo", demo() ? "Back to the real app" : "Made-up data", [["path", { d: "M14 62V14l6-10h24l6 10v48z", class: "yo-body" }], ["rect", { x: 19, y: 14, width: 26, height: 20, rx: 2, class: "yo-scr" }], ["path", { d: "M28 18l9 6l-9 6z", class: "yo-lit" }], ["path", { d: "M12 38h40v7H12z", class: "yo-wood" }], ["circle", { cx: 24, cy: 41, r: 2.5, class: "yo-lit" }], ["circle", { cx: 34, cy: 41, r: 2.5, class: "yo-tick" }]], null, demo() ? "./" : "?demo");
    return h("section", "yo-ctl", T, { "aria-label": "Controls" });
  }
  function dog() { return svg("0 0 170 54", [["ellipse", { cx: 85, cy: 40, rx: 82, ry: 13, class: "yo-rug" }], ["ellipse", { cx: 85, cy: 40, rx: 66, ry: 9, class: "yo-rug2" }], ["path", { d: "M50 42c-4-18 18-26 38-22c18 3 30 10 30 22z", class: "yo-fur" }], ["circle", { cx: 116, cy: 31, r: 11, class: "yo-fur" }], ["path", { d: "M110 22l-3 14l8-6z", class: "yo-ear" }], ["path", { d: "M118 32q3 2 5 0", class: "yo-eye" }], ["path", { d: "M52 40c-10 2-12-8-4-10", class: "yo-tail" }]], "yo-dog"); }
  var locking = false;
  function paint() {
    var d = data, kids = [];
    if (d && d.sample) kids.push(h("span", "yo-smp", "Sample", { "data-testid": "yo-sample" }));
    kids.push(h("div", "yo-wall", [hero(d), view()]));
    if (err) kids.push(h("div", "yo-err", [h("p", "", err, { style: "margin:0 0 12px;color:var(--tx)" }), h("button", "btn", "Retry", { type: "button", "data-yo-retry": "", style: "min-height:48px;padding:0 24px" })], { role: "status" }));
    if (d) kids.push(h("a", "yo-tho", [svg("0 0 64 64", [["path", { d: "M14 44L30 18M30 18L50 28M50 28L40 50M14 44L40 50M30 18L40 50" }], ["circle", { cx: 14, cy: 44, r: 6 }], ["circle", { cx: 30, cy: 18, r: 8 }], ["circle", { cx: 50, cy: 28, r: 5 }], ["circle", { cx: 40, cy: 50, r: 7 }]]), h("span", "", [h("b", "", "Thought map"), h("small", "", "Fly through what it knows, join two thoughts")])], { href: "#thoughts", "data-testid": "yo-thoughts" }));
    if (d && W.LEARN) kids.push(W.LEARN.strip(d));
    if (d) [lamps(d), shelf(d)].forEach(function (b) { if (b) kids.push(b); });
    if (W.LETHEME) kids.push(W.LETHEME.picker());
    kids.push(cabinet(), h("div", "yo-floor", dog(), { "aria-hidden": "true" }));
    box.replaceChildren.apply(box, kids); if (W.YOUSKY) W.YOUSKY(box); if (sheet) show1(open);
  }
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-yo-shut]")) return shut();
    if (e.target.closest("[data-yo-retry]")) return location.reload(); // the shared reader keeps a failed answer until the page loads again; a refresh lands back on this screen
    var f = e.target.closest("[data-flip]"); if (f) { f.setAttribute("aria-pressed", String(f.getAttribute("aria-pressed") !== "true")); return; }
    var o1 = e.target.closest("[data-yo-open]"); if (o1) return show1(o1.dataset.yoOpen);
    var t = e.target.closest("[data-yo-tile]"); if (!t) return; var id = t.dataset.yoTile;
    if (id === "device") { var o = D.getElementById("own"); if (o) { o.click(); W.scrollTo(0, 0); } }
    if (id === "lock") { if (!locking) { locking = true; paint(); setTimeout(function () { locking = false; paint(); }, 4000); return; } try { localStorage.removeItem("mgr-key"); } catch (x) {} location.reload(); }
  });
  function show() { if (D.body.dataset.tab === "you") { load(); says(); } else shut(); }
  paint(); D.addEventListener("mgr-tab", show); show(); D.addEventListener("mgr-sync", says); if (W.MGRSYNC && W.MGRSYNC.on) W.MGRSYNC.on(function () { if (D.body.dataset.tab === "you" && own()) load(); }); if (W.MGRFRESH && W.MGRFRESH.on) W.MGRFRESH.on(says);
  W.YOU = { load: load, values: values, books: books, bare: bare, sync: syncWord, mode: mode, paint: paint, state: function () { return { data: data, err: err }; } }; // test hook
})();
