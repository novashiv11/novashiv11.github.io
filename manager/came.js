// What came from what (C233): your words, the job they became, the release it went live in, the rule it left behind. One small thread of lights
// that any screen can hang under a job, a release, a rule or a thought. Only links that are written down (threads.json) are drawn, never a guess.
// CAME.strip({ job | v | rule | said }) gives an element at once; it stays hidden until something is known, and for good when nothing is.
(function () {
  "use strict";
  var W = window, D = document, own = function () { return D.documentElement.classList.contains("owner") && !(W.DEMO || {}).on; };
  var el = function (t, c, x, at) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  // made up, in the same words as the sample jobs, releases and rules on the other screens
  var SAMPLE = { jobs: {
    G1: { t: "Fix the drip line on the top shelf", st: "run", said: "The top shelf is dry again", day: "Mon", u: ["1", "2"], les: ["L1"], from: ["G3"] },
    G2: { t: "Buy twine and clips", st: "open", said: "Tomatoes up the railing, please", day: "Sun", from: ["G3"] },
    G3: { t: "Pick the pots", st: "done", said: "Four pots, and one spare", day: "Sat", u: ["3"], v: ["v12"], to: ["G1", "G2"] },
    G4: { t: "Find a sunny spot", st: "open", said: "Which shelf gets the most sun?", day: "Fri", u: ["4"] },
    K3: { t: "Write a shopping list template", st: "done", said: "Same five lunches, one list", day: "Fri", u: ["5", "9"], v: ["v13"] },
    G9: { t: "Watering reminders", st: "done", said: "Tell me when to water", day: "Thu", u: ["1"], v: ["v14"], les: ["L1"] } },
    ships: { v12: { jobs: ["G3"] }, v13: { jobs: ["K3"] }, v14: { jobs: ["G9"] } }, les: { L1: { t: "Every fix gets a test so it cannot come back", jobs: ["G1", "G9"], v: "v14" } } };
  var T = null, wait = null, at = 0;
  function load() { if (!own()) return Promise.resolve(SAMPLE); if (!W.MGRDATA) return Promise.reject(); if (T && Date.now() - at < 3e5) return Promise.resolve(T);
    return wait || (wait = W.MGRDATA("threads.json", !!T).then(function (j) { wait = null; if (!j || !j.jobs) throw 0; at = Date.now(); return T = j; }, function (e) { wait = null; if (T) return T; throw e; })); }
  var uniq = function (l) { return l.filter(function (x, i) { return x && l.indexOf(x) === i; }); }, flat = function (l) { return [].concat.apply([], l); };
  var ver = function (v) { return String(v).replace(/^mgr-/, ""); }, WORD = { done: "done", run: "running", open: "waiting" };
  // -> the four places on the thread, each a list of things
  function trace(t, r) {
    var J = t.jobs || {}, S = t.ships || {}, L = t.les || {}, ids, vs = [], ls = [];
    if (r.job) ids = J[r.job] ? [r.job] : []; else if (r.v) { ids = (S[r.v] || {}).jobs || []; vs = [r.v]; } else if (r.rule) { ids = (L[r.rule] || {}).jobs || []; ls = [r.rule]; vs = [(L[r.rule] || {}).v]; }
    else { var want = {}; [].concat(r.said || []).forEach(function (u) { want[String(u).replace(/^u:/, "")] = 1; }); ids = Object.keys(J).filter(function (k) { return (J[k].u || []).some(function (u) { return want[u]; }); }); }
    ids = ids.filter(function (i) { return J[i]; }); if (!r.v) vs = uniq(vs.concat(flat(ids.map(function (i) { return J[i].v || []; })))); if (!r.rule) ls = uniq(flat(ids.map(function (i) { return J[i].les || []; }))); ls = ls.filter(function (n) { return L[n]; });
    var more = r.job && J[r.job] ? uniq((J[r.job].from || []).concat(J[r.job].to || [])).filter(function (i) { return J[i]; }) : [];
    return { said: ids.filter(function (i) { return J[i].said; }).map(function (i) { return { t: "\u201c" + J[i].said + "\u201d", s: J[i].day || "", job: i }; }),
      job: ids.map(function (i) { return { t: J[i].t, s: i + ", " + WORD[J[i].st], job: i }; }), live: vs.map(function (v) { var n = ((S[v] || {}).jobs || []).length; return { t: "Live in " + ver(v), s: n > 1 ? "with " + (n - 1) + " more" : "", v: v }; }),
      rule: ls.map(function (n) { return { t: L[n].t, s: n, rule: n }; }), more: more.map(function (i) { return { t: J[i].t, s: i + ", " + WORD[J[i].st], job: i }; }), open: ids.length > 0 && !vs.length };
  }
  var PLACE = [["said", "You said"], ["job", "Job"], ["live", "Went live"], ["rule", "Rule"], ["more", "Linked"]];
  var under = function (k, l) { var a = l[0]; return l.length > 1 ? l.length + (k === "said" ? " times" : k === "live" ? " times" : k === "rule" ? " rules" : " jobs") : k === "said" ? a.s : k === "live" ? ver(a.v) : k === "rule" ? a.rule : a.job; };
  function strip(ref, title) {
    var box = el("section", "came", null, { "data-testid": "came", "aria-label": "What came from what" }), first = ref, trail = []; box.hidden = true;
    function draw(t, r, sel, focus) {
      var x = trace(t, r), have = PLACE.filter(function (p) { return x[p[0]].length; }), here = r.job ? "job" : r.v ? "live" : r.rule ? "rule" : "";
      // the thing itself alone is no thread
      if (have.length < 2 && !(have.length === 1 && have[0][0] !== here)) { if (r === first) { box.hidden = true; box.replaceChildren(); return; } }
      if (!sel || !x[sel].length) sel = have.map(function (p) { return p[0]; }).filter(function (k) { return k !== here; })[0] || here;
      var line = el("div", "came-l"); PLACE.forEach(function (p) { var k = p[0], l = x[k]; if (!l.length && !(k === "live" && x.open)) return; var none = !l.length;
        var b = el(none ? "span" : "button", "came-n came-" + k + (none ? " none" : ""), null, none ? null : { type: "button", "data-came": k, "aria-pressed": String(k === sel) }); b.append(el("i"), el("b", "", none ? "Not live yet" : p[1])); if (!none) b.append(el("small", "", under(k, l) || "\u00a0")); line.append(b); });
      var say = el("div", "came-p came-" + sel, null, { "aria-live": "polite" });
      x[sel].slice(0, 12).forEach(function (o) { var to = o.job && !(r.job === o.job) ? { job: o.job } : o.v && r.v !== o.v ? { v: o.v } : o.rule && r.rule !== o.rule ? { rule: o.rule } : null, e = el(to ? "button" : "p", "came-o", null, to ? { type: "button" } : null);
        e.append(el("b", "", o.t)); if (o.s) e.append(el("small", "", o.s)); if (to) e.addEventListener("click", function () { trail.push(r); draw(t, to, "", true); }); say.append(e); });
      if (x[sel].length > 12) say.append(el("p", "came-o", "and " + (x[sel].length - 12) + " more"));
      line.addEventListener("click", function (e) { var b = e.target.closest("[data-came]"); if (b) draw(t, r, b.getAttribute("data-came"), true); });
      var hd = el("div", "came-h"); hd.append(el("h4", "", title || "What came from what")); if (trail.length) { var bk = el("button", "came-b", "Back", { type: "button" }); bk.addEventListener("click", function () { draw(t, trail.pop(), "", true); }); hd.append(bk); }
      box.replaceChildren(hd, line, say); box.hidden = false; box.dispatchEvent(new CustomEvent("came", { bubbles: true })); // the page under it may have moved
      if (focus) { var f = line.querySelector('[data-came="' + sel + '"]'); if (f) f.focus({ preventScroll: true }); }
    }
    load().then(function (t) { draw(t, ref, ""); }, function () { box.replaceChildren(el("p", "came-o", "The links are not loaded yet.")); box.hidden = false; });
    return box;
  }
  W.CAME = { strip: strip, trace: trace, load: load, sample: SAMPLE };
})();
