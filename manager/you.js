// YOU: a character sheet of what Soulforge has learned about Shiv, plus his owner controls as tiles.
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
    nodes: [["Values", "Sample: tell the truth first", "high"], ["Values", "Sample: keep private things private", "high"], ["Values", "Sample: small steps every day", "med"], ["Values", "Sample: family before work", "med"], ["Values", "Sample: try before deciding", "low"],
      ["Energy / attention", "Sample: best focus in the morning", "med"], ["What delights him", "Sample: seeing a thing work on the phone", "high"], ["Recurring frustrations", "Sample: waiting without news", "high"], ["Goals over time", "Sample: one app a month", "low"]]
      .map(function (n) { return { sec: n[0], text: n[1], conf: n[2], ev: "made-up sample, not a real person", date: "" }; }),
    decisions: [{ at: "", choice: "sample" }, { at: "", choice: "sample" }],
    decoder: [["Kitna time?", "How long until it is done, as a time, not a percent"], ["Gui sucks", "Show me a picture, not text rows"], ["Train ka kya hua?", "Did the last ship go live, yes or no"]] };

  var data = null, err = "", asked = false, pick = -1;
  function load() {
    if (!own()) { data = SAMPLE; return paint(); }
    if (asked || !W.MGRSOUL) return; asked = true;
    Promise.all([W.MGRSOUL("soul/SOUL.md"), W.MGRSOUL("soul/decisions.jsonl").catch(function () { return ""; })]).then(function (r) {
      var SF = W.SOULFORGE || {}, md = String(r[0] || ""), nodes = SF.parseSoul ? SF.parseSoul(md) : [], ds = SF.parseDecisions ? SF.parseDecisions(r[1]) : [];
      var nm = (md.match(/^#\s*SOUL:\s*([^(\n]+)/m) || [])[1], dg = (md.match(/Digested:\s*(\d{4}-\d{2}-\d{2})/) || [])[1], nu = (md.match(/newest utterance:\s*(\S+)/) || [])[1];
      data = { name: (nm || "").trim() || "You", digested: dg ? dg + "T12:00:00Z" : "", newest: nu || "", nodes: nodes, decisions: ds, decoder: null }; err = ""; paint();
    }, function (s) { err = "Could not read what you have taught it (" + (s || "offline") + "). Nothing private is shown."; asked = false; paint(); });
  }

  // ---------- paint ----------
  var box = h("div", "yo"); root.replaceChildren(box);
  function hero(d) {
    var mode = h("p", "yo-role", demo() ? "Demo: made-up data, nothing here is real" : own() ? "This phone is unlocked" : "Visitor: you see the public parts");
    var cnt = d ? [[d.nodes.length, "beliefs"], [d.decisions.length, "decisions"]].filter(function (c) { return c[0] > 0; }) : [], known = [];
    cnt.forEach(function (c, i) { if (i) known.push(" and "); known.push(h("b", "", String(c[0])), " " + c[1]); }); if (cnt.length) known.push(" on record"); else if (!d) known.push("Reading what you have taught it…");
    var few = d ? needCards(d) : []; few = few.length < 2 ? few : [];
    return h("section", "yo-hero", [
      svg("0 0 96 96", [["circle", { cx: 48, cy: 48, r: 44, class: "yo-r1" }], ["circle", { cx: 48, cy: 48, r: 36, class: "yo-r2" }], ["circle", { cx: 48, cy: 38, r: 12, class: "yo-f" }], ["path", { d: "M24 74c4-12 14-17 24-17s20 5 24 17", class: "yo-f" }]], "yo-av"),
      h("div", "yo-hw", [h("h2", "", d ? d.name : "You"), mode, known.length ? h("p", "yo-known", known) : "", few.length ? h("div", "yo-chips", few.map(function (n) { return h("span", "yo-chip", n.text); })) : "", d ? stamp(d.sample, d.digested) : ""])]);
  }
  function block(title, smp, at, kids, cls) { return h("section", "yo-b " + (cls || ""), [h("h3", "", title), stamp(smp, at)].concat(kids)); }
  var NEED = ["Energy / attention", "What delights him", "Recurring frustrations", "Goals over time"];
  function needCards(d) { return NEED.map(function (s) { var ns = d.nodes.filter(function (n) { return n.sec === s; }); if (!ns.length) return null;
      var n = ns.filter(function (x) { return x.conf === "high"; })[0] || ns[0]; return { sec: s, text: W.MGRSAY ? W.MGRSAY(n.text) : n.text, conf: n.conf }; }).filter(Boolean); }
  function needs(d) { // no numbers in the data: cards, not rings; fewer than 2 ride in the hero as chips
    var cs = needCards(d); if (cs.length < 2) return null;
    return block("Needs and drives", d.sample, d.digested, [h("div", "yo-needs", cs.map(function (n) { return h("div", "yo-need", [h("span", "yo-k", n.sec), h("p", "", n.text), h("small", "yo-conf yo-" + n.conf, n.conf + " confidence")]); }))]);
  }
  function decoder(d) {
    if (!d.decoder || !d.decoder.length) return null; // the real say-want decoder is not loaded by the app today: hidden, never made up
    return block("Say → want", d.sample, d.digested, [h("p", "yo-hint", "Tap a card to flip it."), h("div", "yo-flips", d.decoder.map(function (x, i) {
      return h("button", "yo-flip", [h("span", "yo-front", [h("small", "", "He says"), h("b", "", x[0])]), h("span", "yo-back", [h("small", "", "He wants"), h("b", "", x[1])])], { type: "button", "aria-pressed": "false", "data-flip": String(i), "aria-label": "Says " + x[0] + ". Tap to see what he wants." }); }))]);
  }
  function stars(d) {
    var vs = d.nodes.filter(function (n) { return n.sec === "Values"; }); if (!vs.length) return null;
    var path = h("div", "yo-path"), line = svg("0 0 100 " + (vs.length * 64), [["path", { d: vs.map(function (n, i) { return (i ? "L" : "M") + (i % 2 ? 72 : 28) + " " + (i * 64 + 32); }).join(" "), class: "yo-pl" }]], "yo-line");
    line.setAttribute("preserveAspectRatio", "none"); path.append(line);
    vs.forEach(function (n, i) { path.append(h("div", "yo-step yo-s" + (i % 2), [h("button", "yo-star yo-" + n.conf + (pick === i ? " on" : ""), svg("0 0 24 24", [["path", { d: "M12 2l3 7 7 .6-5.3 4.7L18.4 22 12 18l-6.4 4 1.7-7.7L2 9.6 9 9z" }]]), { type: "button", "data-star": String(i), "aria-pressed": String(pick === i), "aria-label": n.text }),
      h("span", "yo-sl", n.text.split(/[.:;]/)[0])])); });
    var n = vs[pick] || null, det = h("div", "yo-det", n ? [h("p", "", n.text), h("small", "", n.conf + " confidence · " + (n.ev || "no source noted"))] : [h("p", "yo-hint", "Tap a star to see why Soulforge believes it.")], { "aria-live": "polite" });
    return block("Values", d.sample, d.digested, [path, det], "yo-cons");
  }
  function tiles() {
    var T = [], sy = W.MGRSYNC || {};
    var tile = function (id, name, val, at, href) { var kids = [svg("0 0 24 24", [["path", { d: ICON[id] }]]), h("b", "", name), h("small", "", val)];
      return href ? h("a", "yo-tile", kids, Object.assign({ href: href, "data-yo-tile": id }, at || {})) : h("button", "yo-tile", kids, Object.assign({ type: "button", "data-yo-tile": id }, at || {})); };
    if (own()) {
      T.push(tile("lock", "Lock", locking ? "Tap again to lock this phone" : "Lock this phone", { "aria-pressed": String(!!locking) }));
      T.push(tile("device", "Device", "This phone is unlocked · manage"));
      var sw = sy.mode === "backoff" || /fail/.test(sy.label || "") ? "Sync is having trouble" : sy.lastCheck ? "Last synced " + ago(sy.lastCheck) + " ago" : "Syncing";
      T.push(tile("sync", "Sync", sw, { "aria-disabled": "true", tabindex: "-1" })); // sync.js has no public retry: no button
    } else T.push(tile("device", "Owner sign-in", "Only Shiv: add the key"));
    T.push(tile("demo", demo() ? "Leave demo" : "Demo", demo() ? "Back to the real app" : "Made-up data, same screens", null, demo() ? "./" : "?demo"));
    return h("section", "yo-b yo-ctl", [h("h3", "", "Controls"), h("div", "yo-tiles", T)]);
  }
  var ICON = { lock: "M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3", device: "M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2", sync: "M20 7a8 8 0 0 0-15 2M4 17a8 8 0 0 0 15-2M20 3v4h-4M4 21v-4h4", demo: "M7 4l12 8-12 8z" };
  var locking = false;
  function paint() {
    var d = data, kids = [];
    if (d && d.sample) kids.push(h("span", "yo-smp", "Sample", { "data-testid": "yo-sample" }));
    kids.push(hero(d));
    if (err) kids.push(h("p", "yo-err", err));
    if (d) [needs(d), decoder(d), stars(d)].forEach(function (b) { if (b) kids.push(b); });
    kids.push(tiles());
    box.replaceChildren.apply(box, kids);
  }
  box.addEventListener("click", function (e) {
    var f = e.target.closest("[data-flip]"); if (f) { f.setAttribute("aria-pressed", String(f.getAttribute("aria-pressed") !== "true")); return; }
    var s = e.target.closest("[data-star]"); if (s) { var i = +s.dataset.star; pick = pick === i ? -1 : i; paint(); var b = box.querySelector('[data-star="' + i + '"]'); if (b) b.focus(); return; }
    var t = e.target.closest("[data-yo-tile]"); if (!t) return; var id = t.dataset.yoTile;
    if (id === "device") { var o = D.getElementById("own"); if (o) { o.click(); W.scrollTo(0, 0); } }
    if (id === "lock") { if (!locking) { locking = true; paint(); setTimeout(function () { locking = false; paint(); }, 4000); return; } try { localStorage.removeItem("mgr-key"); } catch (x) {} location.reload(); }
  });
  function show() { if (D.body.dataset.tab === "you") load(); }
  paint(); D.addEventListener("mgr-tab", show); show();
  W.YOU = { paint: paint, state: function () { return { data: data, err: err }; } }; // test hook
})();
