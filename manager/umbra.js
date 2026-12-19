// Codex Umbra: the living rulebook at the top of the Codex screen. Owner: codex.json from tijori through owner.js MGRDATA
// (key only, refreshed when the sync beacon sees a new commit). Visitor / demo: a small made-up sample, never a fetch.
// Calm: nothing open on load, one group open at a time, one rule open at a time. textContent only (no HTML sinks).
(function () {
  var box = document.getElementById("codex"); if (!box) return;
  var W = window, D = W.DEMO || {}, root = document.documentElement;
  var OWN = function () { return !D.on && root.classList.contains("owner") && !!W.MGRDATA; };
  var SAMPLE = { demo: true, groups: [
    { name: "Daily habits", rules: [
      { id: "D1", rule: "Look at the plan before starting work.", why: "Made-up example: starting blind wasted a morning.", date: "2026-01-03", guard: "HONOR", check: null, new: true },
      { id: "D2", rule: "One task at a time on the phone.", why: "Made-up example: two half-done tasks felt like none.", date: "2026-01-04", guard: "HONOR", check: null },
      { id: "D3", rule: "Every page works one-handed.", why: "Made-up example: a button sat out of thumb reach.", date: "2026-01-05", guard: "MACHINE", check: "sample test" } ] },
    { name: "Safety", rules: [
      { id: "S1", rule: "Private notes need a valid key.", why: "Made-up example: keys keep notes private.", date: "2026-01-06", guard: "MACHINE", check: "sample test", new: true },
      { id: "S2", rule: "No outside scripts on the page.", why: "Made-up example: fewer moving parts, fewer surprises.", date: "2026-01-07", guard: "BLOCK", check: "sample hook" },
      { id: "S3", rule: "Say what will stop working before a change.", why: "Made-up example: a change broke a page without warning.", date: "2026-01-08", guard: "HONOR", check: null } ] },
    { name: "Learning", rules: [
      { id: "L1", rule: "Every fix gets a test so it cannot come back.", why: "Made-up example: the same bug came back twice.", date: "2026-01-09", guard: "MACHINE", check: "sample test" },
      { id: "L2", rule: "Write down one lesson after each mistake.", why: "Made-up example: lessons forgotten were repeated.", date: "2026-01-10", guard: "HONOR", check: null } ] }
  ] };
  var mk = function (tag, cls, txt, at) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  var GUARD = { MACHINE: ["Machine", "m"], BLOCK: ["Block", "b"], HONOR: ["Honor", "h"] };
  var sec = mk("section", "um", null, { id: "umbra", "aria-label": "Codex Umbra" });
  var top = box.querySelector(".cx-top"); box.insertBefore(sec, top ? top.nextSibling : box.firstChild);
  var data = null, err = "", loaded = false, openG = null, openR = null, q = "", tick = 0;
  var rules = function (g) { return (g && Array.isArray(g.rules) ? g.rules : []).filter(function (r) { return r && typeof r === "object"; }); };
  var text = function (r) { return [r.rule, r.why, r.check, r.id, r.date, r.guard, r.verdict, r.source].filter(Boolean).join(" ").toLowerCase(); };
  var ago = function (t) { var s = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 1000)); return s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : Math.floor(s / 86400) + "d"; };
  function ruleEl(r, key) {
    var li = mk("li", "um-r"), on = openR === key, b = mk("button", "um-rb", null, { type: "button", "aria-expanded": String(on), "data-ur": key });
    var g = GUARD[r.guard] || [String(r.verdict || r.guard || "No guard"), "x"];
    b.append(mk("span", "um-rt", String(r.rule || r.id || "")), mk("span", "um-chip um-" + g[1], g[0]));
    b.onclick = function () { openR = on ? null : key; draw(); };
    li.appendChild(b);
    if (on) { var d = mk("div", "um-d");
      d.appendChild(mk("p", "", "Why: " + (r.why ? String(r.why) : "not written down yet")));
      d.appendChild(mk("p", "", "Guard: " + g[0] + (r.check ? " · checked by " + String(r.check) : " · nothing checks it yet")));
      if (r.date || r.id) d.appendChild(mk("p", "um-m", [r.id, r.date].filter(Boolean).map(String).join(" · ")));
      li.appendChild(d); }
    return li;
  }
  function groupEl(name, list, key) {
    var wrap = mk("div", "um-g"), on = openG === key, b = mk("button", "um-row", null, { type: "button", "aria-expanded": String(on), "data-ug": key });
    b.append(mk("span", "um-n", name)); if (key !== "new") b.appendChild(mk("span", "um-v", String(list.length))); b.appendChild(mk("span", "um-c", "›", { "aria-hidden": "true" }));
    b.onclick = function () { openG = on ? null : key; openR = null; draw(); };
    wrap.appendChild(b);
    if (on) { var ul = mk("ul", "um-l"); list.forEach(function (x) { ul.appendChild(ruleEl(x.r, x.k)); }); wrap.appendChild(ul); }
    return wrap;
  }
  var head = mk("div", "um-h"), body = mk("div", "um-b"), qi = mk("input", "um-q", null, { type: "search", placeholder: "Search the living rules", "aria-label": "Search the living rules", autocomplete: "off" });
  qi.oninput = function () { q = qi.value.trim().toLowerCase(); openR = null; draw(); };
  sec.append(head, qi, body);
  function draw() {
    var demo = !OWN(), d = demo ? SAMPLE : data; head.textContent = ""; body.textContent = "";
    var h = mk("h3", "um-t", "Codex Umbra"); if (demo) h.appendChild(mk("span", "um-demo", "Demo · made up")); head.appendChild(h);
    if (!d) { head.appendChild(mk("p", "um-age", err || (loaded ? "" : "Opening your rules…"))); return; }
    var groups = (Array.isArray(d.groups) ? d.groups : []).filter(function (g) { return g && typeof g === "object"; });
    var n = { MACHINE: 0, BLOCK: 0, HONOR: 0 }, none = 0, fresh = [];
    groups.forEach(function (g, gi) { rules(g).forEach(function (r, ri) { if (n[r.guard] != null) n[r.guard]++; if (r.guard !== "MACHINE" && r.guard !== "BLOCK") none++; if (r.new === true) fresh.push({ r: r, k: gi + ":" + ri }); }); });
    var c = mk("p", "um-counts");
    [["MACHINE", "m"], ["BLOCK", "b"], ["HONOR", "h"]].forEach(function (x) { var s = mk("span", "um-cnt", null, { "data-g": x[1] }); s.append(mk("i", "um-lamp um-" + x[1], null, { "aria-hidden": "true" }), mk("span", "", GUARD[x[0]][0] + " " + n[x[0]])); c.appendChild(s); });
    head.append(c, mk("p", "um-none", none + (none === 1 ? " rule has" : " rules have") + " no guard yet"));
    head.appendChild(mk("p", "um-age", demo ? "Demo · made up sample, not real rules" : d.as_of && !isNaN(Date.parse(d.as_of)) ? "checked " + ago(d.as_of) + " ago" : "check time unknown"));
    var hit = function (r) { return !q || text(r).indexOf(q) >= 0; }, shown = 0;
    var nf = fresh.filter(function (x) { return hit(x.r); }); if (nf.length) { body.appendChild(groupEl("Learned this week (" + nf.length + ")", nf, "new")); }
    groups.forEach(function (g, gi) {
      var list = []; rules(g).forEach(function (r, ri) { if (hit(r)) list.push({ r: r, k: gi + ":" + ri }); });
      shown += list.length; if (list.length || !q) body.appendChild(groupEl(String(g.name || "Rules"), list, "g" + gi));
    });
    if (q && !shown) body.appendChild(mk("p", "um-empty", "No rule matches \"" + qi.value.trim() + "\"."));
  }
  function set(j) { if (j && typeof j === "object" && Array.isArray(j.groups)) { data = j; err = ""; } else if (!data) err = "Your rulebook file can't be read yet."; loaded = true; draw(); }
  function load(fresh) { if (!OWN()) { loaded = true; draw(); return; }
    W.MGRDATA("codex.json", fresh).then(set, function (s) { if (!data) err = s === 404 ? "No codex.json in your notes yet." : "Couldn't load your rules (" + (s || "no connection") + ")."; loaded = true; draw(); }); }
  // Lazy: nothing is asked until the Codex screen opens. While it is open the age line ticks every 30s.
  new MutationObserver(function () {
    if (box.hidden) { clearInterval(tick); tick = 0; return; }
    if (!loaded) load(false); else draw();
    if (!tick) tick = setInterval(function () { if (!box.hidden && data) draw(); }, 30000);
  }).observe(box, { attributes: true, attributeFilter: ["hidden"] });
  if (W.MGRSYNC && W.MGRSYNC.on) W.MGRSYNC.on(function () { if (loaded && OWN()) load(true); });
  draw();
  W.UMBRA = { sample: SAMPLE };
})();
