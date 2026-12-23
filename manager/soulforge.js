// SOULFORGE: a living soul. Owner: real profile from the private repo (soul/ via owner.js MGRSOUL, key only).
// Visitor and demo: the same animation with obviously fake "sample" data; never fetches soul/ and never touches the key.
// No libraries, no raw HTML: every bit of text goes in with textContent. Canvas, 60fps, honours prefers-reduced-motion.
(function () {
  var D = window.DEMO || {}, OWN = document.documentElement.classList.contains("owner") && !D.on;
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PAL = ["#9d8cff", "#5ee1ff", "#7dffb3", "#ffd84d", "#ff7ab6", "#ff9e57", "#8bd3ff", "#c7a6ff", "#b6ff8b", "#ff6b6b"];
  var LV = [["Spark", 0], ["Ember", 10], ["Flame", 25], ["Blaze", 50], ["Forge", 100], ["Anvil", 200], ["Steel", 400], ["Soul", 800]];

  // ---------- pure parsers (exposed for tests) ----------
  function parseSoul(md) {
    var sec = "", out = [];
    String(md || "").split(/\r?\n/).forEach(function (l) {
      var h = l.match(/^##\s+(.+)/); if (h) { sec = h[1].replace(/\s*\(.*$/, "").trim(); return; }
      var b = l.match(/^\s*-\s+(.+)/); if (!b || !sec) return;
      var s = b[1], m = s.match(/\[(high|med|low)\]/i), conf = m ? m[1].toLowerCase() : "low";
      var text = (m ? s.slice(0, m.index) : s).trim(), ev = (m ? s.slice(m.index + m[0].length) : "").trim();
      var dm = (ev + " " + text).match(/\d{4}-\d{2}-\d{2}/);
      out.push({ sec: sec, text: text, conf: conf, ev: ev || "no source noted", date: dm ? dm[0] : "" });
    });
    return out;
  }
  function parseDecisions(txt) {
    return String(txt || "").split(/\r?\n/).map(function (l) { try { var d = JSON.parse(l); return d && d.choice ? d : null; } catch (e) { return null; } }).filter(Boolean);
  }
  function parseTimeline(md) {
    return String(md || "").split(/\r?\n/).map(function (l) { var m = l.match(/^\s*-\s+(\d{4}-\d{2}-\d{2})\s+(.+)/); return m && { d: m[1], t: m[2].trim() }; }).filter(Boolean);
  }
  function level(w) {
    var i = 0; while (i + 1 < LV.length && w >= LV[i + 1][1]) i++;
    var nx = LV[i + 1]; return { n: i + 1, name: LV[i][0], w: w, next: nx ? nx[0] : "", need: nx ? nx[1] : w, pct: nx ? (w - LV[i][1]) / (nx[1] - LV[i][1]) : 1 };
  }
  var words = function (s) { return String(s).toLowerCase().match(/[a-z0-9]{3,}/g) || []; };
  // Predict Shiv rounds. Real option sets: guess the pick. "do it / skip" logs: guess the factor that drove it.
  function rounds(ds) {
    var allF = []; ds.forEach(function (d) { (d.factors || []).forEach(function (f) { if (allF.indexOf(f) < 0) allF.push(f); }); });
    var out = [];
    ds.forEach(function (d, k) {
      var o = d.options || [], c = String(d.choice).toLowerCase(), generic = o.length === 2 && /^do it$/i.test(o[0]) && /^skip$/i.test(o[1]);
      if (o.length >= 2 && !generic) {
        var ix = -1; o.forEach(function (x, i) { if (ix < 0 && c.indexOf(String(x).toLowerCase()) >= 0) ix = i; });
        if (ix < 0) { var cw = words(c), sc = o.map(function (x) { return words(x).filter(function (t) { return cw.indexOf(t) >= 0; }).length; }), mx = Math.max.apply(null, sc);
          if (mx > 0 && sc.filter(function (s) { return s === mx; }).length === 1) ix = sc.indexOf(mx); }
        if (ix >= 0) out.push({ kind: "pick", q: "Which did you pick?", hint: (d.factors || []).join(" · "), opts: o.slice(), ans: ix, reveal: d.choice, at: d.at });
      } else if ((d.factors || []).length) {
        var real = d.factors[0], dec = allF.filter(function (f) { return (d.factors || []).indexOf(f) < 0; });
        if (dec.length < 2) return;
        var a = dec[(k * 7) % dec.length], b = dec[(k * 13 + 3) % dec.length]; if (a === b) b = dec[(dec.indexOf(a) + 1) % dec.length];
        var opts = [real, a, b], sh = k % 3; opts = opts.slice(sh).concat(opts.slice(0, sh));
        out.push({ kind: "why", q: "What drove this call?", hint: d.choice, opts: opts, ans: opts.indexOf(real), reveal: d.choice + ": " + d.factors.join(", "), at: d.at });
      }
    });
    return out;
  }
  function insights(nodes, ds) {
    var out = [], fc = {}, src = {};
    ds.forEach(function (d) { (d.factors || []).forEach(function (f) { fc[f] = (fc[f] || 0) + 1; }); src[d.source || "?"] = (src[d.source || "?"] || 0) + 1; });
    var top = Object.keys(fc).sort(function (a, b) { return fc[b] - fc[a]; })[0];
    if (top) out.push("Most-weighed factor: " + top + " (" + fc[top] + (fc[top] === 1 ? " call)" : " calls)"));
    var last = ds[ds.length - 1]; if (last) out.push("Latest forged: " + last.choice + " (" + (last.at || "") + ")");
    var heavy = ds.filter(function (d) { return d.weight >= 3; }); if (heavy.length) out.push("Heaviest call: " + heavy[heavy.length - 1].choice);
    var s = Object.keys(src).sort(function (a, b) { return src[b] - src[a]; })[0]; if (s && ds.length) out.push(Math.round(100 * src[s] / ds.length) + "% of your calls were made in " + s);
    var hs = {}; nodes.forEach(function (n) { if (n.conf === "high") hs[n.sec] = (hs[n.sec] || 0) + 1; });
    var hb = Object.keys(hs).sort(function (a, b) { return hs[b] - hs[a]; })[0]; if (hb) out.push("Surest part of you: " + hb + " (" + hs[hb] + " high-confidence)");
    nodes.filter(function (n) { return /decision pattern/i.test(n.sec); }).forEach(function (n) { out.push(n.text); });
    return out;
  }

  // ---------- sample (visitor + demo): obviously fake ----------
  var SAMPLE = {
    nodes: [["Values", ["Curiosity", "Honesty", "Kindness", "Craft"]], ["How they work", ["Mornings", "Lists", "Short notes", "Walks"]], ["Decision patterns", ["Sleeps on big calls", "Picks the reversible option", "Asks one friend"]], ["Delights", ["Board games", "Rain", "Tea"]], ["Energy", ["Peaks after lunch", "Low on Mondays"]]]
      .reduce(function (a, g, gi) { return a.concat(g[1].map(function (t, i) { return { sec: g[0], text: "sample · " + t, conf: ["high", "med", "low"][(i + gi) % 3], ev: "sample evidence (not a real person)", date: "2026-0" + (1 + (i + gi) % 9) + "-01" }; })); }, []),
    decisions: [{ at: "2026-01-01", choice: "sample: Tea", options: ["Tea", "Coffee"], factors: ["sample: calm"], weight: 1 }, { at: "2026-02-01", choice: "sample: Walk", options: ["Bus", "Walk"], factors: ["sample: weather"], weight: 2 }, { at: "2026-03-01", choice: "sample: Read a book", options: ["Read a book", "Watch a film"], factors: ["sample: rest"], weight: 1 }, { at: "2026-04-01", choice: "sample: Save it", options: ["Spend it", "Save it"], factors: ["sample: goals"], weight: 3 }],
    timeline: [{ d: "2026-01-01", t: "sample: the forge is lit" }, { d: "2026-03-01", t: "sample: first patterns appear" }, { d: "2026-06-01", t: "sample: values settle" }, { d: "2026-09-01", t: "sample: the soul glows" }]
  };

  // ---------- DOM ----------
  var mk = function (tag, cls, txt, at) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  var card = mk("div", "sf" + (OWN ? "" : " sample"), null, { "aria-label": OWN ? "Soulforge, your living soul" : "Soulforge, sample preview" });
  var hd = mk("div", "sf-hd"), title = mk("button", "sf-t", "SOULFORGE", { type: "button", "aria-label": "Soulforge: tap to stoke the forge" });
  hd.append(title, mk("p", "sf-s", OWN ? "Not another intelligence. The architecture behind yours, forged from your own calls." : "A living model of how one person decides. Sample data only: the real soul is owner-only"));
  if (!OWN) hd.append(mk("span", "sf-tag", "SAMPLE · redacted"));
  var stats = mk("div", "sf-st");
  var bN = mk("button", "sf-x sf-n", null, { type: "button" }), nB = mk("b", "", "0"); bN.append(mk("i", "sf-dot"), nB, mk("small", "", "decisions forged"));
  var bL = mk("button", "sf-x sf-lv", null, { type: "button" }), lB = mk("b", "", "Lv 1"), lS = mk("small", "", "Spark"), bar = mk("span", "sf-bar"), fill = mk("i"); bar.append(fill); bL.append(lB, lS, bar);
  var bC = mk("button", "sf-x sf-c", null, { type: "button" }), cB = mk("b", "", "0"), cS = mk("small", "", "beliefs · all"); bC.append(cB, cS);
  stats.append(bN, bL, bC);
  var stage = mk("div", "sf-stage"), cv = mk("canvas", "sf-cv", null, { tabindex: "0", role: "img", "aria-label": "Soul constellation. Arrow keys pick a star, Enter stokes the core." });
  stage.append(cv);
  // Selected belief: a card right under the map. Full text, wraps, never drawn on the canvas (so it can never cover the core).
  var bc = mk("div", "sf-bc"), bcT = mk("div", "sf-bcx", null, { "aria-live": "polite", "aria-atomic": "true" }), bcA = mk("div", "sf-bca");
  var bcP = mk("button", "sf-bcb sf-bcp", "‹ Prev", { type: "button", "aria-label": "Previous belief" }), bcN = mk("button", "sf-bcb sf-bcn", "Next ›", { type: "button", "aria-label": "Next belief" }), bcC = mk("button", "sf-bcb sf-bcc", "✕ Close", { type: "button", "aria-label": "Close belief" });
  bcA.append(bcP, bcN, bcC); bc.append(bcT, bcA);
  var leg = mk("div", "sf-leg");
  var ev = mk("div", "sf-ev", "Tap a star to see why Soulforge believes it.", { "aria-live": "polite" });
  var ins = mk("button", "sf-in", "Forging…", { type: "button", "aria-label": "Next insight" });
  var game = mk("div", "sf-g"), gH = mk("div", "sf-gh"), gScore = mk("span", "sf-gs", ""); gH.append(mk("b", "", OWN ? "Predict Shiv" : "Predict (sample)"), gScore);
  var gQ = mk("p", "sf-gq"), gHint = mk("p", "sf-gt"), gO = mk("div", "sf-go"), gR = mk("p", "sf-gr", "", { "aria-live": "polite" }), gN = mk("button", "sf-gn", "Next →", { type: "button" });
  game.append(gH, gQ, gHint, gO, gR, gN);
  var tl = mk("div", "sf-tl"), tlTop = mk("div", "sf-tlh"), play = mk("button", "sf-play", "▶", { type: "button", "aria-label": "Play the timeline" }), tlL = mk("span", "sf-tll", "");
  var rng = mk("input", "sf-rng", null, { type: "range", min: "0", max: "0", value: "0", "aria-label": "Timeline" });
  tlTop.append(play, tlL); tl.append(tlTop, rng); tl.hidden = true;
  var side = mk("div", "sf-side"); side.append(ev, ins, game, tl);
  var body = mk("div", "sf-bd"), left = mk("div", "sf-l"); left.append(stage, bc, leg); body.append(left, side);
  card.append(hd, stats, body);

  // Owner: Soulforge has its own tab (#soul). Dak keeps only a small door to it (ideas.js renders into its own box, so the door survives re-renders).
  var tabA = document.querySelector('.journey a[data-tab="soul"]');
  if (OWN) { var home = document.getElementById("soul"); if (!home) return; home.prepend(card);
    var ideas = document.getElementById("ideas"); if (ideas) ideas.prepend(mk("a", "sf-door", "Open Soulforge", { href: "#soul", "data-tab": "soul" })); }
  else { if (tabA) tabA.hidden = true; var anchor = document.getElementById("tijori-card"); if (!anchor) return; card.setAttribute("data-sec", "apps"); anchor.after(card); }
  // #soul or the streak chip without the owner's soul (visitor, demo): land on the labelled sample instead
  function goSample() { if (OWN || !window.SOULGO) return; window.SOULGO = 0; setTimeout(function () { if (card.offsetParent) card.scrollIntoView({ block: "start" }); }, 60); }

  // ---------- state ----------
  // Not read (no connection, still on its way): the numbers are a dash and say so. A zero is only shown after a good read.
  function blank(word, all) { nB.textContent = "–"; lB.textContent = "–"; lS.textContent = word; fill.style.width = "0"; game.style.display = "none"; bN.dataset.none = ""; if (all) { cB.textContent = "–"; ins.style.display = "none"; bcT.textContent = ""; bcT.append(mk("p", "sf-bt sf-bt0", "Your beliefs: " + word.toLowerCase() + ".")); } }
  function full() { game.style.display = ins.style.display = ""; delete bN.dataset.none; }
  var S = { nodes: [], ds: [], tl: [], ins: [], ii: 0, rounds: [], ri: 0, sel: -1, secOn: "", conf: "", cut: "", beat: 0, ripples: [], sparks: [], t: 0, born: 0, secs: [] };
  var ctx = cv.getContext("2d"), W = 0, H = 0, DPR = 1, stars = [];
  var h32 = function (s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

  function setData(nodes, ds, tlv) {
    S.secs = []; nodes.forEach(function (n) { if (S.secs.indexOf(n.sec) < 0) S.secs.push(n.sec); });
    var rings = { high: [], med: [], low: [] };
    nodes.forEach(function (n) { n.col = PAL[S.secs.indexOf(n.sec) % PAL.length]; rings[n.conf].push(n); });
    ["high", "med", "low"].forEach(function (c, ri) {
      var arr = rings[c]; arr.forEach(function (n, i) { n.ring = ri; n.a0 = (i / Math.max(1, arr.length)) * Math.PI * 2 + (h32(n.text) - 0.5) * 0.25; n.rj = (h32(n.text + "r") - 0.5) * 0.16; n.sz = c === "high" ? 5.6 : c === "med" ? 4.4 : 3.2; n.k = i; });
    });
    S.nodes = nodes; S.ds = ds; S.tl = tlv; S.born = S.t; unpick();
    var w = ds.reduce(function (a, d) { return a + (+d.weight || 1); }, 0), L = level(w);
    countUp(nB, ds.length); lB.textContent = "Lv " + L.n; lS.textContent = L.name + (L.next ? " → " + L.next : " · max"); fill.style.width = Math.round(L.pct * 100) + "%"; S.L = L;
    cB.textContent = nodes.length; S.ins = insights(nodes, ds); S.ii = 0; showIns();
    leg.textContent = ""; S.secs.forEach(function (s, i) { var c = mk("button", "sf-chip", s, { type: "button", "aria-pressed": "false" }); c.style.setProperty("--c", PAL[i % PAL.length]); c.onclick = function () { S.secOn = S.secOn === s ? "" : s; [].forEach.call(leg.children, function (x) { x.setAttribute("aria-pressed", x.textContent === S.secOn); }); ev.textContent = S.secOn ? s + ": " + nodes.filter(function (n) { return n.sec === s; }).length + " beliefs lit." : "All of you, lit."; S.beat = 1; kick(); }; leg.append(c); });
    S.rounds = rounds(ds); S.ri = Math.floor(h32(new Date().toDateString()) * Math.max(1, S.rounds.length)); nextRound();
    if (tlv.length) { tl.hidden = false; rng.max = String(tlv.length); rng.value = String(tlv.length); scrub(); } else tl.hidden = true;
    kick();
  }
  function countUp(el, n) {
    if (S.lost) return; if (RM) { el.textContent = n; return; }
    var t0 = performance.now(); (function f(now) { var k = Math.min(1, (now - t0) / 1200); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
  }
  function showIns() { ins.textContent = S.ins.length ? S.ins[S.ii % S.ins.length] : "Forge more decisions to unlock insights."; ins.classList.remove("sf-fl"); void ins.offsetWidth; ins.classList.add("sf-fl"); }

  // ---------- Predict Shiv ----------
  var SK = "sf-pred", score = { r: 0, n: 0 };
  if (OWN) try { score = JSON.parse(localStorage.getItem(SK)) || score; } catch (e) {}
  function showScore() { gScore.textContent = score.n ? "Self-knowledge " + Math.round(100 * score.r / score.n) + "% · " + score.r + "/" + score.n : "How well do you know you?"; }
  function nextRound() {
    showScore(); gO.textContent = ""; gR.textContent = ""; gN.hidden = true;
    if (!S.rounds.length) { gQ.textContent = "Not enough decisions with real options yet."; gHint.textContent = ""; return; }
    var r = S.rounds[S.ri++ % S.rounds.length]; gQ.textContent = r.q; gHint.textContent = (r.kind === "pick" ? "Factors: " : "") + r.hint;
    r.opts.forEach(function (o, i) {
      var b = mk("button", "sf-opt", o, { type: "button" });
      b.onclick = function () {
        if (gO.dataset.done) return; gO.dataset.done = "1"; var hit = i === r.ans; score.n++; if (hit) score.r++;
        if (OWN) try { localStorage.setItem(SK, JSON.stringify(score)); } catch (e) {}
        [].forEach.call(gO.children, function (x, j) { x.classList.add(j === r.ans ? "ok" : j === i ? "no" : "off"); });
        gR.textContent = (hit ? "You know yourself. " : "Past you chose differently. ") + r.reveal + (r.at ? " (" + r.at + ")" : "");
        showScore(); gN.hidden = false; S.beat = 1; burst(W / 2, H / 2, hit ? "#7dffb3" : "#ff6b6b"); kick();
      };
      gO.append(b);
    });
    delete gO.dataset.done;
  }
  gN.onclick = nextRound;

  // ---------- timeline ----------
  function scrub() {
    var i = +rng.value; if (i >= S.tl.length) { S.cut = ""; tlL.textContent = "Now · " + S.nodes.length + " beliefs"; }
    else { var e = S.tl[i]; S.cut = e.d; tlL.textContent = e.d + " · " + e.t; }
    kick();
  }
  rng.oninput = function () { stopPlay(); scrub(); };
  var pt = 0; function stopPlay() { if (pt) { clearInterval(pt); pt = 0; play.textContent = "▶"; } }
  play.onclick = function () {
    if (pt) return stopPlay(); if (+rng.value >= S.tl.length) rng.value = "0"; scrub(); play.textContent = "⏸";
    pt = setInterval(function () { if (+rng.value >= S.tl.length) return stopPlay(); rng.value = String(+rng.value + 1); scrub(); S.beat = 1; }, RM ? 1600 : 1100);
  };

  // ---------- taps ----------
  title.onclick = function () { S.beat = 1; for (var i = 0; i < 4; i++) burst(W / 2, H / 2, PAL[i]); title.classList.remove("sf-fl"); void title.offsetWidth; title.classList.add("sf-fl"); kick(); };
  bN.onclick = function () { if ("none" in bN.dataset) { ev.textContent = "Your decisions are not loaded."; return; } var l = S.ds.slice(-3).reverse(); ev.textContent = l.length ? "Latest forged: " + l.map(function (d) { return d.choice + " (" + (d.at || "") + ")"; }).join(" · ") : "No decisions forged yet."; S.beat = 1; kick(); };
  bL.onclick = function () { var L = S.L || level(0); ev.textContent = "Forge level " + L.n + " " + L.name + " · weight " + L.w + (L.next ? " · " + (L.need - L.w) + " more to " + L.next : " · fully forged") + ". Ladder: " + LV.map(function (x) { return x[0]; }).join(" → "); S.beat = 1; kick(); };
  bC.onclick = function () { S.conf = S.conf === "" ? "high" : S.conf === "high" ? "med" : S.conf === "med" ? "low" : ""; cS.textContent = "beliefs · " + (S.conf || "all"); cB.textContent = S.conf ? S.nodes.filter(function (n) { return n.conf === S.conf; }).length : S.nodes.length; ev.textContent = S.conf ? "Showing " + S.conf + "-confidence beliefs only." : "Showing every belief."; kick(); };
  ins.onclick = function () { S.ii++; showIns(); S.beat = 1; kick(); };
  function pick(i) {
    S.sel = i; var n = S.nodes[i]; if (!n) return;
    var vis = visList(), t = mk("b", "sf-evs", n.sec); t.style.color = n.col; bc.style.borderColor = n.col;
    bcT.textContent = ""; bcT.append(t, mk("span", "sf-cf " + n.conf, n.conf), mk("span", "sf-bcn2", (vis.indexOf(i) + 1) + " of " + vis.length), mk("p", "sf-bt", n.text), mk("small", "", "Evidence: " + n.ev));
    bc.classList.add("on"); bcC.hidden = false; S.beat = 0.6; kick();
  }
  function unpick() { S.sel = -1; bc.classList.remove("on"); bc.style.borderColor = ""; bcC.hidden = true; bcT.textContent = ""; bcT.append(mk("p", "sf-bt sf-bt0", S.nodes.length ? "No star picked. Tap one on the map, or use Next." : "No beliefs to show yet.")); kick(); }
  function visList() { return S.nodes.map(function (n, i) { return visible(n) ? i : -1; }).filter(function (i) { return i >= 0; }); }
  function step(d) { var vis = visList(); if (!vis.length) return; var p = vis.indexOf(S.sel); pick(vis[p < 0 ? (d > 0 ? 0 : vis.length - 1) : (p + d + vis.length) % vis.length]); }
  bcP.onclick = function () { step(-1); }; bcN.onclick = function () { step(1); };
  bcC.onclick = function () { unpick(); cv.focus(); };
  bc.addEventListener("keydown", function (e) { if (e.key === "Escape" && S.sel >= 0) { unpick(); cv.focus(); } });
  function visible(n) { return (!S.conf || n.conf === S.conf) && (!S.secOn || n.sec === S.secOn); }
  cv.addEventListener("pointerdown", function (e) {
    var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = 1e9;
    S.nodes.forEach(function (n, i) { if (!visible(n) || n.x == null) return; var d = Math.hypot(n.x - x, n.y - y); if (d < n.sz + 14 && d < bd) { bd = d; best = i; } });
    if (best >= 0) { pick(best); burst(x, y, S.nodes[best].col); }
    else if (Math.hypot(x - W / 2, y - H / 2) < coreR() * 1.3) { S.ii++; showIns(); S.beat = 1; for (var i = 0; i < 3; i++) burst(W / 2, H / 2, PAL[(S.ii + i) % PAL.length]); }
    else { unpick(); ripple(x, y, "#9d8cff"); ev.textContent = S.nodes.length ? "Tap a star to see why Soulforge believes it." : ev.textContent; }
    kick();
  });
  cv.addEventListener("keydown", function (e) {
    if (!visList().length) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); step(-1); }
    else if (e.key === "Escape" && S.sel >= 0) { e.preventDefault(); unpick(); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); S.ii++; showIns(); S.beat = 1; burst(W / 2, H / 2, "#5ee1ff"); kick(); }
  });

  // ---------- canvas engine ----------
  function ripple(x, y, c) { S.ripples.push({ x: x, y: y, c: c, t: S.t }); if (S.ripples.length > 8) S.ripples.shift(); }
  function burst(x, y, c) { ripple(x, y, c); }
  function coreR() { return Math.min(W, H) * 0.09; }
  function size() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    stars = []; for (var i = 0; i < 70; i++) stars.push([h32("x" + i) * W, h32("y" + i) * H, h32("s" + i) * 1.2 + 0.2]);
    kick();
  }
  function draw() {
    if (!W) return; var t = S.t, R = Math.min(W, H) / 2 - 14, cx = W / 2, cy = H / 2;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#fff"; stars.forEach(function (s, i) { ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.3 + i); ctx.fillRect(s[0], s[1], s[2], s[2]); });
    ctx.globalAlpha = 1;
    [0.5, 0.74, 0.94].forEach(function (k) { ctx.strokeStyle = "rgba(157,140,255,.12)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, 7); ctx.stroke(); });
    var SP = [0.06, -0.04, 0.025], RK = [0.5, 0.74, 0.94];
    // positions (nodes fly out of the core when the soul loads)
    S.nodes.forEach(function (n) {
      var grow = RM ? 1 : Math.min(1, Math.max(0, (t - S.born - n.k * 0.03) / 1.1)), e = 1 - Math.pow(1 - grow, 3);
      var a = n.a0 + t * SP[n.ring], rr = R * (RK[n.ring] + n.rj) * e;
      n.x = cx + Math.cos(a) * rr; n.y = cy + Math.sin(a) * rr * 0.86; n.g = e;
    });
    var alpha = function (n) { var a = visible(n) ? 1 : 0.12; if (S.cut && n.date && n.date > S.cut) a = Math.min(a, 0.08); return a * n.g; };
    // constellation lines between neighbours of the same section on the same ring
    ctx.lineWidth = 1;
    for (var i = 1; i < S.nodes.length; i++) { var a = S.nodes[i - 1], b = S.nodes[i]; if (a.sec !== b.sec || a.ring !== b.ring) continue;
      ctx.globalAlpha = 0.28 * Math.min(alpha(a), alpha(b)); ctx.strokeStyle = a.col; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    var sel = S.nodes[S.sel];
    if (sel) { ctx.globalAlpha = 0.5; ctx.strokeStyle = sel.col; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(sel.x, sel.y); ctx.stroke(); ctx.setLineDash([]); }
    // core orb
    S.beat *= RM ? 0 : 0.95; var cr = coreR() * (1 + 0.06 * Math.sin(t * 2.2) + 0.35 * S.beat);
    var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr * 2.1); gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.25, "rgba(157,140,255,.75)"); gr.addColorStop(0.6, "rgba(94,225,255,.18)"); gr.addColorStop(1, "rgba(94,225,255,0)");
    ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, cr * 2.1, 0, 7); ctx.fill();
    ctx.fillStyle = "#07070d"; ctx.font = "800 " + Math.max(9, cr * 0.42) + "px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(OWN ? "SHIV" : "SAMPLE", cx, cy);
    // sparks: decisions flowing into the core
    if (!RM && S.nodes.length && Math.random() < 0.08 && S.sparks.length < 14) { var src = S.nodes[(Math.random() * S.nodes.length) | 0]; if (visible(src)) S.sparks.push({ n: src, t: t }); }
    S.sparks = S.sparks.filter(function (s) { var k = (t - s.t) / 1.4; if (k >= 1) return false; var x = s.n.x + (cx - s.n.x) * k * k, y = s.n.y + (cy - s.n.y) * k * k;
      ctx.globalAlpha = 0.9 * (1 - k); ctx.fillStyle = s.n.col; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill(); return true; });
    // stars (beliefs)
    S.nodes.forEach(function (n, i) { var al = alpha(n); if (al <= 0) return; var tw = 1 + 0.12 * Math.sin(t * 2 + n.a0 * 5), r = n.sz * tw * (i === S.sel ? 1.5 : 1);
      ctx.globalAlpha = al * 0.22; ctx.fillStyle = n.col; ctx.beginPath(); ctx.arc(n.x, n.y, r * 2, 0, 7); ctx.fill();
      ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill();
      if (i === S.sel) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.x, n.y, r + 4 + 2 * Math.sin(t * 5), 0, 7); ctx.stroke(); } });
    // no label on the canvas: the picked belief is read in the card under the map (.sf-bc), the star only gets its ring
    // tap ripples
    S.ripples = S.ripples.filter(function (p) { var k = (t - p.t) / 0.9; if (k >= 1 || RM) return false; ctx.globalAlpha = 1 - k; ctx.strokeStyle = p.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 6 + k * 60, 0, 7); ctx.stroke(); return true; });
    ctx.globalAlpha = 1;
  }
  // loop: runs only while on screen, tab visible and motion allowed; otherwise one frame per change
  var raf = 0, inView = true, last = 0;
  function frame(now) { raf = 0; var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; if (!RM) S.t += dt; draw(); if (!RM && inView && !document.hidden) raf = requestAnimationFrame(frame); else last = 0; }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  card.dataset.motion = RM ? "off" : "on";
  if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else addEventListener("resize", size);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) kick(); });
  var rot = 0;
  function startRot() { if (!RM && !rot) rot = setInterval(function () { if (inView && !document.hidden) { S.ii++; showIns(); } }, 7000); }
  var loaded = false;
  function load() {
    if (loaded) return; loaded = true;
    if (!OWN) { setData(SAMPLE.nodes.map(function (n) { return Object.assign({}, n); }), SAMPLE.decisions, SAMPLE.timeline); S.read = "ok"; startRot(); return; }
    var get = window.MGRSOUL; if (!get) { ev.textContent = "Soul reader missing."; return; }
    ev.textContent = "Forging your soul from tijori…"; blank("Loading", true);
    Promise.all([get("soul/SOUL.md"), get("soul/decisions.jsonl").catch(function (s) { return s === 404 ? "" : null; }), get("soul/timeline.md").catch(function () { return ""; })])
      .then(function (r) { full(); var lost = r[1] === null; S.lost = lost; S.raw = r.join("\n"); setData(parseSoul(r[0]), parseDecisions(r[1] || ""), parseTimeline(r[2])); S.read = lost ? "Not loaded" : "ok"; if (lost) { loaded = false; blank("Not loaded"); } ev.textContent = lost ? "Your decisions are not loaded. The beliefs are." : "Tap a star to see why Soulforge believes it."; startRot(); })
      .catch(function (s) { S.read = "Not loaded"; blank("Not loaded", true); if (typeof s !== "number") loaded = false; // no answer at all: it asks again when the connection is back or he opens it again
        ev.textContent = typeof s === "number" ? "Couldn't read soul/ from tijori (" + s + "). Nothing private is shown." : "Your soul is not loaded. It loads by itself when the connection is back."; kick(); });
  }
  // new notes arrived while the card is on screen: read again and redraw only when something changed (C227)
  function more() { var g = window.MGRSOUL && window.MGRSOUL.again; if (!OWN || !loaded || S.read !== "ok" || !g || !card.offsetParent) return;
    Promise.all([g("soul/SOUL.md"), g("soul/decisions.jsonl"), g("soul/timeline.md")]).then(function (r) { var k = r.join("\n"); if (k === S.raw) return; S.raw = k; setData(parseSoul(r[0]), parseDecisions(r[1]), parseTimeline(r[2])); kick(); }, function () {}); }
  if (window.MGRSYNC && MGRSYNC.on) MGRSYNC.on(more);
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (inView) { load(); kick(); } }).observe(card);
  if (!OWN || card.offsetParent) load(); // the sample costs nothing; the owner's soul loads once the card is on screen
  document.addEventListener("mgr-tab", function () { goSample(); setTimeout(function () { if (card.offsetParent) { load(); more(); size(); } }, 30); });
  unpick(); goSample(); if (OWN && !loaded) blank("Loading", true);
  window.addEventListener("online", function () { if (OWN && card.offsetParent) load(); });

  window.SOULFORGE = { load: load, read: function () { return S.read || "Loading"; }, parseSoul: parseSoul, parseDecisions: parseDecisions, parseTimeline: parseTimeline, level: level, rounds: rounds, state: S,
    at: function (i) { var n = S.nodes[i], r = cv.getBoundingClientRect(); return n && n.x != null ? { x: r.left + n.x, y: r.top + n.y } : null; },
    centre: function () { var r = cv.getBoundingClientRect(), c = coreR(); return { left: r.left + W / 2 - c, right: r.left + W / 2 + c, top: r.top + H / 2 - c, bottom: r.top + H / 2 + c }; } }; // box of the core and its name

  // ---------- CSS ----------
  var st = document.createElement("style");
  st.textContent =
    ".sf{position:relative;overflow:hidden;margin:0 0 16px;padding:20px 16px;border-radius:18px;background:radial-gradient(120% 80% at 50% 0%,#1d1440 0%,#07070d 70%);border:1px solid #6d5bd044;color:#cfc8ff;font-family:ui-monospace,Menlo,Consolas,monospace}" +
    ".sf::before{content:'';position:absolute;inset:-50%;background:conic-gradient(from 0deg,transparent,#8b7bff1c,transparent 30%);animation:sfr 9s linear infinite;pointer-events:none}.sf>*{position:relative}" +
    "@keyframes sfr{to{transform:rotate(1turn)}}@keyframes sfg{50%{opacity:.6;letter-spacing:.42em}}@keyframes sfp{0%{box-shadow:0 0 0 0 #7dffb3aa}70%{box-shadow:0 0 0 8px #7dffb300}100%{box-shadow:0 0 0 0 #7dffb300}}@keyframes sff{from{opacity:.2;transform:translateY(4px)}}" +
    ".sf button{font:inherit;color:inherit;cursor:pointer}.sf-hd{text-align:center}" +
    ".sf-t{display:inline-block;border:0;background:linear-gradient(90deg,#fff,#9d8cff,#5ee1ff);-webkit-background-clip:text;background-clip:text;color:transparent!important;font:800 1.875rem/1 system-ui,sans-serif!important;letter-spacing:.35em;padding:0 0 0 .35em;animation:sfg 4s ease-in-out infinite}" +
    ".sf-s{margin:8px auto 10px;max-width:34em;font:italic .875rem/1.5 Georgia,serif;color:#b9b2e8}.sf-tag{display:inline-block;font-size:.625rem;letter-spacing:.25em;color:#ffd84d;border:1px dashed #ffd84d88;border-radius:4px;padding:3px 8px;margin-bottom:8px}" +
    ".sf-st{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0 12px}.sf-x{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px;border:1px solid #9d8cff44;border-radius:12px;background:#0c0b1acc;min-height:44px}" +
    ".sf-x b{font:800 1.375rem/1.1 system-ui,sans-serif;color:#fff}.sf-x small{font-size:.625rem;letter-spacing:.08em;color:#9d8cff}.sf-dot{width:8px;height:8px;border-radius:50%;background:#7dffb3;animation:sfp 2.4s infinite}" +
    ".sf-bar{display:block;width:80%;height:4px;border-radius:2px;background:#ffffff1a;overflow:hidden}.sf-bar i{display:block;height:100%;background:linear-gradient(90deg,#9d8cff,#5ee1ff);transition:width 1.2s}" +
    ".sf-bd{display:grid;gap:12px}.sf-stage{position:relative}.sf-cv{display:block;width:100%;height:300px;border-radius:14px;background:radial-gradient(circle at 50% 50%,#1a1240 0%,#07070d 75%);touch-action:manipulation;cursor:crosshair}.sf-cv:focus-visible{outline:2px solid #5ee1ff}" +
    ".sf-leg{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;justify-content:center}.sf-chip{font-size:.625rem!important;padding:4px 8px;border-radius:99px;border:1px solid var(--c);background:#0c0b1a;color:var(--c)!important;opacity:.8}.sf-chip[aria-pressed=true]{background:var(--c);color:#07070d!important;opacity:1}" +
    ".sf-side{display:flex;flex-direction:column;gap:10px;min-width:0}.sf-ev{min-height:64px;padding:10px 12px;border-radius:12px;background:#0c0b1acc;border:1px solid #9d8cff33;font:.8125rem/1.45 system-ui,sans-serif;color:#e6e2ff}.sf-ev p{margin:4px 0}.sf-ev small{color:#9d97c8}.sf-evs{font-size:.6875rem;letter-spacing:.1em;margin-right:6px}" +
    ".sf-bc{margin-top:8px;padding:10px 12px;border-radius:12px;background:#0c0b1a;border:1px solid #9d8cff55;font:.8125rem/1.45 system-ui,sans-serif;color:#e6e2ff;min-width:0}.sf-bcx{min-width:0}.sf-bt{margin:6px 0 4px;font-size:.9375rem;line-height:1.45;color:#fff;white-space:normal;overflow-wrap:anywhere;word-break:break-word}.sf-bt0{font-size:.8125rem;color:#b9b2e8;margin:0}" +
    ".sf-bc small{display:block;color:#9d97c8;overflow-wrap:anywhere}.sf-bcn2{float:right;font-size:.6875rem;color:#9d97c8}.sf-bca{display:flex;gap:6px;margin-top:8px}.sf-bcb{flex:1 1 0;min-height:44px;padding:0 10px;border-radius:10px;border:1px solid #9d8cff66;background:#1d1440;font:600 .8125rem/1 system-ui,sans-serif!important;color:#fff!important}.sf-bcb:focus-visible{outline:2px solid #5ee1ff}.sf-bcc[hidden]{display:none}" +
    ".sf-door{display:flex;align-items:center;min-height:44px;margin:0 0 12px;padding:0 14px;border-radius:12px;background:#1d1440;border:1px solid #6d5bd066;color:#e6e2ff;font-weight:700;text-decoration:none}" +
    ".sf-cf{font-size:.625rem;padding:1px 6px;border-radius:4px;background:#ffffff14}.sf-cf.high{color:#7dffb3}.sf-cf.med{color:#ffd84d}.sf-cf.low{color:#ff9e57}" +
    ".sf-in{text-align:left;padding:10px 12px;border-radius:12px;border:1px solid #5ee1ff44;background:linear-gradient(90deg,#0c1a2a,#0c0b1a);font:600 .8125rem/1.4 system-ui,sans-serif!important;color:#bff3ff!important;min-height:44px}.sf .sf-in,.sf .sf-opt{white-space:normal;overflow-wrap:anywhere;max-width:100%}.sf-fl{animation:sff .5s ease}" +
    ".sf-g{padding:10px 12px;border-radius:12px;border:1px solid #ffd84d44;background:#14110acc;font:.8125rem/1.4 system-ui,sans-serif}.sf-gh{display:flex;justify-content:space-between;gap:8px;align-items:baseline}.sf-gh b{color:#ffd84d}.sf-gs{font-size:.6875rem;color:#d8c98a}" +
    ".sf-gq{margin:6px 0 2px;color:#fff;font-weight:600}.sf-gt{margin:0 0 8px;color:#a9a3cf;font-size:.75rem}.sf-go{display:flex;flex-wrap:wrap;gap:6px}.sf-opt{padding:8px 12px;min-height:40px;border-radius:10px;border:1px solid #ffd84d66;background:#0c0b1a;transition:transform .15s}.sf-opt:hover{transform:translateY(-1px)}" +
    ".sf-opt.ok{background:#1f5f3a;border-color:#7dffb3}.sf-opt.no{background:#5f1f27;border-color:#ff6b6b}.sf-opt.off{opacity:.45}.sf-gr{margin:8px 0 0;color:#e6e2ff;min-height:1em}.sf-gn{margin-top:6px;padding:6px 12px;border-radius:8px;border:1px solid #ffd84d;background:#ffd84d;color:#07070d!important;font-weight:700}.sf-gn[hidden],.sf-tl[hidden]{display:none}" +
    ".sf-tl{padding:10px 12px;border-radius:12px;border:1px solid #9d8cff33;background:#0c0b1acc;font:.75rem/1.4 system-ui,sans-serif}.sf-tlh{display:flex;gap:8px;align-items:center}.sf-play{width:32px;height:32px;border-radius:50%;border:1px solid #9d8cff;background:#1d1440}.sf-tll{flex:1;min-width:0}.sf-rng{width:100%;accent-color:#9d8cff;margin-top:6px}" +
    "@media (max-width:19.9em){.sf-t{animation:none}.sf .sf-x small{font-size:min(.625rem,18px)}}" + // big browser text on a phone: the glow spreads the letters past the edge (sizes: shell.css)
    "@media (min-width:900px){.sf-bd{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:start}.sf-cv{height:400px}}" +
    "@media (prefers-reduced-motion:reduce){.sf::before,.sf-t,.sf-dot,.sf-fl{animation:none}.sf-bar i,.sf-opt{transition:none}}";
  document.head.appendChild(st);
})();
