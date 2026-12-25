// Is it really learning? (C234): what it heard, what it learned from it, what it guessed before you saw a thing, and what the test proves. The true state, also when it is not good yet.
// LEARN.strip(data) gives one line of four lights for You. data = the beliefs You already read; the counts come from learning.json (owner only), a visitor sees a made-up sample.
(function () {
  "use strict";
  var W = window, D = document, sel = "job", own = function () { return D.documentElement.classList.contains("owner") && !(W.DEMO || {}).on; };
  var el = function (t, c, x, at) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  var SAMPLE = { heard: 64, read: 64, waiting: 0, last: "2026-12-24", guesses: { made: 3, settled: 2, need: 10, list: [{ id: "B1", what: "A calmer front page", good: .8, plain: .5, came: "good" }, { id: "B2", what: "A list of every plant", good: .6, came: "bad" }, { id: "B3", what: "One tap to water them all", good: .7, plain: .4, go: "apps" }] }, pairs: { n: 5, need: 12, closer: 3, further: 2, proven: false }, exam: null };
  var T = null, at = 0;
  function load() { if (!own()) return Promise.resolve(SAMPLE); if (!W.MGRDATA) return Promise.reject(); if (T && Date.now() - at < 6e4) return Promise.resolve(T); return W.MGRDATA("learning.json", !!T).then(function (j) { if (!j || !j.guesses) throw 0; at = Date.now(); return T = j; }); }
  // one id per thought, made from its own words: when Soulforge writes the thought anew, it is a new thought to answer (tools/learn_gen.py makes the same id)
  function id(t) { var s = (String(t).toLowerCase().match(/[a-z0-9]+/g) || []).join(" "), h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return "T" + ("0000000" + h.toString(16)).slice(-8); }
  var KEEP = "mgr-mind", mine = {}; try { mine = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch (e) {}
  var WORD = { yes: "yes", almost: "almost", no: "no" };
  // -> "" when it went, else plain words that say why not. A visitor answers the sample and nothing is sent
  function tell(k, a, text) { var go = !own() ? Promise.resolve("") : W.MGRDONE ? W.MGRDONE("mind " + k, { title: "mind " + k + " " + a, body: text, toast: "Sent. Soulforge learns from it." }) : Promise.resolve("Not sent. Your list is not loaded yet.");
    return go.then(function (no) { if (!no) { mine[k] = a; try { localStorage.setItem(KEEP, JSON.stringify(mine)); } catch (e) {} } return no; }); }
  var many = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); }, MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], day = function (s) { var m = /\d{4}-(\d\d)-(\d\d)/.exec(s || ""); return m ? +m[2] + " " + MON[+m[1] - 1] : ""; };
  // the newest day on which a belief was taken from your words, and the beliefs of that day
  function newest(d) { var best = "", L = []; ((d || {}).nodes || []).forEach(function (n) { var all = String(n.ev || "").match(/\d{4}-\d\d-\d\d/g); if (!all) return; var x = all.sort()[all.length - 1]; if (x > best) { best = x; L = []; } if (x === best) L.push(n); }); return { day: best, list: best ? L : ((d || {}).nodes || []).slice(-3) }; }
  function strip(d) {
    var box = el("section", "came lrn", null, { "aria-label": "Is it learning" }); box.hidden = true;
    function draw(t, focus) {
      var g = t.guesses, x = t.exam, z = t.pairs, nw = newest(d), n = ((d || {}).nodes || []).length, plus = x && x.without != null ? x.with - x.without : null;
      var P = [["said", "Heard", String(t.heard)], ["job", "Learned", many(n, "belief")], ["live", "Guessed", g.made + (g.settled ? ", " + g.settled + " known" : ", none known yet")], ["rule", "Proven", z ? z.proven ? "yes" : z.n + " of " + z.need : plus === null ? "no test yet" : plus > 0 ? "+" + plus + " of " + x.of : "not yet"]];
      var line = el("div", "came-l"), say = el("div", "came-p came-" + sel, null, { "aria-live": "polite" }), first = function (b) { var x = String(b.text).replace(/^Sample:\s*/i, "").split(/(?<=[.:;])\s/)[0].replace(/[.:;]$/, ""); return x.charAt(0).toUpperCase() + x.slice(1); };
      // one thing at a time: the words, three answers, and the next one comes by itself
      function ask(k, head, text, small, B) { var c = el("div", "came-o lrn-q"), r = el("div", "lrn-a"), s = el("p", "lrn-s", small, { role: "status" }); c.append(el("small", "", head), el("b", "", text), r, s);
        B.forEach(function (o) { var b = el("button", "", o[1], { type: "button", "data-mind": o[0] }); b.addEventListener("click", function () { [].forEach.call(r.children, function (z) { z.disabled = true; }); s.textContent = "Sending"; tell(k, o[0], text).then(function (no) { if (no) { [].forEach.call(r.children, function (z) { z.disabled = false; }); s.textContent = no; return; } draw(t); var q = line.isConnected ? null : box.querySelector(".lrn-a button"); if (q) q.focus({ preventScroll: true }); }); }); r.append(b); }); say.append(c); }
      var said = Object.assign({}, t.said || {}, mine), p = function (a, b) { var e = el("p", "came-o"); e.append(el("b", "", a)); if (b) e.append(el("small", "", b)); say.append(e); };
      P.forEach(function (k) { var b = el("button", "came-n came-" + k[0], null, { type: "button", "data-ln": k[0], "aria-pressed": String(k[0] === sel) }); b.append(el("i"), el("b", "", k[1]), el("small", "", k[2])); line.append(b); });
      if (sel === "said") p(t.waiting ? many(t.waiting, "message") + " still to read" : "Every message is read", "last learned on " + day(t.last));
      if (sel === "job") { var all = nw.list.concat(((d || {}).nodes || []).filter(function (b) { return nw.list.indexOf(b) < 0; })), open = all.filter(function (b) { return !said[id(b.text)]; }), b = open[0], did = all.length - open.length;
        if (!all.length) p("Nothing learned yet"); else if (!b) p("You answered every thought", many(did, "answer")); else ask(id(b.text), nw.list.indexOf(b) >= 0 && nw.day ? "New on " + day(nw.day) + ". Is this you?" : "Is this you?", first(b), did ? many(did, "answer") + " so far" : "Your answer teaches it", [["yes", "Yes"], ["almost", "Almost"], ["no", "No"]]);
        if (t.fix) p(many(t.fix, "thought") + " to correct", "you said no or almost"); }
      if (sel === "live") { var BY = { yes: "good", no: "bad", almost: "almost" }, at = function (n) { return Math.round(n * 100) + "%"; }, two = function (b) { return b.plain != null; }, pc = function (b) { return two(b) ? "Guess with your rules " + at(b.good) + ", without " + at(b.plain) : "guess: " + at(b.good) + " you like it"; }, came = function (b) { return b.came || BY[said[b.id]]; }, wait = g.list.filter(function (b) { return !came(b) && b.live !== false; });
        // two guesses were locked before he saw it: they open after his answer, or the number would push it
        if (wait.length) { var w0 = wait[0], pl = W.LE.PLACES.filter(function (q) { return q.id === w0.go; })[0]; ask(w0.id, "Do you like it?", w0.what, two(w0) ? "Two guesses are locked. Your answer opens them" : pc(w0), [["yes", "Yes"], ["almost", "Almost"], ["no", "No"]]);
          if (pl && pl.id !== "you") { var lk = el("a", "lrn-go", "Look at it first", { href: "#" + pl.id, "data-tab": pl.id }); say.lastChild.append(lk); } }
        g.list.filter(came).slice(-2).forEach(function (b) { p(b.what, pc(b) + ". " + { good: "You did", almost: "Almost", bad: "You did not" }[came(b)]); }); z ? p(wait.length ? many(wait.length, "guess").replace("guesss", "guesses") + " to open" : "Every guess is open", z.proven ? "" : "the proof counts from " + z.need + " answers, " + z.n + " so far") : p(g.settled >= g.need ? "The score counts" : "The score counts from " + g.need + " answers", g.settled + " so far"); }
      if (sel === "rule") { if (z) { p(z.proven ? "Proven: your rules make better guesses" : "Not proven yet", z.proven ? "after " + many(z.n, "answer") : z.n + " of " + z.need + " answers. Yours under Guessed decide it"); if (z.n) p("With your rules: closer " + z.closer + (z.closer === 1 ? " time" : " times"), "without them: closer " + z.further + (z.further === 1 ? " time" : " times")); }
        else if (!x) p("No test yet"); else { p("With what it learned: " + x.with + " of " + x.of, x.without == null ? "" : "without it: " + x.without + " of " + x.of); p(plus > 0 ? "The rules help on questions it never saw" : "The test does not prove yet that the rules help"); } }
      line.addEventListener("click", function (e) { var b = e.target.closest("[data-ln]"); if (b) { sel = b.getAttribute("data-ln"); draw(t, true); } });
      var hd = el("div", "came-h"); hd.append(el("h4", "", "Is it learning?")); box.replaceChildren(hd, line, say); box.hidden = false; if (focus) { var f = line.querySelector('[data-ln="' + sel + '"]'); if (f) f.focus({ preventScroll: true }); }
    }
    // the Core reads the same beliefs behind another screen: nothing is asked for before he is on You himself
    var here = function () { return D.body.dataset.tab === "you"; }, seen = here() ? Promise.resolve() : new Promise(function (go) { D.addEventListener("mgr-tab", function on() { if (here()) { D.removeEventListener("mgr-tab", on); go(); } }); });
    seen.then(load).then(draw, function () { box.replaceChildren(el("p", "came-o", "The learning numbers are not loaded yet.")); box.hidden = false; }); return box;
  }
  W.LEARN = { strip: strip, newest: newest, id: id };
})();
